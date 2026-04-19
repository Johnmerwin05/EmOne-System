<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class SystemSetting extends Model
{
    use HasFactory;

    protected $fillable = [
        'timezone',
        'company_name',
        'company_address',
        'company_email',
        'company_phone',
        'holiday_pay_rules',
    ];

    protected function casts(): array
    {
        return [
            'holiday_pay_rules' => 'array',
        ];
    }

    public static function current(): self
    {
        return Cache::rememberForever('system_settings:current', fn () => static::query()->firstOrCreate([], [
            'timezone' => 'UTC',
            'company_name' => 'EmOne System',
            'company_address' => null,
            'company_email' => null,
            'company_phone' => null,
            'holiday_pay_rules' => self::defaultHolidayPayRules(),
        ]));
    }

    public static function refreshCache(): self
    {
        Cache::forget('system_settings:current');

        return static::current();
    }

    public static function defaultHolidayPayRules(): array
    {
        return [
            'meta' => [
                'version' => 'ph-2026-default',
                'currency' => 'PHP',
                'basic_hours_per_day' => 8,
                // Default divisor for deriving a day rate from the employee salary field.
                'daily_rate_divisor' => 26,
            ],
            'rules' => [
                'regular_holiday' => [
                    'code' => 'RH',
                    'description' => 'Philippine default rule for regular holidays.',
                    'worked_multiplier' => 2.0,
                    'unworked_multiplier' => 1.0,
                    'overtime_multiplier' => 2.6,
                    'rest_day_worked_multiplier' => 2.6,
                    'rest_day_overtime_multiplier' => 3.38,
                    'no_work_no_pay' => false,
                    'schedule_required' => false,
                    'counts_as_paid_day_without_logs' => true,
                    'active' => true,
                ],
                'special_non_working_holiday' => [
                    'code' => 'SNWH',
                    'description' => 'Philippine default rule for special non-working holidays.',
                    'worked_multiplier' => 1.3,
                    'unworked_multiplier' => 0.0,
                    'overtime_multiplier' => 1.69,
                    'rest_day_worked_multiplier' => 1.5,
                    'rest_day_overtime_multiplier' => 1.95,
                    'no_work_no_pay' => true,
                    'schedule_required' => false,
                    'counts_as_paid_day_without_logs' => false,
                    'active' => true,
                ],
                'special_working_holiday' => [
                    'code' => 'SWH',
                    'description' => 'Treated as an ordinary working day by default.',
                    'worked_multiplier' => 1.0,
                    'unworked_multiplier' => 0.0,
                    'overtime_multiplier' => 1.25,
                    'rest_day_worked_multiplier' => 1.0,
                    'rest_day_overtime_multiplier' => 1.25,
                    'no_work_no_pay' => true,
                    'schedule_required' => true,
                    'counts_as_paid_day_without_logs' => false,
                    'active' => true,
                ],
                'company_holiday' => [
                    'code' => 'CH',
                    'description' => 'Configurable company holiday defaulted as a paid non-working day.',
                    'worked_multiplier' => 1.0,
                    'unworked_multiplier' => 1.0,
                    'overtime_multiplier' => 1.25,
                    'rest_day_worked_multiplier' => 1.3,
                    'rest_day_overtime_multiplier' => 1.69,
                    'no_work_no_pay' => false,
                    'schedule_required' => true,
                    'counts_as_paid_day_without_logs' => true,
                    'active' => true,
                ],
                'company_event' => [
                    'code' => 'CE',
                    'description' => 'Configurable company event defaulted as a required working day with no premium.',
                    'worked_multiplier' => 1.0,
                    'unworked_multiplier' => 0.0,
                    'overtime_multiplier' => 1.25,
                    'rest_day_worked_multiplier' => 1.0,
                    'rest_day_overtime_multiplier' => 1.25,
                    'no_work_no_pay' => true,
                    'schedule_required' => false,
                    'counts_as_paid_day_without_logs' => false,
                    'active' => true,
                ],
            ],
        ];
    }
}
