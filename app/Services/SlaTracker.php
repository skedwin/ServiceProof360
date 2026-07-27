<?php

namespace App\Services;

use App\Models\ServiceTicket;
use Carbon\CarbonInterface;

class SlaTracker
{
    /**
     * @return array{status: string, label: string, due_at: ?string, hours_remaining: ?float}
     */
    public function forTicket(ServiceTicket $ticket): array
    {
        if (! $ticket->due_at || in_array($ticket->status, ['closed', 'resolved', 'cancelled'], true)) {
            return [
                'status' => 'n/a',
                'label' => 'N/A',
                'due_at' => $this->formatDue($ticket->due_at),
                'hours_remaining' => null,
            ];
        }

        /** @var CarbonInterface $due */
        $due = $ticket->due_at;
        $hours = now()->floatDiffInHours($due, false);

        if ($hours < 0) {
            return [
                'status' => 'breached',
                'label' => 'SLA Breached',
                'due_at' => $this->formatDue($due),
                'hours_remaining' => round($hours, 1),
            ];
        }

        if ($hours <= 4) {
            return [
                'status' => 'due_soon',
                'label' => 'Due Soon',
                'due_at' => $this->formatDue($due),
                'hours_remaining' => round($hours, 1),
            ];
        }

        return [
            'status' => 'on_track',
            'label' => 'On Track',
            'due_at' => $this->formatDue($due),
            'hours_remaining' => round($hours, 1),
        ];
    }

    private function formatDue(?CarbonInterface $due): ?string
    {
        return $due?->copy()->timezone(config('app.timezone'))->format('j M Y, H:i');
    }
}
