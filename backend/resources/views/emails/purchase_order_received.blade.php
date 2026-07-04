<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Barang Diterima</title>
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
            padding: 36px 32px;
            text-align: center;
            color: #FFFFFF;
        }
        .header-full {
            background: linear-gradient(135deg, #10B981 0%, #059669 100%);
        }
        .header-partial {
            background: linear-gradient(135deg, #F59E0B 0%, #D97706 100%);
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
        .status-banner {
            padding: 14px 32px;
            font-size: 13px;
            font-weight: 700;
            text-align: center;
        }
        .status-banner-full {
            background-color: #ECFDF5;
            color: #065F46;
            border-bottom: 1px solid #A7F3D0;
        }
        .status-banner-partial {
            background-color: #FFFBEB;
            color: #78350F;
            border-bottom: 1px solid #FDE68A;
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
            border-radius: 12px;
            padding: 20px 24px;
            margin-bottom: 24px;
        }
        .info-card-green {
            background: #ECFDF5;
            border: 1px solid #A7F3D0;
        }
        .info-card-yellow {
            background: #FFFBEB;
            border: 1px solid #FDE68A;
        }
        .info-card-title {
            font-size: 13px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 14px;
        }
        .info-card-title-green { color: #065F46; }
        .info-card-title-yellow { color: #78350F; }
        .info-table {
            width: 100%;
            border-collapse: collapse;
        }
        .info-table tr td {
            padding: 9px 0;
            font-size: 14px;
        }
        .info-table tr td {
            border-bottom: 1px solid rgba(0,0,0,0.06);
        }
        .info-table tr:last-child td {
            border-bottom: none;
            padding-bottom: 0;
        }
        .info-table .label {
            font-weight: 500;
            color: #4B5563;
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
            padding: 12px 14px;
            background: #F9FAFB;
            border-radius: 8px;
            margin-bottom: 6px;
            border: 1px solid #E5E7EB;
        }
        .item-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 8px;
        }
        .item-name {
            font-size: 13px;
            font-weight: 700;
            color: #1F2937;
        }
        .item-badge {
            display: inline-block;
            padding: 2px 8px;
            border-radius: 12px;
            font-size: 10px;
            font-weight: 800;
        }
        .item-badge-full {
            background: #DCFCE7;
            color: #166534;
        }
        .item-badge-partial {
            background: #FEF3C7;
            color: #92400E;
        }
        .item-qty-row {
            display: flex;
            gap: 16px;
            font-size: 12px;
        }
        .item-qty-box {
            flex: 1;
        }
        .item-qty-label {
            color: #9CA3AF;
            font-weight: 600;
            font-size: 10px;
            text-transform: uppercase;
        }
        .item-qty-value {
            font-size: 14px;
            font-weight: 800;
            color: #1F2937;
        }
        .item-qty-value-green { color: #10B981; }
        .summary-card {
            background: #F9FAFB;
            border: 1px solid #E5E7EB;
            border-radius: 12px;
            padding: 16px 20px;
            margin-top: 8px;
        }
        .summary-row {
            display: flex;
            justify-content: space-between;
            padding: 6px 0;
            font-size: 13px;
        }
        .summary-label { color: #6B7280; font-weight: 500; }
        .summary-value { font-weight: 700; color: #1F2937; }
        .btn {
            display: block;
            text-align: center;
            color: #FFFFFF !important;
            text-decoration: none;
            padding: 14px 24px;
            border-radius: 10px;
            font-weight: 700;
            font-size: 15px;
            margin-top: 24px;
        }
        .btn-green { background-color: #10B981; }
        .btn-yellow { background-color: #F59E0B; }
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
        @if($fullyReceived)
        <div class="header header-full">
            <span class="icon">✅</span>
            <h1>Barang Diterima Lengkap!</h1>
            <p class="po-number">{{ $purchaseOrder->po_number }}</p>
        </div>
        <div class="status-banner status-banner-full">
            ✔️ Semua barang dalam PO ini telah diterima dengan lengkap. Stok outlet telah diperbarui secara otomatis.
        </div>
        @else
        <div class="header header-partial">
            <span class="icon">📬</span>
            <h1>Barang Diterima Sebagian</h1>
            <p class="po-number">{{ $purchaseOrder->po_number }}</p>
        </div>
        <div class="status-banner status-banner-partial">
            ⚠️ Beberapa barang diterima. Silakan pastikan sisa barang yang belum tiba dari pemasok Anda.
        </div>
        @endif

        <div class="content">
            <p class="greeting">Halo <strong>{{ $ownerName }}</strong>,</p>
            <p class="greeting" style="margin-top: -8px; font-size: 14px; color: #6B7280;">
                Tim Anda telah mencatat penerimaan barang untuk Purchase Order di bawah. Stok outlet telah diperbarui secara otomatis oleh sistem.
            </p>

            {{-- Info PO --}}
            <div class="info-card {{ $fullyReceived ? 'info-card-green' : 'info-card-yellow' }}">
                <div class="info-card-title {{ $fullyReceived ? 'info-card-title-green' : 'info-card-title-yellow' }}">
                    Informasi Penerimaan Barang
                </div>
                <table class="info-table">
                    <tr>
                        <td class="label">Nomor PO</td>
                        <td class="value">{{ $purchaseOrder->po_number }}</td>
                    </tr>
                    <tr>
                        <td class="label">Outlet Penerima</td>
                        <td class="value">{{ $purchaseOrder->branch->name ?? '-' }}</td>
                    </tr>
                    <tr>
                        <td class="label">Pemasok / Supplier</td>
                        <td class="value">{{ $purchaseOrder->supplier->name ?? 'Tidak Ditentukan' }}</td>
                    </tr>
                    <tr>
                        <td class="label">Diterima Oleh</td>
                        <td class="value">{{ $receivedBy }}</td>
                    </tr>
                    <tr>
                        <td class="label">Tanggal Penerimaan</td>
                        <td class="value">{{ \Carbon\Carbon::parse($purchaseOrder->received_date)->translatedFormat('d F Y') }}</td>
                    </tr>
                    <tr>
                        <td class="label">Status PO</td>
                        <td class="value">{{ $fullyReceived ? '✅ Selesai (Lengkap)' : '⚠️ Sebagian Diterima' }}</td>
                    </tr>
                </table>
            </div>

            {{-- Rincian Item --}}
            <div class="items-section">
                <div class="items-title">📋 Rincian Barang Diterima</div>
                @foreach($purchaseOrder->items as $item)
                @php
                    $isItemFull = (float)$item->received_quantity >= (float)$item->quantity;
                @endphp
                <div class="item-row">
                    <div class="item-header">
                        <div class="item-name">
                            {{ $item->product_name }}{{ $item->variant_label ? ' — '.$item->variant_label : '' }}
                        </div>
                        <span class="item-badge {{ $isItemFull ? 'item-badge-full' : 'item-badge-partial' }}">
                            {{ $isItemFull ? 'LENGKAP' : 'KURANG' }}
                        </span>
                    </div>
                    <div class="item-qty-row">
                        <div class="item-qty-box">
                            <div class="item-qty-label">Dipesan</div>
                            <div class="item-qty-value">{{ (int)$item->quantity }} pcs</div>
                        </div>
                        <div class="item-qty-box">
                            <div class="item-qty-label">Diterima</div>
                            <div class="item-qty-value {{ $isItemFull ? 'item-qty-value-green' : '' }}">
                                {{ (int)$item->received_quantity }} pcs
                            </div>
                        </div>
                        <div class="item-qty-box">
                            <div class="item-qty-label">Harga / Unit</div>
                            <div class="item-qty-value">Rp {{ number_format($item->unit_price, 0, ',', '.') }}</div>
                        </div>
                    </div>
                </div>
                @endforeach

                <div class="summary-card">
                    <div class="summary-row">
                        <span class="summary-label">Total Item Dipesan</span>
                        <span class="summary-value">{{ $purchaseOrder->items->sum('quantity') }} pcs</span>
                    </div>
                    <div class="summary-row">
                        <span class="summary-label">Total Item Diterima</span>
                        <span class="summary-value" style="{{ $fullyReceived ? 'color:#10B981' : 'color:#F59E0B' }}">
                            {{ $purchaseOrder->items->sum('received_quantity') }} pcs
                        </span>
                    </div>
                    <div class="summary-row" style="border-top: 1px solid #E5E7EB; margin-top: 6px; padding-top: 12px;">
                        <span class="summary-label" style="font-weight:700; color:#374151;">Nilai Total PO</span>
                        <span class="summary-value" style="font-size:16px; color:#f06209;">
                            Rp {{ number_format($purchaseOrder->total, 0, ',', '.') }}
                        </span>
                    </div>
                </div>
            </div>

            <a href="{{ env('FRONTEND_URL', config('app.url')) }}" class="btn {{ $fullyReceived ? 'btn-green' : 'btn-yellow' }}">
                Lihat Detail di Dashboard POS
            </a>
        </div>

        <div class="footer">
            &copy; {{ date('Y') }} {{ config('app.name') }}. Email ini dikirim otomatis oleh sistem notifikasi POS.<br>
            Stok outlet telah diperbarui sesuai dengan barang yang diterima.
        </div>
    </div>
</body>
</html>
