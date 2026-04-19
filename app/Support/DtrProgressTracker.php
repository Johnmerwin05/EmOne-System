<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class DtrProgressTracker
{
    public function initialize(int $userId, array $payload): array
    {
        $requestToken = (string) ($payload['request_token'] ?? Str::uuid());
        $timestamp = now()->toIso8601String();
        $state = [
            'user_id' => $userId,
            'request_token' => $requestToken,
            'percentage' => max(0, min(100, (int) ($payload['percentage'] ?? 0))),
            'finished' => (bool) ($payload['finished'] ?? false),
            'failed' => (bool) ($payload['failed'] ?? false),
            'status' => (string) ($payload['status'] ?? 'queued'),
            'action' => $payload['action'] ?? null,
            'report_id' => $payload['report_id'] ?? null,
            'batch_name' => $payload['batch_name'] ?? null,
            'period_label' => $payload['period_label'] ?? null,
            'message' => $payload['message'] ?? null,
            'created_at' => $payload['created_at'] ?? $timestamp,
            'updated_at' => $payload['updated_at'] ?? $timestamp,
        ];

        $this->putState($userId, $requestToken, $state);

        return $state;
    }

    public function update(int $userId, string $requestToken, array $payload): array
    {
        $currentState = $this->getByRequestToken($requestToken) ?? [
            'user_id' => $userId,
            'request_token' => $requestToken,
        ];

        $state = [
            ...$currentState,
            ...$payload,
            'user_id' => $userId,
            'request_token' => $requestToken,
            'percentage' => max(0, min(100, (int) ($payload['percentage'] ?? ($currentState['percentage'] ?? 0)))),
            'finished' => (bool) ($payload['finished'] ?? ($currentState['finished'] ?? false)),
            'failed' => (bool) ($payload['failed'] ?? ($currentState['failed'] ?? false)),
            'status' => (string) ($payload['status'] ?? ($currentState['status'] ?? 'progress')),
            'created_at' => $currentState['created_at'] ?? now()->toIso8601String(),
            'updated_at' => now()->toIso8601String(),
        ];

        $this->putState($userId, $requestToken, $state);

        return $state;
    }

    public function getCurrentForUser(int $userId): array
    {
        $requestToken = Cache::get($this->userPointerKey($userId));

        if (is_string($requestToken) && $requestToken !== '') {
            $state = $this->getByRequestToken($requestToken);

            if (is_array($state)) {
                return $state;
            }
        }

        return [
            'user_id' => $userId,
            'percentage' => 0,
            'finished' => true,
            'action' => null,
            'report_id' => null,
            'batch_name' => null,
            'period_label' => null,
            'request_token' => null,
            'message' => null,
            'failed' => false,
            'status' => 'idle',
        ];
    }

    public function getByRequestToken(string $requestToken): ?array
    {
        $state = Cache::get($this->requestKey($requestToken));

        return is_array($state) ? $state : null;
    }

    public function clearCurrentForUser(int $userId, ?string $requestToken = null): void
    {
        $pointerKey = $this->userPointerKey($userId);
        $currentRequestToken = Cache::get($pointerKey);

        if (is_string($currentRequestToken) && $currentRequestToken !== '') {
            if ($requestToken === null || $requestToken === $currentRequestToken) {
                Cache::forget($this->requestKey($currentRequestToken));
                Cache::forget($pointerKey);
            }
        }
    }

    protected function putState(int $userId, string $requestToken, array $state): void
    {
        Cache::put($this->requestKey($requestToken), $state, now()->addHours(2));
        Cache::put($this->userPointerKey($userId), $requestToken, now()->addHours(2));
    }

    protected function requestKey(string $requestToken): string
    {
        return 'attendance-management:dtr-progress:request:'.$requestToken;
    }

    protected function userPointerKey(int $userId): string
    {
        return 'attendance-management:dtr-progress:user:'.$userId;
    }
}
