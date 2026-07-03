<?php

namespace App\Services;

use App\Models\PpobProduct;
use App\Models\PpobTransaction;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class DigiflazzService
{
    protected string $username;
    protected string $apiKey;
    protected string $baseUrl;

    public function __construct()
    {
        $this->username = config('digiflazz.username');
        $this->apiKey   = config('digiflazz.api_key');
        $this->baseUrl  = config('digiflazz.base_url');
    }

    protected function sign(string $type): string
    {
        return md5($this->username . $this->apiKey . $type);
    }

    /**
     * Cek saldo Digiflazz
     */
    public function checkBalance(): array
    {
        if (empty($this->username) || empty($this->apiKey) || Str::contains($this->baseUrl, 'example.com')) {
            return [
                'error' => 'Kredensial Digiflazz belum diatur di file .env'
            ];
        }

        return $this->post('cek-saldo', [
            'commands' => 'deposit',
            'username' => $this->username,
            'sign'     => $this->sign('depo'),
        ]);
    }

    /**
     * Ambil daftar produk dari Digiflazz
     */
    public function getPriceList(string $type = 'prepaid'): array
    {
        return $this->post('price-list', [
            'commands' => 'pricelist',
            'username' => $this->username,
            'sign'     => $this->sign('pricelist'),
            'type'     => $type,
        ]);
    }

    /**
     * Sync produk PPOB dari Digiflazz ke database
     */
    public function syncProducts(): array
    {
        if (empty($this->username) || empty($this->apiKey) || Str::contains($this->baseUrl, 'example.com')) {
            return [
                'synced' => 0,
                'failed' => 1,
                'errors' => ['Kredensial Digiflazz belum diatur di file .env']
            ];
        }

        $results = ['synced' => 0, 'failed' => 0, 'errors' => []];
        $syncedSkuCodes = [];

        foreach (['prepaid', 'pasca'] as $type) {
            $response = $this->getPriceList($type);
            if (!isset($response['data']) || !is_array($response['data'])) continue;

            if (isset($response['data']['rc'])) {
                $results['failed']++;
                $results['errors'][] = "Digiflazz API (rc " . $response['data']['rc'] . "): " . ($response['data']['message'] ?? 'Error');
                continue;
            }

            foreach ($response['data'] as $item) {
                try {
                    $catId = $this->mapCategory($item['category'] ?? '', $item['brand'] ?? '', $item['type'] ?? '');
                    $skuCode = $item['buyer_sku_code'];

                    PpobProduct::updateOrCreate(
                        ['product_code' => $skuCode],
                        [
                            'category_id' => $catId,
                            'name'        => $item['product_name'],
                            'brand'       => $item['brand'],
                            'type'        => $item['type'],
                            'seller_name' => $item['seller_name'] ?? null,
                            'base_price'  => (float) $item['price'],
                            'admin_fee'   => (float) ($item['admin'] ?? 0),
                            'is_active'   => $item['buyer_product_status'] && $item['seller_product_status'],
                            'synced_at'   => now(),
                            'raw_data'    => $item,
                        ]
                    );
                    $results['synced']++;
                    $syncedSkuCodes[] = $skuCode;
                } catch (\Exception $e) {
                    $results['failed']++;
                    $results['errors'][] = $item['buyer_sku_code'] . ': ' . $e->getMessage();
                    Log::error('PPOB sync error', ['sku' => $item['buyer_sku_code'], 'error' => $e->getMessage()]);
                }
            }
        }

        // Hapus atau nonaktifkan produk lokal yang sudah tidak ada di Digiflazz
        if (!empty($syncedSkuCodes)) {
            $obsoleteProducts = PpobProduct::whereNotIn('product_code', $syncedSkuCodes)->get();
            $deletedCount = 0;
            $deactivatedCount = 0;

            foreach ($obsoleteProducts as $product) {
                $hasTransactions = \DB::table('ppob_transactions')->where('ppob_product_id', $product->id)->exists();
                if ($hasTransactions) {
                    if ($product->is_active) {
                        $product->update(['is_active' => false]);
                        $deactivatedCount++;
                    }
                } else {
                    $product->delete();
                    $deletedCount++;
                }
            }
            $results['deleted'] = $deletedCount;
            $results['deactivated'] = $deactivatedCount;
        }

        return $results;
    }

    protected function mapCategory(string $category, string $brand, string $type = ''): int
    {
        $category = strtolower($category);
        $brand    = strtolower($brand);
        $type     = strtolower($type);

        $catName = 'Lain-lain';
        $icon = 'appstore';
        $color = '#8c8c8c';

        if (Str::contains($category, 'pulsa')) {
            $catName = 'Pulsa';
            $icon = 'phone';
            $color = '#1890ff';
        } elseif (Str::contains($category, 'data') || Str::contains($category, 'internet') || Str::contains($type, 'data') || Str::contains($type, 'internet')) {
            $catName = 'Paket Data';
            $icon = 'wifi';
            $color = '#52c41a';
        } elseif (Str::contains($category, 'pln') || Str::contains($brand, 'pln') || Str::contains($category, 'token')) {
            $catName = 'Token PLN';
            $icon = 'thunderbolt';
            $color = '#f5222d';
        } elseif (Str::contains($category, 'money') || Str::contains($category, 'wallet') || in_array($brand, ['gopay', 'ovo', 'dana', 'linkaja', 'shopeepay'])) {
            $catName = 'E-Money';
            $icon = 'wallet';
            $color = '#faad14';
        } elseif (Str::contains($category, 'game') || Str::contains($category, 'voucher')) {
            $catName = 'E-Money';
            $icon = 'wallet';
            $color = '#faad14';
        }

        $category = \App\Models\PpobCategory::firstOrCreate(
            ['slug' => Str::slug($catName)],
            [
                'name'       => $catName,
                'icon'       => $icon,
                'color'      => $color,
                'sort_order' => 10,
            ]
        );

        return $category->id;
    }

    /**
     * Transaksi prepaid (pulsa, paket data, token PLN, dll)
     */
    public function topup(string $skuCode, string $customerNo, string $refId): array
    {
        return $this->post('transaction', [
            'commands'      => 'top-up',
            'username'      => $this->username,
            'buyer_sku_code'=> $skuCode,
            'customer_no'   => $customerNo,
            'ref_id'        => $refId,
            'sign'          => $this->sign($refId),
            'testing'       => config('digiflazz.mode') === 'development',
        ]);
    }

    /**
     * Inquiry tagihan pasca bayar (BPJS, PLN Pascabayar, dll)
     */
    public function inquiry(string $skuCode, string $customerNo, string $refId): array
    {
        return $this->post('transaction', [
            'commands'       => 'inquiry-pasca',
            'username'       => $this->username,
            'buyer_sku_code' => $skuCode,
            'customer_no'    => $customerNo,
            'ref_id'         => $refId,
            'sign'           => $this->sign($refId),
        ]);
    }

    /**
     * Bayar tagihan pasca bayar
     */
    public function payBill(string $skuCode, string $customerNo, string $refId): array
    {
        return $this->post('transaction', [
            'commands'       => 'pay-pasca',
            'username'       => $this->username,
            'buyer_sku_code' => $skuCode,
            'customer_no'    => $customerNo,
            'ref_id'         => $refId,
            'sign'           => $this->sign($refId),
        ]);
    }

    /**
     * Cek status transaksi
     */
    public function checkTransaction(string $refId): array
    {
        return $this->post('transaction', [
            'commands' => 'check-status',
            'username' => $this->username,
            'ref_id'   => $refId,
            'sign'     => $this->sign($refId),
        ]);
    }

    public function handleCallback(array $data): bool
    {
        $refId = $data['data']['ref_id'] ?? null;
        if (!$refId) return false;

        $ppobTrx = PpobTransaction::where('ref_id', $refId)->first();
        if (!$ppobTrx) return false;

        $status = $this->mapStatus($data['data']['status'] ?? '');
        $oldStatus = $ppobTrx->status;

        $ppobTrx->update([
            'status'        => $status,
            'serial_number' => $data['data']['sn'] ?? null,
            'message'       => $data['data']['message'] ?? null,
            'response_data' => $data['data'],
            'processed_at'  => now(),
        ]);

        // Refund saldo jika transaksi gagal dan status sebelumnya belum gagal / refund
        if ($status === 'failed' && $oldStatus !== 'failed' && $oldStatus !== 'refunded') {
            $tenant = $ppobTrx->tenant;
            if ($tenant) {
                $baseTotal = $ppobTrx->base_price + $ppobTrx->admin_fee;
                $balanceBefore = $tenant->ppob_balance;
                $tenant->increment('ppob_balance', $baseTotal);
                $balanceAfter = $tenant->fresh()->ppob_balance;

                \App\Models\TenantPpobMutation::create([
                    'tenant_id'      => $tenant->id,
                    'type'           => 'refund',
                    'amount'         => $baseTotal,
                    'balance_before' => $balanceBefore,
                    'balance_after'  => $balanceAfter,
                    'description'    => 'Refund Transaksi Gagal (Digiflazz): ' . ($ppobTrx->ppobProduct?->name ?? 'Produk PPOB') . ' (' . $ppobTrx->customer_no . ')',
                    'reference_id'   => $ppobTrx->transaction_id,
                    'reference_type' => \App\Models\Transaction::class,
                ]);

                if ($ppobTrx->transaction) {
                    $ppobTrx->transaction->update(['status' => 'voided']);
                }
            }
        }

        return true;
    }

    protected function mapStatus(string $status): string
    {
        return match(strtolower($status)) {
            'sukses' => 'success',
            'gagal'  => 'failed',
            'pending'=> 'pending',
            default  => 'processing',
        };
    }

    protected function post(string $endpoint, array $data): array
    {
        try {
            $response = Http::post("{$this->baseUrl}/{$endpoint}", $data);
            return $response->json() ?? [];
        } catch (\Exception $e) {
            Log::error('Digiflazz API error', ['endpoint' => $endpoint, 'error' => $e->getMessage()]);
            return ['error' => $e->getMessage()];
        }
    }
}
