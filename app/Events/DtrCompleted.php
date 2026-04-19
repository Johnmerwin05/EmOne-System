<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class DtrCompleted implements ShouldBroadcastNow
{
    use Dispatchable;
    use InteractsWithSockets;
    use SerializesModels;

    public function __construct(
        public int $userId,
        public string $requestToken,
        public ?string $action = null,
        public ?int $reportId = null,
        public ?string $message = null,
        public bool $failed = false,
    ) {}

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('dtr.'.$this->userId),
        ];
    }

    public function broadcastAs(): string
    {
        return 'DtrCompleted';
    }

    public function broadcastWith(): array
    {
        return [
            'user_id' => $this->userId,
            'request_token' => $this->requestToken,
            'percentage' => 100,
            'action' => $this->action,
            'report_id' => $this->reportId,
            'message' => $this->message,
            'failed' => $this->failed,
            'finished' => true,
            'status' => $this->failed ? 'failed' : 'completed',
        ];
    }
}
