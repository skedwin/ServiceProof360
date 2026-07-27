<?php

namespace App\Http\Controllers\Api;

use App\Support\Tenant;
use App\Http\Controllers\Controller;
use App\Models\JobCard;
use App\Services\QrCodeService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;

class JobCardPdfController extends Controller
{
    public function __invoke(Request $request, JobCard $jobCard, QrCodeService $qr): Response
    {
        $orgId = Tenant::id();
        if ($orgId && $jobCard->organization_id !== $orgId) {
            abort(404);
        }

        $jobCard->load([
            'organization',
            'asset.category',
            'asset.location',
            'contract.vendor',
            'technician',
            'ticket',
            'evidences',
            'approvals',
        ]);

        // Stable evidence order: before, then after, then others
        $jobCard->setRelation(
            'evidences',
            $jobCard->evidences->sortBy(fn ($ev) => match ($ev->type) {
                'before' => 0,
                'after' => 1,
                default => 2,
            })->values()
        );

        $org = $jobCard->organization;
        $logoDataUri = null;
        if ($org?->logo_path && Storage::disk('public')->exists($org->logo_path)) {
            $bytes = Storage::disk('public')->get($org->logo_path);
            $mime = Storage::disk('public')->mimeType($org->logo_path) ?: 'image/png';
            $logoDataUri = 'data:'.$mime.';base64,'.base64_encode($bytes);
        }

        $evidenceImages = [];
        foreach ($jobCard->evidences as $ev) {
            if (! $ev->file_path || ! str_starts_with((string) $ev->mime_type, 'image/')) {
                continue;
            }
            if (! Storage::disk('public')->exists($ev->file_path)) {
                continue;
            }
            $bytes = Storage::disk('public')->get($ev->file_path);
            $evidenceImages[] = [
                'label' => match ($ev->type) {
                    'before' => 'Before photo',
                    'after' => 'After photo',
                    default => ucfirst((string) $ev->type).' photo',
                },
                'dataUri' => 'data:'.$ev->mime_type.';base64,'.base64_encode($bytes),
            ];
            if (count($evidenceImages) >= 4) {
                break;
            }
        }

        $qrDataUri = $jobCard->asset?->qr_token
            ? $qr->dataUri($jobCard->asset->qr_token, 140)
            : null;

        $fontDir = storage_path('fonts');
        if (! is_dir($fontDir)) {
            mkdir($fontDir, 0755, true);
        }

        $pdf = Pdf::setOptions([
            'chroot' => base_path(),
            'fontDir' => $fontDir,
            'fontCache' => $fontDir,
            'defaultFont' => 'Garamond',
            'isRemoteEnabled' => true,
            'isHtml5ParserEnabled' => true,
        ]);

        $this->registerGaramond($pdf->getDomPDF()->getFontMetrics());

        $pdf->loadView('pdf.job-card', [
            'job' => $jobCard,
            'qrDataUri' => $qrDataUri,
            'logoDataUri' => $logoDataUri,
            'brandColor' => '#0f766e',
            'evidenceImages' => $evidenceImages,
        ])->setPaper('a4');

        return $pdf->download($jobCard->job_number.'-service-proof.pdf');
    }

    private function registerGaramond($metrics): void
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

            // Windows-friendly file URI (two slashes) so DomPDF realpath() works.
            $fileUrl = 'file://'.str_replace('\\', '/', $path);
            $metrics->registerFont(
                ['family' => 'Garamond', 'style' => $item['style'], 'weight' => $item['weight']],
                $fileUrl
            );
        }
    }
}
