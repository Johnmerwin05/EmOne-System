<?php

namespace Tests\Feature;

use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SystemSettingApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_users_can_update_system_settings(): void
    {
        $user = User::factory()->create(['employee_id' => null]);
        SystemSetting::current();

        $response = $this->actingAs($user)->putJson('/api/system-settings', [
            'timezone' => 'EST',
            'company_name' => 'EmOne Labs',
            'company_address' => '123 Main Street',
            'company_email' => 'hello@emone.test',
            'company_phone' => '+1 555 123 4567',
            'holiday_pay_rules' => [
                'meta' => [
                    'basic_hours_per_day' => 8,
                    'daily_rate_divisor' => 24,
                ],
                'rules' => [
                    'regular_holiday' => [
                        'worked_multiplier' => 2.5,
                    ],
                ],
            ],
        ]);

        $response
            ->assertOk()
            ->assertJsonPath('data.timezone', 'America/New_York')
            ->assertJsonPath('data.company_name', 'EmOne Labs')
            ->assertJsonPath('data.holiday_pay_rules.meta.daily_rate_divisor', 24)
            ->assertJsonPath('data.holiday_pay_rules.rules.regular_holiday.worked_multiplier', 2.5);
    }

    public function test_required_company_fields_are_validated(): void
    {
        $user = User::factory()->create(['employee_id' => null]);
        SystemSetting::current();

        $response = $this->actingAs($user)->putJson('/api/system-settings', [
            'timezone' => 'UTC',
            'company_name' => 'EmOne Labs',
            'company_address' => '',
            'company_email' => '',
            'company_phone' => '',
        ]);

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors(['company_address', 'company_email', 'company_phone']);
    }
}
