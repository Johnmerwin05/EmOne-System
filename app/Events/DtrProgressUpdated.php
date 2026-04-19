<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class DtrProgressUpdated implements ShouldBroadcastNow
{
    use Dispatchable;
    use InteractsWithSockets;
    use SerializesModels;

    public function __construct(
        public int $userId,
        public string $requestToken,
        public int $percentage,
        public ?string $action = null,
        public ?int $reportId = null,
        public ?string $message = null,
        public string $status = 'progress',
    ) {}

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('dtr.'.$this->userId),
        ];
    }

    public function broadcastAs(): string
    {
        return 'DtrProgressUpdated';
    }

    public function broadcastWith(): array
    {
        return [
            'user_id' => $this->userId,
            'request_token' => $this->requestToken,
            'percentage' => max(0, min(100, $this->percentage)),
            'action' => $this->action,
            'report_id' => $this->reportId,
            'message' => $this->message,
            'status' => $this->status,
            'finished' => false,
        ];
    }
}
