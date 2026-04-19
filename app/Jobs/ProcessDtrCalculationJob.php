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

class ProcessDtrCalculationJob implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public int $timeout = 3600;
    public int $tries = 3;

    public function __construct(
        public int $userId,
        public string $action,
        public array $payload,
        public ?int $generatedDtrReportId = null,
    ) {
        $this->onConnection('redis');
        $this->onQueue('dtr');
    }

    public function handle(AttendanceManagementService $attendanceManagementService): void
    {
        $user = User::query()->find($this->userId);

        if (! $user) {
            return;
        }

        $report = null;

        if ($this->generatedDtrReportId) {
            $report = GeneratedDtrReport::query()->find($this->generatedDtrReportId);

            if (! $report) {
                $attendanceManagementService->failCachedDtrProgress(
                    $user,
                    $this->action,
                    'The selected DTR report could not be found.',
                    $this->payload,
                );

                return;
            }
        }

        $attendanceManagementService->processQueuedDtrCalculation(
            $user,
            $this->action,
            $this->payload,
            $report,
        );
    }

    public function backoff(): array
    {
        return [60, 300, 900];
    }
}
