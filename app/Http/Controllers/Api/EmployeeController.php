<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreEmployeeRequest;
use App\Http\Requests\UpdateEmployeeRequest;
use App\Http\Resources\EmployeeResource;
use App\Services\AttendanceManagementService;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Section;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Role;

class EmployeeController extends Controller
{
    public function __construct(protected AttendanceManagementService $attendanceManagementService) {}

    public function index(Request $request): JsonResponse
    {
        $filters = [
            'search' => trim($request->string('search')->toString()),
            'department' => trim($request->string('department')->toString()),
            'section' => trim($request->string('section')->toString()),
        ];
        $perPage = max(5, min(50, (int) $request->integer('per_page', 10)));
        $page = max(1, (int) $request->integer('page', 1));
        $version = (int) Cache::get('employees:index:version', 1);

        $payload = Cache::remember(
            'employees:index:'.md5(json_encode([$filters, $perPage, $page, $version])),
            now()->addMinutes(5),
            function () use ($filters, $perPage, $page) {
                $query = Employee::query()
                    ->with('user.roles')
                    ->search($filters['search'])
                    ->when($filters['department'] !== '', fn ($builder) => $builder->where('department', $filters['department']))
                    ->when($filters['section'] !== '', fn ($builder) => $builder->where('section', $filters['section']));

                $employees = (clone $query)
                    ->orderBy('last_name')
                    ->orderBy('first_name')
                    ->paginate($perPage, ['*'], 'page', $page);

                $sectionQuery = Section::query()->orderBy('section_name');

                if ($filters['department'] !== '') {
                    $sectionQuery->whereHas('department', function ($builder) use ($filters) {
                        $builder->where('department_name', $filters['department']);
                    });
                }

                $positionQuery = Position::query()->orderBy('position_name');

                if ($filters['department'] !== '') {
                    $positionQuery->whereHas('department', fn ($builder) => $builder->where('department_name', $filters['department']));
                }

                if ($filters['section'] !== '') {
                    $positionQuery->whereHas('section', fn ($builder) => $builder->where('section_name', $filters['section']));
                }

                return [
                    'data' => EmployeeResource::collection($employees->getCollection())->resolve(),
                    'meta' => [
                        'current_page' => $employees->currentPage(),
                        'last_page' => $employees->lastPage(),
                        'per_page' => $employees->perPage(),
                        'total' => $employees->total(),
                        'from' => $employees->firstItem(),
                        'to' => $employees->lastItem(),
                    ],
                    'filters' => $filters,
                    'options' => [
                        'departments' => Department::query()->orderBy('department_name')->pluck('department_name')->values(),
                        'sections' => $sectionQuery->pluck('section_name')->values(),
                        'positions' => $positionQuery->pluck('position_name')->values(),
                    ],
                ];
            }
        );

        return response()->json([
            'message' => 'Employees fetched successfully.',
            ...$payload,
        ]);
    }

    public function store(StoreEmployeeRequest $request): JsonResponse
    {
        $employee = DB::transaction(function () use ($request) {
            $validated = $request->validated();
            $employee = Employee::create(Arr::except($validated, ['create_account', 'account_username', 'account_email_source', 'account_email', 'account_password', 'account_password_confirmation', 'role_id']));
            $this->syncLinkedAccount($employee, $validated);

            return $employee->load('user.roles');
        });

        $this->bumpEmployeeCacheVersion();

        return response()->json([
            'message' => 'Employee created successfully.',
            'data' => (new EmployeeResource($employee))->resolve(),
        ], 201);
    }

    public function show(Employee $employee): JsonResponse
    {
        return response()->json([
            'message' => 'Employee fetched successfully.',
            'data' => (new EmployeeResource($employee->load('user.roles')))->resolve(),
        ]);
    }

    public function update(UpdateEmployeeRequest $request, Employee $employee): JsonResponse
    {
        $employee = DB::transaction(function () use ($request, $employee) {
            $validated = $request->validated();
            $employee->update(Arr::except($validated, ['create_account', 'account_username', 'account_email_source', 'account_email', 'account_password', 'account_password_confirmation', 'role_id']));
            $this->syncLinkedAccount($employee, $validated);

            return $employee->fresh()->load('user.roles');
        });

        $this->bumpEmployeeCacheVersion();

        return response()->json([
            'message' => 'Employee updated successfully.',
            'data' => (new EmployeeResource($employee))->resolve(),
        ]);
    }

    public function destroy(Employee $employee): JsonResponse
    {
        DB::transaction(function () use ($employee) {
            $employee->user()->delete();
            $employee->delete();
        });
        $this->bumpEmployeeCacheVersion();

        return response()->json([
            'message' => 'Employee deleted successfully.',
        ]);
    }

    protected function bumpEmployeeCacheVersion(): void
    {
        Cache::add('employees:index:version', 1, now()->addDay());
        Cache::increment('employees:index:version');
        $this->attendanceManagementService->bumpManagementOptionsVersion();
    }

    protected function syncLinkedAccount(Employee $employee, array $validated): void
    {
        if (! ($validated['create_account'] ?? false)) {
            return;
        }

        $role = Role::query()->where('guard_name', 'web')->findOrFail((int) $validated['role_id']);
        $user = $employee->user ?? new User();
        $user->fill([
            'name' => $employee->full_name,
            'username' => $validated['account_username'],
            'email' => $validated['account_email'],
            'employee_id' => $employee->id,
        ]);

        if (! empty($validated['account_password'])) {
            $user->password = $validated['account_password'];
        }

        $user->save();
        $user->syncRoles([$role->name]);
    }
}
