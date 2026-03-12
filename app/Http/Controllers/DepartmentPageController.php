<?php

namespace App\Http\Controllers;

use App\Models\Department;
use Inertia\Inertia;
use Inertia\Response;

class DepartmentPageController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('HRIS/Departments/Index');
    }

    public function create(): Response
    {
        return Inertia::render('HRIS/Departments/Form', [
            'mode' => 'create',
            'department' => null,
        ]);
    }

    public function edit(Department $department): Response
    {
        return Inertia::render('HRIS/Departments/Form', [
            'mode' => 'edit',
            'department' => [
                'id' => $department->id,
                'department_code' => $department->department_code,
                'department_name' => $department->department_name,
            ],
        ]);
    }
}
