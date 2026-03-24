<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreLeaveTypeRequest;
use App\Http\Requests\UpdateLeaveTypeRequest;
use App\Http\Resources\LeaveTypeResource;
use App\Models\LeaveType;
use App\Services\LeaveTypeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LeaveTypeController extends Controller
{
    public function __construct(protected LeaveTypeService $leaveTypeService) {}

    public function index(Request $request): JsonResponse
    {
        $search = trim($request->string('search')->toString());
        $perPage = max(5, min(50, (int) $request->integer('per_page', 10)));
        $page = max(1, (int) $request->integer('page', 1));
        $payload = $this->leaveTypeService->paginatedList($search, $perPage, $page);

        return response()->json([
            'message' => 'Leave types fetched successfully.',
            ...$payload,
        ]);
    }

    public function store(StoreLeaveTypeRequest $request): JsonResponse
    {
        $leaveType = $this->leaveTypeService->create($request->validated());

        return response()->json([
            'message' => 'Leave type created successfully.',
            'data' => (new LeaveTypeResource($leaveType))->resolve(),
        ], 201);
    }

    public function show(LeaveType $leaveType): JsonResponse
    {
        return response()->json([
            'message' => 'Leave type fetched successfully.',
            'data' => (new LeaveTypeResource($leaveType))->resolve(),
        ]);
    }

    public function update(UpdateLeaveTypeRequest $request, LeaveType $leaveType): JsonResponse
    {
        $leaveType = $this->leaveTypeService->update($leaveType, $request->validated());

        return response()->json([
            'message' => 'Leave type updated successfully.',
            'data' => (new LeaveTypeResource($leaveType))->resolve(),
        ]);
    }

    public function destroy(LeaveType $leaveType): JsonResponse
    {
        $this->leaveTypeService->delete($leaveType);

        return response()->json([
            'message' => 'Leave type deleted successfully.',
        ]);
    }
}
