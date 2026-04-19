<?php

namespace App\Jobs;

use App\Models\User;
use App\Services\AttendanceManagementService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class GenerateAttendanceManagementDtrJob implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public function __construct(
        public int $userId,
        public array $filters,
    ) {
        $this->onQueue('default');
    }

    public function handle(AttendanceManagementService $attendanceManagementService): void
    {
        $user = User::query()->find($this->userId);

        if (! $user) {
            return;
        }

        $attendanceManagementService->generateStoredReport($user, $this->filters);
    }
}
