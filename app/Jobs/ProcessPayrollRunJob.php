<?php

namespace App\Jobs;

use App\Models\GeneratedDtrReport;
use App\Models\User;
use App\Services\PayrollService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class ProcessPayrollRunJob implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public int $timeout = 3600;
    public int $tries = 3;

    public function __construct(
        public int $userId,
        public int $generatedDtrReportId,
        public array $payload,
    ) {
        $this->onConnection('redis');
        $this->onQueue('dtr');
    }

    public function handle(PayrollService $payrollService): void
    {
        $user = User::query()->find($this->userId);

        if (! $user) {
            return;
        }

        $report = GeneratedDtrReport::query()->find($this->generatedDtrReportId);

        if (! $report) {
            $payrollService->failCachedPayrollProgress(
                $user,
                $this->payload,
                'The selected DTR batch could not be found.',
            );

            return;
        }

        $payrollService->processQueuedPayrollRun($user, $report, $this->payload);
    }

    public function failed(?\Throwable $exception): void
    {
        $user = User::query()->find($this->userId);
        $report = GeneratedDtrReport::query()->find($this->generatedDtrReportId);

        if (! $user || ! $report) {
            return;
        }

        app(PayrollService::class)->failQueuedPayrollRun(
            $user,
            $report,
            $this->payload,
            $exception?->getMessage(),
        );
    }

    public function backoff(): array
    {
        return [60, 300, 900];
    }
}
