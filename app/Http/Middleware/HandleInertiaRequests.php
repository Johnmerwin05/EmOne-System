<?php

namespace App\Http\Middleware;

use App\Models\SystemSetting;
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
                'user' => fn () => $this->shareUser($request),
            ],
            'systemSettings' => [
                'timezone' => $systemSettings->timezone,
                'company_name' => $systemSettings->company_name,
                'company_address' => $systemSettings->company_address,
                'company_email' => $systemSettings->company_email,
                'company_phone' => $systemSettings->company_phone,
            ],
            'realtime' => $request->user()
                ? [
                    'user_channel' => 'users.'.$request->user()->id,
                ]
                : null,
        ];
    }

    protected function shareUser(Request $request): ?array
    {
        $user = $request->user()?->loadMissing('employee', 'roles');

        if (! $user) {
            return null;
        }

        return [
            'id' => $user->id,
            'name' => $user->name,
            'username' => $user->username,
            'email' => $user->email,
            'employee_id' => $user->employee_id,
            'employee' => $user->employee ? [
                'id' => $user->employee->id,
                'employee_code' => $user->employee->employee_code,
                'department' => $user->employee->department,
                'section' => $user->employee->section,
                'position' => $user->employee->position,
            ] : null,
            'roles' => $user->roles->map(fn ($role) => [
                'id' => $role->id,
                'name' => $role->name,
            ])->values()->all(),
        ];
    }
}
