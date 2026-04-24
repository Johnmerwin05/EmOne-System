<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\AttendanceManagementController;
use App\Http\Controllers\Api\AttendanceReportController;
use App\Http\Controllers\Api\DepartmentController;
use App\Http\Controllers\Api\EmployeeController;
use App\Http\Controllers\Api\LeaveRequestController;
use App\Http\Controllers\Api\LeaveTypeController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\OvertimeRequestController;
use App\Http\Controllers\Api\PayrollController;
use App\Http\Controllers\Api\PositionController;
use App\Http\Controllers\Api\PortalApprovalController;
use App\Http\Controllers\Api\PortalAttendanceReportController;
use App\Http\Controllers\Api\PortalPayslipController;
use App\Http\Controllers\Api\PortalScheduleController;
use App\Http\Controllers\Api\RoleController;
use App\Http\Controllers\Api\ScheduleAssignmentController;
use App\Http\Controllers\Api\SectionController;
use App\Http\Controllers\Api\SystemSettingController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\HolidayController;
use App\Http\Controllers\Api\WorkCalendarController;
use Illuminate\Support\Facades\Route;

Route::post('/auth/login', [AuthController::class, 'login'])->middleware('guest');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/user', [AuthController::class, 'user']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
});

Route::middleware(['web', 'auth'])
    ->name('api.')
    ->group(function () {
        Route::get('users/username-availability', [UserController::class, 'usernameAvailability'])->name('users.username-availability');
        Route::get('portal/approvals', [PortalApprovalController::class, 'index'])->name('portal.approvals.index');
        Route::get('portal/attendance/reports', [PortalAttendanceReportController::class, 'index'])->name('portal.attendance.reports.index');
        Route::get('portal/attendance/reports/{generatedDtrReport}', [PortalAttendanceReportController::class, 'show'])->name('portal.attendance.reports.show');
        Route::get('portal/payslips', [PortalPayslipController::class, 'index'])->name('portal.payslips.index');
        Route::get('portal/payslips/{payslip}', [PortalPayslipController::class, 'show'])->name('portal.payslips.show');
        Route::get('portal/schedules', [PortalScheduleController::class, 'show'])->name('portal.schedules.show');
        Route::get('payroll/dashboard', [PayrollController::class, 'dashboard'])->name('payroll.dashboard');
        Route::get('payroll/progress', [PayrollController::class, 'progress'])->name('payroll.progress');
        Route::post('payroll/process', [PayrollController::class, 'process'])->name('payroll.process');
        Route::get('payroll/runs', [PayrollController::class, 'runs'])->name('payroll.runs.index');
        Route::get('payroll/payslips', [PayrollController::class, 'payslips'])->name('payroll.payslips.index');
        Route::get('payroll/payslips/{payslip}', [PayrollController::class, 'showPayslip'])->name('payroll.payslips.show');
        Route::get('payroll/deductions', [PayrollController::class, 'deductions'])->name('payroll.deductions.index');
        Route::put('payroll/deductions/{payrollDeductionConfig}', [PayrollController::class, 'updateDeduction'])->name('payroll.deductions.update');
        Route::get('attendance-reports/dtr', AttendanceReportController::class)->name('attendance-reports.dtr');
        Route::get('attendance-management/logs', [AttendanceManagementController::class, 'logs'])->name('attendance-management.logs.index');
        Route::get('attendance-management/dtr-progress', [AttendanceManagementController::class, 'progress'])->name('attendance-management.dtr-progress.show');
        Route::put('attendance-management/logs/{attendanceLog}', [AttendanceManagementController::class, 'updateLog'])->name('attendance-management.logs.update');
        Route::post('attendance-management/dtr-reports', [AttendanceManagementController::class, 'generate'])->name('attendance-management.dtr-reports.store');
        Route::get('attendance-management/dtr-reports/{generatedDtrReport}', [AttendanceManagementController::class, 'showReport'])->name('attendance-management.dtr-reports.show');
        Route::post('attendance-management/dtr-reports/{generatedDtrReport}/recalculate', [AttendanceManagementController::class, 'recalculate'])->name('attendance-management.dtr-reports.recalculate');
        Route::get('notifications', [NotificationController::class, 'index'])->name('notifications.index');
        Route::post('notifications/{notification}/read', [NotificationController::class, 'markRead'])->name('notifications.mark-read');
        Route::post('notifications/mark-all-read', [NotificationController::class, 'markAllRead'])->name('notifications.mark-all-read');
        Route::get('system-settings', [SystemSettingController::class, 'show'])->name('system-settings.show');
        Route::put('system-settings', [SystemSettingController::class, 'update'])->name('system-settings.update');
        Route::get('work-calendars/{year}', [WorkCalendarController::class, 'show'])->name('work-calendars.show');
        Route::put('work-calendars/{year}', [WorkCalendarController::class, 'update'])->name('work-calendars.update');
        Route::post('work-calendars/{year}/holidays', [HolidayController::class, 'store'])->name('work-calendars.holidays.store');
        Route::put('work-calendars/{year}/holidays/{holiday}', [HolidayController::class, 'update'])->name('work-calendars.holidays.update');
        Route::delete('work-calendars/{year}/holidays/{holiday}', [HolidayController::class, 'destroy'])->name('work-calendars.holidays.destroy');
        Route::apiResource('schedule-assignments', ScheduleAssignmentController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::apiResource('employees', EmployeeController::class);
        Route::post('leave-requests/{leaveRequest}/decision', [LeaveRequestController::class, 'decide'])->name('leave-requests.decision');
        Route::apiResource('leave-requests', LeaveRequestController::class)->parameters([
            'leave-requests' => 'leaveRequest',
        ]);
        Route::post('overtime-requests/{overtimeRequest}/decision', [OvertimeRequestController::class, 'decide'])->name('overtime-requests.decision');
        Route::apiResource('overtime-requests', OvertimeRequestController::class)->parameters([
            'overtime-requests' => 'overtimeRequest',
        ]);
        Route::apiResource('leave-types', LeaveTypeController::class)->parameters([
            'leave-types' => 'leaveType',
        ]);
        Route::apiResource('departments', DepartmentController::class);
        Route::apiResource('sections', SectionController::class);
        Route::apiResource('positions', PositionController::class);
        Route::apiResource('roles', RoleController::class);
        Route::apiResource('users', UserController::class);
    });
