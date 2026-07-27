<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class OrganizationInvitation extends Model
{
    protected $fillable = [
        'organization_id',
        'invited_by',
        'vendor_id',
        'name',
        'email',
        'role',
        'token',
        'status',
        'expires_at',
        'accepted_at',
    ];

    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
            'accepted_at' => 'datetime',
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function inviter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'invited_by');
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }

    public static function generateToken(): string
    {
        return Str::random(64);
    }

    public function isPending(): bool
    {
        return $this->status === 'pending' && $this->expires_at->isFuture();
    }

    public function acceptUrl(): string
    {
        $base = rtrim((string) config('app.url'), '/');

        return $base.'/app/auth/invite/'.$this->token;
    }

    public function toPublicArray(): array
    {
        $org = $this->organization;

        return [
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role,
            'expires_at' => $this->expires_at?->toIso8601String(),
            'organization' => $org ? [
                'id' => $org->id,
                'name' => $org->name,
                'code' => $org->code,
                'logo_url' => $org->logo_path ? asset('storage/'.$org->logo_path) : null,
            ] : null,
        ];
    }
}
