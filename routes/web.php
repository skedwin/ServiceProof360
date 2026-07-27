<?php

use App\Http\Controllers\SpaController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/app');
Route::redirect('/login', '/app/auth/login')->name('login');
Route::redirect('/dashboard', '/app');

Route::get('/app/{any?}', SpaController::class)
    ->where('any', '.*')
    ->name('spa');
