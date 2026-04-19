<?php

namespace App\Http\Controllers;

use App\Services\AttendanceManagementService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AttendanceManagementLogsPageController extends Controller
{
    public function __invoke(Request $request, AttendanceManagementService $attendanceManagementService): Response
    {
        $attendanceManagementService->authorizeManagementAccess($request->user());

        $filters = [
            'search' => trim((string) $request->query('search', '')),
            'division' => trim((string) $request->query('division', '')),
            'section' => trim((string) $request->query('section', '')),
            'employee_id' => $request->integer('employee_id') ?: null,
            'status' => trim((string) $request->query('status', '')),
            'start_date' => trim((string) $request->query('start_date', '')),
            'end_date' => trim((string) $request->query('end_date', '')),
            'page' => max(1, $request->integer('page', 1)),
            'per_page' => 10,
        ];

        return Inertia::render('AttendanceManagement/Logs', [
            'options' => $attendanceManagementService->managementOptions($request->user()),
            'initialLogs' => $attendanceManagementService->attendanceLogs($request->user(), $filters),
        ]);
    }
}
