<?php

namespace App\Http\Controllers;

use App\Services\PayrollService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PayrollDeductionsPageController extends Controller
{
    public function __invoke(Request $request, PayrollService $payrollService): Response
    {
        $payrollService->authorizeAccess($request->user());

        return Inertia::render('Payroll/Deductions/Index', [
            'deductions' => $payrollService->deductionConfigs($request->user()),
        ]);
    }
}
