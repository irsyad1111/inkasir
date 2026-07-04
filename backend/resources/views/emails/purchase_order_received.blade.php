@extends('emails.layouts.base')

@section('title', ($fullyReceived ? '✅ Barang Diterima Lengkap' : '📬 Barang Diterima Sebagian') . ' - ' . $purchaseOrder->po_number)

@section('content')
<style>
    .recv-header { padding: 36px 32px 28px 32px; text-align: center; color: #FFFFFF; }
    .recv-header-full { background: linear-gradient(135deg, #10B981 0%, #059669 100%); }
    .recv-header-partial { background: linear-gradient(135deg, #F59E0B 0%, #D97706 100%); }
    .recv-header .icon { font-size: 44px; display: block; margin-bottom: 10px; }
    .recv-header h1 { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px; }
    .po-number-badge {
        display: inline-block; margin-top: 10px;
        background: rgba(255,255,255,0.2); color: #fff;
        font-size: 13px; font-weight: 700; padding: 4px 16px; border-radius: 20px; letter-spacing: 0.5px;
    }
    .status-banner { padding: 12px 28px; font-size: 13px; font-weight: 700; text-align: center; }
    .status-banner-full { background: #ECFDF5; color: #065F46; border-bottom: 1px solid #A7F3D0; }
    .status-banner-partial { background: #FFFBEB; color: #78350F; border-bottom: 1px solid #FDE68A; }
    .recv-content { padding: 28px 32px; color: #1F2937; }
    .greeting { font-size: 15px; line-height: 1.7; margin-bottom: 20px; }
    .info-card { border-radius: 12px; padding: 20px 22px; margin-bottom: 22px; }
    .info-card-green { background: #ECFDF5; border: 1px solid #A7F3D0; }
    .info-card-yellow { background: #FFFBEB; border: 1px solid #FDE68A; }
    .card-title { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 14px; }
    .card-title-green { color: #065F46; }
    .card-title-yellow { color: #78350F; }
    .info-table { width: 100%; border-collapse: collapse; }
    .info-table tr td { padding: 9px 0; font-size: 13px; border-bottom: 1px solid rgba(0,0,0,0.06); }
    .info-table tr:last-child td { border-bottom: none; padding-bottom: 0; }
    .info-table .lbl { color: #4B5563; font-weight: 500; width: 45%; }
    .info-table .val { color: #1c1917; font-weight: 700; text-align: right; }
    .items-title { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; color: #374151; margin-bottom: 10px; }
    .item-row { padding: 12px 14px; background: #F9FAFB; border-radius: 8px; margin-bottom: 6px; border: 1px solid #E5E7EB; }
    .item-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; }
    .item-name { font-size: 13px; font-weight: 700; color: #1F2937; }
    .item-badge { display: inline-block; padding: 2px 8px; border-radius: 12px; font-size: 10px; font-weight: 800; }
    .item-badge-full { background: #DCFCE7; color: #166534; }
    .item-badge-partial { background: #FEF3C7; color: #92400E; }
    .item-qty-row { display: flex; gap: 14px; font-size: 12px; }
    .item-qty-box { flex: 1; }
    .qty-label { color: #9CA3AF; font-weight: 600; font-size: 10px; text-transform: uppercase; }
    .qty-value { font-size: 14px; font-weight: 800; color: #1F2937; }
    .qty-value-green { color: #10B981; }
    .summary-card { background: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 10px; padding: 14px 18px; margin-top: 8px; }
    .summary-row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 13px; }
    .summary-lbl { color: #6B7280; font-weight: 500; }
    .summary-val { font-weight: 700; color: #1F2937; }
    .cta-btn {
        display: block; text-align: center; color: #FFFFFF !important; text-decoration: none;
        padding: 14px 24px; border-radius: 10px; font-weight: 700; font-size: 15px; margin-top: 24px;
    }
    .cta-btn-green { background: linear-gradient(135deg, #10B981, #059669); }
    .cta-btn-yellow { background: linear-gradient(135deg, #F59E0B, #D97706); }
</style>

<div class="recv-header {{ $fullyReceived ? 'recv-header-full' : 'recv-header-partial' }}">
    <span class="icon">{{ $fullyReceived ? '✅' : '📬' }}</span>
    <h1>{{ $fullyReceived ? 'Barang Diterima Lengkap!' : 'Barang Diterima Sebagian' }}</h1>
    <div class="po-number-badge">{{ $purchaseOrder->po_number }}</div>
</div>

<div class="status-banner {{ $fullyReceived ? 'status-banner-full' : 'status-banner-partial' }}">
    @if($fullyReceived)
        ✔️ Semua barang dalam PO ini telah diterima. Stok outlet diperbarui otomatis.
    @else
        ⚠️ Sebagian barang diterima. Pastikan sisa barang dari pemasok Anda.
    @endif
</div>

<div class="recv-content">
    <p class="greeting">Halo <strong>{{ $ownerName }}</strong>,<br>
    <span style="font-size:14px; color:#6B7280;">Tim Anda telah mencatat penerimaan barang untuk Purchase Order berikut. Stok outlet diperbarui otomatis.</span></p>

    <div class="info-card {{ $fullyReceived ? 'info-card-green' : 'info-card-yellow' }}">
        <div class="card-title {{ $fullyReceived ? 'card-title-green' : 'card-title-yellow' }}">📦 Informasi Penerimaan Barang</div>
        <table class="info-table">
            <tr><td class="lbl">Nomor PO</td><td class="val">{{ $purchaseOrder->po_number }}</td></tr>
            <tr><td class="lbl">Outlet Penerima</td><td class="val">{{ $purchaseOrder->branch->name ?? '-' }}</td></tr>
            <tr><td class="lbl">Pemasok / Supplier</td><td class="val">{{ $purchaseOrder->supplier->name ?? 'Tidak Ditentukan' }}</td></tr>
            <tr><td class="lbl">Diterima Oleh</td><td class="val">{{ $receivedBy }}</td></tr>
            <tr><td class="lbl">Tanggal Penerimaan</td><td class="val">{{ \Carbon\Carbon::parse($purchaseOrder->received_date)->translatedFormat('d F Y') }}</td></tr>
            <tr><td class="lbl">Status PO</td><td class="val">{{ $fullyReceived ? '✅ Selesai (Lengkap)' : '⚠️ Sebagian Diterima' }}</td></tr>
        </table>
    </div>

    <div class="items-title">📋 Rincian Barang Diterima</div>
    @foreach($purchaseOrder->items as $item)
    @php $isItemFull = (float)$item->received_quantity >= (float)$item->quantity; @endphp
    <div class="item-row">
        <div class="item-header">
            <div class="item-name">{{ $item->product_name }}{{ $item->variant_label ? ' — '.$item->variant_label : '' }}</div>
            <span class="item-badge {{ $isItemFull ? 'item-badge-full' : 'item-badge-partial' }}">{{ $isItemFull ? 'LENGKAP' : 'KURANG' }}</span>
        </div>
        <div class="item-qty-row">
            <div class="item-qty-box">
                <div class="qty-label">Dipesan</div>
                <div class="qty-value">{{ (int)$item->quantity }} pcs</div>
            </div>
            <div class="item-qty-box">
                <div class="qty-label">Diterima</div>
                <div class="qty-value {{ $isItemFull ? 'qty-value-green' : '' }}">{{ (int)$item->received_quantity }} pcs</div>
            </div>
            <div class="item-qty-box">
                <div class="qty-label">Harga/Unit</div>
                <div class="qty-value">Rp {{ number_format($item->unit_price, 0, ',', '.') }}</div>
            </div>
        </div>
    </div>
    @endforeach

    <div class="summary-card">
        <div class="summary-row">
            <span class="summary-lbl">Total Item Dipesan</span>
            <span class="summary-val">{{ $purchaseOrder->items->sum('quantity') }} pcs</span>
        </div>
        <div class="summary-row">
            <span class="summary-lbl">Total Item Diterima</span>
            <span class="summary-val" style="{{ $fullyReceived ? 'color:#10B981' : 'color:#F59E0B' }}">{{ $purchaseOrder->items->sum('received_quantity') }} pcs</span>
        </div>
        <div class="summary-row" style="border-top:1px solid #E5E7EB; margin-top:6px; padding-top:12px;">
            <span class="summary-lbl" style="font-weight:700; color:#374151;">Nilai Total PO</span>
            <span class="summary-val" style="font-size:16px; color:#f06209;">Rp {{ number_format($purchaseOrder->total, 0, ',', '.') }}</span>
        </div>
    </div>

    <a href="{{ env('FRONTEND_URL', config('app.url')) }}" class="cta-btn {{ $fullyReceived ? 'cta-btn-green' : 'cta-btn-yellow' }}">
        Lihat Detail di Dashboard POS
    </a>
</div>
@endsection
