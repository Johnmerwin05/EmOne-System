<?php

namespace App\Http\Controllers;

use App\Http\Resources\OvertimeRequestResource;
use App\Models\OvertimeRequest;
use App\Services\OvertimeRequestService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PortalOvertimeRequestPageController extends Controller
{
    public function __construct(protected OvertimeRequestService $overtimeRequestService) {}

    public function index(Request $request): Response
    {
        return Inertia::render('Portal/Overtime/Index', [
            'initialData' => $this->overtimeRequestService->initialEmployeeListPayload($request->user()),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Portal/Overtime/Form', [
            'mode' => 'create',
            'overtimeRequest' => null,
        ]);
    }

    public function edit(Request $request, OvertimeRequest $overtimeRequest): Response
    {
        $overtimeRequest = $this->overtimeRequestService->showForAuthenticatedEmployee($request->user(), $overtimeRequest);

        return Inertia::render('Portal/Overtime/Form', [
            'mode' => 'edit',
            'overtimeRequest' => (new OvertimeRequestResource($overtimeRequest))->resolve(),
        ]);
    }
}
