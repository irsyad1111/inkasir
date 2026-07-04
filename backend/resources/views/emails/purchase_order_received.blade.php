@extends('emails.layouts.base')
@section('title', ($fullyReceived ? '✅ Barang Diterima Lengkap' : '📬 Barang Diterima Sebagian') . ' - ' . $purchaseOrder->po_number)
@section('content')

@php
  $headerBg = $fullyReceived ? 'linear-gradient(135deg,#10B981 0%,#059669 100%)' : 'linear-gradient(135deg,#F59E0B 0%,#D97706 100%)';
  $bannerBg  = $fullyReceived ? '#ECFDF5' : '#FFFBEB';
  $bannerBdr = $fullyReceived ? '#A7F3D0' : '#FDE68A';
  $bannerClr = $fullyReceived ? '#065F46' : '#78350F';
  $cardBg    = $fullyReceived ? '#ECFDF5' : '#FFFBEB';
  $cardBdr   = $fullyReceived ? '#A7F3D0' : '#FDE68A';
  $cardTitle = $fullyReceived ? '#065F46' : '#78350F';
  $btnBg     = $fullyReceived ? 'linear-gradient(135deg,#10B981,#059669)' : 'linear-gradient(135deg,#F59E0B,#D97706)';
  $icon      = $fullyReceived ? '✅' : '📬';
  $title     = $fullyReceived ? 'Barang Diterima Lengkap!' : 'Barang Diterima Sebagian';
@endphp

{{-- Header --}}
<tr>
  <td style="background:{{ $headerBg }}; padding:36px 32px 28px; text-align:center;">
    <div style="font-size:44px; margin-bottom:10px;">{{ $icon }}</div>
    <h1 style="margin:0; font-size:22px; font-weight:800; color:#FFFFFF; letter-spacing:-0.5px; font-family:'Inter',-apple-system,sans-serif;">{{ $title }}</h1>
    <div style="display:inline-block; margin-top:10px; background:rgba(255,255,255,0.2); color:#fff; font-size:13px; font-weight:700; padding:4px 16px; border-radius:20px; letter-spacing:0.5px;">
      {{ $purchaseOrder->po_number }}
    </div>
  </td>
</tr>

{{-- Status Banner --}}
<tr>
  <td style="background:{{ $bannerBg }}; border-bottom:1px solid {{ $bannerBdr }}; padding:12px 28px; text-align:center; font-size:13px; font-weight:700; color:{{ $bannerClr }}; font-family:'Inter',-apple-system,sans-serif;">
    @if($fullyReceived)
      ✔️ Semua barang dalam PO ini telah diterima. Stok outlet diperbarui otomatis.
    @else
      ⚠️ Sebagian barang diterima. Pastikan sisa barang dari pemasok Anda.
    @endif
  </td>
</tr>

{{-- Body --}}
<tr>
  <td style="padding:28px 32px; background-color:#FFFFFF; color:#1F2937; font-family:'Inter',-apple-system,sans-serif;">

    <p style="margin:0 0 8px; font-size:16px; font-weight:600; color:#1F2937;">Halo {{ $ownerName }},</p>
    <p style="margin:0 0 22px; font-size:14px; color:#6B7280; line-height:1.7;">Tim Anda telah mencatat penerimaan barang berikut. Stok outlet diperbarui otomatis oleh sistem.</p>

    {{-- Info Card --}}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:{{ $cardBg }}; border:1px solid {{ $cardBdr }}; border-radius:12px; margin-bottom:22px; overflow:hidden;">
      <tr><td style="padding:14px 20px; border-bottom:1px solid {{ $cardBdr }};">
        <span style="font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.8px; color:{{ $cardTitle }};">📦 Informasi Penerimaan</span>
      </td></tr>
      <tr><td style="padding:0 20px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="padding:9px 0; font-size:13px; color:#4B5563; font-weight:500; border-bottom:1px solid rgba(0,0,0,0.06); width:45%;">Nomor PO</td>
            <td style="padding:9px 0; font-size:13px; color:#1c1917; font-weight:700; text-align:right; border-bottom:1px solid rgba(0,0,0,0.06);">{{ $purchaseOrder->po_number }}</td>
          </tr>
          <tr>
            <td style="padding:9px 0; font-size:13px; color:#4B5563; font-weight:500; border-bottom:1px solid rgba(0,0,0,0.06);">Outlet Penerima</td>
            <td style="padding:9px 0; font-size:13px; color:#1c1917; font-weight:700; text-align:right; border-bottom:1px solid rgba(0,0,0,0.06);">{{ $purchaseOrder->branch->name ?? '-' }}</td>
          </tr>
          <tr>
            <td style="padding:9px 0; font-size:13px; color:#4B5563; font-weight:500; border-bottom:1px solid rgba(0,0,0,0.06);">Pemasok / Supplier</td>
            <td style="padding:9px 0; font-size:13px; color:#1c1917; font-weight:700; text-align:right; border-bottom:1px solid rgba(0,0,0,0.06);">{{ $purchaseOrder->supplier->name ?? 'Tidak Ditentukan' }}</td>
          </tr>
          <tr>
            <td style="padding:9px 0; font-size:13px; color:#4B5563; font-weight:500; border-bottom:1px solid rgba(0,0,0,0.06);">Diterima Oleh</td>
            <td style="padding:9px 0; font-size:13px; color:#1c1917; font-weight:700; text-align:right; border-bottom:1px solid rgba(0,0,0,0.06);">{{ $receivedBy }}</td>
          </tr>
          <tr>
            <td style="padding:9px 0; font-size:13px; color:#4B5563; font-weight:500; border-bottom:1px solid rgba(0,0,0,0.06);">Tanggal Penerimaan</td>
            <td style="padding:9px 0; font-size:13px; color:#1c1917; font-weight:700; text-align:right; border-bottom:1px solid rgba(0,0,0,0.06);">{{ \Carbon\Carbon::parse($purchaseOrder->received_date)->translatedFormat('d F Y') }}</td>
          </tr>
          <tr>
            <td style="padding:9px 0 0; font-size:13px; color:#4B5563; font-weight:500;">Status PO</td>
            <td style="padding:9px 0 0; font-size:13px; color:#1c1917; font-weight:700; text-align:right;">{{ $fullyReceived ? '✅ Selesai (Lengkap)' : '⚠️ Sebagian Diterima' }}</td>
          </tr>
        </table>
      </td></tr>
    </table>

    {{-- Items --}}
    <p style="margin:0 0 10px; font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.8px; color:#374151;">📋 Rincian Barang Diterima</p>

    @foreach($purchaseOrder->items as $item)
    @php $isItemFull = (float)$item->received_quantity >= (float)$item->quantity; @endphp
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#F9FAFB; border:1px solid #E5E7EB; border-radius:8px; margin-bottom:6px;">
      <tr>
        <td style="padding:10px 14px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            <tr>
              <td style="font-size:13px; font-weight:700; color:#1F2937; padding-bottom:8px;">
                {{ $item->product_name }}{{ $item->variant_label ? ' — '.$item->variant_label : '' }}
              </td>
              <td style="text-align:right; padding-bottom:8px;">
                <span style="background:{{ $isItemFull ? '#DCFCE7' : '#FEF3C7' }}; color:{{ $isItemFull ? '#166534' : '#92400E' }}; font-size:10px; font-weight:800; padding:2px 8px; border-radius:12px;">
                  {{ $isItemFull ? 'LENGKAP' : 'KURANG' }}
                </span>
              </td>
            </tr>
            <tr>
              <td colspan="2">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="padding-right:20px;">
                      <p style="margin:0; font-size:10px; color:#9CA3AF; font-weight:600; text-transform:uppercase;">Dipesan</p>
                      <p style="margin:2px 0 0; font-size:14px; font-weight:800; color:#1F2937;">{{ (int)$item->quantity }} pcs</p>
                    </td>
                    <td style="padding-right:20px;">
                      <p style="margin:0; font-size:10px; color:#9CA3AF; font-weight:600; text-transform:uppercase;">Diterima</p>
                      <p style="margin:2px 0 0; font-size:14px; font-weight:800; color:{{ $isItemFull ? '#10B981' : '#1F2937' }};">{{ (int)$item->received_quantity }} pcs</p>
                    </td>
                    <td>
                      <p style="margin:0; font-size:10px; color:#9CA3AF; font-weight:600; text-transform:uppercase;">Harga/Unit</p>
                      <p style="margin:2px 0 0; font-size:13px; font-weight:700; color:#1F2937;">Rp {{ number_format($item->unit_price, 0, ',', '.') }}</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
    @endforeach

    {{-- Summary --}}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#F9FAFB; border:1px solid #E5E7EB; border-radius:10px; margin-top:8px;">
      <tr>
        <td style="padding:10px 16px; font-size:13px; color:#6B7280; border-bottom:1px solid #E5E7EB;">Total Item Dipesan</td>
        <td style="padding:10px 16px; font-size:13px; font-weight:700; color:#1F2937; text-align:right; border-bottom:1px solid #E5E7EB;">{{ $purchaseOrder->items->sum('quantity') }} pcs</td>
      </tr>
      <tr>
        <td style="padding:10px 16px; font-size:13px; color:#6B7280; border-bottom:1px solid #E5E7EB;">Total Item Diterima</td>
        <td style="padding:10px 16px; font-size:13px; font-weight:700; color:{{ $fullyReceived ? '#10B981' : '#F59E0B' }}; text-align:right; border-bottom:1px solid #E5E7EB;">{{ $purchaseOrder->items->sum('received_quantity') }} pcs</td>
      </tr>
      <tr>
        <td style="padding:12px 16px; font-size:13px; font-weight:700; color:#374151;">Nilai Total PO</td>
        <td style="padding:12px 16px; font-size:16px; font-weight:900; color:#f06209; text-align:right;">Rp {{ number_format($purchaseOrder->total, 0, ',', '.') }}</td>
      </tr>
    </table>

    {{-- CTA Button --}}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:24px;">
      <tr>
        <td align="center">
          <a href="{{ config('app.frontend_url') }}" style="display:inline-block; background:{{ $btnBg }}; color:#FFFFFF; text-decoration:none; padding:14px 32px; border-radius:10px; font-size:15px; font-weight:700; font-family:'Inter',-apple-system,sans-serif;">
            Lihat Detail di Dashboard POS
          </a>
        </td>
      </tr>
    </table>

  </td>
</tr>

@endsection
