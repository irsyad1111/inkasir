<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\EmailBlast;
use App\Mail\BlastMail;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Log;

class EmailBlastController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $blasts = EmailBlast::orderBy('created_at', 'desc')->get();
        return response()->json($blasts);
    }

    /**
     * Send email blast to a target group.
     */
    public function send(Request $request)
    {
        $data = $request->validate([
            'subject'         => 'required|string|max:200',
            'title'           => 'nullable|string|max:200',
            'body'            => 'required|string',
            'target'          => 'required|string|in:all,owners,sales,specific',
            'specific_emails' => 'required_if:target,specific|nullable|string',
        ]);

        $subject = $data['subject'];
        $title   = $data['title'] ?? 'Pemberitahuan Platform';
        $body    = $data['body'];
        $target  = $data['target'];

        $emails = [];

        if ($target === 'all') {
            $emails = User::where('status', 'active')
                ->whereNotNull('email')
                ->where('email', '!=', '')
                ->pluck('email')
                ->unique()
                ->toArray();
        } elseif ($target === 'owners') {
            $emails = User::role('admin')
                ->where('status', 'active')
                ->whereNotNull('email')
                ->where('email', '!=', '')
                ->pluck('email')
                ->unique()
                ->toArray();
        } elseif ($target === 'sales') {
            $emails = User::role('sales')
                ->where('status', 'active')
                ->whereNotNull('email')
                ->where('email', '!=', '')
                ->pluck('email')
                ->unique()
                ->toArray();
        } elseif ($target === 'specific') {
            // Split by comma, semi-colon, or spaces
            $rawEmails = preg_split('/[\s,;]+/', $data['specific_emails']);
            $emails = array_filter(array_map('trim', $rawEmails), function ($email) {
                return filter_var($email, FILTER_VALIDATE_EMAIL);
            });
            $emails = array_values(array_unique($emails));
        }

        if (empty($emails)) {
            return response()->json([
                'message' => 'Tidak ada email penerima yang ditemukan untuk target terpilih.'
            ], 422);
        }

        $successCount = 0;
        $failCount = 0;

        foreach ($emails as $email) {
            try {
                Mail::to($email)->send(new BlastMail($subject, $title, $body));
                $successCount++;
            } catch (\Exception $e) {
                Log::error("Email blast failed to {$email}: " . $e->getMessage());
                $failCount++;
            }
        }

        // Save log to database
        $blast = EmailBlast::create([
            'subject'         => $subject,
            'title'           => $title,
            'body'            => $body,
            'target'          => $target,
            'specific_emails' => $target === 'specific' ? $emails : null,
            'sent_count'      => $successCount,
            'failed_count'    => $failCount,
            'status'          => ($failCount === 0) ? 'completed' : (($successCount === 0) ? 'failed' : 'completed'),
        ]);

        // Log AI Usage for analytics
        \App\Models\AiUsageLog::logUsage('ai_marketing', 'Smart AI Marketing Blaster', $request->user(), "Email Blast ke {$target}: {$subject}");

        return response()->json([
            'message' => "Proses pengiriman blast selesai. Berhasil: {$successCount}, Gagal: {$failCount}",
            'data'    => $blast
        ]);
    }

    /**
     * Send a single test email for layout verification.
     */
    public function testSend(Request $request)
    {
        $data = $request->validate([
            'email'   => 'required|email',
            'subject' => 'required|string|max:200',
            'title'   => 'nullable|string|max:200',
            'body'    => 'required|string',
        ]);

        $testEmail = $data['email'];
        $subject   = $data['subject'];
        $title     = $data['title'] ?? 'Test Email Preview';
        $body      = $data['body'];

        try {
            Mail::to($testEmail)->send(new BlastMail($subject, $title, $body));
            return response()->json([
                'message' => "Test email berhasil dikirim ke {$testEmail}."
            ]);
        } catch (\Exception $e) {
            Log::error("Test email sending failed to {$testEmail}: " . $e->getMessage());
            return response()->json([
                'message' => "Gagal mengirim test email: " . $e->getMessage()
            ], 500);
        }
    }
}
