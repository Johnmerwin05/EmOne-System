<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\LeaveDecisionRequest;
use App\Http\Requests\StoreLeaveRequestRequest;
use App\Http\Requests\UpdateLeaveRequestRequest;
use App\Http\Resources\LeaveRequestResource;
use App\Models\LeaveRequest;
use App\Services\LeaveRequestService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LeaveRequestController extends Controller
{
    public function __construct(protected LeaveRequestService $leaveRequestService) {}

    public function index(Request $request): JsonResponse
    {
        $filters = [
            'search' => trim($request->string('search')->toString()),
            'status' => trim($request->string('status')->toString()),
            'leave_type_id' => trim($request->string('leave_type_id')->toString()),
        ];
        $perPage = max(5, min(50, (int) $request->integer('per_page', 10)));
        $page = max(1, (int) $request->integer('page', 1));

        $payload = $this->leaveRequestService->listForEmployee($request->user(), $filters, $perPage, $page);

        return response()->json([
            'message' => 'Leave requests fetched successfully.',
            ...$payload,
        ]);
    }

    public function store(StoreLeaveRequestRequest $request): JsonResponse
    {
        $leaveRequest = $this->leaveRequestService->createForAuthenticatedEmployee(
            $request->user(),
            $request->validated(),
        );

        return response()->json([
            'message' => 'Leave request created successfully.',
            'data' => (new LeaveRequestResource($leaveRequest))->resolve(),
        ], 201);
    }

    public function show(Request $request, LeaveRequest $leaveRequest): JsonResponse
    {
        $leaveRequest = $this->leaveRequestService->showForAuthenticatedEmployee($request->user(), $leaveRequest);

        return response()->json([
            'message' => 'Leave request fetched successfully.',
            'data' => (new LeaveRequestResource($leaveRequest))->resolve(),
        ]);
    }

    public function update(UpdateLeaveRequestRequest $request, LeaveRequest $leaveRequest): JsonResponse
    {
        $leaveRequest = $this->leaveRequestService->updateForAuthenticatedEmployee(
            $request->user(),
            $leaveRequest,
            $request->validated(),
        );

        return response()->json([
            'message' => 'Leave request updated successfully.',
            'data' => (new LeaveRequestResource($leaveRequest))->resolve(),
        ]);
    }

    public function destroy(Request $request, LeaveRequest $leaveRequest): JsonResponse
    {
        $this->leaveRequestService->deleteForAuthenticatedEmployee($request->user(), $leaveRequest);

        return response()->json([
            'message' => 'Leave request deleted successfully.',
        ]);
    }

    public function decide(LeaveDecisionRequest $request, LeaveRequest $leaveRequest): JsonResponse
    {
        $leaveRequest = $this->leaveRequestService->decide(
            $request->user(),
            $leaveRequest,
            $request->validated(),
        );

        return response()->json([
            'message' => $request->string('decision')->toString() === 'approve'
                ? 'Leave request approved successfully.'
                : 'Leave request rejected successfully.',
            'data' => (new LeaveRequestResource($leaveRequest))->resolve(),
        ]);
    }
}
