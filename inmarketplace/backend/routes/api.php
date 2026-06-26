<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\StorefrontController;
use App\Http\Controllers\Api\DuitkuWebhookController;
use App\Http\Controllers\Api\MarketplaceSyncController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\SuperAdminController;
use App\Http\Controllers\Api\MemberAuthController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\IntegrationController;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
|
| Here is where you can register API routes for your application. These
| routes are loaded by the RouteServiceProvider and all of them will
| be assigned to the "api" middleware group. Make something great!
|
|
*/

// Public Storefront Endpoints
Route::get('/store-info', [StorefrontController::class, 'storeInfo']);
Route::get('/products', [StorefrontController::class, 'products']);
Route::get('/products/{id}', [StorefrontController::class, 'productDetail']);
Route::post('/shipping/cost', [StorefrontController::class, 'shippingCost']);
Route::get('/public/plans', [StorefrontController::class, 'getPublicPlans']);

// Buyer OTP Login/Registration Endpoints
Route::post('/member/otp/send', [MemberAuthController::class, 'sendOtp']);
Route::post('/member/otp/verify', [MemberAuthController::class, 'verifyOtp']);

// Protected Storefront Endpoints
Route::middleware('auth.member')->group(function () {
    Route::post('/checkout', [StorefrontController::class, 'checkout']);
    Route::get('/member/me', [MemberAuthController::class, 'getMe']);
    Route::get('/member/orders', [StorefrontController::class, 'memberOrders']);
    Route::get('/member/orders/{transactionCode}/tracking', [StorefrontController::class, 'memberOrderTracking']);
});

// Internal Cross-API Sync Endpoints (Database separation sync helper)
Route::post('/internal/sync-settings', [StorefrontController::class, 'syncSettings']);
Route::post('/internal/sync-module', [StorefrontController::class, 'syncModule']);
Route::post('/internal/products/sync', [\App\Http\Controllers\Api\InternalSyncController::class, 'syncProductCreatedOrUpdated']);
Route::post('/internal/products/delete', [\App\Http\Controllers\Api\InternalSyncController::class, 'syncProductDeleted']);
Route::post('/internal/stock/sync', [\App\Http\Controllers\Api\InternalSyncController::class, 'syncStockUpdated']);
Route::post('/internal/price/sync', [\App\Http\Controllers\Api\InternalSyncController::class, 'syncPriceUpdated']);
Route::post('/internal/tiktok/sync-product-stock', [MarketplaceSyncController::class, 'syncProductStockEndpoint']);



// Payment Webhooks & Simulation
Route::post('/callback/duitku', [DuitkuWebhookController::class, 'handleCallback'])->name('api.callback.duitku');
Route::get('/callback/duitku/mock-checkout', [DuitkuWebhookController::class, 'mockCheckoutPage']);

// TikTok Shop OAuth Redirection (Public redirect target)
Route::get('/callback/tiktok', [MarketplaceSyncController::class, 'handleTikTokCallback']);

// Standalone Public Auth Endpoints
Route::post('/auth/register', [AuthController::class, 'register']);
Route::post('/auth/login', [AuthController::class, 'login']);
Route::post('/superadmin/login', [SuperAdminController::class, 'login']);

// Protected Endpoints (Merchant Controls & Superadmin Portal)
Route::middleware('auth.marketplace')->group(function () {
    // Auth Management
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::post('/auth/update-profile', [AuthController::class, 'updateProfile']);
    Route::get('/auth/me', [AuthController::class, 'me']);

    // Merchant / Admin Stats & Controls
    Route::get('/admin/stats', [StorefrontController::class, 'adminStats']);
    Route::post('/admin/inmarketplace/save-settings', [StorefrontController::class, 'saveSettingsLocal']);
    Route::post('/sync-marketplace', [MarketplaceSyncController::class, 'syncMarketplace']);
    Route::post('/admin/sync-from-inkasir', [StorefrontController::class, 'syncFromInKasir']);

    // Product & Category Management
    Route::get('/admin/products', [ProductController::class, 'index']);
    Route::post('/admin/products', [ProductController::class, 'store']);
    Route::get('/admin/products/{id}', [ProductController::class, 'show']);
    Route::put('/admin/products/{id}', [ProductController::class, 'update']);
    Route::delete('/admin/products/{id}', [ProductController::class, 'destroy']);
    
    Route::get('/admin/categories', [ProductController::class, 'listCategories']);
    Route::post('/admin/categories', [ProductController::class, 'storeCategory']);
    Route::put('/admin/categories/{id}', [ProductController::class, 'updateCategory']);
    Route::delete('/admin/categories/{id}', [ProductController::class, 'destroyCategory']);
    
    // TikTok Shop Actions
    Route::post('/tiktok/disconnect', [MarketplaceSyncController::class, 'disconnectTikTok']);
    Route::post('/tiktok/connect-mock', [MarketplaceSyncController::class, 'connectTikTokMock']);
    Route::post('/tiktok/update-settings', [MarketplaceSyncController::class, 'updateTikTokSettings']);
    
    // TikTok Shop Product & Orders Fetching
    Route::post('/tiktok/fetch-products', [MarketplaceSyncController::class, 'fetchTikTokProducts']);
    Route::post('/tiktok/import-product', [MarketplaceSyncController::class, 'importTikTokProduct']);
    Route::post('/tiktok/sync-product-stock', [MarketplaceSyncController::class, 'syncProductStockEndpoint']);
    Route::post('/tiktok/sync-orders', [MarketplaceSyncController::class, 'syncTikTokOrders']);
    Route::post('/tiktok/pull-stock', [MarketplaceSyncController::class, 'pullTikTokStock']);

    // ─── Per-Merchant Integration Settings ───────────────────────────────────────
    Route::get('/admin/integrations', [IntegrationController::class, 'index']);
    Route::post('/admin/integrations/whatsapp', [IntegrationController::class, 'saveWhatsapp']);
    Route::post('/admin/integrations/whatsapp/disconnect', [IntegrationController::class, 'disconnectWhatsapp']);
    Route::post('/admin/integrations/duitku', [IntegrationController::class, 'saveDuitku']);
    Route::get('/admin/integrations/whatsapp/test', [IntegrationController::class, 'testWhatsapp']);
    Route::post('/admin/integrations/tiktok/disconnect', [IntegrationController::class, 'disconnectTikTok']);

    // ─── Store Builder & Media Manager ───────────────────────────────────────────
    Route::get('/admin/page-builder', [StorefrontController::class, 'getPageConfig']);
    Route::post('/admin/page-builder/save', [StorefrontController::class, 'savePageConfig']);
    Route::post('/admin/media/upload', [StorefrontController::class, 'uploadMedia']);
    Route::get('/admin/media', [StorefrontController::class, 'listMedia']);
    Route::post('/admin/orders/{id}/tracking', [StorefrontController::class, 'updateOrderTracking']);


    // Super Admin Routes
    Route::prefix('superadmin')->group(function () {
        Route::get('/stats', [SuperAdminController::class, 'stats']);
        Route::get('/tenants', [SuperAdminController::class, 'tenants']);
        Route::get('/subscriptions/pending', [SuperAdminController::class, 'pendingSubscriptions']);
        Route::post('/subscriptions/{id}/approve', [SuperAdminController::class, 'approveSubscription']);
        Route::get('/pricing', [SuperAdminController::class, 'getPricing']);
        Route::put('/pricing', [SuperAdminController::class, 'updatePricing']);
        Route::get('/settings', [SuperAdminController::class, 'getSettings']);
        Route::put('/settings', [SuperAdminController::class, 'updateSettings']);
        
        // Plans CRUD
        Route::get('/plans', [SuperAdminController::class, 'getPlans']);
        Route::post('/plans', [SuperAdminController::class, 'createPlan']);
        Route::put('/plans/{id}', [SuperAdminController::class, 'updatePlan']);
        Route::delete('/plans/{id}', [SuperAdminController::class, 'deletePlan']);

        // User Management
        Route::get('/users', [SuperAdminController::class, 'getUsers']);
        Route::put('/users/{id}', [SuperAdminController::class, 'updateUser']);
        Route::put('/users/{id}/subscription', [SuperAdminController::class, 'updateUserSubscription']);
        Route::delete('/users/{id}', [SuperAdminController::class, 'deleteUser']);
        Route::get('/products', [SuperAdminController::class, 'getProducts']);
    });
});
