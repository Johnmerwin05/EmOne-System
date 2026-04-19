<?php

namespace App\Http\Controllers;

use App\Models\SystemSetting;
use App\Support\SystemTimezone;
use Inertia\Inertia;
use Inertia\Response;

class SystemSettingPageController extends Controller
{
    public function edit(): Response
    {
        $settings = SystemSetting::current();

        return Inertia::render('Maintenance/Settings/Form', [
            'settings' => [
                'timezone' => $settings->timezone,
                'company_name' => $settings->company_name,
                'company_address' => $settings->company_address,
                'company_email' => $settings->company_email,
                'company_phone' => $settings->company_phone,
                'holiday_pay_rules' => $settings->holiday_pay_rules ?? SystemSetting::defaultHolidayPayRules(),
            ],
            'timezoneOptions' => SystemTimezone::options(),
        ]);
    }
}
