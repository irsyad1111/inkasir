<?php

return [
    'merchant_code' => env('DUITKU_MERCHANT_CODE', ''),
    'api_key'       => env('DUITKU_API_KEY', ''),
    'mode'          => env('DUITKU_MODE', 'sandbox'), // sandbox or production
    'sandbox_url'   => 'https://api-sandbox.duitku.com/api/merchant/createInvoice',
    'prod_url'      => 'https://api-prod.duitku.com/api/merchant/createInvoice',
];
