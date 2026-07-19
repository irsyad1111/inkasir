<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use GuzzleHttp\Client;

class CashierVoiceController extends Controller
{
    /**
     * Process voice command for cashier using Whisper STT + Deterministic PHP Parser
     * Flow: Kasir -> "Aqua satu" -> Whisper STT -> "Aqua satu" -> PHP Parser -> { produk: "Aqua", qty: 1 } -> Cart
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

        // Step 2: Parse transcript into products & quantities using PHP Parser
        $parsedItems = $this->parseVoiceTranscript($transcript, $tenantId);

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
                    return $text;
                }
            }
        } catch (\Exception $e) {
            Log::warning('Local Whisper CLI failed: ' . $e->getMessage());
        }

        // 3. Fallback: If Whisper API key not available or local whisper binary fails,
        // use Gemini fast speech-to-text API
        $geminiKey = \App\Models\SystemSetting::getVal('gemini_api_key') ?: env('GEMINI_API_KEY');
        if ($geminiKey) {
            try {
                $client = new Client();
                $audioBase64 = base64_encode(file_get_contents($filePath));
                $response = $client->post("https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=" . $geminiKey, [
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
                    return trim($text);
                }
            } catch (\Exception $e) {
                Log::warning('Gemini Whisper Fallback Transcribe failed: ' . $e->getMessage());
            }
        }

        return '';
    }

    /**
     * Deterministic PHP Voice Parser
     * Extracts quantity & fuzzy matches product from store catalog
     */
    private function parseVoiceTranscript(string $transcript, int $tenantId): array
    {
        // Fetch active products of tenant
        $allProducts = \App\Models\Product::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->with(['unit', 'variants'])
            ->get();

        // Indonesian number words to integer dictionary
        $numWords = [
            'satu' => 1, 'sa' => 1, 'se' => 1, 'sebuah' => 1, 'sebotol' => 1, 'sebungkus' => 1, 'saset' => 1, 'sebox' => 1,
            'dua' => 2, 'tiga' => 3, 'empat' => 4, 'lima' => 5,
            'enam' => 6, 'tujuh' => 7, 'delapan' => 8, 'sembilan' => 9, 'sepuluh' => 10,
            'sebelas' => 11, 'dua belas' => 12, 'tiga belas' => 13, 'empat belas' => 14, 'lima belas' => 15,
            'dua puluh' => 20, 'tiga puluh' => 30, 'setengah lusin' => 6, 'satu lusin' => 12, 'dua lusin' => 24
        ];

        // Clean transcript and split into clauses (by comma, 'dan', 'sama', 'lalu', 'terus')
        $cleanTranscript = mb_strtolower($transcript);
        $clauses = preg_split('/[,;\n]|\bdan\b|\bsama\b|\blalu\b|\bterus\b/i', $cleanTranscript);

        $matchedItems = [];
        $unmatched = [];

        foreach ($clauses as $clause) {
            $clause = trim($clause);
            if (empty($clause)) continue;

            // Remove filler words
            $cleanClause = preg_replace('/\b(beli|tambah|tolong|minta|pinta|ambilkan|kasih|pcs|pc|item|unit|biji|bungkus|botol|pack|kotak|dus)\b/ui', ' ', $clause);
            $cleanClause = preg_replace('/\s+/', ' ', trim($cleanClause));

            $qty = 1;
            $productQuery = $cleanClause;

            // 1. Check for number word (e.g., "Aqua satu" or "satu Aqua")
            foreach ($numWords as $word => $val) {
                if (preg_match('/\b' . preg_quote($word, '/') . '\b/ui', $cleanClause)) {
                    $qty = $val;
                    $productQuery = trim(preg_replace('/\b' . preg_quote($word, '/') . '\b/ui', '', $cleanClause));
                    break;
                }
            }

            // 2. Check for numeric digits (e.g., "Aqua 2" or "2 Aqua")
            if (preg_match('/(\d+)/', $cleanClause, $matches)) {
                $qty = (int) $matches[1];
                $productQuery = trim(preg_replace('/\b' . $matches[1] . '\b/', '', $cleanClause));
            }

            $productQuery = trim(preg_replace('/\s+/', ' ', $productQuery));

            if (empty($productQuery)) continue;

            // 3. Match against catalog (Exact, Partial LIKE, or Fuzzy similarity)
            $bestMatch = null;
            $bestScore = 0;

            foreach ($allProducts as $product) {
                $pName = mb_strtolower($product->name);
                
                // Exact match
                if ($pName === $productQuery) {
                    $bestMatch = $product;
                    $bestScore = 100;
                    break;
                }

                // Substring / Contains match
                if (str_contains($pName, $productQuery) || str_contains($productQuery, $pName)) {
                    $score = 80;
                    if ($score > $bestScore) {
                        $bestScore = $score;
                        $bestMatch = $product;
                    }
                }

                // Fuzzy Similarity (similar_text)
                similar_text($productQuery, $pName, $percent);
                if ($percent > $bestScore && $percent >= 40) {
                    $bestScore = $percent;
                    $bestMatch = $product;
                }
            }

            if ($bestMatch) {
                $matchedItems[] = [
                    'product_id'   => $bestMatch->id,
                    'product_name' => $bestMatch->name,
                    'qty'          => max(1, $qty),
                    'unit_price'   => (float) $bestMatch->sell_price,
                    'unit'         => $bestMatch->unit ? $bestMatch->unit->name : null,
                    'match_score'  => round($bestScore, 1)
                ];
            } else {
                $unmatched[] = [
                    'query' => $productQuery,
                    'qty'   => $qty
                ];
            }
        }

        return [
            'items'     => $matchedItems,
            'unmatched' => $unmatched
        ];
    }
}
