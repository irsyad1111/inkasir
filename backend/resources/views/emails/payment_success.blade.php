@extends('emails.layouts.base')
@section('title', '🎉 Pembayaran Sukses & Akun Aktif - ' . $appName)
@section('content')

{{-- Header --}}
<tr>
  <td style="background:linear-gradient(135deg,#FF4F18 0%,#FF8A5B 100%); padding:36px 32px 28px; text-align:center;">
    <div style="font-size:44px; margin-bottom:10px;">🎉</div>
    <h1 style="margin:0; font-size:22px; font-weight:800; color:#FFFFFF; letter-spacing:-0.5px; font-family:'Inter',-apple-system,sans-serif;">Pembayaran Sukses!</h1>
    <p style="margin:8px 0 0; font-size:14px; color:rgba(255,255,255,0.85);">Konfirmasi Aktivasi Akun</p>
  </td>
</tr>

{{-- Body --}}
<tr>
  <td style="padding:28px 32px; background-color:#FFFFFF; font-family:'Inter',-apple-system,sans-serif;">

    <p style="margin:0 0 6px; font-size:16px; font-weight:600; color:#1F2937;">Halo {{ $subscription->tenant->name }},</p>
    <p style="margin:0 0 22px; font-size:14px; color:#6B7280; line-height:1.7;">
      Terima kasih! Pembayaran langganan toko Anda telah disetujui dan diverifikasi. Lisensi toko Anda kini telah <strong style="color:#1F2937;">aktif sepenuhnya</strong>.
    </p>

    {{-- Detail Card --}}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#F8FAFC; border:1px solid #E2E8F0; border-radius:12px; margin-bottom:22px; overflow:hidden;">
      <tr><td style="padding:14px 20px; border-bottom:1px solid #E2E8F0;">
        <span style="font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.8px; color:#374151;">🧾 Ringkasan Berlangganan</span>
      </td></tr>
      <tr><td style="padding:0 20px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="padding:10px 0; font-size:13px; color:#64748b; border-bottom:1px solid #E2E8F0; width:45%;">Nama Toko</td>
            <td style="padding:10px 0; font-size:13px; color:#0f172a; font-weight:600; text-align:right; border-bottom:1px solid #E2E8F0;">{{ $subscription->tenant->name }}</td>
          </tr>
          <tr>
            <td style="padding:10px 0; font-size:13px; color:#64748b; border-bottom:1px solid #E2E8F0;">Paket Langganan</td>
            <td style="padding:10px 0; font-size:13px; color:#0f172a; font-weight:600; text-align:right; border-bottom:1px solid #E2E8F0;">{{ $subscription->plan->name }}</td>
          </tr>
          <tr>
            <td style="padding:10px 0; font-size:13px; color:#64748b; border-bottom:1px solid #E2E8F0;">Siklus Tagihan</td>
            <td style="padding:10px 0; font-size:13px; color:#0f172a; font-weight:600; text-align:right; border-bottom:1px solid #E2E8F0;">{{ $subscription->billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan' }}</td>
          </tr>
          <tr>
            <td style="padding:10px 0; font-size:13px; color:#64748b; border-bottom:1px solid #E2E8F0;">Metode Pembayaran</td>
            <td style="padding:10px 0; font-size:13px; color:#0f172a; font-weight:600; text-align:right; border-bottom:1px solid #E2E8F0;">Manual / Superadmin ACC</td>
          </tr>
          <tr>
            <td style="padding:10px 0; font-size:13px; color:#64748b; border-bottom:1px solid #E2E8F0;">Jumlah Pembayaran</td>
            <td style="padding:10px 0; font-size:13px; color:#0f172a; font-weight:600; text-align:right; border-bottom:1px solid #E2E8F0;">Rp {{ number_format($subscription->final_amount, 0, ',', '.') }}</td>
          </tr>
          <tr>
            <td style="padding:12px 0 12px; font-size:13px; color:#64748b; border-top:1px dashed #CBD5E1;">Berlaku Hingga</td>
            <td style="padding:12px 0 12px; font-size:13px; color:#ef4444; font-weight:700; text-align:right; border-top:1px dashed #CBD5E1;">{{ \Carbon\Carbon::parse($subscription->end_date)->format('d F Y') }}</td>
          </tr>
        </table>
      </td></tr>
    </table>

    <p style="margin:0 0 20px; font-size:14px; color:#6B7280; line-height:1.6;">
      Silakan masuk ke aplikasi untuk mulai menikmati seluruh fitur langganan premium Anda.
    </p>

    {{-- CTA Button --}}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
      <tr>
        <td align="center">
          <a href="{{ config('app.frontend_url') }}" target="_blank" style="display:inline-block; background:linear-gradient(135deg,#FF4F18,#FF8A5B); color:#FFFFFF; text-decoration:none; padding:14px 32px; border-radius:10px; font-size:15px; font-weight:700; font-family:'Inter',-apple-system,sans-serif; box-shadow:0 4px 14px rgba(255,79,24,0.3);">
            Masuk ke Dashboard
          </a>
        </td>
      </tr>
    </table>

  </td>
</tr>

@endsection
