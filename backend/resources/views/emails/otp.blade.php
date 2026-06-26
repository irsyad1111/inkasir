<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Kode OTP {{ $appName }}</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Segoe UI', Arial, sans-serif; background: #f1f5f9; color: #334155; }
        .wrapper { max-width: 560px; margin: 40px auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08); }
        .header { background: linear-gradient(135deg, #00c6a2 0%, #0096ff 100%); padding: 36px 40px; text-align: center; }
        .header h1 { color: #fff; font-size: 22px; font-weight: 700; }
        .header p { color: rgba(255,255,255,0.8); font-size: 14px; margin-top: 6px; }
        .body { padding: 40px; }
        .body p { font-size: 15px; line-height: 1.7; color: #475569; margin-bottom: 16px; }
        .otp-box { background: #f8fafc; border: 2px dashed #00c6a2; border-radius: 14px; padding: 28px; text-align: center; margin: 28px 0; }
        .otp-code { font-size: 52px; font-weight: 900; letter-spacing: 12px; color: #0f172a; font-family: 'Courier New', monospace; }
        .otp-expiry { font-size: 13px; color: #94a3b8; margin-top: 10px; }
        .warning { background: #fff7ed; border-left: 4px solid #fb923c; border-radius: 8px; padding: 14px 18px; font-size: 13px; color: #9a3412; margin-top: 24px; }
        .footer { background: #f8fafc; padding: 24px 40px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
    </style>
</head>
<body>
    <div class="wrapper">
        <div class="header">
            <h1>{{ $appName }}</h1>
            <p>Verifikasi Pendaftaran Akun</p>
        </div>
        <div class="body">
            <p>Halo! Anda baru saja mendaftar di <strong>{{ $appName }}</strong>. Gunakan kode OTP di bawah ini untuk memverifikasi akun Anda.</p>

            <div class="otp-box">
                <div class="otp-code">{{ $otp }}</div>
                <div class="otp-expiry">⏱️ Kode berlaku selama <strong>{{ $expiryMinutes }} menit</strong></div>
            </div>

            <p>Masukkan kode ini di halaman pendaftaran. Jangan berikan kode ini kepada siapapun, termasuk tim support kami.</p>

            <div class="warning">
                ⚠️ Jika Anda tidak mendaftar di {{ $appName }}, abaikan email ini. Tidak ada tindakan lebih lanjut yang diperlukan.
            </div>
        </div>
        <div class="footer">
            © {{ date('Y') }} {{ $appName }} · Email ini dikirim otomatis, jangan balas email ini.
        </div>
    </div>
</body>
</html>
