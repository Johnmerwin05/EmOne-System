<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreSectionRequest;
use App\Http\Requests\UpdateSectionRequest;
use App\Http\Resources\DepartmentResource;
use App\Http\Resources\SectionResource;
use App\Models\Department;
use App\Models\Section;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SectionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = [
            'search' => trim($request->string('search')->toString()),
            'department_id' => $request->filled('department_id') ? (string) $request->integer('department_id') : '',
        ];
        $perPage = max(5, min(100, (int) $request->integer('per_page', 10)));
        $page = max(1, (int) $request->integer('page', 1));

        $sections = Section::query()
            ->with('department')
            ->withCount('employees')
            ->search($filters['search'])
            ->when(
                $filters['department_id'] !== '',
                fn ($builder) => $builder->where('department_id', (int) $filters['department_id'])
            )
            ->orderBy('section_name')
            ->paginate($perPage, ['*'], 'page', $page);

        return response()->json([
            'message' => 'Sections fetched successfully.',
            'data' => SectionResource::collection($sections->getCollection())->resolve(),
            'meta' => [
                'current_page' => $sections->currentPage(),
                'last_page' => $sections->lastPage(),
                'per_page' => $sections->perPage(),
                'total' => $sections->total(),
                'from' => $sections->firstItem(),
                'to' => $sections->lastItem(),
            ],
            'filters' => $filters,
            'options' => [
                'departments' => DepartmentResource::collection(
                    Department::query()->orderBy('department_name')->get()
                )->resolve(),
            ],
        ]);
    }

    public function store(StoreSectionRequest $request): JsonResponse
    {
        $section = Section::create($request->validated());

        return response()->json([
            'message' => 'Section created successfully.',
            'data' => (new SectionResource($section->load(['department'])->loadCount('employees')))->resolve(),
        ], 201);
    }

    public function show(Section $section): JsonResponse
    {
        return response()->json([
            'message' => 'Section fetched successfully.',
            'data' => (new SectionResource($section->load(['department'])->loadCount('employees')))->resolve(),
        ]);
    }

    public function update(UpdateSectionRequest $request, Section $section): JsonResponse
    {
        $originalName = $section->section_name;
        $section->update($request->validated());

        if ($originalName !== $section->section_name) {
            $section->employees()->update(['section' => $section->section_name]);
        }

        return response()->json([
            'message' => 'Section updated successfully.',
            'data' => (new SectionResource($section->fresh()->load(['department'])->loadCount('employees')))->resolve(),
        ]);
    }

    public function destroy(Section $section): JsonResponse
    {
        $section->delete();

        return response()->json([
            'message' => 'Section deleted successfully.',
        ]);
    }
}
