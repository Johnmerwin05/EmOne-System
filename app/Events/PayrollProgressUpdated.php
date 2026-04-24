<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class PayrollProgressUpdated implements ShouldBroadcastNow
{
    use Dispatchable;
    use InteractsWithSockets;
    use SerializesModels;

    public function __construct(
        public int $userId,
        public string $requestToken,
        public int $percentage,
        public ?int $payrollRunId = null,
        public ?int $dtrReportId = null,
        public ?string $batchName = null,
        public ?string $message = null,
        public string $status = 'progress',
    ) {}

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('payroll.'.$this->userId),
        ];
    }

    public function broadcastAs(): string
    {
        return 'PayrollProgressUpdated';
    }

    public function broadcastWith(): array
    {
        return [
            'user_id' => $this->userId,
            'request_token' => $this->requestToken,
            'percentage' => max(0, min(100, $this->percentage)),
            'payroll_run_id' => $this->payrollRunId,
            'dtr_report_id' => $this->dtrReportId,
            'batch_name' => $this->batchName,
            'message' => $this->message,
            'status' => $this->status,
            'finished' => false,
        ];
    }
}
