<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolePermissionSeeder extends Seeder
{
    public function run(): void
    {
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        $permissions = [
            'manage users',
            'manage roles',
            'view dashboard',
        ];

        foreach ($permissions as $permission) {
            Permission::firstOrCreate(['name' => $permission, 'guard_name' => 'web']);
        }

        $adminRole = Role::query()->where('name', 'admin')->where('guard_name', 'web')->first();

        if ($adminRole) {
            $adminRole->name = 'Admin';
            $adminRole->save();
        } else {
            $adminRole = Role::firstOrCreate(['name' => 'Admin', 'guard_name' => 'web']);
        }

        foreach (['Payroll Officer', 'Staff', 'System Admin', 'HR Officer', 'Timekeeping', 'Manager', 'Supervisor'] as $roleName) {
            $role = Role::firstOrCreate(['name' => $roleName, 'guard_name' => 'web']);

            if ($roleName === 'System Admin') {
                $role->syncPermissions($permissions);
            }
        }

        $adminRole->syncPermissions($permissions);
    }
}
