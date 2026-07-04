@extends('emails.layouts.base')

@section('title', '📦 Purchase Order Baru - ' . $purchaseOrder->po_number)

@section('content')
<style>
    .po-header {
        background: linear-gradient(135deg, #f06209 0%, #c94e06 100%);
        padding: 36px 32px 28px 32px;
        text-align: center;
        color: #FFFFFF;
    }
    .po-header .icon { font-size: 44px; display: block; margin-bottom: 10px; }
    .po-header h1 { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px; }
    .po-number-badge {
        display: inline-block;
        margin-top: 10px;
        background: rgba(255,255,255,0.2);
        color: #fff;
        font-size: 13px;
        font-weight: 700;
        padding: 4px 16px;
        border-radius: 20px;
        letter-spacing: 0.5px;
    }
    .po-content { padding: 28px 32px; color: #1F2937; }
    .greeting { font-size: 15px; line-height: 1.7; margin-bottom: 20px; }
    .info-card {
        background: #FFF7ED;
        border: 1px solid #FED7AA;
        border-radius: 12px;
        padding: 20px 22px;
        margin-bottom: 22px;
    }
    .card-title {
        font-size: 11px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.8px;
        color: #9a3412;
        margin-bottom: 14px;
    }
    .info-table { width: 100%; border-collapse: collapse; }
    .info-table tr td { padding: 9px 0; font-size: 13px; border-bottom: 1px solid rgba(0,0,0,0.06); }
    .info-table tr:last-child td { border-bottom: none; padding-bottom: 0; }
    .info-table .lbl { color: #78350f; font-weight: 500; width: 45%; }
    .info-table .val { color: #1c1917; font-weight: 700; text-align: right; }
    .items-title { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; color: #374151; margin-bottom: 10px; }
    .item-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 10px 12px;
        background: #F9FAFB;
        border: 1px solid #E5E7EB;
        border-radius: 8px;
        margin-bottom: 6px;
    }
    .item-name { font-size: 13px; font-weight: 700; color: #1F2937; }
    .item-qty { font-size: 11px; color: #6B7280; margin-top: 2px; }
    .item-price { font-size: 13px; font-weight: 800; color: #f06209; white-space: nowrap; }
    .total-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 14px 12px;
        background: #FFF7ED;
        border: 1px solid #FED7AA;
        border-radius: 10px;
        margin-top: 8px;
    }
    .total-lbl { font-size: 13px; font-weight: 700; color: #9a3412; }
    .total-amt { font-size: 18px; font-weight: 900; color: #f06209; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 800; background: #E5E7EB; color: #374151; }
    .cta-btn {
        display: block;
        text-align: center;
        background: linear-gradient(135deg, #f06209 0%, #c94e06 100%);
        color: #FFFFFF !important;
        text-decoration: none;
        padding: 14px 24px;
        border-radius: 10px;
        font-weight: 700;
        font-size: 15px;
        margin-top: 24px;
    }
</style>

<div class="po-header">
    <span class="icon">📦</span>
    <h1>Purchase Order Baru Dibuat</h1>
    <div class="po-number-badge">{{ $purchaseOrder->po_number }}</div>
</div>

<div class="po-content">
    <p class="greeting">Halo <strong>{{ $ownerName }}</strong>,<br>
    <span style="font-size:14px; color:#6B7280;">Purchase Order baru telah berhasil dibuat pada sistem POS Anda. Berikut adalah ringkasan detailnya:</span></p>

    <div class="info-card">
        <div class="card-title">📋 Informasi Purchase Order</div>
        <table class="info-table">
            <tr><td class="lbl">Outlet Penerima</td><td class="val">{{ $purchaseOrder->branch->name ?? '-' }}</td></tr>
            <tr><td class="lbl">Pemasok / Supplier</td><td class="val">{{ $purchaseOrder->supplier->name ?? 'Tidak Ditentukan' }}</td></tr>
            <tr><td class="lbl">Tanggal Order</td><td class="val">{{ \Carbon\Carbon::parse($purchaseOrder->order_date)->translatedFormat('d F Y') }}</td></tr>
            @if($purchaseOrder->expected_date)
            <tr><td class="lbl">Estimasi Tiba</td><td class="val">{{ \Carbon\Carbon::parse($purchaseOrder->expected_date)->translatedFormat('d F Y') }}</td></tr>
            @endif
            <tr><td class="lbl">Dibuat Oleh</td><td class="val">{{ $purchaseOrder->user->name ?? '-' }}</td></tr>
            <tr><td class="lbl">Status</td><td class="val"><span class="badge">{{ strtoupper($purchaseOrder->status) }}</span></td></tr>
            @if($purchaseOrder->notes)
            <tr><td class="lbl">Catatan</td><td class="val">{{ $purchaseOrder->notes }}</td></tr>
            @endif
        </table>
    </div>

    <div class="items-title">🛒 Daftar Barang ({{ $purchaseOrder->items->count() }} Item)</div>
    @foreach($purchaseOrder->items as $item)
    <div class="item-row">
        <div>
            <div class="item-name">{{ $item->product_name }}{{ $item->variant_label ? ' — '.$item->variant_label : '' }}</div>
            <div class="item-qty">{{ (int)$item->quantity }} pcs &times; Rp {{ number_format($item->unit_price, 0, ',', '.') }}</div>
        </div>
        <div class="item-price">Rp {{ number_format($item->subtotal, 0, ',', '.') }}</div>
    </div>
    @endforeach

    <div class="total-row">
        <span class="total-lbl">💰 Estimasi Total PO</span>
        <span class="total-amt">Rp {{ number_format($purchaseOrder->total, 0, ',', '.') }}</span>
    </div>

    <a href="{{ env('FRONTEND_URL', config('app.url')) }}" class="cta-btn">Lihat Detail di Dashboard POS</a>
</div>
@endsection
