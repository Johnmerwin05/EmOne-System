<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use Inertia\Response;

class PortalApprovalPageController extends Controller
{
    public function __invoke(): Response
    {
        return Inertia::render('Portal/Approvals/Index');
    }
}
