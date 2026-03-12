<?php

namespace App\Http\Controllers;

use App\Support\UserActivity;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PortalDashboardController extends Controller
{
    public function __invoke(Request $request): Response
    {
        return Inertia::render('Portal/dashboard/page', [
            'activity' => UserActivity::dashboardPayload($request->user()),
        ]);
    }
}
