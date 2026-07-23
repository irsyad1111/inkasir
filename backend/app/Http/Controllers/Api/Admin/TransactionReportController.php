<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\{Transaction, TransactionItem, TransactionPayment, Branch, User, Stock, Product, Member, Supplier, PurchaseOrder, Attendance, Employee};
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class TransactionReportController extends Controller
{
    private function checkPermission(Request $request)
    {
        $user = $request->user();
        if ($user && !$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('report_view', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke data laporan.');
            }
        }
    }

    /**
     * Resolve tenant_id from request user.
     */
    private function getTenantId(Request $request): int
    {
        return (int) $request->user()->tenant_id;
    }

    /**
     * Apply date and other filter scopes to query.
     */
    private function applyFilters($query, Request $request)
    {
        $tenantId = $this->getTenantId($request);
        
        $query->where('tenant_id', $tenantId)
            ->where('status', 'completed');

        // Branch filter
        if ($request->filled('branch_id')) {
            $query->where('branch_id', $request->branch_id);
        }

        // Cashier filter
        if ($request->filled('cashier_id')) {
            $query->where('user_id', $request->cashier_id);
        }

        // Payment method filter (via relation)
        if ($request->filled('payment_method')) {
            $query->whereHas('payments', function ($q) use ($request) {
                $method = $request->payment_method;
                if ($method === 'qris_manual' || $method === 'qris') {
                    $q->whereIn('method', ['qris', 'qris_manual']);
                } elseif ($method === 'qris_ipaymu' || $method === 'ipaymu' || $method === 'duitku' || $method === 'qris_duitku') {
                    $q->whereIn('method', ['qris_ipaymu', 'ipaymu', 'duitku', 'qris_duitku']);
                } else {
                    $q->where('method', $method);
                }
            });
        }

        // Transaction Type filter (cashier vs ppob)
        if ($request->filled('transaction_type')) {
            if ($request->transaction_type === 'ppob') {
                $query->where('type', 'ppob');
            } elseif ($request->transaction_type === 'cashier') {
                $query->where('type', '!=', 'ppob');
            }
        }

        // Date Range
        $startDate = $request->start_date ? Carbon::parse($request->start_date)->startOfDay() : Carbon::now()->subDays(30)->startOfDay();
        $endDate = $request->end_date ? Carbon::parse($request->end_date)->endOfDay() : Carbon::now()->endOfDay();

        // Enforce history limit dynamically based on plan
        $subscription = \App\Models\TenantSubscription::where('tenant_id', $tenantId)->where('status', 'active')->first();
        $plan = $subscription ? $subscription->plan : null;
        if ($plan && $plan->max_report_history_days > 0) {
            $limitDate = Carbon::now()->subDays($plan->max_report_history_days)->startOfDay();
            if ($startDate->lt($limitDate)) {
                abort(403, "Riwayat laporan untuk paket Anda dibatasi maksimal {$plan->max_report_history_days} hari. Silakan upgrade paket Anda untuk melihat riwayat penuh.");
            }
            if (!$request->filled('start_date')) {
                $startDate = Carbon::now()->subDays($plan->max_report_history_days)->startOfDay();
            }
        }
        
        $query->whereBetween('created_at', [$startDate, $endDate]);

        // Search term (e.g. invoice code or receipt number)
        if ($request->filled('search')) {
            $search = '%' . $request->search . '%';
            $query->where(function ($q) use ($search) {
                $q->where('transaction_code', 'like', $search)
                  ->orWhere('receipt_number', 'like', $search);
            });
        }

        return $query;
    }

    /**
     * GET /api/admin/reports/transactions
     * Detailed transaction list for the table with advanced filtering.
     */
    public function index(Request $request)
    {
        $this->checkPermission($request);
        $query = Transaction::with([
            'branch:id,name',
            'cashier:id,name',
            'payments',
            'member:id,name',
            'items.product.unit'
        ]);
        $query = $this->applyFilters($query, $request);

        $transactions = $query->latest('created_at')
            ->paginate($request->per_page ?? 15);

        // Append computed net profit for each transaction
        $transactions->getCollection()->transform(function ($transaction) {
            $transaction->profit = (float) $transaction->net_profit;
            return $transaction;
        });

        return response()->json($transactions);
    }

    /**
     * GET /api/admin/reports/transactions/summary
     * Key stats cards.
     */
    public function summary(Request $request)
    {
        $this->checkPermission($request);
        $query = Transaction::query();
        $query = $this->applyFilters($query, $request);

        $transactions = $query->with('items')->get();

        $totalRevenue = $transactions->sum('total');
        $totalTransactions = $transactions->count();
        $averageOrderValue = $totalTransactions > 0 ? $totalRevenue / $totalTransactions : 0;
        
        $totalItemsSold = 0;
        $totalProfit = 0;

        foreach ($transactions as $tx) {
            $totalProfit += $tx->net_profit;
            foreach ($tx->items as $item) {
                $totalItemsSold += $item->quantity;
            }
        }

        // Calculate PPOB totals from retrieved transactions
        $ppobTransactions = $transactions->where('type', 'ppob');
        $totalPpobRevenue = $ppobTransactions->sum('total');
        $totalPpobTransactions = $ppobTransactions->count();

        // Kasbon calculations
        $tenantId = $this->getTenantId($request);
        $startDate = $request->start_date ? \Carbon\Carbon::parse($request->start_date)->startOfDay() : \Carbon\Carbon::now()->subDays(30)->startOfDay();
        $endDate = $request->end_date ? \Carbon\Carbon::parse($request->end_date)->endOfDay() : \Carbon\Carbon::now()->endOfDay();

        $debtQuery = \App\Models\Debt::where('tenant_id', $tenantId)
            ->whereBetween('created_at', [$startDate, $endDate]);

        if ($request->filled('branch_id')) {
            $debtQuery->whereHas('transaction', function ($q) use ($request) {
                $q->where('branch_id', $request->branch_id);
            });
        }

        $totalKasbonOutstanding = (float) $debtQuery->where('status', '!=', 'paid')->get()->sum(function($d) {
            return (float)$d->amount - (float)$d->paid_amount;
        });

        $repaymentQuery = \App\Models\DebtPayment::whereHas('debt', function($q) use ($tenantId, $request) {
            $q->where('tenant_id', $tenantId);
            if ($request->filled('branch_id')) {
                $q->whereHas('transaction', function ($tq) use ($request) {
                    $tq->where('branch_id', $request->branch_id);
                });
            }
        })->whereBetween('payment_date', [$startDate, $endDate]);

        $totalKasbonRepayments = (float) $repaymentQuery->sum('amount');

        return response()->json([
            'total_revenue'            => (float) $totalRevenue,
            'total_transactions'       => $totalTransactions,
            'total_items_sold'         => (float) $totalItemsSold,
            'average_order_value'      => (float) $averageOrderValue,
            'total_profit'             => (float) $totalProfit,
            'total_ppob_revenue'       => (float) $totalPpobRevenue,
            'total_ppob_transactions'  => $totalPpobTransactions,
            'total_kasbon_outstanding' => $totalKasbonOutstanding,
            'total_kasbon_repayments'  => $totalKasbonRepayments,
        ]);
    }

    /**
     * GET /api/admin/reports/transactions/homescreen-summary
     * Combined data endpoint for mobile app homescreen (BFF).
     */
    public function homescreenSummary(Request $request)
    {
        $user = $request->user();
        $tenantId = $this->getTenantId($request);

        // 1. License Check
        $hasActiveSub = false;
        $activePlan = null;
        $tenantStatus = 'expired';
        
        $subscription = \App\Models\TenantSubscription::with(['plan', 'tenant'])
            ->where('tenant_id', $tenantId)
            ->orderByDesc('created_at')
            ->first();
            
        if ($subscription) {
            $tenantStatus = $subscription->tenant->status ?? 'expired';
            $isActive = ($subscription->status === 'active' && !$subscription->is_expired && ($tenantStatus === 'active' || $tenantStatus === 'trial'));
            if ($isActive) {
                $hasActiveSub = true;
                $activePlan = $subscription->plan;
            }
        }

        // 2. Transaction Summary & Recent Transactions (Only if has report_view permission or is admin/superadmin)
        $hasReportAccess = true;
        if ($user && !$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('report_view', $user->custom_permissions)) {
                $hasReportAccess = false;
            }
        }

        $summary = [
            'total_revenue'           => 0.0,
            'total_transactions'      => 0,
            'total_items_sold'        => 0.0,
            'average_order_value'     => 0.0,
            'total_profit'            => 0.0,
            'total_ppob_revenue'      => 0.0,
            'total_ppob_transactions' => 0,
        ];
        $recentTransactions = [];

        if ($hasReportAccess) {
            $startDate = $request->start_date ? \Carbon\Carbon::parse($request->start_date)->startOfDay() : \Carbon\Carbon::now()->subDays(30)->startOfDay();
            $endDate = $request->end_date ? \Carbon\Carbon::parse($request->end_date)->endOfDay() : \Carbon\Carbon::now()->endOfDay();

            $query = Transaction::query();
            $query = $this->applyFilters($query, $request);
            $transactions = $query->with('items')->get();

            $totalRevenue = $transactions->sum('total');
            $totalTransactions = $transactions->count();
            $averageOrderValue = $totalTransactions > 0 ? $totalRevenue / $totalTransactions : 0;
            
            $totalItemsSold = 0;
            $totalProfit = 0;

            foreach ($transactions as $tx) {
                $totalProfit += $tx->net_profit;
                foreach ($tx->items as $item) {
                    $totalItemsSold += $item->quantity;
                }
            }

            $ppobTransactions = $transactions->where('type', 'ppob');
            $totalPpobRevenue = $ppobTransactions->sum('total');
            $totalPpobTransactions = $ppobTransactions->count();

            // Kasbon calculations
            $debtQuery = \App\Models\Debt::where('tenant_id', $tenantId)
                ->whereBetween('created_at', [$startDate, $endDate]);

            if ($request->filled('branch_id')) {
                $debtQuery->whereHas('transaction', function ($q) use ($request) {
                    $q->where('branch_id', $request->branch_id);
                });
            }

            $totalKasbonOutstanding = (float) $debtQuery->where('status', '!=', 'paid')->get()->sum(function($d) {
                return (float)$d->amount - (float)$d->paid_amount;
            });

            $repaymentQuery = \App\Models\DebtPayment::whereHas('debt', function($q) use ($tenantId, $request) {
                $q->where('tenant_id', $tenantId);
                if ($request->filled('branch_id')) {
                    $q->whereHas('transaction', function ($tq) use ($request) {
                        $tq->where('branch_id', $request->branch_id);
                    });
                }
            })->whereBetween('payment_date', [$startDate, $endDate]);

            $totalKasbonRepayments = (float) $repaymentQuery->sum('amount');

            $summary = [
                'total_revenue'            => (float) $totalRevenue,
                'total_transactions'       => $totalTransactions,
                'total_items_sold'         => (float) $totalItemsSold,
                'average_order_value'      => (float) $averageOrderValue,
                'total_profit'             => (float) $totalProfit,
                'total_ppob_revenue'       => (float) $totalPpobRevenue,
                'total_ppob_transactions'  => $totalPpobTransactions,
                'total_kasbon_outstanding' => $totalKasbonOutstanding,
                'total_kasbon_repayments'  => $totalKasbonRepayments,
            ];

            // Recent 3 completed transactions
            $recentTransactions = Transaction::where('tenant_id', $tenantId)
                ->where('status', 'completed');
            if ($request->filled('branch_id')) {
                $recentTransactions->where('branch_id', $request->branch_id);
            }
            $recentTransactions = $recentTransactions->latest('created_at')
                ->limit(3)
                ->get();
        }

        // 3. Low stock count
        $lowStocksCount = \App\Models\Stock::whereHas('product', function($q) use ($tenantId) {
                $q->where('tenant_id', $tenantId)->where('is_active', true);
            })
            ->whereColumn('quantity', '<=', 'min_stock')
            ->count();

        // 4. Notifications count
        $notifications = \App\Models\AppNotification::where(function ($q) use ($user) {
                $q->where('user_id', $user->id)
                  ->orWhereNull('user_id');
            })
            ->whereNull('read_at')
            ->count();

        // 5. Public System Settings (Cached for 10 minutes)
        $systemSettings = \Illuminate\Support\Facades\Cache::remember('public_system_settings_aggregated_v2', 600, function () {
            $settingsQuery = \Illuminate\Support\Facades\DB::table('system_settings')->pluck('value', 'key')->all();
            $appLogo = $settingsQuery['app_logo'] ?? null;
            $popupImage = $settingsQuery['home_popup_image'] ?? null;
            $baseUrl = request()->schemeAndHttpHost() . '/storage/';
            return [
                'home_popup_enabled'      => $settingsQuery['home_popup_enabled'] ?? '0',
                'home_popup_image'        => $popupImage ? $baseUrl . $popupImage : null,
                'app_logo'                => $appLogo ? $baseUrl . $appLogo : null,
                'app_name'                => $settingsQuery['app_name'] ?? 'InKasir',
                'qris_activation_enabled' => $settingsQuery['qris_activation_enabled'] ?? '1',
            ];
        });

        // 6. Attendance Status (only if employee role)
        $attendanceStatus = null;
        if ($user->role === 'employee' || $user->hasRole('employee')) {
            $employee = \App\Models\Employee::where('user_id', $user->id)->first();
            if ($employee) {
                $todayStr = Carbon::now()->toDateString();
                $attendance = \App\Models\Attendance::where('employee_id', $employee->id)
                    ->where('date', $todayStr)
                    ->first();
                
                $tenant = \App\Models\Tenant::find($employee->tenant_id);
                $settings = $tenant->settings ?? [];
                $hasAttendance = $tenant && $tenant->hasModule('inabsen');

                $attendanceStatus = [
                    'attendance'       => $attendance,
                    'require_attendance' => (bool) ($hasAttendance && $employee->require_attendance),
                    'require_location' => (bool) ($settings['attendance_require_location'] ?? false),
                    'require_selfie'   => (bool) ($settings['attendance_require_selfie'] ?? false),
                    'plan_has_attendance' => (bool) $hasAttendance,
                ];
            }
        }

        // 8. Pending PO count (orders belum diterima)
        $pendingPoCount = \App\Models\PurchaseOrder::where('tenant_id', $tenantId)
            ->whereIn('status', ['draft', 'ordered', 'partial'])
            ->count();

        return response()->json([
            'license' => [
                'has_subscription' => $hasActiveSub,
                'subscription'     => $subscription,
                'tenant_status'    => $tenantStatus,
                'plan'             => $activePlan,
            ],
            'summary' => $summary,
            'recent_transactions' => $recentTransactions,
            'low_stock_count' => $lowStocksCount,
            'pending_po_count' => $pendingPoCount,
            'unread_notifications_count' => $notifications,
            'system_settings' => $systemSettings,
            'attendance_status' => $attendanceStatus,
            'blogs' => [],
        ]);
    }

    /**
     * GET /api/admin/reports/transactions/trend
     * Date-wise breakdown of revenue and profit for line charts.
     */
    public function trend(Request $request)
    {
        $this->checkPermission($request);
        $query = Transaction::query();
        $query = $this->applyFilters($query, $request);

        $transactions = $query->with('items')->get();

        // Group by date in PHP to be 100% database-agnostic and robust
        $trendData = $transactions->groupBy(function ($tx) {
            return Carbon::parse($tx->created_at)->format('Y-m-d');
        })->map(function ($dayTransactions, $date) {
            $revenue = $dayTransactions->sum('total');
            $profit = $dayTransactions->sum(function ($tx) {
                return $tx->net_profit;
            });
            return [
                'date' => $date,
                'revenue' => (float) $revenue,
                'profit' => (float) $profit,
                'transactions' => $dayTransactions->count(),
            ];
        })->values()->sortBy('date')->values();

        return response()->json($trendData);
    }

    /**
     * GET /api/admin/reports/transactions/payment-breakdown
     * Payment methods split for pie charts.
     */
    public function paymentBreakdown(Request $request)
    {
        $this->checkPermission($request);
        $tenantId = $this->getTenantId($request);
        
        // Find transaction IDs that match the filters
        $txQuery = Transaction::select('id');
        $txQuery = $this->applyFilters($txQuery, $request);
        $transactionIds = $txQuery->pluck('id');

        $rawPayments = TransactionPayment::whereIn('transaction_id', $transactionIds)
            ->select('method', 'amount')
            ->get();

        $grouped = [];
        foreach ($rawPayments as $p) {
            $method = $p->method;
            if ($method === 'qris_manual' || $method === 'qris') {
                $key = 'qris_manual';
            } elseif ($method === 'qris_ipaymu' || $method === 'ipaymu' || $method === 'duitku' || $method === 'qris_duitku') {
                $key = 'qris_ipaymu';
            } else {
                $key = $method;
            }

            if (!isset($grouped[$key])) {
                $grouped[$key] = [
                    'method'       => $key,
                    'method_label' => $this->formatPaymentMethodLabel($key),
                    'total_amount' => 0.0,
                    'total_count'  => 0,
                ];
            }

            $grouped[$key]['total_amount'] += (float) $p->amount;
            $grouped[$key]['total_count']  += 1;
        }

        return response()->json(array_values($grouped));
    }

    /**
     * GET /api/admin/reports/transactions/branch-comparison
     * Sales comparison between branches.
     */
    public function branchComparison(Request $request)
    {
        $this->checkPermission($request);
        $query = Transaction::query();
        $query = $this->applyFilters($query, $request);

        $transactions = $query->with('branch:id,name')->get();

        $branchComparison = $transactions->groupBy('branch_id')->map(function ($branchTxs) {
            $branchName = $branchTxs->first()?->branch?->name ?? 'Pusat / Tanpa Cabang';
            $revenue = $branchTxs->sum('total');
            $profit = $branchTxs->sum(function ($tx) {
                return $tx->net_profit;
            });
            return [
                'branch_id' => $branchTxs->first()?->branch_id,
                'branch_name' => $branchName,
                'revenue' => (float) $revenue,
                'profit' => (float) $profit,
                'transactions' => $branchTxs->count(),
            ];
        })->values()->sortByDesc('revenue')->values();

        return response()->json($branchComparison);
    }

    /**
     * Format a simple payment method key into a human-readable label.
     */
    private function formatPaymentMethodLabel(string $method): string
    {
        $labels = [
            'cash'           => 'Tunai',
            'qris_manual'    => 'QRIS Manual',
            'qris'           => 'QRIS Manual',
            'qris_shared'    => 'QRIS Terpusat',
            'qris_ipaymu'    => 'QRIS',
            'ipaymu'         => 'QRIS',
            'qris_duitku'    => 'QRIS (Duitku)',
            'qris_tripay'    => 'QRIS (Tripay)',
            'bank_transfer'  => 'Transfer Bank',
            'midtrans'       => 'Midtrans',
            'debit'          => 'Kartu Debit',
            'credit'         => 'Kartu Kredit',
            'ovo'            => 'OVO',
            'gopay'          => 'GoPay',
            'dana'           => 'DANA',
            'shopeepay'      => 'ShopeePay',
        ];
        return $labels[$method] ?? ucwords(str_replace('_', ' ', $method));
    }

    /**
     * GET /api/admin/reports/offline-sync
     * List of offline sync events.
     */
    public function offlineSyncHistory(Request $request)
    {
        $this->checkPermission($request);
        $tenantId = $this->getTenantId($request);
        
        $query = DB::table('offline_sync_queues')
            ->join('branches', 'offline_sync_queues.branch_id', '=', 'branches.id')
            ->where('offline_sync_queues.tenant_id', $tenantId)
            ->select('offline_sync_queues.*', 'branches.name as branch_name');

        if ($request->filled('branch_id')) {
            $query->where('offline_sync_queues.branch_id', $request->branch_id);
        }

        if ($request->filled('status')) {
            $query->where('offline_sync_queues.status', $request->status);
        }

        // Filter date range
        $startDate = $request->start_date ? Carbon::parse($request->start_date)->startOfDay() : null;
        $endDate = $request->end_date ? Carbon::parse($request->end_date)->endOfDay() : null;
        
        if ($startDate && $endDate) {
            $query->whereBetween('offline_sync_queues.created_at', [$startDate, $endDate]);
        }

        $history = $query->orderBy('offline_sync_queues.created_at', 'desc')
            ->paginate($request->per_page ?? 15);

        return response()->json($history);
    }

    /**
     * GET /api/admin/reports/transactions/ai-analysis
     * Dynamic local AI analytics generator.
     */
    public function aiAnalysis(Request $request)
    {
        $this->checkPermission($request);
        $tenantId = $this->getTenantId($request);
        
        $subscription = \App\Models\TenantSubscription::with(['plan', 'tenant'])
            ->where('tenant_id', $tenantId)
            ->where('status', 'active')
            ->orderByDesc('created_at')
            ->first();
            
        $hasAttendance = true;
        $hasEmployee = true;
        $hasMember = true;
        $hasMultiBranch = true;
        
        if ($subscription && $subscription->plan) {
            $hasAttendance = (bool) ($subscription->tenant ? $subscription->tenant->hasModule('inabsen') : false);
            $hasEmployee = (bool) $subscription->plan->has_employee;
            $hasMember = (bool) $subscription->plan->has_member;
            $hasMultiBranch = (bool) $subscription->plan->has_multi_branch;
        }
        
        $startDate = $request->start_date ? Carbon::parse($request->start_date)->startOfDay() : Carbon::now()->subDays(30)->startOfDay();
        $endDate = $request->end_date ? Carbon::parse($request->end_date)->endOfDay() : Carbon::now()->endOfDay();

        // 1. DOMAIN: PENJUALAN & TRANSAKSI (SALES)
        $query = Transaction::query();
        $query = $this->applyFilters($query, $request);
        $transactions = $query->with('items')->get();

        $totalRevenue = (float) $transactions->sum('total');
        $totalTransactions = $transactions->count();
        $averageOrderValue = $totalTransactions > 0 ? $totalRevenue / $totalTransactions : 0;
        
        $totalProfit = 0.0;
        $totalItemsSold = 0;
        foreach ($transactions as $tx) {
            $totalProfit += (float) $tx->net_profit;
            foreach ($tx->items as $item) {
                $totalItemsSold += (float) $item->quantity;
            }
        }
        
        $marginPercent = $totalRevenue > 0 ? ($totalProfit / $totalRevenue) * 100 : 0;

        // Bestsellers
        $bestsellers = TransactionItem::whereHas('transaction', function ($q) use ($request, $startDate, $endDate, $tenantId) {
                $q->where('tenant_id', $tenantId)
                    ->where('status', 'completed')
                    ->whereBetween('created_at', [$startDate, $endDate]);
                if ($request->filled('branch_id')) {
                    $q->where('branch_id', $request->branch_id);
                }
            })
            ->select('product_id', DB::raw('SUM(quantity) as total_qty'))
            ->groupBy('product_id')
            ->orderByDesc('total_qty')
            ->with('product:id,name')
            ->limit(5)
            ->get()
            ->map(function ($item) {
                return [
                    'name' => $item->product?->name ?? 'Produk #' . $item->product_id,
                    'qty' => (float) $item->total_qty
                ];
            })->values()->toArray();

        // Peak Days and Hours — all times converted to WIB (Asia/Jakarta, UTC+7)
        $localTz = new \DateTimeZone('Asia/Jakarta');
        $daysOfWeek = [
            0 => 'Minggu',
            1 => 'Senin',
            2 => 'Selasa',
            3 => 'Rabu',
            4 => 'Kamis',
            5 => 'Jumat',
            6 => 'Sabtu'
        ];

        $salesByDay = [];
        foreach ($daysOfWeek as $name) {
            $salesByDay[$name] = ['revenue' => 0.0, 'count' => 0];
        }

        $hoursOfDay = array_fill(0, 24, 0);

        foreach ($transactions as $tx) {
            // Always convert to local WIB time before extracting hour/day
            $carbonDate = Carbon::parse($tx->created_at)->setTimezone($localTz);
            $dayName = $daysOfWeek[$carbonDate->dayOfWeek];
            $salesByDay[$dayName]['revenue'] += (float) $tx->total;
            $salesByDay[$dayName]['count']++;

            $hour = $carbonDate->hour;
            $hoursOfDay[$hour]++;
        }

        $busiestDay = '-';
        $maxDayCount = -1;
        $slowestDay = '-';
        $minDayCount = 999999;

        foreach ($salesByDay as $dayName => $stats) {
            if ($stats['count'] > $maxDayCount) {
                $maxDayCount = $stats['count'];
                $busiestDay = $dayName;
            }
            if ($stats['count'] < $minDayCount && $stats['count'] > 0) {
                $minDayCount = $stats['count'];
                $slowestDay = $dayName;
            }
        }
        if ($maxDayCount <= 0) {
            $busiestDay = '-';
            $slowestDay = '-';
        }

        // Find peak hour — only consider hours with actual transactions
        $peakHourStart = null;
        $maxHourCount = 0; // only pick hours with at least 1 transaction
        foreach ($hoursOfDay as $hour => $count) {
            if ($count > $maxHourCount) {
                $maxHourCount = $count;
                $peakHourStart = $hour;
            }
        }
        $peakHourRange = $peakHourStart !== null
            ? sprintf('%02d:00 - %02d:00', $peakHourStart, ($peakHourStart + 2) % 24)
            : '-';

        // Preferred Payment
        $paymentsQuery = DB::table('transaction_payments')
            ->join('transactions', 'transaction_payments.transaction_id', '=', 'transactions.id')
            ->where('transactions.tenant_id', $tenantId)
            ->where('transactions.status', 'completed')
            ->whereBetween('transactions.created_at', [$startDate, $endDate]);
        if ($request->filled('branch_id')) {
            $paymentsQuery->where('transactions.branch_id', $request->branch_id);
        }
        $paymentsBreakdown = $paymentsQuery->select('transaction_payments.method', DB::raw('COUNT(*) as total_count'))
            ->groupBy('transaction_payments.method')
            ->orderByDesc('total_count')
            ->first();
        
        $preferredPayment = 'Tunai';
        if ($paymentsBreakdown) {
            $preferredPayment = $this->formatPaymentMethodLabel($paymentsBreakdown->method);
        }

        // Sales Narrative
        $formattedRevenue = 'Rp ' . number_format($totalRevenue, 0, ',', '.');
        $formattedProfit = 'Rp ' . number_format($totalProfit, 0, ',', '.');
        $formattedAOV = 'Rp ' . number_format($averageOrderValue, 0, ',', '.');
        $formattedMargin = number_format($marginPercent, 1) . '%';

        $peakPart = ($busiestDay !== '-' && $peakHourRange !== '-')
            ? " Aktivitas transaksi mencapai puncak pada pukul {$peakHourRange} di hari {$busiestDay}."
            : "";
        $salesExecutiveSummary = "Bisnis mencatatkan omset penjualan total {$formattedRevenue} dengan margin laba kotor {$formattedMargin} pada periode ini.{$peakPart}";
        
        $salesInsights = [];
        $salesRecommendations = [];

        if ($totalTransactions > 0) {
            if ($busiestDay !== '-') {
                $salesInsights[] = "Hari **{$busiestDay}** mencatat transaksi terbanyak" . ($slowestDay !== '-' ? ", sementara hari **{$slowestDay}** mencatat performa paling tenang." : ".");
            }
            if ($peakHourRange !== '-') {
                $salesInsights[] = "Jam sibuk utama terdeteksi pada pukul **{$peakHourRange}** (WIB).";
            }
            $salesInsights[] = "Metode pembayaran favorit pelanggan adalah **{$preferredPayment}**.";
            if (!empty($bestsellers)) {
                $salesInsights[] = "Produk terlaris utama adalah **{$bestsellers[0]['name']}** sebanyak **{$bestsellers[0]['qty']} unit** terjual.";
            }

            if ($marginPercent < 30) {
                $salesRecommendations[] = "Margin laba saat ini ({$formattedMargin}) di bawah standar ideal 30%. Evaluasi HPP produk Anda atau negosiasikan diskon harga beli ke vendor.";
            } else {
                $salesRecommendations[] = "Margin laba Anda ({$formattedMargin}) sangat baik. Pertahankan kestabilan harga jual saat ini.";
            }
            $salesRecommendations[] = "Luncurkan program promo khusus 'Flash Sale' atau diskon happy hours pada jam lambat di hari **{$slowestDay}**.";
            $salesRecommendations[] = "Terapkan taktik upselling dan cross-selling produk pelengkap saat checkout untuk mendongkrak rata-rata belanja ({$formattedAOV}).";
            if ($preferredPayment === 'Tunai') {
                $salesRecommendations[] = "Pelanggan Anda mayoritas membayar tunai. Aktifkan **QRIS Terpusat InKasir** untuk menerima pembayaran digital (GoPay, OVO, DANA, QRIS) langsung dari aplikasi kasir tanpa perlu alat tambahan.";
            }
        } else {
            $salesInsights[] = "Belum ada data transaksi tercatat.";
            $salesRecommendations[] = "Mulai catat transaksi penjualan untuk menghasilkan wawasan penjualan.";
        }

        // 1b. DOMAIN: KASBON & KEUANGAN (FINANCE)
        $debtQuery = \App\Models\Debt::where('tenant_id', $tenantId)
            ->whereBetween('created_at', [$startDate, $endDate]);

        if ($request->filled('branch_id')) {
            $debtQuery->whereHas('transaction', function ($q) use ($request) {
                $q->where('branch_id', $request->branch_id);
            });
        }

        $totalKasbonOutstanding = (float) $debtQuery->where('status', '!=', 'paid')->get()->sum(function($d) {
            return (float)$d->amount - (float)$d->paid_amount;
        });

        $repaymentQuery = \App\Models\DebtPayment::whereHas('debt', function($q) use ($tenantId, $request) {
            $q->where('tenant_id', $tenantId);
            if ($request->filled('branch_id')) {
                $q->whereHas('transaction', function ($tq) use ($request) {
                    $tq->where('branch_id', $request->branch_id);
                });
            }
        })->whereBetween('payment_date', [$startDate, $endDate]);

        $totalKasbonRepayments = (float) $repaymentQuery->sum('amount');
        $realizedCashFlow = $totalRevenue - $totalKasbonOutstanding + $totalKasbonRepayments;

        $financeInsights = [];
        $financeRecommendations = [];

        $financeInsights[] = "Total piutang kasbon berjalan pelanggan senilai **Rp " . number_format($totalKasbonOutstanding, 0, ',', '.') . "** yang belum dilunasi.";
        $financeInsights[] = "Total penerimaan kas dari cicilan kasbon masuk periode ini senilai **Rp " . number_format($totalKasbonRepayments, 0, ',', '.') . "**.";
        $financeInsights[] = "Estimasi arus kas bersih riil (cash inflow) Anda adalah **Rp " . number_format($realizedCashFlow, 0, ',', '.') . "**.";

        $kasbonRatio = $totalRevenue > 0 ? ($totalKasbonOutstanding / $totalRevenue) * 100 : 0;
        if ($kasbonRatio > 20) {
            $financeInsights[] = "⚠️ Risiko Likuiditas: Rasio piutang kasbon terhadap omset Anda mencapai **" . number_format($kasbonRatio, 1) . "%**. Terlalu banyak uang mandek di luar.";
            $financeRecommendations[] = "Rasio piutang kasbon Anda cukup tinggi (" . number_format($kasbonRatio, 1) . "%). Batasi plafon kasbon untuk pelanggan tertentu dan hubungi pelanggan yang memiliki tagihan overdue.";
        } else {
            $financeRecommendations[] = "Rasio piutang kasbon aman (" . number_format($kasbonRatio, 1) . "% dari total omset). Tetap pantau jatuh tempo secara berkala.";
        }
        $financeRecommendations[] = "Gunakan data estimasi arus kas bersih riil (Rp " . number_format($realizedCashFlow, 0, ',', '.') . ") sebagai patokan belanja modal barang (PO) agar tidak mengganggu operasional kas harian.";


        // 2. DOMAIN: STOK & INVENTARIS (INVENTORY)
        $totalProducts = Product::where('tenant_id', $tenantId)->where('is_active', true)->count();
        $trackedProducts = Product::where('tenant_id', $tenantId)->where('is_active', true)->where('track_stock', true)->count();
        
        $lowStocksQuery = Stock::with(['product:id,name,sku'])
            ->whereHas('product', fn($q) => $q->where('tenant_id', $tenantId)->where('is_active', true));
        $lowStockCount = (int) (clone $lowStocksQuery)->whereColumn('quantity', '<=', 'min_stock')->count();
        $outOfStockCount = (int) (clone $lowStocksQuery)->where('quantity', '<=', 0)->count();

        $lowStockItems = (clone $lowStocksQuery)->whereColumn('quantity', '<=', 'min_stock')
            ->orderBy('quantity', 'asc')
            ->limit(5)
            ->get()
            ->map(fn($stock) => [
                'name' => $stock->product?->name ?? 'Produk #' . $stock->product_id,
                'sku' => $stock->product?->sku ?? '-',
                'qty'  => (float) $stock->quantity,
                'min_stock' => (float) $stock->min_stock
            ])->toArray();

        $inventoryInsights = [];
        $inventoryRecommendations = [];

        $inventoryInsights[] = "Dari total **{$totalProducts} produk aktif**, sebanyak **{$trackedProducts} produk** dipantau stoknya secara ketat.";
        if ($lowStockCount > 0) {
            $inventoryInsights[] = "Peringatan: Terdapat **{$lowStockCount} produk** yang berada di bawah level stok minimum yang aman.";
        } else {
            $inventoryInsights[] = "Manajemen stok aman. Tidak ada barang aktif yang berada di bawah batas minimum stok saat ini.";
        }
        if ($outOfStockCount > 0) {
            $inventoryInsights[] = "⚠️ Krisis Stok: Sebanyak **{$outOfStockCount} produk** saat ini kehabisan stok (0 unit).";
        }

        if ($outOfStockCount > 0) {
            $inventoryRecommendations[] = "Prioritaskan reorder cepat untuk produk yang habis (Out of Stock) guna menghindari kehilangan peluang omset penjualan.";
        }
        if ($lowStockCount > 0) {
            $itemNames = array_map(fn($item) => $item['name'], array_slice($lowStockItems, 0, 3));
            $inventoryRecommendations[] = "Segera buat Purchase Order untuk menyetok ulang barang kritis: **" . implode(', ', $itemNames) . "**.";
        }
        $inventoryRecommendations[] = "Gunakan fitur stok opname digital secara periodik (mingguan/bulanan) guna mencegah selisih stok fisik dengan data sistem.";

        // 3. DOMAIN: CRM & LOYALITAS PELANGGAN (LOYALTY)
        $totalMembers = Member::where('tenant_id', $tenantId)->count();
        
        // Count member transactions in period
        $memberTransactions = Transaction::where('tenant_id', $tenantId)
            ->where('status', 'completed')
            ->whereNotNull('member_id')
            ->whereBetween('created_at', [$startDate, $endDate])
            ->get();
            
        $memberTrxCount = $memberTransactions->count();
        $memberRevenue = (float) $memberTransactions->sum('total');
        $memberRevenuePercent = $totalRevenue > 0 ? round(($memberRevenue / $totalRevenue) * 100, 1) : 0.0;
        $topMembers = Member::where('tenant_id', $tenantId)
            ->orderByDesc('total_spent')
            ->limit(5)
            ->get()
            ->map(fn($m) => [
                'name' => $m->name,
                'total_spent' => (float) $m->total_spent,
                'points' => (float) $m->total_points
            ])->toArray();
        $averageMemberSpent = $memberTrxCount > 0 ? $memberRevenue / $memberTrxCount : 0.0;
        $loyaltyInsights = [];
        $loyaltyRecommendations = [];

        if ($hasMember) {
            $loyaltyInsights[] = "Terdapat **{$totalMembers} pelanggan** yang terdaftar sebagai member loyal di sistem Anda.";
            $loyaltyInsights[] = "Transaksi member menyumbang **{$memberTrxCount} penjualan** dengan omset **Rp " . number_format($memberRevenue, 0, ',', '.') . "** ({$memberRevenuePercent}% dari total omset).";
            if (!empty($topMembers)) {
                $loyaltyInsights[] = "Pelanggan paling bernilai adalah **{$topMembers[0]['name']}** dengan akumulasi belanja **Rp " . number_format($topMembers[0]['total_spent'], 0, ',', '.') . "**.";
            }

            if ($memberRevenuePercent < 20) {
                $loyaltyRecommendations[] = "Kontribusi member masih rendah ({$memberRevenuePercent}%). Latih kasir untuk menawarkan pendaftaran member secara persuasif pada setiap pelanggan baru.";
            } else {
                $loyaltyRecommendations[] = "Kontribusi member cukup baik ({$memberRevenuePercent}%). Tingkatkan dengan program poin loyalty yang bisa ditukar hadiah langsung.";
            }
            if (!empty($topMembers)) {
                $loyaltyRecommendations[] = "Kirim penawaran personal via WhatsApp kepada **{$topMembers[0]['name']}** dan loyalist top lainnya sebagai apresiasi pelanggan VIP.";
            }
        } else {
            $loyaltyInsights[] = "Fitur member & loyalty pelanggan dinonaktifkan pada paket langganan Anda.";
            $loyaltyRecommendations[] = "Upgrade paket langganan Anda untuk mengaktifkan fitur loyalitas pelanggan & perolehan poin member untuk meningkatkan retensi pembeli.";
        }

        // 4. DOMAIN: KINERJA KARYAWAN & ABSENSI (STAFF)
        $totalEmployees = 0;
        $cashierStats = [];
        $presentCount = 0;
        $lateCount = 0;
        $absentCount = 0;
        $staffInsights = [];
        $staffRecommendations = [];

        if ($hasEmployee) {
            $totalEmployees = Employee::where('tenant_id', $tenantId)->where('is_active', true)->count();
            
            $cashierStats = Transaction::where('tenant_id', $tenantId)
                ->where('status', 'completed')
                ->whereBetween('created_at', [$startDate, $endDate])
                ->select('user_id', DB::raw('SUM(total) as revenue'), DB::raw('COUNT(*) as tx_count'))
                ->groupBy('user_id')
                ->with('cashier:id,name')
                ->get()
                ->map(fn($item) => [
                    'name' => $item->cashier?->name ?? 'Staf #' . $item->user_id,
                    'revenue' => (float) $item->revenue,
                    'tx_count' => (int) $item->tx_count
                ])->sortByDesc('revenue')->values()->toArray();

            // Attendance stats this month
            $currentPeriod = Carbon::now();
            $attendances = Attendance::whereHas('employee', fn($q) => $q->where('tenant_id', $tenantId))
                ->whereYear('date', $currentPeriod->year)
                ->whereMonth('date', $currentPeriod->month)
                ->get();
                
            $presentCount = $attendances->where('status', 'present')->count();
            $lateCount = $attendances->where('status', 'late')->count();
            $absentCount = $attendances->where('status', 'absent')->count();

            $staffInsights[] = "Terdapat **{$totalEmployees} karyawan aktif** terdaftar dalam sistem HR.";
            if (!empty($cashierStats)) {
                $staffInsights[] = "Kasir kontributor terbesar adalah **{$cashierStats[0]['name']}** dengan total transaksi sebesar **Rp " . number_format($cashierStats[0]['revenue'], 0, ',', '.') . "**.";
            }
            if ($hasAttendance) {
                if ($attendances->count() > 0) {
                    $staffInsights[] = "Kehadiran staf bulan ini: **{$presentCount} hadir**, **{$lateCount} kali telat**, dan **{$absentCount} absen/mangkir**.";
                    if ($lateCount > 5) {
                        $staffInsights[] = "⚠️ Perhatian: Kerapian jam masuk staf kurang optimal dengan adanya **{$lateCount} keterlambatan** terdeteksi.";
                    }
                } else {
                    $staffInsights[] = "Belum ada catatan presensi karyawan di bulan berjalan.";
                }
            } else {
                $staffInsights[] = "Fitur absensi harian karyawan dinonaktifkan pada paket langganan Anda.";
            }

            if (!empty($cashierStats)) {
                $staffRecommendations[] = "Apresiasi kinerja **{$cashierStats[0]['name']}** sebagai 'Employee of the Month' untuk mendongkrak semangat tim.";
            }
            if ($hasAttendance && $lateCount > 5) {
                $staffRecommendations[] = "Adakan evaluasi kedisiplinan operasional kasir untuk meminimalkan keterlambatan masuk kerja demi kelancaran operasional toko.";
            }
            if ($hasMultiBranch) {
                $peakHint = $peakHourRange !== '-' ? " pada jam sibuk pukul **{$peakHourRange}** (WIB)" : "";
                $staffRecommendations[] = "Lakukan rolling penugasan kasir berkinerja tinggi di cabang yang memiliki volume transaksi terpadat{$peakHint}.";
            } else {
                $peakHint = $peakHourRange !== '-' ? " di jam sibuk pukul **{$peakHourRange}** (WIB)" : "";
                $staffRecommendations[] = "Pastikan kasir berkinerja tinggi berjaga{$peakHint} untuk meminimalkan antrean kasir.";
            }
        } else {
            $staffInsights[] = "Fitur manajemen karyawan dinonaktifkan pada paket langganan Anda.";
            $staffRecommendations[] = "Upgrade paket langganan Anda untuk mengaktifkan fitur pencatatan karyawan, absensi, dan analisis produktivitas kasir.";
        }

        // 5. DOMAIN: PEMASOK & PEMBELIAN (SUPPLIER)
        $totalSuppliers = Supplier::where('tenant_id', $tenantId)->count();
        
        $poQuery = PurchaseOrder::where('tenant_id', $tenantId)
            ->whereBetween('order_date', [$startDate, $endDate]);
        $totalPoSpent = (float) (clone $poQuery)->sum('total');
        $totalPoCount = (int) (clone $poQuery)->count();
        
        $pendingPoCount = PurchaseOrder::where('tenant_id', $tenantId)
            ->whereIn('status', ['pending', 'ordered', 'sent'])
            ->count();

        $topSuppliers = PurchaseOrder::where('tenant_id', $tenantId)
            ->select('supplier_id', DB::raw('SUM(total) as total_spent'), DB::raw('COUNT(*) as po_count'))
            ->groupBy('supplier_id')
            ->with('supplier:id,name')
            ->orderByDesc('total_spent')
            ->limit(3)
            ->get()
            ->map(fn($item) => [
                'name' => $item->supplier?->name ?? 'Pemasok #' . $item->supplier_id,
                'spent' => (float) $item->total_spent,
                'count' => (int) $item->po_count
            ])->toArray();

        $supplierInsights = [];
        $supplierRecommendations = [];

        $supplierInsights[] = "Total pemasok / supplier terdaftar sebanyak **{$totalSuppliers} vendor**.";
        $supplierInsights[] = "Total pengadaan modal stok lewat PO senilai **Rp " . number_format($totalPoSpent, 0, ',', '.') . "** dari **{$totalPoCount} transaksi PO**.";
        if ($pendingPoCount > 0) {
            $supplierInsights[] = "⚠️ Terdapat **{$pendingPoCount} PO aktif** yang berstatus pending/dalam pengiriman dan belum diselesaikan.";
        }
        if (!empty($topSuppliers)) {
            $supplierInsights[] = "Vendor pengadaan modal stok terbesar adalah **{$topSuppliers[0]['name']}** dengan total pengeluaran PO **Rp " . number_format($topSuppliers[0]['spent'], 0, ',', '.') . "**.";
        }

        if ($pendingPoCount > 0) {
            $supplierRecommendations[] = "Segera hubungi supplier terkait untuk menyelesaikan pengiriman PO yang masih tertunda (pending) agar stok gudang tidak kosong.";
        }
        if (!empty($topSuppliers)) {
            $supplierRecommendations[] = "Negosiasikan term pembayaran tempo (TOP) atau diskon kuantitas dengan **{$topSuppliers[0]['name']}** karena volume transaksi Anda yang cukup besar.";
        }
        $supplierRecommendations[] = "Buat pengadaan stok terjadwal otomatis berdasarkan analisis perputaran produk terlaris Anda.";


        // 6. GLOBAL NARRATIVE & BACKWARD COMPATIBILITY
        if ($totalTransactions === 0) {
            $globalExecutiveSummary = "Sistem belum mendeteksi transaksi selesai pada periode ini. Silakan catat transaksi penjualan di aplikasi kasir InKasir POS terlebih dahulu untuk mengaktifkan kecerdasan buatan lokal.";
        } else {
            $kasbonPart = " Total piutang kasbon aktif tercatat sebesar Rp " . number_format($totalKasbonOutstanding, 0, ',', '.') . " dengan kas masuk cicilan sebesar Rp " . number_format($totalKasbonRepayments, 0, ',', '.') . ".";
            $crmPart = $hasMember ? " CRM mencatatkan kontribusi member loyal sebesar {$memberRevenuePercent}%." : "";
            $stokPart = " Stok produk terpantau memiliki " . ($lowStockCount > 0 ? "{$lowStockCount} item kritis" : "level aman") . ".";
            $qrisPart = "";
            // Detect if store uses QRIS Terpusat (InKasir shared QRIS)
            $usesQrisShared = $transactions->contains(function ($tx) {
                return $tx->payments?->contains(fn($p) => $p->method === 'qris_shared') ?? false;
            });
            if ($usesQrisShared) {
                $qrisPart = " Toko Anda menggunakan QRIS Terpusat InKasir untuk penerimaan pembayaran digital.";
            }
            $globalPeakPart = $peakHourRange !== '-' ? " Dari sisi operasional, jam puncak terjadi pukul {$peakHourRange} (WIB)." : "";
            $globalExecutiveSummary = "Analisis terpadu InKasir AI menunjukkan performa bisnis yang stabil dengan total omset {$formattedRevenue} dan laba kotor {$formattedProfit} (margin {$formattedMargin}).{$kasbonPart}{$globalPeakPart}{$stokPart}{$crmPart}{$qrisPart} Platform InKasir kini mendukung fitur lengkap: POS Kasir multi-kasir, manajemen stok & opname digital, Purchase Order pemasok, absensi karyawan dengan selfie, loyalty member & poin reward, PPOB tagihan, multi-cabang, serta QRIS Terpusat. Seluruh data analitik diproses lokal secara aman.";
        }

        // Global list for old UI compatibility
        $globalInsights = array_merge($salesInsights, array_slice($financeInsights, 0, 2), array_slice($inventoryInsights, 0, 2), array_slice($loyaltyInsights, 0, 1));
        $globalRecommendations = array_merge($salesRecommendations, array_slice($financeRecommendations, 0, 2), array_slice($inventoryRecommendations, 0, 2), array_slice($loyaltyRecommendations, 0, 1));

        // ── AI HEALTH SCORE CALCULATION (0-100) ──
        // Formula: margin (0-40pts) + stok sehat (0-20pts) + member aktif (0-20pts) + transaksi ada (0-20pts)
        $healthScore = 0;
        // Margin contribution: 40pt max (ideal >= 40%)
        $healthScore += min(40, round(($marginPercent / 40) * 40));
        // Stock health: 20pt max (no low stock = 20, each low stock item -2)
        $stockHealth = max(0, 20 - ($lowStockCount * 2) - ($outOfStockCount * 4));
        $healthScore += $stockHealth;
        // Member contribution: 20pt max (>= 30% revenue from members = 20pt)
        if ($hasMember) {
            $healthScore += min(20, round(($memberRevenuePercent / 30) * 20));
        } else {
            $healthScore += 10; // neutral if feature disabled
        }
        // Transaction activity: 20pt max (>= 100 tx = 20pt)
        $healthScore += min(20, round(($totalTransactions / 100) * 20));
        $healthScore = min(100, max(0, $healthScore));

        // ── SALES BY DAY ARRAY (for bar chart in mobile) ──
        $salesByDayArray = [];
        foreach ($daysOfWeek as $dayNum => $dayName) {
            $salesByDayArray[] = [
                'day' => $dayName,
                'short' => mb_substr($dayName, 0, 3),
                'revenue' => (float) ($salesByDay[$dayName]['revenue'] ?? 0),
                'count' => (int) ($salesByDay[$dayName]['count'] ?? 0),
            ];
        }

        // ── HOURS BREAKDOWN (top 24h, condensed to every 3h) ──
        $hoursBreakdown = [];
        for ($h = 0; $h < 24; $h += 3) {
            $count = 0;
            for ($i = $h; $i < min($h + 3, 24); $i++) {
                $count += $hoursOfDay[$i] ?? 0;
            }
            $hoursBreakdown[] = [
                'label' => sprintf('%02d:00', $h),
                'count' => $count
            ];
        }

        // Log AI Usage for analytics
        \App\Models\AiUsageLog::logUsage('ai_analyst', 'Smart Business AI Analyst', $request->user(), 'Analisis Performa Bisnis & Insight Risiko AI');

        return response()->json([
            'status' => 'success',
            'data' => [
                'generated_at' => Carbon::now()->toIso8601String(),
                'ai_executive_summary' => $globalExecutiveSummary,
                'ai_insights' => $globalInsights,
                'ai_recommendations' => $globalRecommendations,
                'ai_health_score' => $healthScore,
                
                // Detailed Domain Analytics
                'sales' => [
                    'metrics' => [
                        'total_revenue' => $totalRevenue,
                        'total_profit' => $totalProfit,
                        'margin_percent' => $marginPercent,
                        'transaction_count' => $totalTransactions,
                        'average_order_value' => $averageOrderValue,
                        'bestsellers' => $bestsellers,
                        'peak_day' => $busiestDay,
                        'slowest_day' => $slowestDay,
                        'peak_hour' => $peakHourRange,
                        'preferred_payment' => $preferredPayment,
                        'sales_by_day' => $salesByDayArray,
                        'hours_breakdown' => $hoursBreakdown,
                    ],
                    'insights' => $salesInsights,
                    'recommendations' => $salesRecommendations
                ],
                'inventory' => [
                    'metrics' => [
                        'total_products' => $totalProducts,
                        'tracked_products' => $trackedProducts,
                        'low_stock_count' => $lowStockCount,
                        'out_of_stock_count' => $outOfStockCount,
                        'low_stock_items' => $lowStockItems
                    ],
                    'insights' => $inventoryInsights,
                    'recommendations' => $inventoryRecommendations
                ],
                'loyalty' => [
                    'metrics' => [
                        'total_members' => $totalMembers,
                        'member_revenue' => $memberRevenue,
                        'member_revenue_percent' => $memberRevenuePercent,
                        'average_member_spent' => $averageMemberSpent,
                        'top_members' => $topMembers,
                        'member_tx_count' => $memberTrxCount,
                    ],
                    'insights' => $loyaltyInsights,
                    'recommendations' => $loyaltyRecommendations
                ],
                'staff' => [
                    'metrics' => [
                        'total_employees' => $totalEmployees,
                        'active_cashiers' => $cashierStats,
                        'attendance_summary' => [
                            'present' => $presentCount,
                            'late' => $lateCount,
                            'absent' => $absentCount
                        ]
                    ],
                    'insights' => $staffInsights,
                    'recommendations' => $staffRecommendations
                ],
                'supplier' => [
                    'metrics' => [
                        'total_suppliers' => $totalSuppliers,
                        'total_po_count' => $totalPoCount,
                        'total_po_spent' => $totalPoSpent,
                        'pending_po_count' => $pendingPoCount,
                        'top_suppliers' => $topSuppliers
                    ],
                    'insights' => $supplierInsights,
                    'recommendations' => $supplierRecommendations
                ],
                'finance' => [
                    'metrics' => [
                        'total_kasbon_outstanding' => $totalKasbonOutstanding,
                        'total_kasbon_repayments'  => $totalKasbonRepayments,
                        'realized_cash_flow'       => $realizedCashFlow
                    ],
                    'insights' => $financeInsights,
                    'recommendations' => $financeRecommendations
                ]
            ]
        ]);
    }
}
