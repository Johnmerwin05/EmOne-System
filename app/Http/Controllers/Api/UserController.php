<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreManagedUserRequest;
use App\Http\Requests\UpdateManagedUserRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Spatie\Permission\Models\Role;

class UserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = [
            'search' => trim($request->string('search')->toString()),
            'role_id' => trim($request->string('role_id')->toString()),
        ];
        $perPage = max(5, min(100, (int) $request->integer('per_page', 10)));
        $page = max(1, (int) $request->integer('page', 1));

        $users = User::query()
            ->with(['employee', 'roles'])
            ->when($filters['search'] !== '', function ($query) use ($filters) {
                $query->where(function ($builder) use ($filters) {
                    $builder
                        ->where('name', 'like', '%'.$filters['search'].'%')
                        ->orWhere('email', 'like', '%'.$filters['search'].'%')
                        ->orWhere('username', 'like', '%'.$filters['search'].'%')
                        ->orWhereHas('employee', function ($employeeQuery) use ($filters) {
                            $employeeQuery
                                ->where('employee_code', 'like', '%'.$filters['search'].'%')
                                ->orWhere('first_name', 'like', '%'.$filters['search'].'%')
                                ->orWhere('last_name', 'like', '%'.$filters['search'].'%');
                        });
                });
            })
            ->when($filters['role_id'] !== '', function ($query) use ($filters) {
                $role = Role::query()->where('guard_name', 'web')->find((int) $filters['role_id']);

                if ($role) {
                    $query->role($role->name);
                }
            })
            ->orderBy('name')
            ->paginate($perPage, ['*'], 'page', $page);

        return response()->json([
            'message' => 'Users fetched successfully.',
            'data' => UserResource::collection($users->getCollection())->resolve(),
            'meta' => [
                'current_page' => $users->currentPage(),
                'last_page' => $users->lastPage(),
                'per_page' => $users->perPage(),
                'total' => $users->total(),
                'from' => $users->firstItem(),
                'to' => $users->lastItem(),
            ],
            'filters' => $filters,
            'options' => [
                'roles' => Role::query()->where('guard_name', 'web')->orderBy('name')->get(['id', 'name']),
            ],
        ]);
    }

    public function usernameAvailability(Request $request): JsonResponse
    {
        $username = trim($request->string('username')->toString());
        $ignoreId = $request->integer('ignore_id');

        if ($username === '') {
            return response()->json([
                'message' => 'Username is required.',
                'available' => false,
            ], 422);
        }

        $exists = User::query()
            ->when($ignoreId, fn ($query) => $query->where('id', '!=', $ignoreId))
            ->where('username', $username)
            ->exists();

        return response()->json([
            'message' => $exists ? 'Username already taken.' : 'Username available.',
            'available' => ! $exists,
        ]);
    }

    public function store(StoreManagedUserRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $user = User::create([
            'name' => $validated['name'],
            'username' => $validated['username'],
            'email' => $validated['email'],
            'password' => $validated['password'],
            'employee_id' => $validated['employee_id'] ?? null,
        ]);

        $role = Role::query()->where('guard_name', 'web')->findOrFail($validated['role_id']);
        $user->syncRoles([$role->name]);

        return response()->json([
            'message' => 'User created successfully.',
            'data' => (new UserResource($user->fresh()->load(['employee', 'roles'])))->resolve(),
        ], 201);
    }

    public function show(User $user): JsonResponse
    {
        return response()->json([
            'message' => 'User fetched successfully.',
            'data' => (new UserResource($user->load(['employee', 'roles'])))->resolve(),
        ]);
    }

    public function update(UpdateManagedUserRequest $request, User $user): JsonResponse
    {
        $validated = $request->validated();
        $updates = [
            'name' => $validated['name'],
            'username' => $validated['username'],
            'email' => $validated['email'],
            'employee_id' => $validated['employee_id'] ?? null,
        ];

        if (! empty($validated['password'])) {
            $updates['password'] = $validated['password'];
        }

        $user->update($updates);

        $role = Role::query()->where('guard_name', 'web')->findOrFail($validated['role_id']);
        $user->syncRoles([$role->name]);

        return response()->json([
            'message' => 'User updated successfully.',
            'data' => (new UserResource($user->fresh()->load(['employee', 'roles'])))->resolve(),
        ]);
    }

    public function destroy(User $user): JsonResponse
    {
        $user->delete();

        return response()->json([
            'message' => 'User deleted successfully.',
        ]);
    }
}
