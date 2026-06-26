<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::get('/login', function () {
    return redirect('http://localhost:5002/#/login');
})->name('login');

Route::get('/register', function () {
    return redirect('http://localhost:5002/#/register');
})->name('register');

