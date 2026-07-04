@extends('emails.layouts.base')
@section('title', '🚨 Peringatan Stok Menipis - ' . $productName)
@section('content')

{{-- Header --}}
<tr>
  <td style="background:linear-gradient(135deg,#EF4444 0%,#B91C1C 100%); padding:36px 32px 28px; text-align:center;">
    <div style="font-size:44px; margin-bottom:10px;">⚠️</div>
    <h1 style="margin:0; font-size:22px; font-weight:800; color:#FFFFFF; letter-spacing:-0.5px; font-family:'Inter',-apple-system,sans-serif;">Peringatan Stok Menipis</h1>
    <p style="margin:8px 0 0; font-size:14px; color:rgba(255,255,255,0.85);">Sistem Pemantauan Inventori Otomatis</p>
  </td>
</tr>

{{-- Body --}}
<tr>
  <td style="padding:28px 32px; background-color:#FFFFFF; font-family:'Inter',-apple-system,sans-serif;">

    <p style="margin:0 0 6px; font-size:16px; font-weight:600; color:#1F2937;">Halo Kak {{ $tenantName }},</p>
    <p style="margin:0 0 22px; font-size:14px; color:#6B7280; line-height:1.7;">
      Salah satu produk Anda di outlet <strong style="color:#1F2937;">{{ $branchName }}</strong> telah mencapai batas minimum stok. Segera lakukan pengisian ulang agar transaksi tidak terganggu.
    </p>

    {{-- Detail Card --}}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#FEF2F2; border:1px solid #FEE2E2; border-radius:12px; margin-bottom:22px; overflow:hidden;">
      <tr><td style="padding:14px 20px; border-bottom:1px solid #FCA5A5;">
        <span style="font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.8px; color:#991B1B;">Detail Produk</span>
      </td></tr>
      <tr><td style="padding:0 20px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="padding:10px 0; font-size:13px; color:#4B5563; font-weight:500; border-bottom:1px solid #FCA5A5; width:45%;">Nama Produk</td>
            <td style="padding:10px 0; font-size:13px; color:#991B1B; font-weight:700; text-align:right; border-bottom:1px solid #FCA5A5;">{{ $productName }}</td>
          </tr>
          @if($sku)
          <tr>
            <td style="padding:10px 0; font-size:13px; color:#4B5563; font-weight:500; border-bottom:1px solid #FCA5A5;">SKU / Barcode</td>
            <td style="padding:10px 0; font-size:13px; color:#991B1B; font-weight:700; text-align:right; border-bottom:1px solid #FCA5A5;">{{ $sku }}</td>
          </tr>
          @endif
          <tr>
            <td style="padding:10px 0; font-size:13px; color:#4B5563; font-weight:500; border-bottom:1px solid #FCA5A5;">Sisa Stok Saat Ini</td>
            <td style="padding:10px 0; font-size:16px; color:#DC2626; font-weight:900; text-align:right; border-bottom:1px solid #FCA5A5;">{{ $currentStock }} Unit</td>
          </tr>
          <tr>
            <td style="padding:10px 0 12px; font-size:13px; color:#4B5563; font-weight:500;">Batas Minimum</td>
            <td style="padding:10px 0 12px; font-size:13px; color:#991B1B; font-weight:700; text-align:right;">{{ $threshold }} Unit</td>
          </tr>
        </table>
      </td></tr>
    </table>

    <p style="margin:0 0 20px; font-size:14px; color:#4B5563; line-height:1.6;">
      Anda dapat membuat Purchase Order (PO) langsung ke supplier terdaftar melalui Dashboard POS Anda.
    </p>

    {{-- CTA Button --}}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
      <tr>
        <td align="center">
          <a href="{{ $loginUrl }}" style="display:inline-block; background:linear-gradient(135deg,#EF4444,#B91C1C); color:#FFFFFF; text-decoration:none; padding:14px 32px; border-radius:10px; font-size:15px; font-weight:700; font-family:'Inter',-apple-system,sans-serif;">
            Masuk ke Dashboard POS
          </a>
        </td>
      </tr>
    </table>

  </td>
</tr>

@endsection
