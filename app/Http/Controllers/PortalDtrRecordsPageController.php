<?php

namespace App\Http\Controllers;

use App\Services\AttendanceManagementService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PortalDtrRecordsPageController extends Controller
{
    public function __invoke(Request $request, AttendanceManagementService $attendanceManagementService): Response
    {
        $filters = [
            'month' => trim((string) $request->query('month', '')),
            'cutoff' => trim((string) $request->query('cutoff', 'all')),
        ];

        return Inertia::render('Portal/DTR/Records', [
            'filters' => $filters,
            'filterOptions' => $attendanceManagementService->portalDtrFilterOptions($request->user()),
            'generatedReports' => $attendanceManagementService->portalDtrRecords($request->user(), $filters),
            'selectedReportId' => $request->integer('report') ?: null,
        ]);
    }
}
