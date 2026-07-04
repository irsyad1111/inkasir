<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Pembayaran Sukses & Akun Aktif</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Segoe UI', Arial, sans-serif; background: #f8fafc; color: #334155; }
        .wrapper { max-width: 600px; margin: 40px auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.04); border: 1px solid #f1f5f9; }
        .header { background: linear-gradient(135deg, #FF4F18 0%, #FF8A5B 100%); padding: 40px; text-align: center; }
        .header h1 { color: #ffffff; font-size: 24px; font-weight: 800; letter-spacing: -0.5px; }
        .header p { color: rgba(255,255,255,0.9); font-size: 14px; margin-top: 8px; }
        .body { padding: 40px; }
        .body p { font-size: 15px; line-height: 1.7; color: #475569; margin-bottom: 20px; }
        .details-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 24px; margin: 28px 0; }
        .details-title { font-size: 16px; font-weight: 700; color: #0f172a; margin-bottom: 16px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; }
        .detail-row { display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px; }
        .detail-label { color: #64748b; }
        .detail-value { color: #0f172a; font-weight: 600; }
        .button-container { text-align: center; margin: 36px 0 20px; }
        .btn-action { display: inline-block; background-color: #FF4F18; color: #ffffff !important; font-weight: 700; font-size: 14px; text-decoration: none; padding: 14px 32px; border-radius: 12px; box-shadow: 0 4px 14px rgba(255, 79, 24, 0.3); }
        .footer { background: #f8fafc; padding: 24px 40px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
    </style>
</head>
<body>
    <div class="wrapper">
        <div class="header">
            <h1>{{ $appName }}</h1>
            <p>Konfirmasi Pembayaran Sukses & Akun Aktif</p>
        </div>
        <div class="body">
            <p>Halo <strong>{{ $subscription->tenant->name }}</strong>,</p>
            <p>Terima kasih! Pembayaran langganan toko Anda telah disetujui (ACC) dan diverifikasi oleh tim Superadmin kami. Lisensi toko Anda kini telah <strong>aktif sepenuhnya</strong>.</p>

            <div class="details-card">
                <div class="details-title">Ringkasan Berlangganan</div>
                <div class="detail-row">
                    <span class="detail-label">Nama Toko:</span>
                    <span class="detail-value">{{ $subscription->tenant->name }}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Paket Langganan:</span>
                    <span class="detail-value">{{ $subscription->plan->name }}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Siklus Tagihan:</span>
                    <span class="detail-value">{{ $subscription->billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan' }}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Metode Pembayaran:</span>
                    <span class="detail-value">Manual / Superadmin ACC</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Jumlah Pembayaran:</span>
                    <span class="detail-value">Rp {{ number_format($subscription->final_amount, 0, ',', '.') }}</span>
                </div>
                <div class="detail-row" style="margin-top: 12px; border-top: 1px dashed #cbd5e1; padding-top: 12px;">
                    <span class="detail-label">Berlaku Hingga:</span>
                    <span class="detail-value" style="color: #ef4444;">{{ \Carbon\Carbon::parse($subscription->end_date)->format('d F Y') }}</span>
                </div>
            </div>

            <p>Silakan masuk ke panel admin utama atau aplikasi mobile untuk mulai menikmati seluruh fitur langganan premium Anda.</p>

            <div class="button-container">
                <a href="{{ env('FRONTEND_URL', config('app.url')) }}" target="_blank" class="btn-action">Masuk ke Dashboard Admin</a>
            </div>
        </div>
        <div class="footer">
            © {{ date('Y') }} {{ $appName }} · Email ini dikirim otomatis ke {{ $subscription->tenant->email }}.
        </div>
    </div>
</body>
</html>
