<?php

namespace App\Jobs;

use App\Models\GeneratedDtrReport;
use App\Models\User;
use App\Services\AttendanceManagementService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class RecalculateAttendanceManagementDtrJob implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public function __construct(
        public int $userId,
        public int $generatedDtrReportId,
        public array $context = [],
    ) {
        $this->onQueue('default');
    }

    public function handle(AttendanceManagementService $attendanceManagementService): void
    {
        $user = User::query()->find($this->userId);
        $report = GeneratedDtrReport::query()->find($this->generatedDtrReportId);

        if (! $user || ! $report) {
            return;
        }

        $attendanceManagementService->recalculateStoredReport($user, $report, $this->context);
    }
}
