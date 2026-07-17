<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\TenantQrisWithdrawal;
use App\Http\Controllers\Api\Public\XenditCallbackController;
use Illuminate\Http\Request;

class SimulateXenditDisbursement extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'xendit:simulate-disbursement {withdrawal_id} {status=COMPLETED}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Simulate a Xendit disbursement webhook callback locally';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $withdrawalId = $this->argument('withdrawal_id');
        $status = $this->argument('status');

        $id = $withdrawalId;
        if (str_contains($withdrawalId, 'WD-')) {
            $parts = explode('-', $withdrawalId);
            $id = isset($parts[1]) ? (int) $parts[1] : null;
        }

        $withdrawal = TenantQrisWithdrawal::find($id);
        if (!$withdrawal) {
            $this->error("Withdrawal with ID {$withdrawalId} (Parsed ID: {$id}) not found.");
            return 1;
        }

        $this->info("Simulating callback for Withdrawal ID: {$withdrawal->id} (Status: {$status})...");

        // Build the callback payload mimicking Xendit
        $payload = [
            'id' => 'disb_simulated_' . time(),
            'external_id' => 'WD-' . $withdrawal->id . '-' . time(),
            'amount' => (float) $withdrawal->net_amount,
            'status' => $status,
            'failure_code' => $status === 'FAILED' ? 'TEST_SIMULATED_FAILURE' : null,
            'bank_code' => $withdrawal->bank_name,
            'account_holder_name' => $withdrawal->bank_account_name,
        ];

        // Instantiate Request programmatically with raw content body to support application/json
        $request = Request::create(
            '/api/payment/xendit/callback',
            'POST',
            [],
            [],
            [],
            [],
            json_encode($payload)
        );
        $request->headers->set('Content-Type', 'application/json');

        // Pass the actual webhook token to bypass validation check
        $token = \App\Models\SystemSetting::getVal('xendit_webhook_token');
        if ($token) {
            $request->headers->set('x-callback-token', $token);
        }

        // Call the callback controller handler directly
        $controller = app(XenditCallbackController::class);
        $response = $controller->handleCallback($request);

        $this->info("Webhook Response: " . $response->getContent());
        return 0;
    }
}
