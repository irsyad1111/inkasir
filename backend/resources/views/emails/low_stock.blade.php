<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Peringatan Stok Menipis</title>
    <style>
        body {
            font-family: 'Outfit', 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            background-color: #F3F4F6;
            margin: 0;
            padding: 0;
            -webkit-font-smoothing: antialiased;
        }
        .container {
            max-width: 600px;
            margin: 40px auto;
            background-color: #FFFFFF;
            border-radius: 16px;
            overflow: hidden;
            box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
        }
        .header {
            background: linear-gradient(135deg, #EF4444 0%, #B91C1C 100%);
            padding: 32px;
            text-align: center;
            color: #FFFFFF;
        }
        .header h1 {
            margin: 0;
            font-size: 24px;
            font-weight: 800;
            letter-spacing: -0.5px;
        }
        .header p {
            margin: 8px 0 0 0;
            font-size: 14px;
            opacity: 0.9;
        }
        .content {
            padding: 32px;
            color: #1F2937;
        }
        .content p {
            font-size: 16px;
            line-height: 1.6;
            margin: 0 0 24px 0;
        }
        .details-card {
            background-color: #FEF2F2;
            border: 1px solid #FEE2E2;
            border-radius: 12px;
            padding: 24px;
            margin-bottom: 32px;
        }
        .details-row {
            display: flex;
            justify-content: space-between;
            padding: 8px 0;
            border-bottom: 1px solid #FCA5A5;
        }
        .details-row:last-child {
            border-bottom: none;
            padding-bottom: 0;
        }
        .details-label {
            font-weight: 500;
            color: #4B5563;
        }
        .details-value {
            font-weight: 700;
            color: #991B1B;
        }
        .btn {
            display: block;
            text-align: center;
            background-color: #1F2937;
            color: #FFFFFF !important;
            text-decoration: none;
            padding: 14px 24px;
            border-radius: 8px;
            font-weight: 600;
            font-size: 16px;
            margin-top: 16px;
            transition: background-color 0.2s;
        }
        .btn:hover {
            background-color: #111827;
        }
        .footer {
            background-color: #F9FAFB;
            padding: 24px;
            text-align: center;
            font-size: 12px;
            color: #9CA3AF;
            border-top: 1px solid #E5E7EB;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>⚠️ PERINGATAN STOK MENIPIS</h1>
            <p>Sistem Pemantauan Inventori Otomatis</p>
        </div>
        <div class="content">
            <p>Halo Kak <strong>{{ $tenantName }}</strong>,</p>
            <p>Kami ingin menginformasikan bahwa salah satu produk Anda di outlet <strong>{{ $branchName }}</strong> telah mencapai batas minimum stok yang telah ditentukan. Segera lakukan pengisian ulang agar transaksi pelanggan tidak terhambat.</p>
            
            <div class="details-card">
                <div style="font-weight: 700; font-size: 18px; color: #991B1B; margin-bottom: 16px;">Detail Produk:</div>
                <table style="width: 100%; border-collapse: collapse;">
                    <tr style="border-bottom: 1px solid #FEE2E2;">
                        <td style="padding: 10px 0; color: #4B5563; font-weight: 500;">Nama Produk</td>
                        <td style="padding: 10px 0; text-align: right; color: #1F2937; font-weight: 700;">{{ $productName }}</td>
                    </tr>
                    @if($sku)
                    <tr style="border-bottom: 1px solid #FEE2E2;">
                        <td style="padding: 10px 0; color: #4B5563; font-weight: 500;">SKU / Barcode</td>
                        <td style="padding: 10px 0; text-align: right; color: #1F2937; font-weight: 700;">{{ $sku }}</td>
                    </tr>
                    @endif
                    <tr style="border-bottom: 1px solid #FEE2E2;">
                        <td style="padding: 10px 0; color: #4B5563; font-weight: 500;">Sisa Stok Saat Ini</td>
                        <td style="padding: 10px 0; text-align: right; color: #DC2626; font-weight: 700; font-size: 16px;">{{ $currentStock }} Unit</td>
                    </tr>
                    <tr>
                        <td style="padding: 10px 0; color: #4B5563; font-weight: 500;">Batas Minimum</td>
                        <td style="padding: 10px 0; text-align: right; color: #4B5563; font-weight: 700;">{{ $threshold }} Unit</td>
                    </tr>
                </table>
            </div>

            <p>Anda dapat membuat Purchase Order (PO) langsung ke supplier terdaftar melalui Dashboard POS Anda.</p>
            
            <a href="{{ $loginUrl }}" class="btn">Masuk Ke Dashboard POS</a>
        </div>
        <div class="footer">
            &copy; {{ date('Y') }} POS SaaS Application. Email ini dikirim secara otomatis oleh sistem monitoring inventori.
        </div>
    </div>
</body>
</html>
