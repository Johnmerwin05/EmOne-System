<?php

namespace App\Http\Controllers;

use App\Services\PortalApprovalService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PortalApprovalPageController extends Controller
{
    public function __construct(protected PortalApprovalService $portalApprovalService) {}

    public function __invoke(Request $request): Response
    {
        return Inertia::render('Portal/Approvals/Index', [
            'initialData' => $this->portalApprovalService->initialPayload($request->user()),
        ]);
    }
}
