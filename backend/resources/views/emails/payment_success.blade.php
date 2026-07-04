@extends('emails.layouts.base')

@section('title', '🎉 Pembayaran Sukses & Akun Aktif - ' . $appName)

@section('content')
<style>
    .ps-header {
        background: linear-gradient(135deg, #FF4F18 0%, #FF8A5B 100%);
        padding: 36px 32px 28px 32px;
        text-align: center;
        color: #FFFFFF;
    }
    .ps-header .icon { font-size: 44px; display: block; margin-bottom: 10px; }
    .ps-header h1 { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px; }
    .ps-header p { margin: 8px 0 0; font-size: 14px; opacity: 0.85; }
    .ps-content { padding: 28px 32px; color: #1F2937; }
    .greeting { font-size: 15px; line-height: 1.7; margin-bottom: 20px; color: #475569; }
    .details-card {
        background: #F8FAFC;
        border: 1px solid #E2E8F0;
        border-radius: 12px;
        padding: 20px 22px;
        margin: 22px 0;
    }
    .details-title { font-size: 14px; font-weight: 700; color: #0f172a; margin-bottom: 14px; padding-bottom: 10px; border-bottom: 1px solid #E2E8F0; }
    .detail-row { display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 13px; }
    .detail-label { color: #64748b; }
    .detail-value { color: #0f172a; font-weight: 600; }
    .cta-btn {
        display: block; text-align: center;
        background: linear-gradient(135deg, #FF4F18, #FF8A5B);
        color: #FFFFFF !important; text-decoration: none;
        padding: 14px 24px; border-radius: 10px;
        font-weight: 700; font-size: 15px; margin-top: 20px;
        box-shadow: 0 4px 14px rgba(255, 79, 24, 0.3);
    }
</style>

<div class="ps-header">
    <span class="icon">🎉</span>
    <h1>Pembayaran Sukses!</h1>
    <p>Konfirmasi Aktivasi Akun</p>
</div>

<div class="ps-content">
    <p class="greeting">Halo <strong>{{ $subscription->tenant->name }}</strong>,</p>
    <p class="greeting" style="margin-top:-10px;">Terima kasih! Pembayaran langganan toko Anda telah disetujui dan diverifikasi. Lisensi toko Anda kini telah <strong>aktif sepenuhnya</strong>.</p>

    <div class="details-card">
        <div class="details-title">🧾 Ringkasan Berlangganan</div>
        <div class="detail-row">
            <span class="detail-label">Nama Toko</span>
            <span class="detail-value">{{ $subscription->tenant->name }}</span>
        </div>
        <div class="detail-row">
            <span class="detail-label">Paket Langganan</span>
            <span class="detail-value">{{ $subscription->plan->name }}</span>
        </div>
        <div class="detail-row">
            <span class="detail-label">Siklus Tagihan</span>
            <span class="detail-value">{{ $subscription->billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan' }}</span>
        </div>
        <div class="detail-row">
            <span class="detail-label">Metode Pembayaran</span>
            <span class="detail-value">Manual / Superadmin ACC</span>
        </div>
        <div class="detail-row">
            <span class="detail-label">Jumlah Pembayaran</span>
            <span class="detail-value">Rp {{ number_format($subscription->final_amount, 0, ',', '.') }}</span>
        </div>
        <div class="detail-row" style="margin-top:10px; border-top:1px dashed #CBD5E1; padding-top:12px;">
            <span class="detail-label">Berlaku Hingga</span>
            <span class="detail-value" style="color:#ef4444;">{{ \Carbon\Carbon::parse($subscription->end_date)->format('d F Y') }}</span>
        </div>
    </div>

    <p class="greeting">Silakan masuk ke aplikasi untuk mulai menikmati seluruh fitur langganan premium Anda.</p>

    <a href="{{ env('FRONTEND_URL', config('app.url')) }}" target="_blank" class="cta-btn">Masuk ke Dashboard</a>
</div>
@endsection
