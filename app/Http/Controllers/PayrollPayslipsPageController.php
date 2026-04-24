<?php

namespace App\Http\Controllers;

use App\Services\PayrollService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PayrollPayslipsPageController extends Controller
{
    public function __invoke(Request $request, PayrollService $payrollService): Response
    {
        $payrollService->authorizeAccess($request->user());

        return Inertia::render('Payroll/Payslips/Index', [
            'payslips' => $payrollService->payslips($request->user()),
            'runs' => $payrollService->recentRuns($request->user(), 20),
            'selectedPayslipId' => $request->integer('payslip') ?: null,
        ]);
    }
}
