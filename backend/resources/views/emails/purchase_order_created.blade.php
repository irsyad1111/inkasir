@extends('emails.layouts.base')
@section('title', '📦 Purchase Order Baru - ' . $purchaseOrder->po_number)
@section('content')

{{-- Header gradient orange --}}
<tr>
  <td style="background:linear-gradient(135deg,#f06209 0%,#c94e06 100%); padding:36px 32px 28px; text-align:center;">
    <div style="font-size:44px; margin-bottom:10px;">📦</div>
    <h1 style="margin:0; font-size:22px; font-weight:800; color:#FFFFFF; letter-spacing:-0.5px; font-family:'Inter',-apple-system,sans-serif;">Purchase Order Baru Dibuat</h1>
    <div style="display:inline-block; margin-top:10px; background:rgba(255,255,255,0.2); color:#fff; font-size:13px; font-weight:700; padding:4px 16px; border-radius:20px; letter-spacing:0.5px;">
      {{ $purchaseOrder->po_number }}
    </div>
  </td>
</tr>

{{-- Body --}}
<tr>
  <td style="padding:28px 32px; background-color:#FFFFFF; color:#1F2937; font-family:'Inter',-apple-system,sans-serif;">

    <p style="margin:0 0 8px; font-size:16px; font-weight:600; color:#1F2937;">Halo {{ $ownerName }},</p>
    <p style="margin:0 0 22px; font-size:14px; color:#6B7280; line-height:1.7;">Purchase Order baru telah berhasil dibuat. Berikut ringkasan detailnya:</p>

    {{-- Info Card --}}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#FFF7ED; border:1px solid #FED7AA; border-radius:12px; margin-bottom:22px; overflow:hidden;">
      <tr><td style="padding:14px 20px; border-bottom:1px solid #FED7AA;">
        <span style="font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.8px; color:#9a3412;">📋 Informasi Purchase Order</span>
      </td></tr>
      <tr><td style="padding:0 20px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="padding:9px 0; font-size:13px; color:#78350f; font-weight:500; border-bottom:1px solid #FED7AA; width:45%;">Outlet Penerima</td>
            <td style="padding:9px 0; font-size:13px; color:#1c1917; font-weight:700; text-align:right; border-bottom:1px solid #FED7AA;">{{ $purchaseOrder->branch->name ?? '-' }}</td>
          </tr>
          <tr>
            <td style="padding:9px 0; font-size:13px; color:#78350f; font-weight:500; border-bottom:1px solid #FED7AA;">Pemasok / Supplier</td>
            <td style="padding:9px 0; font-size:13px; color:#1c1917; font-weight:700; text-align:right; border-bottom:1px solid #FED7AA;">{{ $purchaseOrder->supplier->name ?? 'Tidak Ditentukan' }}</td>
          </tr>
          <tr>
            <td style="padding:9px 0; font-size:13px; color:#78350f; font-weight:500; border-bottom:1px solid #FED7AA;">Tanggal Order</td>
            <td style="padding:9px 0; font-size:13px; color:#1c1917; font-weight:700; text-align:right; border-bottom:1px solid #FED7AA;">{{ \Carbon\Carbon::parse($purchaseOrder->order_date)->translatedFormat('d F Y') }}</td>
          </tr>
          @if($purchaseOrder->expected_date)
          <tr>
            <td style="padding:9px 0; font-size:13px; color:#78350f; font-weight:500; border-bottom:1px solid #FED7AA;">Estimasi Tiba</td>
            <td style="padding:9px 0; font-size:13px; color:#1c1917; font-weight:700; text-align:right; border-bottom:1px solid #FED7AA;">{{ \Carbon\Carbon::parse($purchaseOrder->expected_date)->translatedFormat('d F Y') }}</td>
          </tr>
          @endif
          <tr>
            <td style="padding:9px 0; font-size:13px; color:#78350f; font-weight:500; border-bottom:1px solid #FED7AA;">Dibuat Oleh</td>
            <td style="padding:9px 0; font-size:13px; color:#1c1917; font-weight:700; text-align:right; border-bottom:1px solid #FED7AA;">{{ $purchaseOrder->user->name ?? '-' }}</td>
          </tr>
          <tr>
            <td style="padding:9px 0 0; font-size:13px; color:#78350f; font-weight:500;">Status</td>
            <td style="padding:9px 0 0; font-size:13px; text-align:right;">
              <span style="background:#E5E7EB; color:#374151; font-size:11px; font-weight:800; padding:3px 10px; border-radius:20px;">{{ strtoupper($purchaseOrder->status) }}</span>
            </td>
          </tr>
          @if($purchaseOrder->notes)
          <tr>
            <td style="padding:9px 0 0; font-size:13px; color:#78350f; font-weight:500; border-top:1px solid #FED7AA;">Catatan</td>
            <td style="padding:9px 0 0; font-size:13px; color:#1c1917; font-weight:700; text-align:right; border-top:1px solid #FED7AA;">{{ $purchaseOrder->notes }}</td>
          </tr>
          @endif
        </table>
      </td></tr>
    </table>

    {{-- Items --}}
    <p style="margin:0 0 10px; font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.8px; color:#374151;">🛒 Daftar Barang ({{ $purchaseOrder->items->count() }} Item)</p>

    @foreach($purchaseOrder->items as $item)
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#F9FAFB; border:1px solid #E5E7EB; border-radius:8px; margin-bottom:6px;">
      <tr>
        <td style="padding:10px 14px;">
          <p style="margin:0 0 2px; font-size:13px; font-weight:700; color:#1F2937;">{{ $item->product_name }}{{ $item->variant_label ? ' — '.$item->variant_label : '' }}</p>
          <p style="margin:0; font-size:11px; color:#6B7280;">{{ (int)$item->quantity }} pcs &times; Rp {{ number_format($item->unit_price, 0, ',', '.') }}</p>
        </td>
        <td style="padding:10px 14px; text-align:right;">
          <span style="font-size:13px; font-weight:800; color:#f06209; white-space:nowrap;">Rp {{ number_format($item->subtotal, 0, ',', '.') }}</span>
        </td>
      </tr>
    </table>
    @endforeach

    {{-- Total --}}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#FFF7ED; border:1px solid #FED7AA; border-radius:10px; margin-top:8px;">
      <tr>
        <td style="padding:14px 16px; font-size:13px; font-weight:700; color:#9a3412;">💰 Estimasi Total PO</td>
        <td style="padding:14px 16px; text-align:right; font-size:18px; font-weight:900; color:#f06209;">Rp {{ number_format($purchaseOrder->total, 0, ',', '.') }}</td>
      </tr>
    </table>

    {{-- CTA Button --}}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:24px;">
      <tr>
        <td align="center">
          <a href="{{ config('app.frontend_url') }}" style="display:inline-block; background:linear-gradient(135deg,#f06209,#c94e06); color:#FFFFFF; text-decoration:none; padding:14px 32px; border-radius:10px; font-size:15px; font-weight:700; font-family:'Inter',-apple-system,sans-serif;">
            Lihat Detail di Dashboard POS
          </a>
        </td>
      </tr>
    </table>

  </td>
</tr>

@endsection
