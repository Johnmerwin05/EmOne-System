<?php

namespace App\Http\Middleware;

use App\Models\SystemSetting;
use App\Support\UserActivity;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        $systemSettings = SystemSetting::current();

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $request->user()?->loadMissing('employee', 'roles'),
            ],
            'systemSettings' => [
                'timezone' => $systemSettings->timezone,
                'company_name' => $systemSettings->company_name,
                'company_address' => $systemSettings->company_address,
                'company_email' => $systemSettings->company_email,
                'company_phone' => $systemSettings->company_phone,
            ],
            'clockWidget' => $request->user()
                ? fn () => UserActivity::dashboardPayload($request->user())['clock']
                : null,
        ];
    }
}
