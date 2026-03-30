<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateSystemSettingRequest;
use App\Models\SystemSetting;
use App\Support\RealtimePublisher;
use App\Support\SystemTimezone;
use App\Support\UserActivity;
use Illuminate\Http\JsonResponse;

class SystemSettingController extends Controller
{
    public function __construct(protected RealtimePublisher $realtimePublisher) {}

    public function show(): JsonResponse
    {
        return response()->json([
            'message' => 'System settings fetched successfully.',
            'data' => SystemSetting::current(),
        ]);
    }

    public function update(UpdateSystemSettingRequest $request): JsonResponse
    {
        $settings = SystemSetting::current();
        $validated = $request->validated();
        $validated['timezone'] = SystemTimezone::normalize($validated['timezone']);

        $settings->update($validated);
        $settings = SystemSetting::refreshCache();
        SystemTimezone::refresh();

        if ($requestUser = request()->user()) {
            UserActivity::forgetCachedDashboard($requestUser);
            $this->realtimePublisher->broadcastDashboard($requestUser->fresh(['employee', 'roles']));
        }

        return response()->json([
            'message' => 'System settings updated successfully.',
            'data' => $settings->fresh(),
        ]);
    }
}
