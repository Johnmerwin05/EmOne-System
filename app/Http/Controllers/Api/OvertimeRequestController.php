<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\LeaveDecisionRequest;
use App\Http\Requests\StoreOvertimeRequestRequest;
use App\Http\Requests\UpdateOvertimeRequestRequest;
use App\Http\Resources\OvertimeRequestResource;
use App\Models\OvertimeRequest;
use App\Services\OvertimeRequestService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OvertimeRequestController extends Controller
{
    public function __construct(protected OvertimeRequestService $overtimeRequestService) {}

    public function index(Request $request): JsonResponse
    {
        $filters = [
            'search' => trim($request->string('search')->toString()),
            'status' => trim($request->string('status')->toString()),
            'filing_type' => trim($request->string('filing_type')->toString()),
        ];
        $perPage = max(5, min(50, (int) $request->integer('per_page', 10)));
        $page = max(1, (int) $request->integer('page', 1));

        $payload = $this->overtimeRequestService->listForEmployee($request->user(), $filters, $perPage, $page);

        return response()->json([
            'message' => 'Overtime requests fetched successfully.',
            ...$payload,
        ]);
    }

    public function store(StoreOvertimeRequestRequest $request): JsonResponse
    {
        $overtimeRequest = $this->overtimeRequestService->createForAuthenticatedEmployee(
            $request->user(),
            $request->validated(),
        );

        return response()->json([
            'message' => 'Overtime request created successfully.',
            'data' => (new OvertimeRequestResource($overtimeRequest))->resolve(),
        ], 201);
    }

    public function show(Request $request, OvertimeRequest $overtimeRequest): JsonResponse
    {
        $overtimeRequest = $this->overtimeRequestService->showForAuthenticatedEmployee($request->user(), $overtimeRequest);

        return response()->json([
            'message' => 'Overtime request fetched successfully.',
            'data' => (new OvertimeRequestResource($overtimeRequest))->resolve(),
        ]);
    }

    public function update(UpdateOvertimeRequestRequest $request, OvertimeRequest $overtimeRequest): JsonResponse
    {
        $overtimeRequest = $this->overtimeRequestService->updateForAuthenticatedEmployee(
            $request->user(),
            $overtimeRequest,
            $request->validated(),
        );

        return response()->json([
            'message' => 'Overtime request updated successfully.',
            'data' => (new OvertimeRequestResource($overtimeRequest))->resolve(),
        ]);
    }

    public function destroy(Request $request, OvertimeRequest $overtimeRequest): JsonResponse
    {
        $this->overtimeRequestService->deleteForAuthenticatedEmployee($request->user(), $overtimeRequest);

        return response()->json([
            'message' => 'Overtime request deleted successfully.',
        ]);
    }

    public function decide(LeaveDecisionRequest $request, OvertimeRequest $overtimeRequest): JsonResponse
    {
        $overtimeRequest = $this->overtimeRequestService->decide(
            $request->user(),
            $overtimeRequest,
            $request->validated(),
        );

        return response()->json([
            'message' => $request->string('decision')->toString() === 'approve'
                ? 'Overtime request approved successfully.'
                : 'Overtime request rejected successfully.',
            'data' => (new OvertimeRequestResource($overtimeRequest))->resolve(),
        ]);
    }
}
