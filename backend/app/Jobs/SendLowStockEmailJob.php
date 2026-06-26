<?php

namespace App\Jobs;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Mail;
use App\Mail\LowStockAlertMail;

class SendLowStockEmailJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(
        protected string $email,
        protected string $tenantName,
        protected string $branchName,
        protected string $productName,
        protected ?string $sku,
        protected int $currentStock,
        protected int $threshold,
        protected string $loginUrl
    ) {}

    public function handle(): void
    {
        Mail::to($this->email)->send(
            new LowStockAlertMail(
                $this->tenantName,
                $this->branchName,
                $this->productName,
                $this->sku,
                $this->currentStock,
                $this->threshold,
                $this->loginUrl
            )
        );
    }
}
