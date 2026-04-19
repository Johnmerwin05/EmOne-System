<?php

namespace App\Http\Controllers;

use App\Services\AttendanceManagementService;
use App\Services\AttendanceReportService;
use App\Support\UserActivity;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PortalDtrPageController extends Controller
{
    public function __invoke(Request $request, AttendanceManagementService $attendanceManagementService): Response
    {
        return Inertia::render('Portal/DTR/Index', [
            'activity' => UserActivity::dashboardPayload($request->user()),
            'generatedReports' => $attendanceManagementService->portalGeneratedReports($request->user()),
            'selectedReportId' => $request->integer('report') ?: null,
        ]);
    }
}
