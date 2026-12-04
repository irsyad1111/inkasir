<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Auth
Route::get('/', function () {
    return response()->json([
        'status' => 'success',
        'message' => 'InKasir API Gateway is running',
        'version' => '1.0.0'
    ]);
});

Route::post('login', [\App\Http\Controllers\Api\Auth\AuthController::class, 'login']);
Route::post('pos/login', [\App\Http\Controllers\Api\Auth\AuthController::class, 'pinLogin']);
Route::post('account/request-deletion', [\App\Http\Controllers\Api\Auth\DeleteAccountController::class, 'requestDeletion']);

// Callback Webhooks (No Auth)
Route::post('payment/midtrans/callback', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'midtransCallback'])->name('midtrans.callback');
Route::post('payment/tripay/callback', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'tripayCallback'])->name('tripay.callback');
Route::match(['get', 'post'], 'payment/duitku/callback', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'duitkuCallback'])->name('duitku.callback');
Route::post('payment/xendit/callback', [\App\Http\Controllers\Api\Public\XenditCallbackController::class, 'handleCallback'])->name('xendit.callback');
Route::get('public/payment/info', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'getPaymentInfo']);
Route::get('payment/simulate', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'showSimulator'])->name('payment.simulate');
Route::post('digiflazz/callback', [\App\Http\Controllers\Api\SuperAdmin\PpobController::class, 'handleCallback']);
Route::get('public/system-settings', [\App\Http\Controllers\Api\SuperAdmin\SystemSettingsController::class, 'getPublicSettings']);
Route::post('internal/sync-settings', [\App\Http\Controllers\Api\Admin\StoreSettingsController::class, 'syncSettingsFromModule']);

// Meta WABA Webhook Callback URL
Route::get('webhook/whatsapp', [\App\Http\Controllers\Api\SuperAdmin\SystemSettingsController::class, 'verifyWhatsappWebhook']);
Route::post('webhook/whatsapp', [\App\Http\Controllers\Api\SuperAdmin\SystemSettingsController::class, 'handleWhatsappWebhook']);


// ═══ Public Landing / Registration Routes ═══
Route::prefix('public')->group(function () {
    Route::get('plans', [\App\Http\Controllers\Api\Public\RegistrationController::class, 'plans']);
    Route::get('payment-channels', [\App\Http\Controllers\Api\Public\RegistrationController::class, 'paymentChannels']);
    Route::post('payment/regenerate', [\App\Http\Controllers\Api\Public\RegistrationController::class, 'regenerateInvoice']);
    Route::post('register', [\App\Http\Controllers\Api\Public\RegistrationController::class, 'register']);
    Route::get('coupons/check', [\App\Http\Controllers\Api\Public\RegistrationController::class, 'checkCoupon']);
    Route::get('check-tenant/{slug}', [\App\Http\Controllers\Api\Public\RegistrationController::class, 'checkTenant']);
    Route::post('sync-product', [\App\Http\Controllers\Api\Public\RegistrationController::class, 'syncProduct']);
    Route::post('sync-transaction', [\App\Http\Controllers\Api\Public\RegistrationController::class, 'syncTransaction']);
    Route::post('sync-member', [\App\Http\Controllers\Api\Public\RegistrationController::class, 'syncMember']);
    Route::get('pull-all-products', [\App\Http\Controllers\Api\Public\RegistrationController::class, 'pullAllProductsForStorefront']);
    // OTP
    Route::post('otp/send',   [\App\Http\Controllers\Api\Public\OtpController::class, 'send']);
    Route::post('otp/verify', [\App\Http\Controllers\Api\Public\OtpController::class, 'verify']);
    Route::post('reset-password', [\App\Http\Controllers\Api\Public\OtpController::class, 'resetPassword']);

    // Blogs Public
    Route::get('blogs', [\App\Http\Controllers\Api\SuperAdmin\BlogController::class, 'publicIndex']);
    Route::get('blogs/{slug}', [\App\Http\Controllers\Api\SuperAdmin\BlogController::class, 'publicShow']);

    // Public Table Ordering (QR self-ordering)
    Route::get('table-order/info', [\App\Http\Controllers\Api\Public\PublicTableOrderController::class, 'info']);
    Route::get('table-order/menu', [\App\Http\Controllers\Api\Public\PublicTableOrderController::class, 'menu']);
    Route::post('table-order/checkout', [\App\Http\Controllers\Api\Public\PublicTableOrderController::class, 'checkout']);
});

// ═══ Delivery Online Partner API Gateway ═══
Route::prefix('v1/delivery')->group(function () {
    Route::get('/', [\App\Http\Controllers\Api\Delivery\DeliveryPartnerApiController::class, 'index']);
    Route::get('merchants', [\App\Http\Controllers\Api\Delivery\DeliveryPartnerApiController::class, 'listMerchants']);
    Route::get('merchants/{id}/menu', [\App\Http\Controllers\Api\Delivery\DeliveryPartnerApiController::class, 'getMerchantMenu']);
    Route::post('orders', [\App\Http\Controllers\Api\Delivery\DeliveryPartnerApiController::class, 'createOrder']);
    Route::get('orders/{orderNumber}/status', [\App\Http\Controllers\Api\Delivery\DeliveryPartnerApiController::class, 'checkOrderStatus']);
});

Route::middleware(['auth:sanctum', 'log.diagnostic'])->group(function () {

    Route::post('logout', [\App\Http\Controllers\Api\Auth\AuthController::class, 'logout']);
    Route::get('me', [\App\Http\Controllers\Api\Auth\AuthController::class, 'me']);
    Route::put('profile', [\App\Http\Controllers\Api\Auth\AuthController::class, 'updateProfile']);
    Route::post('tenant/location', [\App\Http\Controllers\Api\Auth\AuthController::class, 'updateLocation']);

    // Personal Finance Routes
    Route::prefix('personal-finance')->group(function () {
        Route::get('summary', [\App\Http\Controllers\Api\User\PersonalFinanceController::class, 'summary']);
        Route::get('accounts', [\App\Http\Controllers\Api\User\PersonalFinanceController::class, 'getAccounts']);
        Route::post('accounts', [\App\Http\Controllers\Api\User\PersonalFinanceController::class, 'storeAccount']);
        Route::get('transactions', [\App\Http\Controllers\Api\User\PersonalFinanceController::class, 'getTransactions']);
        Route::post('transactions', [\App\Http\Controllers\Api\User\PersonalFinanceController::class, 'storeTransaction']);
        Route::delete('transactions/{id}', [\App\Http\Controllers\Api\User\PersonalFinanceController::class, 'destroyTransaction']);
    });

    // ═══════════════════════════════════════════
    // SUPER ADMIN ROUTES
    // ═══════════════════════════════════════════
    Route::middleware('role:super_admin')->prefix('super-admin')->group(function () {
        Route::get('system-settings', [\App\Http\Controllers\Api\SuperAdmin\SystemSettingsController::class, 'index']);
        Route::put('system-settings', [\App\Http\Controllers\Api\SuperAdmin\SystemSettingsController::class, 'update']);
        Route::post('system-settings/cleanup/execute', [\App\Http\Controllers\Api\SuperAdmin\SystemSettingsController::class, 'executeCleanup']);
        Route::post('system-settings/cleanup/delete-selected-tenants', [\App\Http\Controllers\Api\SuperAdmin\SystemSettingsController::class, 'deleteSelectedTenants']);
        Route::post('system-settings/cleanup/delete-selected-products', [\App\Http\Controllers\Api\SuperAdmin\SystemSettingsController::class, 'deleteSelectedProducts']);
        Route::post('system-settings/cleanup/delete-selected-licenses', [\App\Http\Controllers\Api\SuperAdmin\SystemSettingsController::class, 'deleteSelectedLicenses']);

        // QRIS Verification
        Route::prefix('qris-verification')->group(function () {
            Route::get('pending-count', [\App\Http\Controllers\Api\SuperAdmin\SuperAdminQrisController::class, 'pendingCount']);
            Route::get('/', [\App\Http\Controllers\Api\SuperAdmin\SuperAdminQrisController::class, 'index']);
            Route::post('{id}/approve', [\App\Http\Controllers\Api\SuperAdmin\SuperAdminQrisController::class, 'approve']);
            Route::post('{id}/reject', [\App\Http\Controllers\Api\SuperAdmin\SuperAdminQrisController::class, 'reject']);
        });

        // QRIS Withdrawals Management
        Route::prefix('qris-withdrawals')->group(function () {
            Route::get('pending-count', [\App\Http\Controllers\Api\SuperAdmin\SuperAdminQrisWithdrawalController::class, 'pendingCount']);
            Route::get('/', [\App\Http\Controllers\Api\SuperAdmin\SuperAdminQrisWithdrawalController::class, 'index']);
            Route::get('qris-transactions', [\App\Http\Controllers\Api\SuperAdmin\SuperAdminQrisWithdrawalController::class, 'sharedQrisTransactions']);
            Route::post('{id}/approve', [\App\Http\Controllers\Api\SuperAdmin\SuperAdminQrisWithdrawalController::class, 'approve']);
            Route::post('{id}/reject', [\App\Http\Controllers\Api\SuperAdmin\SuperAdminQrisWithdrawalController::class, 'reject']);
            Route::post('adjust-balance', [\App\Http\Controllers\Api\SuperAdmin\SuperAdminQrisWithdrawalController::class, 'adjustBalance']);
            Route::post('reconcile', [\App\Http\Controllers\Api\SuperAdmin\SuperAdminQrisWithdrawalController::class, 'reconcileTransaction']);
        });
        Route::post('system-settings/logo', [\App\Http\Controllers\Api\SuperAdmin\SystemSettingsController::class, 'uploadLogo']);
        Route::post('system-settings/popup-image', [\App\Http\Controllers\Api\SuperAdmin\SystemSettingsController::class, 'uploadPopupImage']);
        Route::post('system-settings/test-midtrans', [\App\Http\Controllers\Api\SuperAdmin\SystemSettingsController::class, 'testMidtrans']);
        Route::post('system-settings/test-tripay', [\App\Http\Controllers\Api\SuperAdmin\SystemSettingsController::class, 'testTripay']);
        Route::post('system-settings/test-whatsapp', [\App\Http\Controllers\Api\SuperAdmin\SystemSettingsController::class, 'testWhatsapp']);

        // Blogs Management
        Route::post('blogs/upload-image', [\App\Http\Controllers\Api\SuperAdmin\BlogController::class, 'uploadImage']);
        Route::post('blogs/upload-video', [\App\Http\Controllers\Api\SuperAdmin\BlogController::class, 'uploadVideo']);
        Route::apiResource('blogs', \App\Http\Controllers\Api\SuperAdmin\BlogController::class);
        Route::get('inwhatsapp/status', [\App\Http\Controllers\Api\SuperAdmin\SystemSettingsController::class, 'checkInwhatsappStatus']);
        Route::post('inwhatsapp/logout', [\App\Http\Controllers\Api\SuperAdmin\SystemSettingsController::class, 'logoutInwhatsapp']);

        Route::get('stats', [\App\Http\Controllers\Api\SuperAdmin\TenantController::class, 'stats']);
        Route::get('diagnostic-logs', [\App\Http\Controllers\Api\SuperAdmin\DiagnosticController::class, 'index']);
        Route::apiResource('tenants', \App\Http\Controllers\Api\SuperAdmin\TenantController::class);
        Route::post('tenants/{tenant}/reset-password', [\App\Http\Controllers\Api\SuperAdmin\TenantController::class, 'resetPassword']);
        Route::post('tenants/{tenant}/impersonate', [\App\Http\Controllers\Api\SuperAdmin\TenantController::class, 'impersonate']);
        Route::get('tenants/{tenant}/products', [\App\Http\Controllers\Api\SuperAdmin\TenantController::class, 'products']);
        Route::get('products', [\App\Http\Controllers\Api\SuperAdmin\TenantController::class, 'allProducts']);
        
        Route::get('users', [\App\Http\Controllers\Api\SuperAdmin\UserController::class, 'index']);
        Route::post('users/{user}/toggle', [\App\Http\Controllers\Api\SuperAdmin\UserController::class, 'toggleStatus']);
        Route::post('users/{user}/reset-password', [\App\Http\Controllers\Api\SuperAdmin\UserController::class, 'resetPassword']);

        Route::prefix('subscriptions')->group(function () {
            Route::get('pending-count', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'pendingCount']);
            Route::get('plans', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'plans']);
            Route::post('plans', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'storePlan']);
            Route::put('plans/{plan}', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'updatePlan']);
            Route::delete('plans/{plan}', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'destroyPlan']);

            Route::get('tenant/{tenant}', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'tenantSubscriptions']);
            Route::post('tenant/{tenant}/payment-link', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'createPaymentLink']);
            Route::get('/', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'index']);
            Route::post('{id}/approve', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'approve']);
        });

        Route::prefix('coupons')->group(function () {
            Route::get('/', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'coupons']);
            Route::post('/', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'storeCoupon']);
            Route::put('/{coupon}', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'updateCoupon']);
            Route::delete('/{coupon}', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'destroyCoupon']);
        });

        Route::prefix('ppob')->group(function () {
            Route::get('categories', [\App\Http\Controllers\Api\SuperAdmin\PpobController::class, 'categories']);
            Route::post('categories', [\App\Http\Controllers\Api\SuperAdmin\PpobController::class, 'storeCategory']);
            Route::get('products', [\App\Http\Controllers\Api\SuperAdmin\PpobController::class, 'products']);
            Route::post('products/sync', [\App\Http\Controllers\Api\SuperAdmin\PpobController::class, 'syncProducts']);
            Route::get('balance', [\App\Http\Controllers\Api\SuperAdmin\PpobController::class, 'checkBalance']);
            Route::post('balance/topup-manual', [\App\Http\Controllers\Api\SuperAdmin\PpobController::class, 'manualTopup']);
            Route::get('topups', [\App\Http\Controllers\Api\SuperAdmin\PpobController::class, 'listTopups']);
            Route::post('topups/{id}/approve', [\App\Http\Controllers\Api\SuperAdmin\PpobController::class, 'approveTopup']);
            Route::get('transactions', [\App\Http\Controllers\Api\SuperAdmin\PpobController::class, 'listTransactions']);
            Route::post('products/{product}/price', [\App\Http\Controllers\Api\SuperAdmin\PpobController::class, 'setPrice']);
            Route::post('products/bulk-price', [\App\Http\Controllers\Api\SuperAdmin\PpobController::class, 'setBulkPrice']);
            Route::put('products/{product}/toggle', [\App\Http\Controllers\Api\SuperAdmin\PpobController::class, 'toggleProduct']);
        });

        Route::prefix('sales-management')->group(function () {
            Route::get('/', [\App\Http\Controllers\Api\SuperAdmin\SalesManagementController::class, 'index']);
            Route::post('/', [\App\Http\Controllers\Api\SuperAdmin\SalesManagementController::class, 'store']);
            Route::put('/{id}', [\App\Http\Controllers\Api\SuperAdmin\SalesManagementController::class, 'update']);
            Route::delete('/{id}', [\App\Http\Controllers\Api\SuperAdmin\SalesManagementController::class, 'destroy']);
            Route::get('/commissions', [\App\Http\Controllers\Api\SuperAdmin\SalesManagementController::class, 'commissions']);
            Route::post('/commissions/{id}/pay', [\App\Http\Controllers\Api\SuperAdmin\SalesManagementController::class, 'payCommission']);
            Route::get('/withdrawals', [\App\Http\Controllers\Api\SuperAdmin\SalesManagementController::class, 'withdrawals']);
            Route::post('/withdrawals/{id}/pay', [\App\Http\Controllers\Api\SuperAdmin\SalesManagementController::class, 'payWithdrawal']);
        });

        Route::prefix('notifications')->group(function () {
            Route::get('/', [\App\Http\Controllers\Api\SuperAdmin\NotificationController::class, 'index']);
            Route::delete('{id}', [\App\Http\Controllers\Api\SuperAdmin\NotificationController::class, 'destroy']);
            Route::get('users', [\App\Http\Controllers\Api\SuperAdmin\NotificationController::class, 'users']);
            Route::post('send', [\App\Http\Controllers\Api\SuperAdmin\NotificationController::class, 'send']);
        });

        Route::prefix('email-blast')->group(function () {
            Route::get('/', [\App\Http\Controllers\Api\SuperAdmin\EmailBlastController::class, 'index']);
            Route::post('send', [\App\Http\Controllers\Api\SuperAdmin\EmailBlastController::class, 'send']);
            Route::post('test-send', [\App\Http\Controllers\Api\SuperAdmin\EmailBlastController::class, 'testSend']);
        });

        Route::prefix('modules')->group(function () {
            Route::get('/', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'moduleIndex']);
            Route::post('{id}/approve', [\App\Http\Controllers\Api\SuperAdmin\SubscriptionController::class, 'approveModule']);
        });

        Route::get('ai-analytics', [\App\Http\Controllers\Api\SuperAdmin\AiAnalyticsController::class, 'index']);
    });

    Route::post('user/fcm-token', [\App\Http\Controllers\Api\UserFcmTokenController::class, 'updateFcmToken']);
    Route::get('notifications', [\App\Http\Controllers\Api\SuperAdmin\NotificationController::class, 'getUserNotifications']);
    Route::post('notifications/read-all', [\App\Http\Controllers\Api\SuperAdmin\NotificationController::class, 'markAllAsRead']);
    Route::post('notifications/{id}/read', [\App\Http\Controllers\Api\SuperAdmin\NotificationController::class, 'markAsRead']);

    // ═══════════════════════════════════════════
    // SALES AGENT ROUTES
    // ═══════════════════════════════════════════
    Route::middleware('role:sales')->prefix('sales')->group(function () {
        Route::get('dashboard', [\App\Http\Controllers\Api\Sales\SalesDashboardController::class, 'index']);
        Route::post('bank-account', [\App\Http\Controllers\Api\Sales\SalesDashboardController::class, 'updateBank']);
        Route::post('withdraw', [\App\Http\Controllers\Api\Sales\SalesDashboardController::class, 'withdraw']);
    });

    // ═══════════════════════════════════════════
    // TENANT ADMIN ROUTES
    // ═══════════════════════════════════════════
    Route::middleware(['ensure.tenant.active', 'check.admin.access'])->prefix('admin')->group(function () {
        // QRIS Activation Request
        Route::get('qris/status', [\App\Http\Controllers\Api\Admin\TenantQrisRequestController::class, 'getStatus']);
        Route::get('qris/balance-history', [\App\Http\Controllers\Api\Admin\TenantQrisRequestController::class, 'getBalanceHistory']);
        Route::post('qris/request', [\App\Http\Controllers\Api\Admin\TenantQrisRequestController::class, 'submitRequest']);
        Route::get('qris/withdrawals', [\App\Http\Controllers\Api\Admin\TenantQrisWithdrawalController::class, 'index']);
        Route::get('qris/withdraw/available-banks', [\App\Http\Controllers\Api\Admin\TenantQrisWithdrawalController::class, 'availableBanks']);
        Route::post('qris/withdraw', [\App\Http\Controllers\Api\Admin\TenantQrisWithdrawalController::class, 'store']);
        Route::post('qris/withdraw/change-bank-otp', [\App\Http\Controllers\Api\Admin\TenantQrisWithdrawalController::class, 'requestChangeBankOtp']);
        Route::post('qris/withdraw/change-bank-verify', [\App\Http\Controllers\Api\Admin\TenantQrisWithdrawalController::class, 'verifyChangeBankOtp']);

        // Master Data
        Route::get('branches/all', [\App\Http\Controllers\Api\Admin\BranchController::class, 'listAll']);
        Route::get('branches/{branch}/products', [\App\Http\Controllers\Api\Admin\BranchController::class, 'products']);
        Route::get('branches/{branch}/employees', [\App\Http\Controllers\Api\Admin\BranchController::class, 'employees']);
        Route::apiResource('branches', \App\Http\Controllers\Api\Admin\BranchController::class);

        // Restaurant Tables & Table Orders
        Route::get('table-orders', [\App\Http\Controllers\Api\Admin\RestaurantTableController::class, 'tableOrders']);
        Route::post('table-orders/{id}/confirm', [\App\Http\Controllers\Api\Admin\RestaurantTableController::class, 'confirmOrder']);
        Route::apiResource('restaurant-tables', \App\Http\Controllers\Api\Admin\RestaurantTableController::class);
        Route::patch('restaurant-tables/{id}/status', [\App\Http\Controllers\Api\Admin\RestaurantTableController::class, 'updateStatus']);
        
        // Delivery Online Orders Status Management
        Route::get('delivery/orders/pending', [\App\Http\Controllers\Api\Delivery\DeliveryPartnerApiController::class, 'getPendingOrders']);
        Route::post('delivery/orders/{id}/status', [\App\Http\Controllers\Api\Delivery\DeliveryPartnerApiController::class, 'updateDeliveryStatus']);
        
        Route::get('job-positions/all', [\App\Http\Controllers\Api\Admin\JobPositionController::class, 'listAll']);
        Route::apiResource('job-positions', \App\Http\Controllers\Api\Admin\JobPositionController::class);
        
        Route::get('suppliers/all', [\App\Http\Controllers\Api\Admin\SupplierController::class, 'listAll']);
        Route::apiResource('suppliers', \App\Http\Controllers\Api\Admin\SupplierController::class);
        
        Route::get('categories/all', [\App\Http\Controllers\Api\Admin\CategoryController::class, 'listAll']);
        Route::apiResource('categories', \App\Http\Controllers\Api\Admin\CategoryController::class);

        // Units (Satuan Produk)
        Route::get('units/all', [\App\Http\Controllers\Api\Admin\UnitController::class, 'listAll']);
        Route::apiResource('units', \App\Http\Controllers\Api\Admin\UnitController::class);

        Route::get('products/check-sku', [\App\Http\Controllers\Api\Admin\ProductController::class, 'checkSku']);
        Route::get('products/global-suggestions', [\App\Http\Controllers\Api\Admin\ProductController::class, 'globalSuggestions']);
        Route::post('products/bulk-delete', [\App\Http\Controllers\Api\Admin\ProductController::class, 'bulkDestroy']);
        Route::post('products/ai-scan', [\App\Http\Controllers\Api\Admin\ProductController::class, 'aiScanProduct']);
        Route::post('pos/ai-voice-command', [\App\Http\Controllers\Api\Admin\CashierVoiceController::class, 'processVoiceCommand']);
        Route::apiResource('products', \App\Http\Controllers\Api\Admin\ProductController::class);
        Route::get('products-search', [\App\Http\Controllers\Api\Admin\ProductController::class, 'search']);

        // Members
        Route::apiResource('members', \App\Http\Controllers\Api\Admin\MemberController::class);
        Route::get('members/{member}/points', [\App\Http\Controllers\Api\Admin\MemberController::class, 'pointHistory']);
        Route::post('members/{member}/adjust-points', [\App\Http\Controllers\Api\Admin\MemberController::class, 'adjustPoints']);
        Route::post('members/{member}/send-whatsapp', [\App\Http\Controllers\Api\Admin\MemberController::class, 'sendWhatsapp']);
        Route::get('inwhatsapp/status', [\App\Http\Controllers\Api\Admin\MemberController::class, 'checkInWhatsappStatus']);
        Route::get('point-config', [\App\Http\Controllers\Api\Admin\MemberController::class, 'pointConfig']);
        Route::put('point-config', [\App\Http\Controllers\Api\Admin\MemberController::class, 'updatePointConfig']);
        Route::get('tiers', [\App\Http\Controllers\Api\Admin\MemberController::class, 'tiers']);
        Route::post('tiers/{tier?}', [\App\Http\Controllers\Api\Admin\MemberController::class, 'saveTier']);
        Route::delete('tiers/{tier}', [\App\Http\Controllers\Api\Admin\MemberController::class, 'deleteTier']);

        // Employees & HR
        Route::apiResource('employees', \App\Http\Controllers\Api\Admin\EmployeeController::class);
        Route::get('attendances', [\App\Http\Controllers\Api\Admin\EmployeeController::class, 'attendances']);
        Route::post('payrolls/generate', [\App\Http\Controllers\Api\Admin\EmployeeController::class, 'generatePayroll']);
        Route::get('payrolls', [\App\Http\Controllers\Api\Admin\EmployeeController::class, 'payrolls']);

        // PPOB Tenant
        Route::get('ppob/categories', [\App\Http\Controllers\Api\Admin\TenantPpobController::class, 'categories']);
        Route::get('ppob/products', [\App\Http\Controllers\Api\Admin\TenantPpobController::class, 'products']);
        Route::post('ppob/products/{product}/price', [\App\Http\Controllers\Api\Admin\TenantPpobController::class, 'setPrice']);
        Route::get('ppob/transactions', [\App\Http\Controllers\Api\Admin\TenantPpobController::class, 'transactions']);
        Route::get('ppob/balance', [\App\Http\Controllers\Api\Admin\TenantPpobController::class, 'getBalance']);
        Route::post('ppob/balance/topup', [\App\Http\Controllers\Api\Admin\TenantPpobController::class, 'topupBalance']);
        Route::get('ppob/balance/mutations', [\App\Http\Controllers\Api\Admin\TenantPpobController::class, 'getMutations']);
        Route::get('ppob/balance/payment-channels', [\App\Http\Controllers\Api\Admin\TenantPpobController::class, 'getPaymentChannels']);

        // ── Inventory & Supply Stock ──────────────────────────
        // Purchase Orders (Supply dari Distributor)
        Route::apiResource('purchase-orders', \App\Http\Controllers\Api\Admin\PurchaseOrderController::class);
        Route::post('purchase-orders/{purchaseOrder}/receive', [\App\Http\Controllers\Api\Admin\PurchaseOrderController::class, 'receive']);

        // Stock Opname (Pencocokan Fisik)
        Route::apiResource('stock-opnames', \App\Http\Controllers\Api\Admin\StockOpnameController::class);
        Route::post('stock-opnames/{stockOpname}/items', [\App\Http\Controllers\Api\Admin\StockOpnameController::class, 'updateItems']);
        Route::post('stock-opnames/{stockOpname}/complete', [\App\Http\Controllers\Api\Admin\StockOpnameController::class, 'complete']);

        // Stock Adjustments (Manual Penyesuaian)
        Route::get('stock-adjustments', [\App\Http\Controllers\Api\Admin\StockAdjustmentController::class, 'index']);
        Route::post('stock-adjustments', [\App\Http\Controllers\Api\Admin\StockAdjustmentController::class, 'store']);


        Route::get('store-settings', [\App\Http\Controllers\Api\Admin\StoreSettingsController::class, 'show']);
        Route::put('store-settings', [\App\Http\Controllers\Api\Admin\StoreSettingsController::class, 'update']);
        Route::post('store-settings/logo', [\App\Http\Controllers\Api\Admin\StoreSettingsController::class, 'uploadLogo']);
        Route::post('store-settings/promo-banner', [\App\Http\Controllers\Api\Admin\StoreSettingsController::class, 'uploadPromoBanner']);
        Route::post('store-settings/qris-image', [\App\Http\Controllers\Api\Admin\StoreSettingsController::class, 'uploadQrisImage']);

        // Modules Add-ons
        Route::prefix('modules')->group(function () {
            Route::get('/', [\App\Http\Controllers\Api\Admin\ModuleController::class, 'index']);
            Route::post('{module_key}/activate', [\App\Http\Controllers\Api\Admin\ModuleController::class, 'activate']);
            Route::post('{module_key}/deactivate', [\App\Http\Controllers\Api\Admin\ModuleController::class, 'deactivate']);
        });

        // License
        Route::prefix('license')->group(function () {
            Route::get('/',                  [\App\Http\Controllers\Api\Admin\LicenseController::class, 'show']);
            Route::get('/upgrade-options',   [\App\Http\Controllers\Api\Admin\LicenseController::class, 'upgradeOptions']);
            Route::get('/payment-channels',  [\App\Http\Controllers\Api\Admin\LicenseController::class, 'paymentChannels']);
            Route::post('/upgrade',          [\App\Http\Controllers\Api\Admin\LicenseController::class, 'upgrade']);
        });

        // Transactions
        Route::get('transactions/summary', [\App\Http\Controllers\Api\Admin\TransactionController::class, 'summary']);
        Route::get('transactions/{id}', [\App\Http\Controllers\Api\Admin\TransactionController::class, 'show']);
        Route::get('transactions', [\App\Http\Controllers\Api\Admin\TransactionController::class, 'index']);
        Route::delete('transactions/{id}', [\App\Http\Controllers\Api\Admin\TransactionController::class, 'destroy']);

        // Inventory Reports & Alerts
        Route::prefix('inventory')->group(function () {
            Route::get('reorder-suggestions', [\App\Http\Controllers\Api\Admin\InventoryReportController::class, 'reorderSuggestions']);
            Route::get('expiring-items', [\App\Http\Controllers\Api\Admin\InventoryReportController::class, 'expiringItems']);
            Route::get('moving-analysis', [\App\Http\Controllers\Api\Admin\InventoryReportController::class, 'movingAnalysis']);
            Route::get('mutation-history', [\App\Http\Controllers\Api\Admin\InventoryReportController::class, 'mutationHistory']);
            Route::get('orphaned-stocks', [\App\Http\Controllers\Api\Admin\InventoryReportController::class, 'orphanedStocks']);
            Route::delete('orphaned-stocks', [\App\Http\Controllers\Api\Admin\InventoryReportController::class, 'purgeOrphanedStocks']);
        });

        // Transaction Reports & Analytics
        Route::prefix('reports/transactions')->group(function () {
            Route::get('/', [\App\Http\Controllers\Api\Admin\TransactionReportController::class, 'index']);
            Route::get('summary', [\App\Http\Controllers\Api\Admin\TransactionReportController::class, 'summary']);
            Route::get('homescreen-summary', [\App\Http\Controllers\Api\Admin\TransactionReportController::class, 'homescreenSummary']);
            Route::get('trend', [\App\Http\Controllers\Api\Admin\TransactionReportController::class, 'trend']);
            Route::get('payment-breakdown', [\App\Http\Controllers\Api\Admin\TransactionReportController::class, 'paymentBreakdown']);
            Route::get('branch-comparison', [\App\Http\Controllers\Api\Admin\TransactionReportController::class, 'branchComparison']);
            Route::get('ai-analysis', [\App\Http\Controllers\Api\Admin\TransactionReportController::class, 'aiAnalysis']);
        });
        Route::get('reports/offline-sync', [\App\Http\Controllers\Api\Admin\TransactionReportController::class, 'offlineSyncHistory']);

        // Cash Reconciliation (Rekap Kas Harian / End of Day)
        Route::prefix('cash-reconciliation')->group(function () {
            Route::get('/',              [\App\Http\Controllers\Api\Admin\CashReconciliationController::class, 'index']);
            Route::get('daily-summary', [\App\Http\Controllers\Api\Admin\CashReconciliationController::class, 'dailySummary']);
            Route::get('{id}',          [\App\Http\Controllers\Api\Admin\CashReconciliationController::class, 'show']);
        });
    });

    // ═══════════════════════════════════════════
    // EMPLOYEE / SELF-SERVICE ROUTES
    // ═══════════════════════════════════════════
    Route::middleware(['ensure.tenant.active'])->prefix('employee')->group(function () {
        Route::get('today-attendance', [\App\Http\Controllers\Api\Admin\EmployeeController::class, 'todayAttendance']);
        Route::post('clock-in', [\App\Http\Controllers\Api\Admin\EmployeeController::class, 'clockIn']);
        Route::post('clock-out', [\App\Http\Controllers\Api\Admin\EmployeeController::class, 'clockOut']);
    });

    // ═══════════════════════════════════════════
    // POS (KASIR) ROUTES
    // ═══════════════════════════════════════════
    Route::middleware(['ensure.tenant.active'])->prefix('pos')->group(function () {
        Route::get('register/status', [\App\Http\Controllers\Api\Pos\PosTransactionController::class, 'registerStatus']);
        Route::post('register/open', [\App\Http\Controllers\Api\Pos\PosTransactionController::class, 'openRegister']);
        Route::post('register/close', [\App\Http\Controllers\Api\Pos\PosTransactionController::class, 'closeRegister']);

        Route::post('checkout', [\App\Http\Controllers\Api\Pos\PosTransactionController::class, 'checkout']);
        Route::get('ipaymu/check-status/{transactionId}', [\App\Http\Controllers\Api\Pos\PosTransactionController::class, 'checkIpaymuStatus']);
        Route::post('transactions/{id}/send-whatsapp-receipt', [\App\Http\Controllers\Api\Pos\PosTransactionController::class, 'sendWhatsappReceipt']);
        Route::get('transactions/{id}/receipt-png', [\App\Http\Controllers\Api\Pos\PosTransactionController::class, 'generateReceiptPng']);
        Route::post('ppob/checkout', [\App\Http\Controllers\Api\Pos\PosTransactionController::class, 'checkoutPpob']);
        Route::post('ppob/check-game-id', [\App\Http\Controllers\Api\Pos\PosTransactionController::class, 'checkGameId']);
        Route::get('ppob/transactions', [\App\Http\Controllers\Api\Pos\PosTransactionController::class, 'ppobTransactions']);
        Route::post('ppob/transactions/{refId}/check', [\App\Http\Controllers\Api\Pos\PosTransactionController::class, 'checkPpobStatus']);
        Route::get('ppob/categories', [\App\Http\Controllers\Api\Admin\TenantPpobController::class, 'categories']);
        Route::get('ppob/products', [\App\Http\Controllers\Api\Admin\TenantPpobController::class, 'products']);
        Route::get('ppob/balance', [\App\Http\Controllers\Api\Admin\TenantPpobController::class, 'getBalance']);
        Route::post('sync-offline', [\App\Http\Controllers\Api\Pos\PosTransactionController::class, 'syncOffline']);
        Route::get('orders', [\App\Http\Controllers\Api\Pos\PosTransactionController::class, 'orders']);
        // Debts / Kasbon
        Route::get('debts', [\App\Http\Controllers\Api\Pos\PosDebtController::class, 'index']);
        Route::post('debts/{id}/pay', [\App\Http\Controllers\Api\Pos\PosDebtController::class, 'pay']);

        Route::post('members/find', [\App\Http\Controllers\Api\Admin\MemberController::class, 'findByPhone']);
        Route::post('members/send-registration-otp', [\App\Http\Controllers\Api\Admin\MemberController::class, 'sendRegistrationOtp']);
        Route::post('members', [\App\Http\Controllers\Api\Admin\MemberController::class, 'store']);
        Route::post('members/{member}/send-point-otp', [\App\Http\Controllers\Api\Admin\MemberController::class, 'sendPointOtp']);
        Route::post('members/{member}/verify-point-otp', [\App\Http\Controllers\Api\Admin\MemberController::class, 'verifyPointOtp']);


        // Product & Category
        Route::get('products/search', [\App\Http\Controllers\Api\Admin\ProductController::class, 'search']);

        // Categories untuk filter produk di kasir
        Route::get('categories', function (\Illuminate\Http\Request $request) {
            $user     = $request->user();
            $tenantId = $user->tenant_id;
            if (!$tenantId) {
                $emp = \App\Models\Employee::where('user_id', $user->id)->first();
                $tenantId = $emp?->tenant_id;
            }
            if (!$tenantId) return response()->json([]);
            $categories = \App\Models\Category::where('tenant_id', $tenantId)
                ->get(['id', 'name']);
            return response()->json($categories);
        });

        // Branches — diakses POS user untuk memilih outlet saat buka kasir
        Route::get('branches', function (\Illuminate\Http\Request $request) {
            $user = $request->user();
            // Fallback: cari tenant_id dari employee yang terhubung ke user ini
            $tenantId = $user->tenant_id;
            if (!$tenantId) {
                $employee = \App\Models\Employee::where('user_id', $user->id)->first();
                $tenantId = $employee?->tenant_id;
            }
            if (!$tenantId) {
                return response()->json([]);
            }
            $branches = \App\Models\Branch::where('tenant_id', $tenantId)
                ->where('is_active', true)
                ->get(['id', 'name', 'address', 'phone']);
            return response()->json($branches);
        });

        // Store settings — bisa diakses kasir untuk nama toko di struk
        Route::get('store-settings', [\App\Http\Controllers\Api\Admin\StoreSettingsController::class, 'show']);
        Route::get('member-point-config', [\App\Http\Controllers\Api\Admin\MemberController::class, 'pointConfig']);
    });
});

Route::fallback(function () {
    return response()->json([
        'status' => 'error',
        'message' => 'API Route not found.'
    ], 404);
});
