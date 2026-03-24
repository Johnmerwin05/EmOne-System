<?php

use App\Http\Controllers\ClockController;
use App\Http\Controllers\DepartmentPageController;
use App\Http\Controllers\EmployeePageController;
use App\Http\Controllers\LeaveTypePageController;
use App\Http\Controllers\PortalLeaveRequestPageController;
use App\Http\Controllers\PortalDashboardController;
use App\Http\Controllers\PositionPageController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\RolePageController;
use App\Http\Controllers\SectionPageController;
use App\Http\Controllers\SystemSettingPageController;
use App\Http\Controllers\UserPageController;
use Illuminate\Support\Facades\Route;

Route::get('/', PortalDashboardController::class)
    ->middleware(['auth', 'verified'])
    ->name('dashboard');

Route::middleware('auth')->group(function () {
    Route::get('/portal', PortalDashboardController::class)->name('portal.dashboard');
    Route::get('/clock/status', [ClockController::class, 'status'])->name('clock.status');
    Route::post('/clock/in', [ClockController::class, 'clockIn'])->name('clock.in');
    Route::post('/clock/out', [ClockController::class, 'clockOut'])->name('clock.out');

    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    Route::prefix('/hris/employees')->name('employees.')->group(function () {
        Route::get('/', [EmployeePageController::class, 'index'])->name('index');
        Route::get('/create', [EmployeePageController::class, 'create'])->name('create');
        Route::get('/{employee}/edit', [EmployeePageController::class, 'edit'])->name('edit');
    });

    Route::prefix('/portal/leave-request')->name('portal.leave-requests.')->group(function () {
        Route::get('/', [PortalLeaveRequestPageController::class, 'index'])->name('index');
        Route::get('/create', [PortalLeaveRequestPageController::class, 'create'])->name('create');
        Route::get('/{leaveRequest}/edit', [PortalLeaveRequestPageController::class, 'edit'])->name('edit');
    });

    Route::prefix('/hris/leaves')->name('leave-types.')->group(function () {
        Route::get('/', [LeaveTypePageController::class, 'index'])->name('index');
        Route::get('/{leaveType}/edit', [LeaveTypePageController::class, 'edit'])->name('edit');
    });

    Route::prefix('/hris/departments')->name('departments.')->group(function () {
        Route::get('/', [DepartmentPageController::class, 'index'])->name('index');
        Route::get('/create', [DepartmentPageController::class, 'create'])->name('create');
        Route::get('/{department}/edit', [DepartmentPageController::class, 'edit'])->name('edit');
    });

    Route::prefix('/hris/sections')->name('sections.')->group(function () {
        Route::get('/', [SectionPageController::class, 'index'])->name('index');
        Route::get('/create', [SectionPageController::class, 'create'])->name('create');
        Route::get('/{section}/edit', [SectionPageController::class, 'edit'])->name('edit');
    });

    Route::prefix('/hris/positions')->name('positions.')->group(function () {
        Route::get('/', [PositionPageController::class, 'index'])->name('index');
        Route::get('/create', [PositionPageController::class, 'create'])->name('create');
        Route::get('/{position}/edit', [PositionPageController::class, 'edit'])->name('edit');
    });

    Route::prefix('/maintenance/roles')->name('roles.')->group(function () {
        Route::get('/', [RolePageController::class, 'index'])->name('index');
        Route::get('/create', [RolePageController::class, 'create'])->name('create');
        Route::get('/{role}/edit', [RolePageController::class, 'edit'])->name('edit');
    });

    Route::prefix('/maintenance/users')->name('users.')->group(function () {
        Route::get('/', [UserPageController::class, 'index'])->name('index');
        Route::get('/create', [UserPageController::class, 'create'])->name('create');
        Route::get('/{user}/edit', [UserPageController::class, 'edit'])->name('edit');
    });
    Route::get('/maintenance/settings', [SystemSettingPageController::class, 'edit'])->name('settings.edit');
});

require __DIR__.'/auth.php';
