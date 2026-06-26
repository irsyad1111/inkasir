<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Nota Pembayaran</title>
    <style>
        body {
            font-family: 'Outfit', 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            background-color: #F3F4F6;
            margin: 0;
            padding: 0;
            -webkit-font-smoothing: antialiased;
        }
        .container {
            max-width: 500px;
            margin: 40px auto;
            background-color: #FFFFFF;
            border-radius: 16px;
            overflow: hidden;
            box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
        }
        .header {
            background: linear-gradient(135deg, #10B981 0%, #059669 100%);
            padding: 24px;
            text-align: center;
            color: #FFFFFF;
        }
        .header h1 {
            margin: 0;
            font-size: 20px;
            font-weight: 800;
        }
        .header p {
            margin: 4px 0 0 0;
            font-size: 13px;
            opacity: 0.9;
        }
        .content {
            padding: 24px;
            color: #1F2937;
        }
        .meta-table {
            width: 100%;
            font-size: 13px;
            color: #4B5563;
            margin-bottom: 20px;
        }
        .meta-table td {
            padding: 4px 0;
        }
        .divider {
            border-top: 1px dashed #E5E7EB;
            margin: 16px 0;
        }
        .items-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 13px;
        }
        .items-table th {
            text-align: left;
            padding: 8px 0;
            border-bottom: 2px solid #E5E7EB;
            color: #374151;
            font-weight: 600;
        }
        .items-table td {
            padding: 10px 0;
            border-bottom: 1px solid #F3F4F6;
        }
        .totals-table {
            width: 100%;
            margin-top: 16px;
            font-size: 13px;
        }
        .totals-table td {
            padding: 4px 0;
        }
        .total-row {
            font-size: 16px;
            font-weight: 800;
            color: #10B981;
        }
        .footer {
            background-color: #F9FAFB;
            padding: 20px;
            text-align: center;
            font-size: 11px;
            color: #9CA3AF;
            border-top: 1px solid #E5E7EB;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🧾 NOTA PEMBAYARAN</h1>
            <p>{{ $tenantName }}</p>
        </div>
        <div class="content">
            <table class="meta-table">
                <tr>
                    <td><strong>Invoice:</strong> {{ $transactionCode }}</td>
                    <td style="text-align: right;"><strong>Tanggal:</strong> {{ $date }}</td>
                </tr>
                <tr>
                    <td><strong>Kasir:</strong> {{ $cashierName }}</td>
                    <td style="text-align: right;"><strong>Pelanggan:</strong> {{ $memberName }}</td>
                </tr>
            </table>

            <div class="divider"></div>

            <table class="items-table">
                <thead>
                    <tr>
                        <th>Item</th>
                        <th style="text-align: center;">Qty</th>
                        <th style="text-align: right;">Total</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach($items as $item)
                    <tr>
                        <td>
                            <strong>{{ $item['product_name'] }}</strong>
                            <div style="font-size: 11px; color: #6B7280;">Rp {{ number_format($item['unit_price'], 0, ',', '.') }}</div>
                        </td>
                        <td style="text-align: center;">{{ $item['quantity'] }}</td>
                        <td style="text-align: right;">Rp {{ number_format($item['total'], 0, ',', '.') }}</td>
                    </tr>
                    @endforeach
                </tbody>
            </table>

            <div class="divider"></div>

            <table class="totals-table">
                <tr>
                    <td>Subtotal</td>
                    <td style="text-align: right;">Rp {{ number_format($subtotal, 0, ',', '.') }}</td>
                </tr>
                @if($discount > 0)
                <tr style="color: #EF4444;">
                    <td>Diskon</td>
                    <td style="text-align: right;">-Rp {{ number_format($discount, 0, ',', '.') }}</td>
                </tr>
                @endif
                @if($tax > 0)
                <tr>
                    <td>Pajak / Layanan</td>
                    <td style="text-align: right;">+Rp {{ number_format($tax, 0, ',', '.') }}</td>
                </tr>
                @endif
                <tr class="total-row">
                    <td>TOTAL</td>
                    <td style="text-align: right;">Rp {{ number_format($total, 0, ',', '.') }}</td>
                </tr>
                <tr>
                    <td>Bayar</td>
                    <td style="text-align: right;">Rp {{ number_format($paidAmount, 0, ',', '.') }}</td>
                </tr>
                <tr>
                    <td>Kembalian</td>
                    <td style="text-align: right;">Rp {{ number_format($changeAmount, 0, ',', '.') }}</td>
                </tr>
            </table>
        </div>
        <div class="footer">
            Terima kasih atas kunjungan dan kepercayaan Anda!<br>
            &copy; {{ date('Y') }} {{ $tenantName }}. Powered by POS.
        </div>
    </div>
</body>
</html>
