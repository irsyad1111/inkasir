@extends('emails.layouts.base')

@section('title', 'Kode OTP ' . $appName)

@section('content')
<style>
    .otp-header {
        background: linear-gradient(135deg, #00c6a2 0%, #0096ff 100%);
        padding: 36px 32px 28px 32px;
        text-align: center;
        color: #FFFFFF;
    }
    .otp-header .icon { font-size: 44px; display: block; margin-bottom: 10px; }
    .otp-header h1 { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px; }
    .otp-header p { margin: 8px 0 0; font-size: 14px; opacity: 0.85; }
    .otp-content { padding: 32px; color: #1F2937; }
    .otp-body p { font-size: 15px; line-height: 1.7; color: #475569; margin-bottom: 16px; }
    .otp-box {
        background: #F8FAFC;
        border: 2px dashed #00c6a2;
        border-radius: 14px;
        padding: 28px;
        text-align: center;
        margin: 28px 0;
    }
    .otp-code {
        font-size: 54px;
        font-weight: 900;
        letter-spacing: 14px;
        color: #0f172a;
        font-family: 'Courier New', monospace;
    }
    .otp-expiry { font-size: 13px; color: #94a3b8; margin-top: 10px; }
    .otp-warning {
        background: #fff7ed;
        border-left: 4px solid #fb923c;
        border-radius: 8px;
        padding: 14px 18px;
        font-size: 13px;
        color: #9a3412;
        margin-top: 20px;
    }
</style>

<div class="otp-header">
    <span class="icon">🔐</span>
    <h1>Verifikasi Akun Anda</h1>
    <p>Kode OTP untuk {{ $appName }}</p>
</div>

<div class="otp-content">
    <div class="otp-body">
        <p>Halo! Anda baru saja mendaftar di <strong>{{ $appName }}</strong>. Gunakan kode OTP di bawah ini untuk memverifikasi akun Anda.</p>
    </div>

    <div class="otp-box">
        <div class="otp-code">{{ $otp }}</div>
        <div class="otp-expiry">⏱️ Kode berlaku selama <strong>{{ $expiryMinutes }} menit</strong></div>
    </div>

    <div class="otp-body">
        <p>Masukkan kode ini di halaman pendaftaran. Jangan berikan kode ini kepada siapapun, termasuk tim support kami.</p>
    </div>

    <div class="otp-warning">
        ⚠️ Jika Anda tidak mendaftar di {{ $appName }}, abaikan email ini. Tidak ada tindakan lebih lanjut yang diperlukan.
    </div>
</div>
@endsection
