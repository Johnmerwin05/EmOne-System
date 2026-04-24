<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class PayrollCompleted implements ShouldBroadcastNow
{
    use Dispatchable;
    use InteractsWithSockets;
    use SerializesModels;

    public function __construct(
        public int $userId,
        public string $requestToken,
        public ?int $payrollRunId = null,
        public ?int $dtrReportId = null,
        public ?string $batchName = null,
        public ?string $message = null,
        public bool $failed = false,
    ) {}

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('payroll.'.$this->userId),
        ];
    }

    public function broadcastAs(): string
    {
        return 'PayrollCompleted';
    }

    public function broadcastWith(): array
    {
        return [
            'user_id' => $this->userId,
            'request_token' => $this->requestToken,
            'percentage' => 100,
            'payroll_run_id' => $this->payrollRunId,
            'dtr_report_id' => $this->dtrReportId,
            'batch_name' => $this->batchName,
            'message' => $this->message,
            'failed' => $this->failed,
            'finished' => true,
            'status' => $this->failed ? 'failed' : 'completed',
        ];
    }
}
