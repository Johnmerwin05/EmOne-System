<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AttendanceLog;
use App\Models\GeneratedDtrReport;
use App\Services\AttendanceManagementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AttendanceManagementController extends Controller
{
    public function __construct(protected AttendanceManagementService $attendanceManagementService) {}

    public function logs(Request $request): JsonResponse
    {
        return response()->json([
            'message' => 'Attendance logs fetched successfully.',
            ...$this->attendanceManagementService->attendanceLogs(
                $request->user(),
                $request->validate([
                    'search' => ['nullable', 'string', 'max:100'],
                    'division' => ['nullable', 'string', 'max:255'],
                    'section' => ['nullable', 'string', 'max:255'],
                    'employee_id' => ['nullable', 'integer', 'exists:employees,id'],
                    'status' => ['nullable', Rule::in(['active', 'completed'])],
                    'start_date' => ['nullable', 'date'],
                    'end_date' => ['nullable', 'date'],
                    'page' => ['nullable', 'integer', 'min:1'],
                    'per_page' => ['nullable', 'integer', 'min:5', 'max:50'],
                ]),
            ),
        ]);
    }

    public function generate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'scope' => ['required', Rule::in(['all', 'division', 'section'])],
            'division' => ['nullable', 'string', 'max:255'],
            'section' => ['nullable', 'string', 'max:255'],
            'batch_name' => ['required', 'string', 'max:255'],
            'reference_month' => ['required', 'regex:/^\d{4}-\d{2}$/'],
            'cutoff' => ['required', Rule::in(['first_half', 'second_half'])],
            'request_token' => ['nullable', 'string', 'max:100'],
        ]);

        return response()->json([
            'message' => 'DTR calculation queued successfully.',
            'data' => $this->attendanceManagementService->queueStoredReportGeneration($request->user(), $validated),
        ], 202);
    }

    public function updateLog(Request $request, AttendanceLog $attendanceLog): JsonResponse
    {
        $validated = $request->validate([
            'attendance_date' => ['required', 'date'],
            'clock_in_time' => ['nullable', 'date_format:H:i'],
            'clock_out_time' => ['nullable', 'date_format:H:i'],
            'timezone' => ['nullable', 'timezone'],
        ]);

        if (! filled($validated['clock_in_time'] ?? null) && ! filled($validated['clock_out_time'] ?? null)) {
            throw ValidationException::withMessages([
                'clock_in_time' => ['Provide at least a clock-in time or a clock-out time.'],
            ]);
        }

        return response()->json([
            'message' => 'Attendance log updated successfully.',
            'data' => $this->attendanceManagementService->updateAttendanceLog(
                $request->user(),
                $attendanceLog,
                $validated,
            ),
        ]);
    }

    public function recalculate(Request $request, GeneratedDtrReport $generatedDtrReport): JsonResponse
    {
        $validated = $request->validate([
            'request_token' => ['nullable', 'string', 'max:100'],
        ]);

        return response()->json([
            'message' => 'DTR recalculation queued successfully.',
            'data' => $this->attendanceManagementService->queueStoredReportRecalculation(
                $request->user(),
                $generatedDtrReport,
                $validated,
            ),
        ], 202);
    }

    public function showReport(Request $request, GeneratedDtrReport $generatedDtrReport): JsonResponse
    {
        return response()->json([
            'message' => 'DTR report fetched successfully.',
            'data' => $this->attendanceManagementService->generatedReportDetail(
                $request->user(),
                $generatedDtrReport,
            ),
        ]);
    }

    public function progress(Request $request): JsonResponse
    {
        return response()->json([
            'message' => 'DTR progress fetched successfully.',
            'data' => $this->attendanceManagementService->dtrProgress($request->user()),
        ]);
    }
}
