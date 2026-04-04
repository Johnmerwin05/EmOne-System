<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpsertWorkCalendarDaysRequest;
use App\Services\WorkCalendarService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WorkCalendarController extends Controller
{
    public function __construct(protected WorkCalendarService $workCalendarService) {}

    public function show(Request $request, int $year): JsonResponse
    {
        abort_unless($request->user()?->canAccessScheduleManagement(), 403);

        return response()->json([
            'message' => 'Work calendar fetched successfully.',
            'data' => $this->workCalendarService->getYearPayload($year),
        ]);
    }

    public function update(UpsertWorkCalendarDaysRequest $request, int $year): JsonResponse
    {
        abort_unless($request->user()?->canManageWorkCalendar(), 403);

        return response()->json([
            'message' => 'Work calendar updated successfully.',
            'data' => $this->workCalendarService->updateDays($year, $request->validated('days')),
        ]);
    }
}
