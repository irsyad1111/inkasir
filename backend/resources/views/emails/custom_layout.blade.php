<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ $title }}</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Segoe UI', Arial, sans-serif; background: #f1f5f9; color: #334155; }
        .wrapper { max-width: 600px; margin: 40px auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08); border: 1px solid #e2e8f0; }
        .header { background: {{ $headerBg ?? 'linear-gradient(135deg, #FF4F18 0%, #FF8A5B 100%)' }}; padding: 36px 40px; text-align: center; }
        .header h1 { color: #fff; font-size: 22px; font-weight: 700; }
        .header p { color: rgba(255,255,255,0.8); font-size: 14px; margin-top: 6px; }
        .body { padding: 40px; white-space: pre-wrap; word-break: break-word; }
        .body p { font-size: 15px; line-height: 1.7; color: #475569; margin-bottom: 16px; }
        .footer { background: #f8fafc; padding: 24px 40px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
    </style>
</head>
<body>
    <div class="wrapper">
        <div class="header">
            <h1>{{ $appName }}</h1>
            <p>{{ $title }}</p>
        </div>
        <div class="body">
            {!! $body !!}
        </div>
        <div class="footer">
            © {{ date('Y') }} {{ $appName }} · Email ini dikirim otomatis, jangan balas email ini.
        </div>
    </div>
</body>
</html>
