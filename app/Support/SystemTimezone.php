<?php

namespace App\Support;

use App\Models\SystemSetting;
use DateTimeZone;
use InvalidArgumentException;

class SystemTimezone
{
    protected static ?string $cachedTimezone = null;

    protected const ABBREVIATIONS = [
        'UTC' => 'UTC',
        'GMT' => 'UTC',
        'EST' => 'America/New_York',
        'EDT' => 'America/New_York',
        'CST' => 'America/Chicago',
        'CDT' => 'America/Chicago',
        'MST' => 'America/Denver',
        'MDT' => 'America/Denver',
        'PST' => 'America/Los_Angeles',
        'PDT' => 'America/Los_Angeles',
        'HST' => 'Pacific/Honolulu',
    ];

    public static function current(): string
    {
        return self::$cachedTimezone ??= self::normalize(SystemSetting::current()->timezone);
    }

    public static function refresh(): string
    {
        self::$cachedTimezone = null;

        return self::current();
    }

    public static function normalize(?string $value): string
    {
        $raw = trim((string) $value);
        $timezone = strtoupper($raw);

        if ($timezone === '') {
            return 'UTC';
        }

        if (isset(self::ABBREVIATIONS[$timezone])) {
            return self::ABBREVIATIONS[$timezone];
        }

        if (preg_match('/^(?:UTC|GMT)([+-])(\d{1,2})(?::?(\d{2}))?$/i', $timezone, $matches)) {
            $sign = $matches[1];
            $hours = str_pad($matches[2], 2, '0', STR_PAD_LEFT);
            $minutes = str_pad($matches[3] ?? '00', 2, '0', STR_PAD_LEFT);

            return sprintf('%s%s:%s', $sign, $hours, $minutes);
        }

        try {
            new DateTimeZone($raw);

            return $raw;
        } catch (\Throwable) {
            throw new InvalidArgumentException('The timezone format is invalid.');
        }
    }

    public static function isValid(?string $value): bool
    {
        try {
            self::normalize($value);

            return true;
        } catch (InvalidArgumentException) {
            return false;
        }
    }

    public static function options(): array
    {
        $options = [];

        foreach (self::ABBREVIATIONS as $label => $mapped) {
            $options[self::normalize($mapped)] = [
                'value' => self::normalize($mapped),
                'label' => $label === self::normalize($mapped) ? $label : sprintf('%s (%s)', $label, self::normalize($mapped)),
            ];
        }

        foreach (self::utcOffsetOptions() as $offset) {
            $options[$offset] = [
                'value' => $offset,
                'label' => 'UTC'.$offset,
            ];
        }

        foreach (DateTimeZone::listIdentifiers() as $identifier) {
            $options[$identifier] ??= [
                'value' => $identifier,
                'label' => $identifier,
            ];
        }

        return array_values($options);
    }

    protected static function utcOffsetOptions(): array
    {
        $offsets = [];

        for ($minutes = -12 * 60; $minutes <= 14 * 60; $minutes += 30) {
            $sign = $minutes < 0 ? '-' : '+';
            $absolute = abs($minutes);
            $hours = str_pad((string) intdiv($absolute, 60), 2, '0', STR_PAD_LEFT);
            $remainingMinutes = str_pad((string) ($absolute % 60), 2, '0', STR_PAD_LEFT);
            $offsets[] = sprintf('%s%s:%s', $sign, $hours, $remainingMinutes);
        }

        return $offsets;
    }
}
