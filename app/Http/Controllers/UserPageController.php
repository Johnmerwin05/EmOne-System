<?php

namespace App\Http\Controllers;

use App\Models\User;
use Inertia\Inertia;
use Inertia\Response;

class UserPageController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Maintenance/Users/Index');
    }

    public function create(): Response
    {
        return Inertia::render('Maintenance/Users/Form', [
            'mode' => 'create',
            'user' => null,
        ]);
    }

    public function edit(User $user): Response
    {
        $user->load(['employee', 'roles']);
        $linkedEmployeeEmail = $user->employee?->email;

        return Inertia::render('Maintenance/Users/Form', [
            'mode' => 'edit',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'username' => $user->username,
                'email_source' => $linkedEmployeeEmail && $linkedEmployeeEmail === $user->email ? 'employee' : 'custom',
                'email' => $user->email,
                'role_id' => $user->roles->first()?->id ? (string) $user->roles->first()->id : '',
                'employee_id' => $user->employee_id ? (string) $user->employee_id : '',
                'password' => '',
                'password_confirmation' => '',
            ],
        ]);
    }
}
