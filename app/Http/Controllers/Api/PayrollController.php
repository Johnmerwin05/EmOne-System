<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PayrollDeductionConfig;
use App\Models\Payslip;
use App\Services\PayrollService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PayrollController extends Controller
{
    public function __construct(protected PayrollService $payrollService) {}

    public function dashboard(Request $request): JsonResponse
    {
        return response()->json([
            'message' => 'Payroll dashboard fetched successfully.',
            'data' => $this->payrollService->dashboard($request->user()),
        ]);
    }

    public function process(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'generated_dtr_report_id' => ['required', 'integer', 'exists:generated_dtr_reports,id'],
            'request_token' => ['nullable', 'string', 'max:100'],
        ]);

        return response()->json([
            'message' => 'Payroll processing queued successfully.',
            'data' => $this->payrollService->queuePayrollRun($request->user(), $validated),
        ], 202);
    }

    public function progress(Request $request): JsonResponse
    {
        return response()->json([
            'message' => 'Payroll progress fetched successfully.',
            'data' => $this->payrollService->progress($request->user()),
        ]);
    }

    public function runs(Request $request): JsonResponse
    {
        return response()->json([
            'message' => 'Payroll runs fetched successfully.',
            'data' => $this->payrollService->recentRuns($request->user(), 20),
        ]);
    }

    public function payslips(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'payroll_run_id' => ['nullable', 'integer', 'exists:payroll_runs,id'],
            'search' => ['nullable', 'string', 'max:100'],
        ]);

        return response()->json([
            'message' => 'Payslips fetched successfully.',
            'data' => $this->payrollService->payslips($request->user(), $validated),
        ]);
    }

    public function showPayslip(Request $request, Payslip $payslip): JsonResponse
    {
        return response()->json([
            'message' => 'Payslip fetched successfully.',
            'data' => $this->payrollService->payslipDetail($request->user(), $payslip),
        ]);
    }

    public function deductions(Request $request): JsonResponse
    {
        return response()->json([
            'message' => 'Payroll deductions fetched successfully.',
            'data' => $this->payrollService->deductionConfigs($request->user()),
        ]);
    }

    public function updateDeduction(Request $request, PayrollDeductionConfig $payrollDeductionConfig): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'category' => ['required', 'string', 'max:32'],
            'calculation_type' => ['required', Rule::in(['bracket', 'percentage', 'percentage_with_cap'])],
            'is_active' => ['required', 'boolean'],
            'sort_order' => ['required', 'integer', 'min:0'],
            'rules' => ['required', 'array'],
        ]);

        return response()->json([
            'message' => 'Payroll deduction updated successfully.',
            'data' => $this->payrollService->updateDeductionConfig($request->user(), $payrollDeductionConfig, $validated),
        ]);
    }
}
