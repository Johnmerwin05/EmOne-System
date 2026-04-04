<?php

namespace App\Support;

use App\Models\AttendanceLog;
use Carbon\CarbonImmutable;

class AttendanceDay
{
    public function __construct(
        public readonly string $timezone,
        public readonly CarbonImmutable $localNow,
    ) {}

    public static function forTimezone(string $timezone, ?CarbonImmutable $now = null): self
    {
        $localNow = ($now ?? CarbonImmutable::now($timezone))->setTimezone($timezone);

        return new self($timezone, $localNow);
    }

    public function date(): string
    {
        return $this->localNow->toDateString();
    }

    public function startUtc(): CarbonImmutable
    {
        return $this->localNow->startOfDay()->setTimezone('UTC');
    }

    public function endUtc(): CarbonImmutable
    {
        return $this->localNow->endOfDay()->setTimezone('UTC');
    }

    public function includesLog(?AttendanceLog $log): bool
    {
        if (! $log) {
            return false;
        }

        if (optional($log->attendance_date)->format('Y-m-d') === $this->date()) {
            return true;
        }

        if (! $log->clock_in_at) {
            return false;
        }

        $clockInUtc = CarbonImmutable::parse($log->clock_in_at, 'UTC');

        return $clockInUtc->betweenIncluded($this->startUtc(), $this->endUtc());
    }
}
