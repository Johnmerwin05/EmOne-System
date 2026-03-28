<?php

namespace App\Http\Controllers;

use App\Support\UserActivity;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PortalDtrPageController extends Controller
{
    public function __invoke(Request $request): Response
    {
        return Inertia::render('Portal/DTR/Index', [
            'activity' => UserActivity::dashboardPayload($request->user()),
        ]);
    }
}
