<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StorePositionRequest;
use App\Http\Requests\UpdatePositionRequest;
use App\Http\Resources\DepartmentResource;
use App\Http\Resources\PositionResource;
use App\Http\Resources\SectionResource;
use App\Models\Department;
use App\Models\Position;
use App\Models\Section;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PositionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = [
            'search' => trim($request->string('search')->toString()),
            'department_id' => $request->filled('department_id') ? (string) $request->integer('department_id') : '',
            'section_id' => $request->filled('section_id') ? (string) $request->integer('section_id') : '',
        ];
        $perPage = max(5, min(100, (int) $request->integer('per_page', 10)));
        $page = max(1, (int) $request->integer('page', 1));

        $positions = Position::query()
            ->with(['department', 'section'])
            ->withCount('employees')
            ->search($filters['search'])
            ->when($filters['department_id'] !== '', fn ($builder) => $builder->where('department_id', (int) $filters['department_id']))
            ->when($filters['section_id'] !== '', fn ($builder) => $builder->where('section_id', (int) $filters['section_id']))
            ->orderBy('position_name')
            ->paginate($perPage, ['*'], 'page', $page);

        $sectionsQuery = Section::query()->with('department')->orderBy('section_name');

        if ($filters['department_id'] !== '') {
            $sectionsQuery->where('department_id', (int) $filters['department_id']);
        }

        return response()->json([
            'message' => 'Positions fetched successfully.',
            'data' => PositionResource::collection($positions->getCollection())->resolve(),
            'meta' => [
                'current_page' => $positions->currentPage(),
                'last_page' => $positions->lastPage(),
                'per_page' => $positions->perPage(),
                'total' => $positions->total(),
                'from' => $positions->firstItem(),
                'to' => $positions->lastItem(),
            ],
            'filters' => $filters,
            'options' => [
                'departments' => DepartmentResource::collection(Department::query()->orderBy('department_name')->get())->resolve(),
                'sections' => SectionResource::collection($sectionsQuery->get())->resolve(),
            ],
        ]);
    }

    public function store(StorePositionRequest $request): JsonResponse
    {
        $position = Position::create($request->validated());

        return response()->json([
            'message' => 'Position created successfully.',
            'data' => (new PositionResource($position->load(['department', 'section'])->loadCount('employees')))->resolve(),
        ], 201);
    }

    public function show(Position $position): JsonResponse
    {
        return response()->json([
            'message' => 'Position fetched successfully.',
            'data' => (new PositionResource($position->load(['department', 'section'])->loadCount('employees')))->resolve(),
        ]);
    }

    public function update(UpdatePositionRequest $request, Position $position): JsonResponse
    {
        $originalName = $position->position_name;
        $position->update($request->validated());

        if ($originalName !== $position->position_name) {
            $position->employees()->update(['position' => $position->position_name]);
        }

        return response()->json([
            'message' => 'Position updated successfully.',
            'data' => (new PositionResource($position->fresh()->load(['department', 'section'])->loadCount('employees')))->resolve(),
        ]);
    }

    public function destroy(Position $position): JsonResponse
    {
        $position->delete();

        return response()->json([
            'message' => 'Position deleted successfully.',
        ]);
    }
}
