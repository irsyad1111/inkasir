@extends('emails.layouts.base')
@section('title', 'Kode OTP ' . $appName)
@section('content')

{{-- Header --}}
<tr>
  <td style="background:linear-gradient(135deg,#00c6a2 0%,#0096ff 100%); padding:36px 32px 28px; text-align:center;">
    <div style="font-size:44px; margin-bottom:10px;">🔐</div>
    <h1 style="margin:0; font-size:22px; font-weight:800; color:#FFFFFF; letter-spacing:-0.5px; font-family:'Inter',-apple-system,sans-serif;">Verifikasi Akun Anda</h1>
    <p style="margin:8px 0 0; font-size:14px; color:rgba(255,255,255,0.85);">Kode OTP untuk {{ $appName }}</p>
  </td>
</tr>

{{-- Body --}}
<tr>
  <td style="padding:32px; background-color:#FFFFFF; font-family:'Inter',-apple-system,sans-serif;">

    <p style="margin:0 0 16px; font-size:15px; line-height:1.7; color:#475569;">
      Halo! Anda baru saja mendaftar di <strong style="color:#1F2937;">{{ $appName }}</strong>. Gunakan kode OTP di bawah ini untuk memverifikasi akun Anda.
    </p>

    {{-- OTP Box --}}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0;">
      <tr>
        <td align="center" style="background:#F8FAFC; border:2px dashed #00c6a2; border-radius:14px; padding:28px;">
          <p style="margin:0; font-size:54px; font-weight:900; letter-spacing:14px; color:#0f172a; font-family:'Courier New',monospace; line-height:1;">{{ $otp }}</p>
          <p style="margin:12px 0 0; font-size:13px; color:#94a3b8;">⏱️ Kode berlaku selama <strong>{{ $expiryMinutes }} menit</strong></p>
        </td>
      </tr>
    </table>

    <p style="margin:0 0 16px; font-size:14px; line-height:1.7; color:#475569;">
      Masukkan kode ini di halaman pendaftaran. <strong>Jangan berikan kode ini kepada siapapun</strong>, termasuk tim support kami.
    </p>

    {{-- Warning --}}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
      <tr>
        <td style="background:#fff7ed; border-left:4px solid #fb923c; border-radius:0 8px 8px 0; padding:14px 18px; font-size:13px; color:#9a3412; line-height:1.6;">
          ⚠️ Jika Anda tidak mendaftar di {{ $appName }}, abaikan email ini. Tidak ada tindakan lebih lanjut yang diperlukan.
        </td>
      </tr>
    </table>

  </td>
</tr>

@endsection
