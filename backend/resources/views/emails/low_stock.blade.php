@extends('emails.layouts.base')

@section('title', '🚨 Peringatan Stok Menipis - ' . $productName)

@section('content')
<style>
    .ls-header {
        background: linear-gradient(135deg, #EF4444 0%, #B91C1C 100%);
        padding: 36px 32px 28px 32px;
        text-align: center;
        color: #FFFFFF;
    }
    .ls-header .icon { font-size: 44px; display: block; margin-bottom: 10px; }
    .ls-header h1 { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px; }
    .ls-header p { margin: 8px 0 0; font-size: 14px; opacity: 0.85; }
    .ls-content { padding: 28px 32px; color: #1F2937; }
    .greeting { font-size: 15px; line-height: 1.7; margin-bottom: 20px; }
    .details-card {
        background: #FEF2F2;
        border: 1px solid #FEE2E2;
        border-radius: 12px;
        padding: 20px 22px;
        margin-bottom: 22px;
    }
    .card-title { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; color: #991B1B; margin-bottom: 14px; }
    .info-table { width: 100%; border-collapse: collapse; }
    .info-table tr td { padding: 9px 0; font-size: 13px; border-bottom: 1px solid #FCA5A5; }
    .info-table tr:last-child td { border-bottom: none; padding-bottom: 0; }
    .info-table .lbl { color: #4B5563; font-weight: 500; width: 45%; }
    .info-table .val { color: #991B1B; font-weight: 700; text-align: right; }
    .cta-btn {
        display: block; text-align: center;
        background: linear-gradient(135deg, #EF4444, #B91C1C);
        color: #FFFFFF !important; text-decoration: none;
        padding: 14px 24px; border-radius: 10px;
        font-weight: 700; font-size: 15px; margin-top: 20px;
    }
</style>

<div class="ls-header">
    <span class="icon">⚠️</span>
    <h1>Peringatan Stok Menipis</h1>
    <p>Sistem Pemantauan Inventori Otomatis</p>
</div>

<div class="ls-content">
    <p class="greeting">Halo Kak <strong>{{ $tenantName }}</strong>,<br>
    <span style="font-size:14px; color:#6B7280;">Salah satu produk Anda di outlet <strong>{{ $branchName }}</strong> telah mencapai batas minimum stok. Segera lakukan pengisian ulang agar transaksi tidak terganggu.</span></p>

    <div class="details-card">
        <div class="card-title">Detail Produk</div>
        <table class="info-table">
            <tr><td class="lbl">Nama Produk</td><td class="val">{{ $productName }}</td></tr>
            @if($sku)
            <tr><td class="lbl">SKU / Barcode</td><td class="val">{{ $sku }}</td></tr>
            @endif
            <tr><td class="lbl">Sisa Stok Saat Ini</td><td class="val" style="color:#DC2626; font-size:16px;">{{ $currentStock }} Unit</td></tr>
            <tr><td class="lbl">Batas Minimum</td><td class="val">{{ $threshold }} Unit</td></tr>
        </table>
    </div>

    <p style="font-size:14px; color:#4B5563; line-height:1.6;">Anda dapat membuat Purchase Order (PO) langsung ke supplier terdaftar melalui Dashboard POS Anda.</p>

    <a href="{{ $loginUrl }}" class="cta-btn">Masuk ke Dashboard POS</a>
</div>
@endsection
