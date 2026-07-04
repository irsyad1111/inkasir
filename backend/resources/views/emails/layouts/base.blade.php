<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>@yield('title', config('app.name'))</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            background-color: #F1F5F9;
            -webkit-font-smoothing: antialiased;
            padding: 0;
            margin: 0;
        }
        .email-wrapper {
            width: 100%;
            background-color: #F1F5F9;
            padding: 32px 16px;
        }
        .email-container {
            max-width: 620px;
            margin: 0 auto;
            background-color: #FFFFFF;
            border-radius: 20px;
            overflow: hidden;
            box-shadow: 0 20px 60px -10px rgba(0,0,0,0.15);
        }

        /* ─── Logo bar ─── */
        .logo-bar {
            background-color: #FFFFFF;
            padding: 20px 32px 16px 32px;
            text-align: center;
            border-bottom: 1px solid #F1F5F9;
        }
        .logo-bar img {
            height: 36px;
            width: auto;
            display: inline-block;
        }
        .logo-bar .logo-fallback {
            font-size: 22px;
            font-weight: 900;
            color: #f06209;
            letter-spacing: -0.5px;
        }

        /* ─── Footer ─── */
        .email-footer {
            background-color: #F8FAFC;
            padding: 24px 32px;
            text-align: center;
            font-size: 12px;
            color: #94A3B8;
            border-top: 1px solid #E2E8F0;
            line-height: 1.8;
        }
        .email-footer a {
            color: #f06209;
            text-decoration: none;
        }
        .email-footer .footer-logo {
            margin-bottom: 10px;
        }
        .email-footer .footer-logo img {
            height: 24px;
            width: auto;
            opacity: 0.6;
        }
        .email-footer .footer-links {
            margin-top: 10px;
        }
        .email-footer .footer-links a {
            margin: 0 8px;
            color: #94A3B8;
            text-decoration: none;
        }
    </style>
</head>
<body>
    <div class="email-wrapper">
        <div class="email-container">

            {{-- Logo Bar --}}
            <div class="logo-bar">
                @php $logoUrl = env('APP_LOGO_URL'); @endphp
                @if($logoUrl)
                    <img src="{{ $logoUrl }}" alt="{{ config('app.name') }}" style="height:36px; width:auto;">
                @else
                    <span class="logo-fallback">{{ config('app.name') }}</span>
                @endif
            </div>

            {{-- Content from child template --}}
            @yield('content')

            {{-- Footer --}}
            <div class="email-footer">
                <div class="footer-logo">
                    @if($logoUrl ?? null)
                        <img src="{{ $logoUrl }}" alt="{{ config('app.name') }}">
                    @endif
                </div>
                &copy; {{ date('Y') }} <strong>{{ config('app.name') }}</strong>. Seluruh hak dilindungi.<br>
                Email ini dikirim otomatis oleh sistem. Mohon jangan membalas email ini.<br>
                <div class="footer-links">
                    <a href="{{ env('FRONTEND_URL', config('app.url')) }}">Website</a>
                    <a href="{{ env('FRONTEND_URL', config('app.url')) }}/privacy">Kebijakan Privasi</a>
                </div>
            </div>

        </div>
    </div>
</body>
</html>
