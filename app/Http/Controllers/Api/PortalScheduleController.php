<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ScheduleAssignmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PortalScheduleController extends Controller
{
    public function __construct(protected ScheduleAssignmentService $scheduleAssignmentService) {}

    public function show(Request $request): JsonResponse
    {
        $year = max(2000, min(2100, (int) $request->integer('year', now()->year)));

        return response()->json([
            'message' => 'Portal schedule fetched successfully.',
            'data' => $this->scheduleAssignmentService->portalPayload($year, $request->user()),
        ]);
    }
}
