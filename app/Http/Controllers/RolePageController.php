<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Role;

class RolePageController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Maintenance/Roles/Index');
    }

    public function create(): Response
    {
        return Inertia::render('Maintenance/Roles/Form', [
            'mode' => 'create',
            'role' => null,
        ]);
    }

    public function edit(Role $role): Response
    {
        abort_unless($role->guard_name === 'web', 404);

        return Inertia::render('Maintenance/Roles/Form', [
            'mode' => 'edit',
            'role' => [
                'id' => $role->id,
                'name' => $role->name,
            ],
        ]);
    }
}
