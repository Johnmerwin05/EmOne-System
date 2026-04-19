<?php

namespace App\Http\Controllers;

use App\Services\AttendanceManagementService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AttendanceManagementPageController extends Controller
{
    public function __invoke(Request $request, AttendanceManagementService $attendanceManagementService): Response
    {
        $attendanceManagementService->authorizeManagementAccess($request->user());

        return Inertia::render('AttendanceManagement/Index', [
            'options' => fn () => $attendanceManagementService->managementOptions($request->user()),
            'recentReports' => fn () => $attendanceManagementService->recentGeneratedReports($request->user()),
            'currentProgress' => fn () => $attendanceManagementService->dtrProgress($request->user()),
        ]);
    }
}
