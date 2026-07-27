<?php

namespace App\Services;

use App\Models\Organization;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class PlanningYearService
{
    /**
     * @return array{start: Carbon, end: Carbon, label: string, type: string}
     */
    public function currentYearBounds(?Organization $org, ?Carbon $asOf = null): array
    {
        $asOf = ($asOf ?? now())->copy()->startOfDay();
        $type = $org?->planning_year_type === 'calendar' ? 'calendar' : 'fiscal';

        if ($type === 'calendar') {
            $start = $asOf->copy()->startOfYear();
            $end = $asOf->copy()->endOfYear()->startOfDay();

            return [
                'start' => $start,
                'end' => $end,
                'label' => 'CY '.$start->year,
                'type' => 'calendar',
            ];
        }

        // Fiscal: 1 Jul → 30 Jun
        if ($asOf->month >= 7) {
            $start = Carbon::create($asOf->year, 7, 1)->startOfDay();
        } else {
            $start = Carbon::create($asOf->year - 1, 7, 1)->startOfDay();
        }
        $end = $start->copy()->addYear()->subDay()->startOfDay();
        $label = sprintf('FY %d/%02d', $start->year, $end->year % 100);

        return [
            'start' => $start,
            'end' => $end,
            'label' => $label,
            'type' => 'fiscal',
        ];
    }

    /**
     * Period start dates + labels for the org's current planning year.
     *
     * @return Collection<int, array{date: Carbon, label: string, key: string}>
     */
    public function periodDates(?Organization $org, string $frequency, ?Carbon $asOf = null): Collection
    {
        $bounds = $this->currentYearBounds($org, $asOf);
        $start = $bounds['start'];
        $yearLabel = $bounds['label'];

        return match ($frequency) {
            'monthly' => collect(range(0, 11))->map(function (int $i) use ($start, $yearLabel) {
                $date = $start->copy()->addMonths($i)->startOfMonth();

                return [
                    'date' => $date,
                    'label' => $date->format('M Y').' ('.$yearLabel.')',
                    'key' => 'M'.($i + 1),
                ];
            }),
            'quarterly' => collect([0, 3, 6, 9])->values()->map(function (int $offset, int $index) use ($start, $yearLabel) {
                $date = $start->copy()->addMonths($offset)->startOfMonth();
                $q = $index + 1;

                return [
                    'date' => $date,
                    'label' => "Q{$q} {$yearLabel}",
                    'key' => "Q{$q}",
                ];
            }),
            'biannual' => collect([0, 6])->values()->map(function (int $offset, int $index) use ($start, $yearLabel) {
                $date = $start->copy()->addMonths($offset)->startOfMonth();
                $h = $index + 1;

                return [
                    'date' => $date,
                    'label' => "H{$h} {$yearLabel}",
                    'key' => "H{$h}",
                ];
            }),
            'annual' => collect([[
                'date' => $start->copy(),
                'label' => $yearLabel,
                'key' => 'Y1',
            ]]),
            default => collect([[
                'date' => $start->copy(),
                'label' => $yearLabel,
                'key' => 'Y1',
            ]]),
        };
    }

    public function previewPayload(?Organization $org, string $frequency, ?Carbon $asOf = null): array
    {
        $bounds = $this->currentYearBounds($org, $asOf);
        $periods = $this->periodDates($org, $frequency, $asOf);

        return [
            'planning_year_type' => $bounds['type'],
            'year_label' => $bounds['label'],
            'year_start' => $bounds['start']->toDateString(),
            'year_end' => $bounds['end']->toDateString(),
            'frequency' => $frequency,
            'count' => $periods->count(),
            'periods' => $periods->map(fn (array $p) => [
                'date' => $p['date']->toDateString(),
                'label' => $p['label'],
                'key' => $p['key'],
            ])->values()->all(),
        ];
    }
}
