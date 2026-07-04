<!DOCTYPE html>
<html lang="id" xmlns:v="urn:schemas-microsoft-com:vml">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="x-apple-disable-message-reformatting">
    <title>@yield('title', config('app.name'))</title>
    <!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
    <style>
        /* Reset - only for clients that read <head> styles */
        * { box-sizing: border-box; }
        body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
        table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
        img { -ms-interpolation-mode: bicubic; border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }
        body { margin: 0 !important; padding: 0 !important; background-color: #F1F5F9; }
        a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; }
    </style>
</head>
<body style="margin:0; padding:0; background-color:#F1F5F9; font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif; -webkit-font-smoothing:antialiased;">

<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F1F5F9;">
  <tr>
    <td align="center" style="padding:32px 16px;">

      {{-- Email container --}}
      <table role="presentation" width="620" cellspacing="0" cellpadding="0" border="0" style="max-width:620px; width:100%; background-color:#FFFFFF; border-radius:20px; overflow:hidden; box-shadow:0 20px 60px -10px rgba(0,0,0,0.15);">

        {{-- ── Logo bar ── --}}
        <tr>
          <td align="center" style="padding:20px 32px 16px; background-color:#FFFFFF; border-bottom:2px solid #F1F5F9;">
            @if(config('app.logo_url'))
              <img src="{{ config('app.logo_url') }}" alt="{{ config('app.name') }}" height="36" style="height:36px; width:auto; display:block; margin:0 auto;">
            @else
              <span style="font-size:22px; font-weight:900; color:#f06209; letter-spacing:-0.5px; font-family:'Inter',-apple-system,sans-serif;">{{ config('app.name') }}</span>
            @endif
          </td>
        </tr>

        {{-- ── Main content from child template ── --}}
        @yield('content')

        {{-- ── Footer ── --}}
        <tr>
          <td style="background-color:#F8FAFC; padding:24px 32px; text-align:center; border-top:1px solid #E2E8F0;">
            @if(config('app.logo_url'))
              <div style="margin-bottom:10px;">
                <img src="{{ config('app.logo_url') }}" alt="{{ config('app.name') }}" height="22" style="height:22px; width:auto; opacity:0.5; display:inline-block;">
              </div>
            @endif
            <p style="margin:0; font-size:12px; color:#94A3B8; line-height:1.8; font-family:'Inter',-apple-system,sans-serif;">
              &copy; {{ date('Y') }} <strong style="color:#64748B;">{{ config('app.name') }}</strong>. Seluruh hak dilindungi.<br>
              Email ini dikirim otomatis oleh sistem. Mohon jangan membalas email ini.
            </p>
            <p style="margin:10px 0 0; font-size:12px;">
              <a href="{{ config('app.frontend_url') }}" style="color:#94A3B8; text-decoration:none; margin:0 8px;">Website</a>
              <span style="color:#CBD5E1;">|</span>
              <a href="{{ config('app.frontend_url') }}/privacy" style="color:#94A3B8; text-decoration:none; margin:0 8px;">Kebijakan Privasi</a>
            </p>
          </td>
        </tr>

      </table>
    </td>
  </tr>
</table>

</body>
</html>
