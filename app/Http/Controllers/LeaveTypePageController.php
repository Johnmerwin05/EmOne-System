<?php

namespace App\Http\Controllers;

use App\Http\Resources\LeaveTypeResource;
use App\Models\LeaveType;
use Inertia\Inertia;
use Inertia\Response;

class LeaveTypePageController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('HRIS/Leaves/Index');
    }

    public function create(): Response
    {
        return Inertia::render('HRIS/Leaves/Form', [
            'mode' => 'create',
            'leaveType' => null,
        ]);
    }

    public function edit(LeaveType $leaveType): Response
    {
        return Inertia::render('HRIS/Leaves/Form', [
            'mode' => 'edit',
            'leaveType' => (new LeaveTypeResource($leaveType))->resolve(),
        ]);
    }
}
