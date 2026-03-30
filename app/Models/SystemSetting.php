<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class SystemSetting extends Model
{
    use HasFactory;

    protected $fillable = [
        'timezone',
        'company_name',
        'company_address',
        'company_email',
        'company_phone',
    ];

    public static function current(): self
    {
        return Cache::rememberForever('system_settings:current', fn () => static::query()->firstOrCreate([], [
            'timezone' => 'UTC',
            'company_name' => 'EmOne System',
            'company_address' => null,
            'company_email' => null,
            'company_phone' => null,
        ]));
    }

    public static function refreshCache(): self
    {
        Cache::forget('system_settings:current');

        return static::current();
    }
}
