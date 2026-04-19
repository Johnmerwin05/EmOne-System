<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ScheduleAssignmentPageController extends Controller
{
    public function __invoke(Request $request): Response
    {
        abort_unless($request->user()?->canAccessScheduleManagement(), 403);

        return Inertia::render('AttendanceManagement/Schedules/Index', [
            'initialYear' => (int) $request->integer('year', now()->year),
            'permissions' => [
                'can_manage_calendar' => $request->user()->canManageWorkCalendar(),
                'can_assign_schedules' => $request->user()->canAssignWorkSchedules(),
            ],
        ]);
    }
}
