<?php

namespace App\Http\Controllers;

use App\Services\LeaveRequestService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PortalApprovalPageController extends Controller
{
    public function __construct(protected LeaveRequestService $leaveRequestService) {}

    public function __invoke(Request $request): Response
    {
        return Inertia::render('Portal/Approvals/Index', [
            'initialData' => $this->leaveRequestService->initialApprovalsPayload($request->user()),
        ]);
    }
}
