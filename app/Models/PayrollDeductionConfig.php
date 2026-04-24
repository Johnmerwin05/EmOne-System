<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PayrollDeductionConfig extends Model
{
    use HasFactory;

    protected $fillable = [
        'code',
        'name',
        'category',
        'calculation_type',
        'is_active',
        'sort_order',
        'rules',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'sort_order' => 'integer',
            'rules' => 'array',
        ];
    }
}
