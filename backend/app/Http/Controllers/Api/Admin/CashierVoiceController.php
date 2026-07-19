<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use GuzzleHttp\Client;
use GuzzleHttp\Exception\ClientException;

class CashierVoiceController extends Controller
{
    /**
     * Process voice command for cashier (STT + LLM product matching via Gemini)
     */
    public function processVoiceCommand(Request $request)
    {
        $apiKey = \App\Models\SystemSetting::getVal('gemini_api_key') ?: env('GEMINI_API_KEY');

        if (!$apiKey) {
            return response()->json([
                'message' => 'Kunci Gemini API belum dikonfigurasi di SuperAdmin.'
            ], 422);
        }

        if (!$request->hasFile('audio') && !$request->filled('text')) {
            return response()->json([
                'message' => 'Diperlukan rekaman suara atau teks perintah kasir.'
            ], 422);
        }

        // Resolve Tenant ID
        $user = $request->user();
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $employee = \App\Models\Employee::where('user_id', $user->id)->first();
            $tenantId = $employee?->tenant_id;
        }

        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        // Quota & Subscription Check
        $subscription = \App\Models\TenantSubscription::with('plan')
            ->where('tenant_id', $tenantId)
            ->where('status', 'active')
            ->orderByDesc('created_at')
            ->first();

        if (!$subscription || !$subscription->plan) {
            return response()->json(['message' => 'Fitur AI Perintah Suara Kasir memerlukan paket berlangganan aktif.'], 403);
        }

        $plan = $subscription->plan;

        if (!$plan->has_ai_product_scan && !$plan->has_ai_analyst) {
            return response()->json([
                'message' => 'Fitur AI Perintah Suara Kasir tidak tersedia di paket Anda. Silakan upgrade paket.'
            ], 403);
        }

        $maxScans = (int) ($plan->max_ai_scan_monthly ?? 0);
        if ($maxScans !== -1) {
            if ($maxScans === 0) {
                return response()->json(['message' => 'Paket Anda tidak memiliki kuota AI Suara Kasir. Silakan upgrade paket.'], 403);
            }
            $resetAt = $subscription->ai_scan_reset_at;
            if (!$resetAt || now()->greaterThan($resetAt)) {
                $subscription->update(['ai_scan_used' => 0, 'ai_scan_reset_at' => now()->addDays(30)]);
                $subscription->refresh();
            }
            $used = (int) ($subscription->ai_scan_used ?? 0);
            if ($used >= $maxScans) {
                return response()->json([
                    'message' => "Kuota AI Suara Kasir Anda sudah habis ({$used}/{$maxScans}). Reset pada " . $subscription->ai_scan_reset_at?->format('d M Y')
                ], 429);
            }
        }

        // Fetch tenant's active products
        $products = \App\Models\Product::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->with(['unit', 'variants'])
            ->get(['id', 'name', 'sell_price', 'barcode', 'sku', 'unit_id'])
            ->map(function ($p) {
                return [
                    'id' => $p->id,
                    'name' => $p->name,
                    'price' => (float) $p->sell_price,
                    'unit' => $p->unit ? $p->unit->name : null,
                    'variants' => $p->variants->map(fn($v) => [
                        'id' => $v->id,
                        'name' => $v->name . ' ' . $v->value,
                        'price' => (float) ($v->price ?? $p->sell_price)
                    ])->toArray()
                ];
            });

        $catalogJson = json_encode($products);

        $systemInstruction = "You are an AI Cashier Voice Parser for an Indonesian POS system (InKasir).
Your task is to analyze what the cashier said or typed in Indonesian (or local dialect) and match the requested products to the store catalog provided below.

STORE PRODUCT CATALOG:
{$catalogJson}

RULES:
1. Identify every product and quantity requested.
2. If quantity is omitted (e.g. 'Aqua', 'Garam'), set qty = 1.
3. Understand Indonesian number words: satu=1, dua=2, tiga=3, empat=4, lima=5, enam=6, tujuh=7, delapan=8, sembilan=9, sepuluh=10, sebox=1, sebotol=1, sebungkus=1, saset=1, dst.
4. Match to exact or best fuzzy product from the catalog.
5. Return ONLY pure valid JSON in this exact structure without markdown code blocks:
{
  \"transcript\": \"[Text spoken or typed]\",
  \"items\": [
    {
      \"product_id\": 12,
      \"product_name\": \"Aqua 600ml\",
      \"variant_id\": null,
      \"qty\": 1,
      \"unit_price\": 3000
    }
  ],
  \"unmatched\": []
}";

        $parts = [];

        if ($request->hasFile('audio')) {
            $file = $request->file('audio');
            $originalName = strtolower($file->getClientOriginalName() ?: '');
            
            // Robust MIME type for Gemini audio inlineData
            if (str_contains($originalName, '.mp3')) {
                $mimeType = 'audio/mp3';
            } elseif (str_contains($originalName, '.wav')) {
                $mimeType = 'audio/wav';
            } elseif (str_contains($originalName, '.ogg')) {
                $mimeType = 'audio/ogg';
            } elseif (str_contains($originalName, '.3gp') || str_contains($originalName, '.3gpp')) {
                $mimeType = 'audio/3gpp';
            } elseif (str_contains($originalName, '.aac')) {
                $mimeType = 'audio/aac';
            } else {
                $mimeType = 'audio/m4a'; // default standard format for expo-av
            }

            $audioBase64 = base64_encode(file_get_contents($file->getRealPath()));

            $parts[] = ['text' => $systemInstruction];
            $parts[] = [
                'inlineData' => [
                    'mimeType' => $mimeType,
                    'data' => $audioBase64
                ]
            ];
        } else {
            $textInput = $request->input('text');
            $parts[] = ['text' => $systemInstruction . "\n\nCASHIER COMMAND: \"{$textInput}\""];
        }

        $client = new Client();
        $models = ['gemini-1.5-flash', 'gemini-2.0-flash', 'gemini-1.5-pro'];
        $response = null;
        $lastException = null;

        foreach ($models as $model) {
            try {
                $res = $client->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key=" . $apiKey, [
                    'headers' => ['Content-Type' => 'application/json'],
                    'json' => [
                        'contents' => [['parts' => $parts]],
                        'generationConfig' => [
                            'responseMimeType' => 'application/json',
                            'temperature' => 0.1
                        ]
                    ]
                ]);
                $response = $res;
                break; // Model request succeeded!
            } catch (ClientException $e) {
                $lastException = $e;
                $statusCode = $e->getResponse() ? $e->getResponse()->getStatusCode() : 0;
                if ($statusCode === 404) {
                    // Try next model if 404
                    continue;
                }
                $errorMsg = $e->getResponse() ? (string) $e->getResponse()->getBody() : $e->getMessage();
                Log::error("Gemini API Error ({$model}): " . $errorMsg);
                return response()->json([
                    'message' => 'Gagal memproses suara kasir dengan AI: ' . $errorMsg
                ], 422);
            } catch (\Exception $e) {
                $lastException = $e;
            }
        }

        if (!$response) {
            Log::error('Gemini Voice Command Error: All models failed. ' . ($lastException ? $lastException->getMessage() : ''));
            return response()->json([
                'message' => 'Gagal terhubung ke AI Gemini. ' . ($lastException ? $lastException->getMessage() : '')
            ], 500);
        }

        try {
            $result = json_decode($response->getBody()->getContents(), true);
            $content = $result['candidates'][0]['content']['parts'][0]['text'] ?? null;

            if (!$content) {
                return response()->json(['message' => 'Respons AI Voice kosong.'], 500);
            }

            $parsedData = json_decode($content, true);

            // Increment usage
            if ($maxScans !== -1) {
                $subscription->increment('ai_scan_used');
            }

            return response()->json([
                'status' => 'success',
                'data' => $parsedData
            ]);

        } catch (\Exception $e) {
            Log::error('Gemini Voice Command Parse Error: ' . $e->getMessage());
            return response()->json([
                'message' => 'Gagal memproses respons AI: ' . $e->getMessage()
            ], 500);
        }
    }
}
