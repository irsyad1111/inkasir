<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Purchase Order Baru</title>
    <style>
        body {
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            background-color: #F3F4F6;
            margin: 0;
            padding: 0;
            -webkit-font-smoothing: antialiased;
        }
        .container {
            max-width: 620px;
            margin: 40px auto;
            background-color: #FFFFFF;
            border-radius: 16px;
            overflow: hidden;
            box-shadow: 0 10px 25px -5px rgba(0,0,0,0.12);
        }
        .header {
            background: linear-gradient(135deg, #f06209 0%, #c94e06 100%);
            padding: 36px 32px;
            text-align: center;
            color: #FFFFFF;
        }
        .header .icon {
            font-size: 48px;
            margin-bottom: 12px;
            display: block;
        }
        .header h1 {
            margin: 0;
            font-size: 22px;
            font-weight: 800;
            letter-spacing: -0.5px;
        }
        .header .po-number {
            margin: 8px 0 0 0;
            font-size: 14px;
            opacity: 0.9;
            font-weight: 600;
            background: rgba(255,255,255,0.2);
            display: inline-block;
            padding: 4px 14px;
            border-radius: 20px;
            letter-spacing: 0.5px;
        }
        .content {
            padding: 32px;
            color: #1F2937;
        }
        .greeting {
            font-size: 16px;
            line-height: 1.6;
            margin: 0 0 20px 0;
        }
        .info-card {
            background: #FFF7ED;
            border: 1px solid #FED7AA;
            border-radius: 12px;
            padding: 20px 24px;
            margin-bottom: 24px;
        }
        .info-card-title {
            font-size: 13px;
            font-weight: 800;
            color: #9a3412;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 14px;
        }
        .info-table {
            width: 100%;
            border-collapse: collapse;
        }
        .info-table tr td {
            padding: 9px 0;
            border-bottom: 1px solid #FED7AA;
            font-size: 14px;
        }
        .info-table tr:last-child td {
            border-bottom: none;
            padding-bottom: 0;
        }
        .info-table .label {
            color: #78350f;
            font-weight: 500;
            width: 45%;
        }
        .info-table .value {
            color: #1c1917;
            font-weight: 700;
            text-align: right;
        }
        .items-section {
            margin-bottom: 24px;
        }
        .items-title {
            font-size: 13px;
            font-weight: 800;
            color: #374151;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 12px;
        }
        .item-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 10px 14px;
            background: #F9FAFB;
            border-radius: 8px;
            margin-bottom: 6px;
            border: 1px solid #E5E7EB;
        }
        .item-name {
            font-size: 13px;
            font-weight: 700;
            color: #1F2937;
        }
        .item-qty {
            font-size: 12px;
            color: #6B7280;
            margin-top: 2px;
        }
        .item-price {
            font-size: 13px;
            font-weight: 800;
            color: #f06209;
            white-space: nowrap;
        }
        .total-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 14px;
            background: #FFF7ED;
            border-radius: 10px;
            border: 1px solid #FED7AA;
            margin-top: 8px;
        }
        .total-label {
            font-size: 14px;
            font-weight: 700;
            color: #9a3412;
        }
        .total-amount {
            font-size: 18px;
            font-weight: 900;
            color: #f06209;
        }
        .badge {
            display: inline-block;
            padding: 3px 10px;
            border-radius: 20px;
            font-size: 11px;
            font-weight: 800;
        }
        .badge-draft {
            background: #E5E7EB;
            color: #374151;
        }
        .btn {
            display: block;
            text-align: center;
            background-color: #f06209;
            color: #FFFFFF !important;
            text-decoration: none;
            padding: 14px 24px;
            border-radius: 10px;
            font-weight: 700;
            font-size: 15px;
            margin-top: 24px;
        }
        .footer {
            background-color: #F9FAFB;
            padding: 24px;
            text-align: center;
            font-size: 12px;
            color: #9CA3AF;
            border-top: 1px solid #E5E7EB;
            line-height: 1.8;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <span class="icon">📦</span>
            <h1>Purchase Order Baru Dibuat</h1>
            <p class="po-number">{{ $purchaseOrder->po_number }}</p>
        </div>

        <div class="content">
            <p class="greeting">Halo <strong>{{ $ownerName }}</strong>,</p>
            <p class="greeting" style="margin-top: -8px; font-size: 14px; color: #6B7280;">
                Purchase Order baru telah berhasil dibuat pada sistem POS Anda. Berikut adalah ringkasan detailnya:
            </p>

            {{-- Informasi PO --}}
            <div class="info-card">
                <div class="info-card-title">Informasi Purchase Order</div>
                <table class="info-table">
                    <tr>
                        <td class="label">Outlet Penerima</td>
                        <td class="value">{{ $purchaseOrder->branch->name ?? '-' }}</td>
                    </tr>
                    <tr>
                        <td class="label">Pemasok / Supplier</td>
                        <td class="value">{{ $purchaseOrder->supplier->name ?? 'Tidak Ditentukan' }}</td>
                    </tr>
                    <tr>
                        <td class="label">Tanggal Order</td>
                        <td class="value">{{ \Carbon\Carbon::parse($purchaseOrder->order_date)->translatedFormat('d F Y') }}</td>
                    </tr>
                    @if($purchaseOrder->expected_date)
                    <tr>
                        <td class="label">Estimasi Tiba</td>
                        <td class="value">{{ \Carbon\Carbon::parse($purchaseOrder->expected_date)->translatedFormat('d F Y') }}</td>
                    </tr>
                    @endif
                    <tr>
                        <td class="label">Dibuat Oleh</td>
                        <td class="value">{{ $purchaseOrder->user->name ?? '-' }}</td>
                    </tr>
                    <tr>
                        <td class="label">Status</td>
                        <td class="value"><span class="badge badge-draft">{{ strtoupper($purchaseOrder->status) }}</span></td>
                    </tr>
                    @if($purchaseOrder->notes)
                    <tr>
                        <td class="label">Catatan</td>
                        <td class="value">{{ $purchaseOrder->notes }}</td>
                    </tr>
                    @endif
                </table>
            </div>

            {{-- Daftar Barang --}}
            <div class="items-section">
                <div class="items-title">📋 Daftar Barang Dipesan ({{ $purchaseOrder->items->count() }} Item)</div>
                @foreach($purchaseOrder->items as $item)
                <div class="item-row">
                    <div>
                        <div class="item-name">{{ $item->product_name }}{{ $item->variant_label ? ' - '.$item->variant_label : '' }}</div>
                        <div class="item-qty">{{ (int)$item->quantity }} pcs &times; Rp {{ number_format($item->unit_price, 0, ',', '.') }}</div>
                    </div>
                    <div class="item-price">Rp {{ number_format($item->subtotal, 0, ',', '.') }}</div>
                </div>
                @endforeach

                <div class="total-row">
                    <span class="total-label">💰 Estimasi Total PO</span>
                    <span class="total-amount">Rp {{ number_format($purchaseOrder->total, 0, ',', '.') }}</span>
                </div>
            </div>

            <a href="{{ env('FRONTEND_URL', config('app.url')) }}" class="btn">Lihat Detail di Dashboard POS</a>
        </div>

        <div class="footer">
            &copy; {{ date('Y') }} {{ config('app.name') }}. Email ini dikirim otomatis oleh sistem notifikasi POS.<br>
            Jika Anda tidak membuat PO ini, segera hubungi administrator toko Anda.
        </div>
    </div>
</body>
</html>
