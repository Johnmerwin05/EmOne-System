<?php

namespace App\Http\Controllers;

use App\Services\PayrollService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PortalPayslipsPageController extends Controller
{
    public function __invoke(Request $request, PayrollService $payrollService): Response
    {
        $filters = [
            'payroll_run_id' => $request->integer('run') ?: null,
            'search' => trim((string) $request->query('search', '')),
        ];

        return Inertia::render('Portal/Payslips/Index', [
            'filters' => $filters,
            'filterOptions' => $payrollService->portalPayslipFilterOptions($request->user()),
            'payslips' => $payrollService->portalPayslips($request->user(), [...$filters, 'limit' => 20]),
            'selectedPayslipId' => $request->integer('payslip') ?: null,
        ]);
    }
}
