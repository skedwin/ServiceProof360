<?php

namespace App\Support;

use Barryvdh\DomPDF\PDF;
use Illuminate\Support\Facades\Storage;

trait BuildsBrandedPdf
{
    protected function orgLogoDataUri(?object $org): ?string
    {
        if (! $org?->logo_path || ! Storage::disk('public')->exists($org->logo_path)) {
            return null;
        }

        $bytes = Storage::disk('public')->get($org->logo_path);
        $mime = Storage::disk('public')->mimeType($org->logo_path) ?: 'image/png';

        return 'data:'.$mime.';base64,'.base64_encode($bytes);
    }

    protected function makeBrandedPdf(): PDF
    {
        $fontDir = storage_path('fonts');
        if (! is_dir($fontDir)) {
            mkdir($fontDir, 0755, true);
        }

        $pdf = \Barryvdh\DomPDF\Facade\Pdf::setOptions([
            'chroot' => base_path(),
            'fontDir' => $fontDir,
            'fontCache' => $fontDir,
            'defaultFont' => 'Garamond',
            'isRemoteEnabled' => true,
            'isHtml5ParserEnabled' => true,
        ]);

        $this->registerGaramond($pdf->getDomPDF()->getFontMetrics());

        return $pdf;
    }

    protected function registerGaramond($metrics): void
    {
        $map = [
            ['style' => 'normal', 'weight' => 'normal', 'file' => 'Garamond.ttf'],
            ['style' => 'normal', 'weight' => 'bold', 'file' => 'Garamond-Bold.ttf'],
            ['style' => 'italic', 'weight' => 'normal', 'file' => 'Garamond-Italic.ttf'],
        ];

        foreach ($map as $item) {
            $path = resource_path('fonts/'.$item['file']);
            if (! is_file($path)) {
                continue;
            }

            $fileUrl = 'file://'.str_replace('\\', '/', $path);
            $metrics->registerFont(
                ['family' => 'Garamond', 'style' => $item['style'], 'weight' => $item['weight']],
                $fileUrl
            );
        }
    }
}
