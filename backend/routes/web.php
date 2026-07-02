<?php

use Illuminate\Support\Facades\Route;

// Serve the Admin Panel SPA from root
Route::get('/', function () {
    if (file_exists(public_path('index.html'))) {
        return response(file_get_contents(public_path('index.html')), 200)->header('Content-Type', 'text/html');
    }
    return response()->json(['status' => 'ok', 'message' => 'InKasir Backend is running.']);
});

Route::get('/login', function () {
    if (file_exists(public_path('index.html'))) {
        return response(file_get_contents(public_path('index.html')), 200)->header('Content-Type', 'text/html');
    }
    return redirect('/');
})->name('login');

Route::get('/register', function () {
    if (file_exists(public_path('index.html'))) {
        return response(file_get_contents(public_path('index.html')), 200)->header('Content-Type', 'text/html');
    }
    return redirect('/');
})->name('register');

Route::get('/test-route', function () {
    return 'Web Route Works!';
});

Route::get('/storage-test-route', function () {
    return 'Storage Test Route Works!';
});

Route::get('storage/{path}', function ($path) {
    $path = str_replace('../', '', $path); // Prevent directory traversal
    $filePath = storage_path('app/public/' . $path);
    if (!file_exists($filePath)) {
        abort(404);
    }
    return response()->file($filePath);
})->where('path', '.*');

Route::fallback(function () {
    if (file_exists(public_path('index.html'))) {
        return file_get_contents(public_path('index.html'));
    }
    return view('welcome');
});
