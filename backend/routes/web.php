<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::get('/login', function () {
    return redirect('http://localhost:5173/login');
})->name('login');

Route::get('/register', function () {
    return redirect('http://localhost:5173/register');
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
