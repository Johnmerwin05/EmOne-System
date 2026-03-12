<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreDepartmentRequest;
use App\Http\Requests\UpdateDepartmentRequest;
use App\Http\Resources\DepartmentResource;
use App\Models\Department;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DepartmentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = [
            'search' => trim($request->string('search')->toString()),
        ];
        $perPage = max(5, min(100, (int) $request->integer('per_page', 10)));
        $page = max(1, (int) $request->integer('page', 1));

        $departments = Department::query()
            ->withCount(['sections', 'employees'])
            ->search($filters['search'])
            ->orderBy('department_name')
            ->paginate($perPage, ['*'], 'page', $page);

        return response()->json([
            'message' => 'Departments fetched successfully.',
            'data' => DepartmentResource::collection($departments->getCollection())->resolve(),
            'meta' => [
                'current_page' => $departments->currentPage(),
                'last_page' => $departments->lastPage(),
                'per_page' => $departments->perPage(),
                'total' => $departments->total(),
                'from' => $departments->firstItem(),
                'to' => $departments->lastItem(),
            ],
            'filters' => $filters,
            'options' => (object) [],
        ]);
    }

    public function store(StoreDepartmentRequest $request): JsonResponse
    {
        $department = Department::create($request->validated());

        return response()->json([
            'message' => 'Department created successfully.',
            'data' => (new DepartmentResource($department->loadCount(['sections', 'employees'])))->resolve(),
        ], 201);
    }

    public function show(Department $department): JsonResponse
    {
        return response()->json([
            'message' => 'Department fetched successfully.',
            'data' => (new DepartmentResource($department->loadCount(['sections', 'employees'])))->resolve(),
        ]);
    }

    public function update(UpdateDepartmentRequest $request, Department $department): JsonResponse
    {
        $originalName = $department->department_name;
        $department->update($request->validated());

        if ($originalName !== $department->department_name) {
            $department->employees()->update(['department' => $department->department_name]);
        }

        return response()->json([
            'message' => 'Department updated successfully.',
            'data' => (new DepartmentResource($department->fresh()->loadCount(['sections', 'employees'])))->resolve(),
        ]);
    }

    public function destroy(Department $department): JsonResponse
    {
        $department->sections()->delete();
        $department->delete();

        return response()->json([
            'message' => 'Department deleted successfully.',
        ]);
    }
}
