<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\GeneratedDtrReport;
use App\Services\AttendanceManagementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PortalAttendanceReportController extends Controller
{
    public function index(Request $request, AttendanceManagementService $attendanceManagementService): JsonResponse
    {
        $filters = [
            'month' => trim((string) $request->query('month', '')),
            'cutoff' => trim((string) $request->query('cutoff', 'all')),
            'limit' => $request->integer('limit'),
        ];

        return response()->json([
            'message' => 'Generated attendance reports fetched successfully.',
            'data' => $attendanceManagementService->portalDtrRecords($request->user(), $filters),
            'filters' => [
                'month' => $filters['month'],
                'cutoff' => $filters['cutoff'],
            ],
        ]);
    }

    public function show(
        Request $request,
        GeneratedDtrReport $generatedDtrReport,
        AttendanceManagementService $attendanceManagementService,
    ): JsonResponse {
        return response()->json([
            'message' => 'Generated attendance report fetched successfully.',
            'data' => $attendanceManagementService->portalGeneratedReportDetail(
                $request->user(),
                $generatedDtrReport,
            ),
        ]);
    }
}
