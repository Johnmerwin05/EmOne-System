<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class WorkCalendar extends Model
{
    use HasFactory;

    protected $fillable = [
        'year',
        'name',
    ];

    protected function casts(): array
    {
        return [
            'year' => 'integer',
        ];
    }

    public function days(): HasMany
    {
        return $this->hasMany(WorkCalendarDay::class)->orderBy('date');
    }

    public function holidays(): HasMany
    {
        return $this->hasMany(Holiday::class)->orderBy('date');
    }
}
