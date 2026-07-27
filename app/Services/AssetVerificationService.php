<?php

namespace App\Services;

use App\Models\Asset;
use App\Models\Contract;

class AssetVerificationService
{
    /**
     * @return array{status: string, color: string, checks: array<string, bool|string|null>, asset: ?Asset, contract: ?Contract}
     */
    public function verify(Asset $asset): array
    {
        $contract = $asset->activeContract();
        $exists = true;
        $covered = (bool) $contract;
        $serialOk = filled($asset->serial_number);
        $locationOk = (bool) $asset->location_id;
        $daysRemaining = $contract?->end_date
            ? (int) now()->startOfDay()->diffInDays($contract->end_date->copy()->startOfDay(), false)
            : null;

        $expiringSoon = $contract && $daysRemaining !== null && $daysRemaining >= 0 && $daysRemaining <= 30;

        if (! $covered) {
            $status = 'not_covered';
            $color = 'red';
        } elseif ($expiringSoon || ! $locationOk) {
            $status = 'needs_review';
            $color = 'amber';
        } else {
            $status = 'verified';
            $color = 'green';
        }

        return [
            'status' => $status,
            'color' => $color,
            'checks' => [
                'asset_exists' => $exists,
                'under_active_contract' => $covered,
                'serial_present' => $serialOk,
                'location_assigned' => $locationOk,
                'contract_expiring_soon' => (bool) $expiringSoon,
            ],
            'asset' => $asset,
            'contract' => $contract,
        ];
    }

    public function verifyByQrToken(string $token, ?int $organizationId = null): array
    {
        $query = Asset::query()
            ->with(['category', 'department', 'location', 'organization', 'contracts.vendor'])
            ->where('qr_token', $token);

        if ($organizationId) {
            $query->where('organization_id', $organizationId);
        }

        $asset = $query->first();

        if (! $asset) {
            return [
                'status' => 'not_found',
                'color' => 'red',
                'checks' => [
                    'asset_exists' => false,
                    'under_active_contract' => false,
                    'serial_present' => false,
                    'location_assigned' => false,
                    'contract_expiring_soon' => false,
                ],
                'asset' => null,
                'contract' => null,
            ];
        }

        return $this->verify($asset);
    }
}
