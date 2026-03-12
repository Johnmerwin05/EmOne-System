<?php

namespace App\Http\Controllers;

use App\Models\Position;
use Inertia\Inertia;
use Inertia\Response;

class PositionPageController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('HRIS/Positions/Index');
    }

    public function create(): Response
    {
        return Inertia::render('HRIS/Positions/Form', [
            'mode' => 'create',
            'position' => null,
        ]);
    }

    public function edit(Position $position): Response
    {
        return Inertia::render('HRIS/Positions/Form', [
            'mode' => 'edit',
            'position' => [
                'id' => $position->id,
                'position_code' => $position->position_code,
                'position_name' => $position->position_name,
                'department_id' => (string) $position->department_id,
                'section_id' => (string) $position->section_id,
            ],
        ]);
    }
}
