<?php

namespace App\Support;

use Illuminate\Support\Str;

class OrganizationCode
{
    public static function fromName(string $name): string
    {
        $base = Str::upper(Str::slug($name, ''));
        $base = preg_replace('/[^A-Z0-9]/', '', $base) ?: 'ORG';
        $base = Str::substr($base, 0, 12);

        return $base;
    }

    public static function uniqueFromName(string $name): string
    {
        $base = self::fromName($name);
        $code = $base;
        $i = 2;

        while (\App\Models\Organization::query()->where('code', $code)->exists()) {
            $suffix = (string) $i;
            $code = Str::substr($base, 0, max(1, 12 - strlen($suffix))).$suffix;
            $i++;
        }

        return $code;
    }
}
