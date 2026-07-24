<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use GuzzleHttp\Client;

class CashierVoiceController extends Controller
{
    /**
     * Process voice command for cashier using Whisper STT + Deterministic Multi-Item PHP Parser
     * Flow: Kasir -> "Aqua 1 Indomie 2 Sampoerna 5" -> Whisper STT -> PHP Parser -> Cart updated atomically!
     */
    public function processVoiceCommand(Request $request)
    {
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

        $transcript = '';

        // Step 1: Transcribe Audio using Whisper API / Local Whisper CLI if audio file sent
        if ($request->hasFile('audio')) {
            $file = $request->file('audio');
            $transcript = $this->transcribeAudioWithWhisper($file);

            if (empty($transcript)) {
                return response()->json([
                    'message' => 'Gagal mengubah suara ke teks via Whisper STT. Pastikan ucapan terdengar jelas.'
                ], 422);
            }
        } else {
            $transcript = trim($request->input('text'));
        }

        // Step 2: Parse transcript into multiple products & quantities using Multi-Item PHP Parser
        $parsedItems = $this->parseVoiceTranscript($transcript, $tenantId);

        // Log AI Usage for analytics
        \App\Models\AiUsageLog::logUsage('cashier_voice', 'Perintah Suara Kasir AI', $user, "Perintah Kasir: {$transcript}");

        return response()->json([
            'status' => 'success',
            'data' => [
                'transcript' => $transcript,
                'items'      => $parsedItems['items'],
                'unmatched'  => $parsedItems['unmatched']
            ]
        ]);
    }

    /**
     * Whisper STT transcription via OpenAI Whisper API or Local Whisper CLI
     */
    private function transcribeAudioWithWhisper($file): string
    {
        $openaiKey = \App\Models\SystemSetting::getVal('openai_api_key') 
            ?: env('OPENAI_API_KEY') 
            ?: \App\Models\SystemSetting::getVal('gemini_api_key');

        $filePath = $file->getRealPath();

        // 1. Try OpenAI Whisper API if OpenAI key available
        if ($openaiKey && str_starts_with($openaiKey, 'sk-')) {
            try {
                $client = new Client();
                $response = $client->post('https://api.openai.com/v1/audio/transcriptions', [
                    'headers' => [
                        'Authorization' => 'Bearer ' . $openaiKey,
                    ],
                    'multipart' => [
                        [
                            'name'     => 'file',
                            'contents' => fopen($filePath, 'r'),
                            'filename' => 'audio.m4a',
                        ],
                        [
                            'name'     => 'model',
                            'contents' => 'whisper-1',
                        ],
                        [
                            'name'     => 'language',
                            'contents' => 'id', // Indonesian
                        ],
                    ],
                ]);

                $resData = json_decode($response->getBody()->getContents(), true);
                if (!empty($resData['text'])) {
                    Log::info('[WHISPER STT OpenAI] Transcript: ' . $resData['text']);
                    return trim($resData['text']);
                }
            } catch (\Exception $e) {
                Log::warning('OpenAI Whisper API failed: ' . $e->getMessage());
            }
        }

        // 2. Try local Whisper.cpp / Whisper CLI if installed on server
        try {
            $whisperBin = exec('which whisper 2>/dev/null') ?: exec('which whisper-cpp 2>/dev/null');
            if ($whisperBin && function_exists('exec')) {
                $cmd = escapeshellcmd("{$whisperBin} --model base --language id --output_txt --file ") . escapeshellarg($filePath);
                $output = [];
                exec($cmd, $output);
                $text = trim(implode(' ', $output));
                if (!empty($text)) {
                    Log::info('[WHISPER STT Local] Transcript: ' . $text);
                    return $text;
                }
            }
        } catch (\Exception $e) {
            Log::warning('Local Whisper CLI failed: ' . $e->getMessage());
        }

        // 3. Fallback: Gemini fast speech-to-text
        $geminiKey = \App\Models\SystemSetting::getVal('gemini_api_key') ?: env('GEMINI_API_KEY');
        if ($geminiKey) {
            $sttModels = ['gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest'];
            $client = new Client();
            $audioBase64 = base64_encode(file_get_contents($filePath));

            foreach ($sttModels as $sttModel) {
                try {
                    $response = $client->post("https://generativelanguage.googleapis.com/v1beta/models/{$sttModel}:generateContent?key=" . $geminiKey, [
                        'headers' => ['Content-Type' => 'application/json'],
                        'json' => [
                            'contents' => [[
                                'parts' => [
                                    ['text' => 'Transcribe this Indonesian voice audio accurately into Indonesian text only. Do not add any explanation or preamble.'],
                                    ['inlineData' => ['mimeType' => 'audio/m4a', 'data' => $audioBase64]]
                                ]
                            ]]
                        ]
                    ]);
                    $result = json_decode($response->getBody()->getContents(), true);
                    $text = $result['candidates'][0]['content']['parts'][0]['text'] ?? null;
                    if ($text) {
                        Log::info("[WHISPER STT Gemini Fallback {$sttModel}] Transcript: " . $text);
                        return trim($text);
                    }
                } catch (\Exception $e) {
                    Log::warning("Gemini Whisper Fallback Transcribe with {$sttModel} failed: " . $e->getMessage());
                }
            }
        }

        return '';
    }

    /**
     * Deterministic Multi-Item Voice Parser in PHP
     * Splits continuous spoken items ("Aqua 1 Indomie 2 Sampoerna 5") and fuzzy matches each to store catalog
     */
    private function parseVoiceTranscript(string $transcript, int $tenantId): array
    {
        // Fetch active products of tenant
        $allProducts = \App\Models\Product::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->with(['unit', 'variants'])
            ->get();

        Log::info("[VOICE PARSER] Processing transcript: \"{$transcript}\"");

        // Indonesian number words to digits mapping
        $numWordsMap = [
            'sebelas' => 11, 'dua belas' => 12, 'tiga belas' => 13, 'empat belas' => 14, 'lima belas' => 15,
            'dua puluh' => 20, 'tiga puluh' => 30, 'setengah lusin' => 6, 'satu lusin' => 12, 'dua lusin' => 24,
            'satu' => 1, 'dua' => 2, 'tiga' => 3, 'empat' => 4, 'lima' => 5,
            'enam' => 6, 'tujuh' => 7, 'delapan' => 8, 'sembilan' => 9, 'sepuluh' => 10,
            'sebotol' => 1, 'sebungkus' => 1, 'saset' => 1, 'sebox' => 1, 'sebuah' => 1,
        ];

        $clean = mb_strtolower(trim($transcript));

        // 1. Replace word numbers with digits (e.g. "satu" -> "1", "dua" -> "2")
        foreach ($numWordsMap as $word => $digit) {
            $clean = preg_replace('/\b' . preg_quote($word, '/') . '\b/ui', (string)$digit, $clean);
        }

        // 2. Remove filler unit words
        $clean = preg_replace('/\b(beli|tolong|minta|pinta|ambilkan|kasih|pcs|pc|item|unit|biji|bungkus|botol|pack|kotak|dus|bal)\b/ui', ' ', $clean);

        // 3. Replace conjunctions & punctuation with pipe '|'
        $clean = preg_replace('/[,;\n]|\bdan\b|\bsama\b|\blalu\b|\bterus\b|\btambah\b/ui', '|', $clean);

        // 4. Split continuous digits: "aqua 1 indomie 2" -> "aqua 1 | indomie 2" (preserve hyphenated codes like T7-2)
        $clean = preg_replace('/(?<!-)\b(\d+)\s+([a-z])(?!-)/ui', '$1 | $2', $clean);

        $chunks = array_filter(array_map('trim', explode('|', $clean)));
        Log::info('[VOICE PARSER] Extracted Chunks:', $chunks);

        $matchedItems = [];
        $unmatched = [];

        foreach ($chunks as $chunk) {
            if (empty($chunk)) continue;

            $qty = 1;
            $productQuery = $chunk;

            // Extract numeric quantity from chunk
            if (preg_match('/(?<!-)\b(\d+)\b(?!-)/', $chunk, $matches)) {
                $qty = (int) $matches[1];
                $productQuery = trim(preg_replace('/(?<!-)\b' . $matches[1] . '\b(?!-)/', '', $chunk));
            }

            $productQuery = trim(preg_replace('/\s+/', ' ', $productQuery));

            if (empty($productQuery)) continue;

            // Match against store catalog
            $bestMatch = null;
            $bestScore = 0;

            foreach ($allProducts as $product) {
                $pName = mb_strtolower($product->name);
                $pSku  = mb_strtolower($product->sku ?? '');
                $pBc   = mb_strtolower($product->barcode ?? '');
                
                // Exact SKU, Barcode, or Name match
                if ($pName === $productQuery || ($pSku && $pSku === $productQuery) || ($pBc && $pBc === $productQuery)) {
                    $bestMatch = $product;
                    $bestScore = 100;
                    break;
                }

                // Substring / Contains match (only for query length >= 3 to prevent false matches)
                if (mb_strlen($productQuery) >= 3 && (str_contains($pName, $productQuery) || (mb_strlen($pName) >= 3 && str_contains($productQuery, $pName)) || ($pSku && str_contains($pSku, $productQuery)))) {
                    $score = 80;
                    if ($score > $bestScore) {
                        $bestScore = $score;
                        $bestMatch = $product;
                    }
                }

                // Fuzzy Similarity (similar_text) — requires at least 60% similarity score
                similar_text($productQuery, $pName, $percent);
                if ($percent > $bestScore && $percent >= 60.0) {
                    $bestScore = $percent;
                    $bestMatch = $product;
                }
            }

            if ($bestMatch) {
                // Check if product is already in matchedItems array
                $existingIdx = -1;
                foreach ($matchedItems as $idx => $m) {
                    if ($m['product_id'] === $bestMatch->id) {
                        $existingIdx = $idx;
                        break;
                    }
                }

                if ($existingIdx >= 0) {
                    $matchedItems[$existingIdx]['qty'] += max(1, $qty);
                } else {
                    $matchedItems[] = [
                        'product_id'   => $bestMatch->id,
                        'product_name' => $bestMatch->name,
                        'qty'          => max(1, $qty),
                        'unit_price'   => (float) $bestMatch->sell_price,
                        'unit'         => $bestMatch->unit ? $bestMatch->unit->name : null,
                        'match_score'  => round($bestScore, 1)
                    ];
                }
            } else {
                $unmatched[] = [
                    'query' => $productQuery,
                    'qty'   => $qty
                ];
            }
        }

        Log::info('[VOICE PARSER] Final Matched Items:', $matchedItems);

        return [
            'items'     => $matchedItems,
            'unmatched' => $unmatched
        ];
    }
}
