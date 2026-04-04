<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreHolidayRequest;
use App\Http\Requests\UpdateHolidayRequest;
use App\Models\Holiday;
use App\Services\WorkCalendarService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HolidayController extends Controller
{
    public function __construct(protected WorkCalendarService $workCalendarService) {}

    public function store(StoreHolidayRequest $request, int $year): JsonResponse
    {
        abort_unless($request->user()?->canManageWorkCalendar(), 403);

        return response()->json([
            'message' => 'Holiday saved successfully.',
            'data' => $this->workCalendarService->createHoliday($year, $request->validated()),
        ], 201);
    }

    public function update(UpdateHolidayRequest $request, int $year, Holiday $holiday): JsonResponse
    {
        abort_unless($request->user()?->canManageWorkCalendar(), 403);

        $calendar = $this->workCalendarService->ensureYear($year);
        abort_unless($holiday->work_calendar_id === $calendar->id, 404);

        return response()->json([
            'message' => 'Holiday updated successfully.',
            'data' => $this->workCalendarService->updateHoliday($calendar, $holiday, $request->validated()),
        ]);
    }

    public function destroy(Request $request, int $year, Holiday $holiday): JsonResponse
    {
        abort_unless($request->user()?->canManageWorkCalendar(), 403);

        $calendar = $this->workCalendarService->ensureYear($year);
        abort_unless($holiday->work_calendar_id === $calendar->id, 404);

        return response()->json([
            'message' => 'Holiday deleted successfully.',
            'data' => $this->workCalendarService->deleteHoliday($calendar, $holiday),
        ]);
    }
}
