<?php

namespace App\Http\Controllers;

use App\Models\AttendancePhotoCapture;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AttendancePhotoController extends Controller
{
    public function show(Request $request, AttendancePhotoCapture $attendancePhotoCapture): StreamedResponse
    {
        abort_unless(
            $request->user()?->id === $attendancePhotoCapture->user_id,
            403,
        );

        abort_unless(
            Storage::disk('public')->exists($attendancePhotoCapture->photo_path),
            404,
        );

        return Storage::disk('public')->response(
            $attendancePhotoCapture->photo_path,
            null,
            [
                'Content-Disposition' => 'inline; filename="'.basename($attendancePhotoCapture->photo_path).'"',
            ],
        );
    }
}
