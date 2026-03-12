<?php

namespace App\Http\Controllers;

use App\Models\Section;
use Inertia\Inertia;
use Inertia\Response;

class SectionPageController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('HRIS/Sections/Index');
    }

    public function create(): Response
    {
        return Inertia::render('HRIS/Sections/Form', [
            'mode' => 'create',
            'section' => null,
        ]);
    }

    public function edit(Section $section): Response
    {
        return Inertia::render('HRIS/Sections/Form', [
            'mode' => 'edit',
            'section' => [
                'id' => $section->id,
                'department_id' => (string) $section->department_id,
                'section_code' => $section->section_code,
                'section_name' => $section->section_name,
            ],
        ]);
    }
}
