<?php

use App\Http\Controllers\ClockController;
use App\Http\Controllers\CalendarPageController;
use App\Http\Controllers\DepartmentPageController;
use App\Http\Controllers\EmployeePageController;
use App\Http\Controllers\AttendancePhotoController;
use App\Http\Controllers\AttendanceManagementPageController;
use App\Http\Controllers\AttendanceManagementLogsPageController;
use App\Http\Controllers\LeaveTypePageController;
use App\Http\Controllers\PortalDtrPageController;
use App\Http\Controllers\PortalApprovalPageController;
use App\Http\Controllers\PortalLeaveRequestPageController;
use App\Http\Controllers\PortalOvertimeRequestPageController;
use App\Http\Controllers\PortalDashboardController;
use App\Http\Controllers\PortalDtrRecordsPageController;
use App\Http\Controllers\PortalSchedulePageController;
use App\Http\Controllers\PositionPageController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\RolePageController;
use App\Http\Controllers\SectionPageController;
use App\Http\Controllers\ScheduleAssignmentPageController;
use App\Http\Controllers\SystemSettingPageController;
use App\Http\Controllers\UserPageController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', fn () => Inertia::render('Home/Index'))
    ->middleware(['auth', 'verified'])
    ->name('dashboard');

Route::middleware('auth')->group(function () {
    Route::get('/portal', PortalDashboardController::class)->name('portal.dashboard');
    Route::get('/portal/attendance', PortalDtrPageController::class)->name('portal.attendance');
    Route::get('/portal/dtr', PortalDtrRecordsPageController::class)->name('portal.dtr');
    Route::get('/attendance-management', AttendanceManagementPageController::class)->name('attendance-management.index');
    Route::get('/attendance-management/logs', AttendanceManagementLogsPageController::class)->name('attendance-management.logs');
    Route::get('/attendance-management/schedules', ScheduleAssignmentPageController::class)->name('attendance-management.schedules');
    Route::get('/portal/schedule', PortalSchedulePageController::class)->name('portal.schedule');
    Route::get('/portal/approvals', PortalApprovalPageController::class)->name('portal.approvals');
    Route::get('/clock/status', [ClockController::class, 'status'])->name('clock.status');
    Route::post('/clock/in', [ClockController::class, 'clockIn'])->name('clock.in');
    Route::post('/clock/out', [ClockController::class, 'clockOut'])->name('clock.out');
    Route::get('/attendance-photos/{attendancePhotoCapture}', [AttendancePhotoController::class, 'show'])->name('attendance.photos.show');

    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    $placeholderPages = [
        [
            'path' => '/portal/payslips',
            'name' => 'portal.payslips',
            'title' => 'Portal Payslips',
            'description' => 'Review employee-facing payslip releases, acknowledgements, and payroll document access.',
            'eyebrow' => 'Portal workspace',
            'breadcrumb' => ['Portal', 'Payslips'],
            'moduleId' => 'portal',
        ],
        [
            'path' => '/payroll/run',
            'name' => 'payroll.run',
            'title' => 'Payroll Run',
            'description' => 'Prepare payroll cycle execution, run validation, and release management in the payroll workspace.',
            'eyebrow' => 'Payroll workspace',
            'breadcrumb' => ['Payroll', 'Payroll Run'],
            'moduleId' => 'payroll',
        ],
        [
            'path' => '/payroll/overtime',
            'name' => 'payroll.overtime',
            'title' => 'Payroll Overtime',
            'description' => 'Review overtime figures flowing into payroll computation and adjustment scenarios.',
            'eyebrow' => 'Payroll workspace',
            'breadcrumb' => ['Payroll', 'Overtime'],
            'moduleId' => 'payroll',
        ],
        [
            'path' => '/payroll/deductions',
            'name' => 'payroll.deductions',
            'title' => 'Deductions',
            'description' => 'Manage payroll deductions, schedules, and deduction-related configuration for future build-out.',
            'eyebrow' => 'Payroll workspace',
            'breadcrumb' => ['Payroll', 'Deductions'],
            'moduleId' => 'payroll',
        ],
        [
            'path' => '/payroll/benefits',
            'name' => 'payroll.benefits',
            'title' => 'Benefits',
            'description' => 'Handle benefit enrollments, employer contributions, and payroll-side benefit processing.',
            'eyebrow' => 'Payroll workspace',
            'breadcrumb' => ['Payroll', 'Benefits'],
            'moduleId' => 'payroll',
        ],
        [
            'path' => '/payroll/payslips',
            'name' => 'payroll.payslips',
            'title' => 'Payroll Payslips',
            'description' => 'Administer payroll-generated payslips, release windows, and distribution workflows.',
            'eyebrow' => 'Payroll workspace',
            'breadcrumb' => ['Payroll', 'Payslips'],
            'moduleId' => 'payroll',
        ],
        [
            'path' => '/onboarding',
            'name' => 'onboarding.index',
            'title' => 'Onboarding Overview',
            'description' => 'Coordinate new-hire readiness, onboarding milestones, and cross-team handoffs from one workspace.',
            'eyebrow' => 'Onboarding workspace',
            'breadcrumb' => ['Onboarding', 'Overview'],
            'moduleId' => 'onboarding',
        ],
        [
            'path' => '/onboarding/candidates',
            'name' => 'onboarding.candidates',
            'title' => 'Candidates',
            'description' => 'Track incoming hires, candidate handoff status, and onboarding pipeline preparation.',
            'eyebrow' => 'Onboarding workspace',
            'breadcrumb' => ['Onboarding', 'Candidates'],
            'moduleId' => 'onboarding',
        ],
        [
            'path' => '/onboarding/requirements',
            'name' => 'onboarding.requirements',
            'title' => 'Requirements',
            'description' => 'Monitor pre-employment requirements, document collection, and completion checkpoints.',
            'eyebrow' => 'Onboarding workspace',
            'breadcrumb' => ['Onboarding', 'Requirements'],
            'moduleId' => 'onboarding',
        ],
        [
            'path' => '/onboarding/orientation',
            'name' => 'onboarding.orientation',
            'title' => 'Orientation',
            'description' => 'Plan orientation sessions, readiness checklists, and new-hire activation tasks.',
            'eyebrow' => 'Onboarding workspace',
            'breadcrumb' => ['Onboarding', 'Orientation'],
            'moduleId' => 'onboarding',
        ],
        [
            'path' => '/onboarding/provisioning',
            'name' => 'onboarding.provisioning',
            'title' => 'Provisioning',
            'description' => 'Coordinate workstation setup, access requests, and equipment preparation for new hires.',
            'eyebrow' => 'Onboarding workspace',
            'breadcrumb' => ['Onboarding', 'Provisioning'],
            'moduleId' => 'onboarding',
        ],
        [
            'path' => '/offboarding/resignations',
            'name' => 'offboarding.resignations',
            'title' => 'Resignations',
            'description' => 'Manage resignation requests, notices, and offboarding timelines for departing employees.',
            'eyebrow' => 'Offboarding workspace',
            'breadcrumb' => ['Offboarding', 'Resignations'],
            'moduleId' => 'offboarding',
        ],
        [
            'path' => '/offboarding/clearance',
            'name' => 'offboarding.clearance',
            'title' => 'Clearance',
            'description' => 'Coordinate department-level clearance requirements and completion visibility.',
            'eyebrow' => 'Offboarding workspace',
            'breadcrumb' => ['Offboarding', 'Clearance'],
            'moduleId' => 'offboarding',
        ],
        [
            'path' => '/offboarding/assets',
            'name' => 'offboarding.assets',
            'title' => 'Asset Return',
            'description' => 'Track returned assets, missing equipment, and IT turnover actions for offboarding.',
            'eyebrow' => 'Offboarding workspace',
            'breadcrumb' => ['Offboarding', 'Asset Return'],
            'moduleId' => 'offboarding',
        ],
        [
            'path' => '/offboarding/final-pay',
            'name' => 'offboarding.final-pay',
            'title' => 'Final Pay',
            'description' => 'Coordinate final pay readiness, deductions, and payout dependencies before separation.',
            'eyebrow' => 'Offboarding workspace',
            'breadcrumb' => ['Offboarding', 'Final Pay'],
            'moduleId' => 'offboarding',
        ],
        [
            'path' => '/offboarding/exit-interview',
            'name' => 'offboarding.exit-interview',
            'title' => 'Exit Interview',
            'description' => 'Prepare exit interview tracking, feedback capture, and separation follow-up workflows.',
            'eyebrow' => 'Offboarding workspace',
            'breadcrumb' => ['Offboarding', 'Exit Interview'],
            'moduleId' => 'offboarding',
        ],
        [
            'path' => '/reports/attendance',
            'name' => 'reports.attendance',
            'title' => 'Attendance Reports',
            'description' => 'Build attendance reporting dashboards, exports, and operational review screens.',
            'eyebrow' => 'Reports workspace',
            'breadcrumb' => ['Reports', 'Attendance Reports'],
            'moduleId' => 'reports',
        ],
        [
            'path' => '/reports/payroll',
            'name' => 'reports.payroll',
            'title' => 'Payroll Reports',
            'description' => 'Prepare payroll reporting, reconciliation outputs, and finance-oriented summaries.',
            'eyebrow' => 'Reports workspace',
            'breadcrumb' => ['Reports', 'Payroll Reports'],
            'moduleId' => 'reports',
        ],
        [
            'path' => '/reports/leaves',
            'name' => 'reports.leaves',
            'title' => 'Leave Reports',
            'description' => 'Review leave analytics, utilization trends, and leave-related reporting requirements.',
            'eyebrow' => 'Reports workspace',
            'breadcrumb' => ['Reports', 'Leave Reports'],
            'moduleId' => 'reports',
        ],
        [
            'path' => '/reports/recruitment',
            'name' => 'reports.recruitment',
            'title' => 'Recruitment Reports',
            'description' => 'Create recruitment performance reports and hiring pipeline visibility for stakeholders.',
            'eyebrow' => 'Reports workspace',
            'breadcrumb' => ['Reports', 'Recruitment Reports'],
            'moduleId' => 'reports',
        ],
        [
            'path' => '/maintenance/audit-logs',
            'name' => 'maintenance.audit-logs',
            'title' => 'Audit Logs',
            'description' => 'Review system activity trails, audit-ready records, and operational event history.',
            'eyebrow' => 'System management',
            'breadcrumb' => ['System Settings', 'Audit Logs'],
            'moduleId' => 'system-settings',
        ],
    ];

    foreach ($placeholderPages as $page) {
        Route::get($page['path'], fn () => Inertia::render('Shared/PlaceholderPage', [
            'title' => $page['title'],
            'description' => $page['description'],
            'eyebrow' => $page['eyebrow'],
            'breadcrumb' => $page['breadcrumb'],
            'moduleId' => $page['moduleId'],
        ]))->name($page['name']);
    }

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

    Route::prefix('/portal/overtime')->name('portal.overtime-requests.')->group(function () {
        Route::get('/', [PortalOvertimeRequestPageController::class, 'index'])->name('index');
        Route::get('/create', [PortalOvertimeRequestPageController::class, 'create'])->name('create');
        Route::get('/{overtimeRequest}/edit', [PortalOvertimeRequestPageController::class, 'edit'])->name('edit');
    });

    Route::prefix('/hris/leaves')->name('leave-types.')->group(function () {
        Route::get('/', [LeaveTypePageController::class, 'index'])->name('index');
        Route::get('/create', [LeaveTypePageController::class, 'create'])->name('create');
        Route::get('/{leaveType}/edit', [LeaveTypePageController::class, 'edit'])->name('edit');
    });

    Route::get('/hris/calendar', CalendarPageController::class)->name('hris.calendar');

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
