<?php

namespace App\Services;

use App\Models\AttendanceLog;
use App\Models\AttendancePhotoCapture;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

class AttendancePhotoService
{
    public function storeCapture(
        UploadedFile $photo,
        User $user,
        AttendanceLog $attendanceLog,
        string $actionType,
        CarbonImmutable $capturedAt,
        string $timezone,
    ): AttendancePhotoCapture {
        $renderedPhoto = $this->renderTimestampedPhoto($photo, $capturedAt, $timezone, $actionType);
        $path = sprintf(
            'attendance/captures/%s/%s-%s.jpg',
            $capturedAt->format('Y/m'),
            $actionType,
            Str::uuid()->toString(),
        );

        Storage::disk('public')->put($path, $renderedPhoto);

        return AttendancePhotoCapture::query()->create([
            'attendance_log_id' => $attendanceLog->id,
            'user_id' => $user->id,
            'employee_id' => $user->employee?->id,
            'action_type' => $actionType,
            'timezone' => $timezone,
            'captured_at' => $capturedAt->toDateTimeString(),
            'photo_path' => $path,
        ]);
    }

    protected function renderTimestampedPhoto(
        UploadedFile $photo,
        CarbonImmutable $capturedAt,
        string $timezone,
        string $actionType,
    ): string {
        $image = @imagecreatefromstring($photo->get());

        if ($image === false) {
            throw new RuntimeException('Unable to process the uploaded attendance photo.');
        }

        imagealphablending($image, true);
        imagesavealpha($image, true);

        $width = imagesx($image);
        $height = imagesy($image);
        $font = 5;
        $lineHeight = imagefontheight($font) + 6;
        $padding = 14;
        $timestamp = $capturedAt->setTimezone($timezone)->format('Y-m-d H:i:s');
        $lines = [
            strtoupper(str_replace('-', ' ', $actionType)),
            $timestamp,
            $timezone,
        ];
        $textWidth = max(array_map(
            static fn (string $line): int => imagefontwidth($font) * strlen($line),
            $lines,
        ));
        $boxWidth = min($width - 16, $textWidth + ($padding * 2));
        $boxHeight = ($lineHeight * count($lines)) + ($padding * 2) - 6;
        $x = max(8, $width - $boxWidth - 12);
        $y = max(8, $height - $boxHeight - 12);

        $background = imagecolorallocatealpha($image, 15, 23, 42, 55);
        $border = imagecolorallocatealpha($image, 16, 185, 129, 45);
        $textColor = imagecolorallocate($image, 255, 255, 255);

        imagefilledrectangle($image, $x, $y, $x + $boxWidth, $y + $boxHeight, $background);
        imagerectangle($image, $x, $y, $x + $boxWidth, $y + $boxHeight, $border);

        foreach ($lines as $index => $line) {
            imagestring(
                $image,
                $font,
                $x + $padding,
                $y + $padding + ($index * $lineHeight),
                $line,
                $textColor,
            );
        }

        ob_start();
        imagejpeg($image, null, 90);
        $binary = (string) ob_get_clean();
        imagedestroy($image);

        if ($binary === '') {
            throw new RuntimeException('Unable to finalize the attendance photo.');
        }

        return $binary;
    }
}
