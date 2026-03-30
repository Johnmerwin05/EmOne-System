<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class EmployeePageController extends Controller
{
    public function index(Request $request): Response
    {
        $payload = app(\App\Http\Controllers\Api\EmployeeController::class)
            ->index($request)
            ->getData(true);

        return Inertia::render('HRIS/Employees/Index', [
            'initialData' => $payload,
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('HRIS/Employees/Form', [
            'mode' => 'create',
            'employee' => null,
        ]);
    }

    public function edit(Employee $employee): Response
    {
        $employee->load('user.roles');
        $accountEmail = $employee->user?->email ?? $employee->email;

        return Inertia::render('HRIS/Employees/Form', [
            'mode' => 'edit',
            'employee' => [
                'id' => $employee->id,
                'employee_code' => $employee->employee_code,
                'first_name' => $employee->first_name,
                'middle_name' => $employee->middle_name,
                'last_name' => $employee->last_name,
                'email' => $employee->email,
                'phone' => $employee->phone,
                'department' => $employee->department,
                'section' => $employee->section,
                'position' => $employee->position,
                'employment_status' => $employee->employment_status,
                'standard_timezone' => $employee->standard_timezone,
                'hire_date' => optional($employee->hire_date)->format('Y-m-d'),
                'salary' => $employee->salary !== null ? (string) $employee->salary : '',
                'address' => $employee->address,
                'notes' => $employee->notes,
                'create_account' => (bool) $employee->user,
                'account_user_id' => $employee->user?->id ? (string) $employee->user->id : '',
                'account_username' => $employee->user?->username ?? '',
                'account_email_source' => $accountEmail === $employee->email ? 'employee' : 'custom',
                'account_email' => $accountEmail,
                'account_password' => '',
                'account_password_confirmation' => '',
                'role_id' => $employee->user?->roles->first()?->id ? (string) $employee->user->roles->first()->id : '',
            ],
        ]);
    }
}
