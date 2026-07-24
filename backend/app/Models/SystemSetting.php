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
    private static function isGatewayConfigured(string $gw): bool
    {
        if ($gw === 'manual') {
            return true;
        }
        if ($gw === 'duitku') {
            return !empty(self::getVal('duitku_merchant_code')) && !empty(self::getVal('duitku_api_key'));
        }
        if ($gw === 'xendit') {
            return !empty(self::getVal('xendit_api_key'));
        }
        if ($gw === 'midtrans') {
            return !empty(self::getVal('midtrans_server_key')) && !empty(self::getVal('midtrans_client_key')) && !empty(self::getVal('midtrans_merchant_id'));
        }
        if ($gw === 'tripay') {
            return !empty(self::getVal('tripay_api_key')) && !empty(self::getVal('tripay_private_key')) && !empty(self::getVal('tripay_merchant_code'));
        }
        return false;
    }

    public static function resolveActiveGateway($requestedGateway = null): string
    {
        $gateways = ['duitku', 'xendit', 'tripay', 'midtrans', 'manual'];
        
        if ($requestedGateway && str_starts_with($requestedGateway, 'tripay_')) {
            $requestedGateway = 'tripay';
        }
        
        $defaults = [
            'payment_gateway_duitku_enabled'   => '1',
            'payment_gateway_xendit_enabled'   => '1',
            'payment_gateway_midtrans_enabled' => '0',
            'payment_gateway_tripay_enabled'   => '1',
            'payment_gateway_manual_enabled'   => '1',
            'active_payment_gateway'           => 'tripay',
        ];

        if ($requestedGateway && in_array($requestedGateway, $gateways)) {
            $isEnabled = self::getVal("payment_gateway_{$requestedGateway}_enabled", $defaults["payment_gateway_{$requestedGateway}_enabled"] ?? '0') === '1';
            if ($isEnabled && self::isGatewayConfigured($requestedGateway)) {
                return $requestedGateway;
            }
        }

        $active = self::getVal('active_payment_gateway', $defaults['active_payment_gateway']);
        $activeEnabledVal = self::getVal("payment_gateway_{$active}_enabled", $defaults["payment_gateway_{$active}_enabled"] ?? '0');
        if ($activeEnabledVal === '1' && self::isGatewayConfigured($active)) {
            return $active;
        }

        foreach ($gateways as $gw) {
            $isEnabled = self::getVal("payment_gateway_{$gw}_enabled", $defaults["payment_gateway_{$gw}_enabled"] ?? '0') === '1';
            if ($isEnabled && self::isGatewayConfigured($gw)) {
                return $gw;
            }
        }

        return 'tripay';
    }
}

