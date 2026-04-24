<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payslip;
use App\Services\PayrollService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PortalPayslipController extends Controller
{
    public function index(Request $request, PayrollService $payrollService): JsonResponse
    {
        $filters = $request->validate([
            'payroll_run_id' => ['nullable', 'integer', 'exists:payroll_runs,id'],
            'search' => ['nullable', 'string', 'max:100'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        return response()->json([
            'message' => 'Portal payslips fetched successfully.',
            'data' => $payrollService->portalPayslips($request->user(), $filters),
        ]);
    }

    public function show(Request $request, Payslip $payslip, PayrollService $payrollService): JsonResponse
    {
        return response()->json([
            'message' => 'Portal payslip fetched successfully.',
            'data' => $payrollService->portalPayslipDetail($request->user(), $payslip),
        ]);
    }
}
