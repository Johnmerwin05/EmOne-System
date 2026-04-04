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
        return [
            ...parent::share($request),
            'auth' => [
                'user' => fn () => $this->shareUser($request),
            ],
            'systemSettings' => fn () => $this->shareSystemSettings(),
            'realtime' => fn () => $request->user()
                ? [
                    'user_channel' => 'users.'.$request->user()->id,
                ]
                : null,
        ];
    }

    protected function shareUser(Request $request): ?array
    {
        $user = $request->user()?->loadMissing([
            'employee:id,employee_code,department,section,position',
            'roles:id,name',
        ]);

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

    protected function shareSystemSettings(): array
    {
        $systemSettings = SystemSetting::current();

        return [
            'timezone' => $systemSettings->timezone,
            'company_name' => $systemSettings->company_name,
            'company_address' => $systemSettings->company_address,
            'company_email' => $systemSettings->company_email,
            'company_phone' => $systemSettings->company_phone,
        ];
    }
}
