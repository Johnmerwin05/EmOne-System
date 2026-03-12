<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreRoleRequest;
use App\Http\Requests\UpdateRoleRequest;
use App\Http\Resources\RoleResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Spatie\Permission\Models\Role;

class RoleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = [
            'search' => trim($request->string('search')->toString()),
        ];
        $perPage = max(5, min(100, (int) $request->integer('per_page', 10)));
        $page = max(1, (int) $request->integer('page', 1));

        $roles = Role::query()
            ->where('guard_name', 'web')
            ->withCount(['users', 'permissions'])
            ->when($filters['search'] !== '', fn ($query) => $query->where('name', 'like', '%'.$filters['search'].'%'))
            ->orderBy('name')
            ->paginate($perPage, ['*'], 'page', $page);

        return response()->json([
            'message' => 'Roles fetched successfully.',
            'data' => RoleResource::collection($roles->getCollection())->resolve(),
            'meta' => [
                'current_page' => $roles->currentPage(),
                'last_page' => $roles->lastPage(),
                'per_page' => $roles->perPage(),
                'total' => $roles->total(),
                'from' => $roles->firstItem(),
                'to' => $roles->lastItem(),
            ],
            'filters' => $filters,
            'options' => (object) [],
        ]);
    }

    public function store(StoreRoleRequest $request): JsonResponse
    {
        $role = Role::create([
            'name' => $request->validated('name'),
            'guard_name' => 'web',
        ]);

        return response()->json([
            'message' => 'Role created successfully.',
            'data' => (new RoleResource($role->loadCount(['users', 'permissions'])))->resolve(),
        ], 201);
    }

    public function show(Role $role): JsonResponse
    {
        abort_unless($role->guard_name === 'web', 404);

        return response()->json([
            'message' => 'Role fetched successfully.',
            'data' => (new RoleResource($role->loadCount(['users', 'permissions'])))->resolve(),
        ]);
    }

    public function update(UpdateRoleRequest $request, Role $role): JsonResponse
    {
        abort_unless($role->guard_name === 'web', 404);

        $role->update([
            'name' => $request->validated('name'),
        ]);

        return response()->json([
            'message' => 'Role updated successfully.',
            'data' => (new RoleResource($role->fresh()->loadCount(['users', 'permissions'])))->resolve(),
        ]);
    }

    public function destroy(Role $role): JsonResponse
    {
        abort_unless($role->guard_name === 'web', 404);
        $role->loadCount('users');

        if ($role->users_count > 0) {
            return response()->json([
                'message' => 'Assigned roles cannot be deleted.',
                'errors' => [
                    'role' => ['This role is still assigned to one or more users.'],
                ],
            ], 422);
        }

        $role->delete();

        return response()->json([
            'message' => 'Role deleted successfully.',
        ]);
    }
}
