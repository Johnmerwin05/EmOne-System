<?php

namespace App\Http\Controllers;

use App\Http\Resources\LeaveRequestResource;
use App\Models\LeaveRequest;
use App\Services\LeaveRequestService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PortalLeaveRequestPageController extends Controller
{
    public function __construct(protected LeaveRequestService $leaveRequestService) {}

    public function index(Request $request): Response
    {
        return Inertia::render('Portal/LeaveRequest/Index', [
            'initialData' => $this->leaveRequestService->initialEmployeeListPayload($request->user()),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Portal/LeaveRequest/Form', [
            'mode' => 'create',
            'leaveRequest' => null,
        ]);
    }

    public function edit(Request $request, LeaveRequest $leaveRequest): Response
    {
        $leaveRequest = $this->leaveRequestService->showForAuthenticatedEmployee($request->user(), $leaveRequest);

        return Inertia::render('Portal/LeaveRequest/Form', [
            'mode' => 'edit',
            'leaveRequest' => (new LeaveRequestResource($leaveRequest))->resolve(),
        ]);
    }
}
