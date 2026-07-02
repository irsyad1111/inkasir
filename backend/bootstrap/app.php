<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'ensure.tenant.active' => \App\Http\Middleware\EnsureTenantIsActive::class,
            'check.admin.access'   => \App\Http\Middleware\CheckAdminAccess::class,
            'role'                 => \Spatie\Permission\Middleware\RoleMiddleware::class,
            'permission'           => \Spatie\Permission\Middleware\PermissionMiddleware::class,
            'role_or_permission'   => \Spatie\Permission\Middleware\RoleOrPermissionMiddleware::class,
            // Sanctum token abilities
            'abilities'            => \Laravel\Sanctum\Http\Middleware\CheckAbilities::class,
            'ability'              => \Laravel\Sanctum\Http\Middleware\CheckForAnyAbility::class,
            'log.diagnostic'       => \App\Http\Middleware\LogDiagnosticMiddleware::class,
        ]);    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })->create();
