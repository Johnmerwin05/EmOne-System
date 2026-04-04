<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PortalSchedulePageController extends Controller
{
    public function __invoke(Request $request): Response
    {
        return Inertia::render('Portal/Schedule/Index', [
            'initialYear' => (int) $request->integer('year', now()->year),
        ]);
    }
}
