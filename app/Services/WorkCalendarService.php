<?php

namespace App\Services;

use App\Models\Holiday;
use App\Models\WorkCalendar;
use App\Models\WorkCalendarDay;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class WorkCalendarService
{
    public const HOLIDAY_TYPES = [
        'regular_holiday' => 'Regular Holiday',
        'special_non_working_holiday' => 'Special Non-Working Holiday',
        'special_working_holiday' => 'Special Working Holiday',
        'company_holiday' => 'Company Holiday',
        'company_event' => 'Company Event',
    ];

    public function ensureYear(int $year): WorkCalendar
    {
        if ($year < 2000 || $year > 2100) {
            throw ValidationException::withMessages([
                'year' => ['The selected year is outside the supported range.'],
            ]);
        }

        $calendar = WorkCalendar::query()->firstOrCreate(
            ['year' => $year],
            ['name' => sprintf('%d Work Calendar', $year)],
        );

        $existingDates = $calendar->days()->pluck('date')->map(fn ($date) => CarbonImmutable::parse($date)->format('Y-m-d'))->all();
        $rows = [];
        $cursor = CarbonImmutable::create($year, 1, 1, 0, 0, 0, 'UTC');
        $end = $cursor->endOfYear();

        while ($cursor->lessThanOrEqualTo($end)) {
            $date = $cursor->format('Y-m-d');

            if (! in_array($date, $existingDates, true)) {
                $rows[] = [
                    'work_calendar_id' => $calendar->id,
                    'date' => $date,
                    'is_working_day' => $this->defaultWorkingState($cursor),
                    'created_at' => now(),
                    'updated_at' => now(),
                ];
            }

            $cursor = $cursor->addDay();
        }

        if ($rows !== []) {
            WorkCalendarDay::query()->insert($rows);
        }

        return $calendar->fresh(['days', 'holidays']);
    }

    public function getYearPayload(int $year): array
    {
        return $this->serializeCalendar($this->ensureYear($year));
    }

    public function updateDays(int $year, array $days): array
    {
        $calendar = $this->ensureYear($year);
        $holidayDates = $calendar->holidays->keyBy(fn (Holiday $holiday) => $holiday->date->format('Y-m-d'));

        DB::transaction(function () use ($calendar, $days, $holidayDates) {
            foreach ($days as $item) {
                $date = CarbonImmutable::parse($item['date'])->format('Y-m-d');
                $day = $calendar->days->first(fn (WorkCalendarDay $candidate) => $candidate->date->format('Y-m-d') === $date);

                if (! $day) {
                    continue;
                }

                $day->update([
                    'is_working_day' => $holidayDates->has($date)
                        ? false
                        : (bool) $item['is_working_day'],
                ]);
            }
        });

        return $this->serializeCalendar($calendar->fresh(['days', 'holidays']));
    }

    public function createHoliday(int $year, array $attributes): array
    {
        $calendar = $this->ensureYear($year);
        $date = CarbonImmutable::parse($attributes['date'])->format('Y-m-d');

        DB::transaction(function () use ($calendar, $attributes, $date) {
            Holiday::query()->updateOrCreate(
                [
                    'work_calendar_id' => $calendar->id,
                    'date' => $date,
                ],
                [
                    'name' => $attributes['name'],
                    'holiday_type' => $attributes['holiday_type'],
                    'description' => $attributes['description'] ?? null,
                ],
            );

            $calendar->days()->whereDate('date', $date)->update([
                'is_working_day' => $this->holidayTypeIsWorkingDay($attributes['holiday_type']),
            ]);
        });

        return $this->serializeCalendar($calendar->fresh(['days', 'holidays']));
    }

    public function updateHoliday(WorkCalendar $calendar, Holiday $holiday, array $attributes): array
    {
        $originalDate = $holiday->date->format('Y-m-d');
        $nextDate = CarbonImmutable::parse($attributes['date'])->format('Y-m-d');

        DB::transaction(function () use ($calendar, $holiday, $attributes, $originalDate, $nextDate) {
            if ($originalDate !== $nextDate) {
                Holiday::query()
                    ->where('work_calendar_id', $calendar->id)
                    ->whereDate('date', $nextDate)
                    ->whereKeyNot($holiday->id)
                    ->exists()
                    ? throw ValidationException::withMessages([
                        'date' => ['A holiday already exists on the selected date.'],
                    ])
                    : null;

                $calendar->days()->whereDate('date', $originalDate)->update([
                    'is_working_day' => $this->defaultWorkingState(CarbonImmutable::parse($originalDate)),
                ]);
            }

            $holiday->update([
                'date' => $nextDate,
                'name' => $attributes['name'],
                'holiday_type' => $attributes['holiday_type'],
                'description' => $attributes['description'] ?? null,
            ]);

            $calendar->days()->whereDate('date', $nextDate)->update([
                'is_working_day' => $this->holidayTypeIsWorkingDay($attributes['holiday_type']),
            ]);
        });

        return $this->serializeCalendar($calendar->fresh(['days', 'holidays']));
    }

    public function deleteHoliday(WorkCalendar $calendar, Holiday $holiday): array
    {
        $date = $holiday->date->format('Y-m-d');

        DB::transaction(function () use ($calendar, $holiday, $date) {
            $holiday->delete();

            $calendar->days()->whereDate('date', $date)->update([
                'is_working_day' => $this->defaultWorkingState(CarbonImmutable::parse($date)),
            ]);
        });

        return $this->serializeCalendar($calendar->fresh(['days', 'holidays']));
    }

    public function serializeCalendar(WorkCalendar $calendar): array
    {
        $days = $calendar->days
            ->sortBy(fn (WorkCalendarDay $day) => $day->date->format('Y-m-d'))
            ->values();
        $holidaysByDate = $calendar->holidays->keyBy(fn (Holiday $holiday) => $holiday->date->format('Y-m-d'));

        return [
            'id' => $calendar->id,
            'year' => $calendar->year,
            'name' => $calendar->name,
            'summary' => [
                'total_days' => $days->count(),
                'working_days' => $days->where('is_working_day', true)->count(),
                'non_working_days' => $days->where('is_working_day', false)->count(),
                'holiday_count' => $calendar->holidays->count(),
            ],
            'holidays' => $calendar->holidays
                ->sortBy(fn (Holiday $holiday) => $holiday->date->format('Y-m-d'))
                ->values()
                ->map(fn (Holiday $holiday) => $this->serializeHoliday($holiday))
                ->all(),
            'days' => $days->map(function (WorkCalendarDay $day) use ($holidaysByDate) {
                $date = $day->date->format('Y-m-d');
                $holiday = $holidaysByDate->get($date);

                return [
                    'date' => $date,
                    'day_name' => $day->date->format('D'),
                    'day_of_week' => (int) $day->date->dayOfWeekIso,
                    'month' => (int) $day->date->month,
                    'month_label' => $day->date->format('F'),
                    'day_of_month' => (int) $day->date->day,
                    'is_working_day' => (bool) $day->is_working_day,
                    'is_holiday' => (bool) $holiday,
                    'holiday' => $holiday ? $this->serializeHoliday($holiday) : null,
                ];
            })->all(),
        ];
    }

    public function serializeHoliday(Holiday $holiday): array
    {
        return [
            'id' => $holiday->id,
            'date' => $holiday->date->format('Y-m-d'),
            'name' => $holiday->name,
            'holiday_type' => $holiday->holiday_type,
            'holiday_type_label' => self::HOLIDAY_TYPES[$holiday->holiday_type] ?? 'Holiday',
            'description' => $holiday->description,
        ];
    }

    public function defaultWorkingState(CarbonImmutable $date): bool
    {
        return ! $date->isWeekend();
    }

    public function calendarDayForDate(CarbonImmutable $date): array
    {
        $calendar = $this->ensureYear((int) $date->year);
        /** @var WorkCalendarDay|null $day */
        $day = $calendar->days->first(fn (WorkCalendarDay $candidate) => $candidate->date->format('Y-m-d') === $date->format('Y-m-d'));
        /** @var Holiday|null $holiday */
        $holiday = $calendar->holidays->first(fn (Holiday $candidate) => $candidate->date->format('Y-m-d') === $date->format('Y-m-d'));

        return [
            'calendar' => $calendar,
            'day' => $day,
            'holiday' => $holiday,
            'is_working_day' => $holiday
                ? $this->holidayTypeIsWorkingDay($holiday->holiday_type)
                : ($day?->is_working_day ?? $this->defaultWorkingState($date)),
        ];
    }

    public function holidayTypeIsWorkingDay(string $holidayType): bool
    {
        return in_array($holidayType, ['special_working_holiday', 'company_event'], true);
    }
}
