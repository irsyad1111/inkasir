<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SystemSetting extends Model
{
    use HasFactory;

    protected $fillable = ['key', 'value'];

    /**
     * Helper to get a setting value.
     */
    public static function getVal(string $key, $default = null)
    {
        $setting = self::where('key', $key)->first();
        return $setting ? $setting->value : $default;
    }

    /**
     * Helper to set a setting value.
     */
    public static function setVal(string $key, $value)
    {
        return self::updateOrCreate(['key' => $key], ['value' => $value]);
    }

    /**
     * Helper to parse variables in template string.
     */
    public static function parseTemplate(string $template, array $data): string
    {
        foreach ($data as $key => $val) {
            $template = str_replace('{' . $key . '}', $val ?? '', $template);
        }
        return $template;
    }
    /**
     * Resolve active gateway using enabled status toggles.
     */
    public static function resolveActiveGateway($requestedGateway = null): string
    {
        $gateways = ['duitku', 'midtrans', 'tripay', 'manual'];

        if ($requestedGateway && in_array($requestedGateway, $gateways)) {
            $isEnabled = self::getVal("payment_gateway_{$requestedGateway}_enabled", '0') === '1';
            if ($isEnabled) {
                return $requestedGateway;
            }
        }

        $active = self::getVal('active_payment_gateway', 'duitku');
        if (self::getVal("payment_gateway_{$active}_enabled", '0') === '1') {
            return $active;
        }

        foreach ($gateways as $gw) {
            if (self::getVal("payment_gateway_{$gw}_enabled", '0') === '1') {
                return $gw;
            }
        }

        return 'manual';
    }
}

