<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

abstract class Controller
{
    protected function getFrontendUrl(Request $request): string
    {
        if ($request->has('frontend_url')) {
            return rtrim($request->input('frontend_url'), '/');
        }

        $referer = $request->header('referer');
        if ($referer) {
            $parsed = parse_url($referer);
            if (isset($parsed['scheme'], $parsed['host'])) {
                $port = isset($parsed['port']) ? ':' . $parsed['port'] : '';
                return $parsed['scheme'] . '://' . $parsed['host'] . $port;
            }
        }
        return rtrim(config('app.frontend_url', config('app.url', 'http://localhost')), '/');
    }
}
