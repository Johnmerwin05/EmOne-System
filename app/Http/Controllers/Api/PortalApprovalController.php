<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PortalApprovalService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PortalApprovalController extends Controller
{
    public function __construct(protected PortalApprovalService $portalApprovalService) {}

    public function index(Request $request): JsonResponse
    {
        $filters = [
            'search' => trim($request->string('search')->toString()),
            'status' => trim($request->string('status')->toString()),
            'request_type' => trim($request->string('request_type')->toString()),
        ];
        $perPage = max(5, min(50, (int) $request->integer('per_page', 10)));
        $page = max(1, (int) $request->integer('page', 1));

        $payload = $this->portalApprovalService->listForUser($request->user(), $filters, $perPage, $page);

        return response()->json([
            'message' => 'Approval requests fetched successfully.',
            ...$payload,
        ]);
    }
}
