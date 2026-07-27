<?php

namespace App\Services;

use SimpleSoftwareIO\QrCode\Facades\QrCode;

class QrCodeService
{
    public function svg(string $payload, int $size = 220): string
    {
        return QrCode::format('svg')
            ->size($size)
            ->margin(1)
            ->generate($payload);
    }

    public function dataUri(string $payload, int $size = 220): string
    {
        return 'data:image/svg+xml;base64,'.base64_encode($this->svg($payload, $size));
    }
}
