<?php

use Illuminate\Support\Facades\Route;

// Helper closure to serve the Admin Panel SPA
$serveApp = function () {
    if (file_exists(public_path('index.html'))) {
        return response(file_get_contents(public_path('index.html')), 200)
            ->header('Content-Type', 'text/html');
    }
    return response()->json(['status' => 'ok', 'message' => 'InKasir Backend is running.']);
};

// ── Duitku PPOB Return Redirection ──────────────────────────────────
Route::get('/payment/ppob/return', function (\Illuminate\Http\Request $request) {
    $device = $request->query('device', 'web');
    
    if ($device === 'mobile') {
        return response('
            <!DOCTYPE html>
            <html>
            <head>
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <title>Pembayaran Selesai</title>
                <style>
                    body {
                        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        height: 100vh;
                        margin: 0;
                        background-color: #FDFCFB;
                        color: #2A1C15;
                        text-align: center;
                        padding: 20px;
                    }
                    .loader {
                        border: 4px solid #f3f3f3;
                        border-top: 4px solid #f06209;
                        border-radius: 50%;
                        width: 45px;
                        height: 45px;
                        animation: spin 1s linear infinite;
                        margin-bottom: 20px;
                    }
                    @keyframes spin {
                        0% { transform: rotate(0deg); }
                        100% { transform: rotate(360deg); }
                    }
                    .btn {
                        margin-top: 24px;
                        background-color: #f06209;
                        color: white;
                        border: none;
                        padding: 14px 28px;
                        border-radius: 10px;
                        font-weight: bold;
                        font-size: 16px;
                        cursor: pointer;
                        text-decoration: none;
                        box-shadow: 0 4px 12px rgba(240,98,9,0.25);
                        transition: all 0.2s;
                    }
                    .btn:active {
                        transform: scale(0.98);
                    }
                </style>
            </head>
            <body>
                <div class="loader"></div>
                <h2 style="font-weight: 800; margin-bottom: 8px;">Pembayaran Berhasil / Diproses</h2>
                <p style="color: #64748B; font-size: 14px; margin: 0 0 10px 0;">Mengalihkan Anda kembali ke aplikasi InKasir...</p>
                <a href="inkasir://ppob" class="btn">Buka Aplikasi Manual</a>
                <script>
                    setTimeout(function() {
                        window.location.href = "inkasir://ppob";
                    }, 800);
                </script>
            </body>
            </html>
        ', 200)->header('Content-Type', 'text/html');
    }

    $frontendUrl = env('APP_FRONTEND_URL') ?: url('/');
    return redirect($frontendUrl . '/admin/ppob');
});

// ── Duitku Subscription Return Redirection ──────────────────────────
Route::get('/payment/subscription/return', function (\Illuminate\Http\Request $request) {
    $device = $request->query('device', 'web');
    
    if ($device === 'mobile') {
        return response('
            <!DOCTYPE html>
            <html>
            <head>
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <title>Pembayaran Selesai</title>
                <style>
                    body {
                        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        height: 100vh;
                        margin: 0;
                        background-color: #FDFCFB;
                        color: #2A1C15;
                        text-align: center;
                        padding: 20px;
                    }
                    .loader {
                        border: 4px solid #f3f3f3;
                        border-top: 4px solid #f06209;
                        border-radius: 50%;
                        width: 45px;
                        height: 45px;
                        animation: spin 1s linear infinite;
                        margin-bottom: 20px;
                    }
                    @keyframes spin {
                        0% { transform: rotate(0deg); }
                        100% { transform: rotate(360deg); }
                    }
                    .btn {
                        margin-top: 24px;
                        background-color: #f06209;
                        color: white;
                        border: none;
                        padding: 14px 28px;
                        border-radius: 10px;
                        font-weight: bold;
                        font-size: 16px;
                        cursor: pointer;
                        text-decoration: none;
                        box-shadow: 0 4px 12px rgba(240,98,9,0.25);
                        transition: all 0.2s;
                    }
                    .btn:active {
                        transform: scale(0.98);
                    }
                </style>
            </head>
            <body>
                <div class="loader"></div>
                <h2 style="font-weight: 800; margin-bottom: 8px;">Pembayaran Langganan Selesai</h2>
                <p style="color: #64748B; font-size: 14px; margin: 0 0 10px 0;">Mengalihkan Anda kembali ke aplikasi InKasir...</p>
                <a href="inkasir://" class="btn">Buka Aplikasi Manual</a>
                <script>
                    setTimeout(function() {
                        window.location.href = "inkasir://";
                    }, 800);
                </script>
            </body>
            </html>
        ', 200)->header('Content-Type', 'text/html');
    }

    return redirect('https://inkasir.com/payment/success');
});


// ── Explicit SPA routes ─────────────────────────────────────────────
// These are the ONLY valid web routes that serve the Admin Panel SPA.

Route::get('/order/{token}', function ($token) {
    return view('table_order', ['token' => $token]);
});

Route::get('/',               $serveApp);
Route::get('/login',          $serveApp)->name('login');
Route::get('/register',       $serveApp)->name('register');
Route::get('/admin/{any?}',   $serveApp)->where('any', '.*');
Route::get('/super-admin/{any?}', $serveApp)->where('any', '.*');
Route::get('/pos/{any?}',     $serveApp)->where('any', '.*');

// ── Storage file serving ────────────────────────────────────────────
Route::get('storage/{path}', function ($path) {
    $path = str_replace('../', '', $path); // Prevent directory traversal
    $filePath = storage_path('app/public/' . $path);
    if (!file_exists($filePath)) {
        abort(404);
    }
    return response()->file($filePath);
})->where('path', '.*');

// ── Dev / debug routes ──────────────────────────────────────────────
Route::get('/test-route',         fn() => 'Web Route Works!');
Route::get('/storage-test-route', fn() => 'Storage Test Route Works!');

// ── Fallback: redirect all other unknown paths back to root ─────────
Route::fallback(function () {
    return redirect('/');
});
