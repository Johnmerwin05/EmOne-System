<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreScheduleAssignmentRequest;
use App\Models\ScheduleAssignment;
use App\Services\ScheduleAssignmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ScheduleAssignmentController extends Controller
{
    public function __construct(protected ScheduleAssignmentService $scheduleAssignmentService) {}

    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()?->canAccessScheduleManagement(), 403);

        $year = max(2000, min(2100, (int) $request->integer('year', now()->year)));

        return response()->json([
            'message' => 'Schedule assignments fetched successfully.',
            ...$this->scheduleAssignmentService->managementPayload($year, $request->user()),
        ]);
    }

    public function store(StoreScheduleAssignmentRequest $request): JsonResponse
    {
        abort_unless($request->user()?->canAssignWorkSchedules(), 403);

        return response()->json([
            'message' => 'Schedule assignment created successfully.',
            'data' => $this->scheduleAssignmentService->createAssignment($request->validated(), $request->user()),
        ], 201);
    }

    public function update(StoreScheduleAssignmentRequest $request, ScheduleAssignment $scheduleAssignment): JsonResponse
    {
        abort_unless($request->user()?->canAssignWorkSchedules(), 403);

        return response()->json([
            'message' => 'Schedule assignment updated successfully.',
            'data' => $this->scheduleAssignmentService->updateAssignment($scheduleAssignment, $request->validated(), $request->user()),
        ]);
    }

    public function destroy(Request $request, ScheduleAssignment $scheduleAssignment): JsonResponse
    {
        abort_unless($request->user()?->canAssignWorkSchedules(), 403);

        $this->scheduleAssignmentService->deleteAssignment($scheduleAssignment);

        return response()->json([
            'message' => 'Schedule assignment deleted successfully.',
        ]);
    }
}
