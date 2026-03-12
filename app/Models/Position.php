<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Position extends Model
{
    use HasFactory;

    protected $fillable = [
        'position_code',
        'position_name',
        'department_id',
        'section_id',
    ];

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(Section::class);
    }

    public function employees(): HasMany
    {
        return $this->hasMany(Employee::class, 'position', 'position_name');
    }

    public function scopeSearch(Builder $query, ?string $term): Builder
    {
        $term = trim((string) $term);

        if ($term === '') {
            return $query;
        }

        return $query->where(function (Builder $builder) use ($term) {
            $builder
                ->where('position_code', 'like', "%{$term}%")
                ->orWhere('position_name', 'like', "%{$term}%")
                ->orWhereHas('department', function (Builder $departmentQuery) use ($term) {
                    $departmentQuery->where('department_name', 'like', "%{$term}%");
                })
                ->orWhereHas('section', function (Builder $sectionQuery) use ($term) {
                    $sectionQuery->where('section_name', 'like', "%{$term}%");
                });
        });
    }
}
