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

// ── Explicit SPA routes ─────────────────────────────────────────────
// These are the ONLY valid web routes that serve the Admin Panel SPA.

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
