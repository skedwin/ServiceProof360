<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>{{ $job->job_number }} Service Proof</title>
    <style>
        body { font-family: Garamond, DejaVu Serif, serif; font-size: 12px; color: #111827; margin: 0; }
        .banner { background: {{ $brandColor ?? '#0f766e' }}; color: #fff; padding: 14px 18px; }
        .banner h1 { font-family: Garamond, DejaVu Serif, serif; font-size: 18px; margin: 0 0 2px; font-weight: bold; }
        .banner .org { font-size: 13px; opacity: 0.95; }
        .banner .meta { font-size: 10px; opacity: 0.85; margin-top: 4px; }
        .wrap { padding: 16px 18px; }
        h2 { font-family: Garamond, DejaVu Serif, serif; font-size: 14px; margin: 18px 0 8px; color: {{ $brandColor ?? '#0f766e' }}; border-bottom: 1.5px solid {{ $brandColor ?? '#0f766e' }}; padding-bottom: 3px; }
        .muted { color: #6b7280; }
        .grid { width: 100%; border-collapse: collapse; }
        .grid td { vertical-align: top; padding: 3px 8px 3px 0; }
        .badge { display: inline-block; padding: 2px 8px; border-radius: 10px; background: #e5e7eb; text-transform: uppercase; font-size: 9px; font-family: DejaVu Sans, sans-serif; }
        .ok { background: #d1fae5; }
        .warn { background: #fef3c7; }
        .bad { background: #fee2e2; }
        table.lines { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
        table.lines th, table.lines td { border: 1px solid #d1d5db; padding: 6px 7px; text-align: left; }
        table.lines th { background: #f3f4f6; font-size: 11px; }
        .footer { margin-top: 22px; padding-top: 8px; border-top: 1px solid #e5e7eb; font-size: 10px; color: #6b7280; }
        .logo { max-height: 52px; max-width: 120px; }
        table.photos { width: 100%; border-collapse: separate; border-spacing: 12px 0; margin-top: 14px; margin-bottom: 8px; page-break-inside: avoid; }
        table.photos td { width: 50%; text-align: center; vertical-align: top; padding: 0; }
        table.photos img { width: 240px; height: 160px; border: 1px solid #d1d5db; }
        table.photos .caption { font-size: 10px; color: #6b7280; margin-top: 4px; }
        .section { clear: both; }
    </style>
</head>
<body>
    <div class="banner">
        <table class="grid">
            <tr>
                <td style="width:130px;">
                    @if(!empty($logoDataUri))
                        <img class="logo" src="{{ $logoDataUri }}" alt="Logo">
                    @endif
                </td>
                <td>
                    <h1>Service Proof Certificate</h1>
                    <div class="org">{{ $job->organization?->name ?: 'ServiceProof360' }}</div>
                    <div class="meta">
                        @if($job->organization?->city || $job->organization?->country)
                            {{ collect([$job->organization?->city, $job->organization?->country])->filter()->implode(', ') }}
                        @endif
                        @if($job->organization?->email)
                            &nbsp;·&nbsp; {{ $job->organization->email }}
                        @endif
                        @if($job->organization?->phone)
                            &nbsp;·&nbsp; {{ $job->organization->phone }}
                        @endif
                    </div>
                </td>
                <td style="text-align:right; width:130px;">
                    @if(!empty($qrDataUri))
                        <img src="{{ $qrDataUri }}" width="90" height="90" alt="QR" style="background:#fff;padding:3px;">
                    @endif
                </td>
            </tr>
        </table>
    </div>

    <div class="wrap">
        <table class="grid">
            <tr>
                <td>
                    <strong style="font-size:15px;">{{ $job->job_number }}</strong>
                    &nbsp;
                    <span class="badge">{{ str_replace('_', ' ', $job->status) }}</span>
                </td>
                <td style="text-align:right;" class="muted">
                    Generated {{ now()->format('d M Y H:i') }}
                </td>
            </tr>
        </table>

        <div class="section">
            <h2>Asset &amp; Contract</h2>
            <table class="grid">
                <tr>
                    <td><strong>Asset Tag:</strong> {{ $job->asset?->asset_tag }}</td>
                    <td><strong>Serial:</strong> {{ $job->asset?->serial_number }}</td>
                </tr>
                <tr>
                    <td><strong>Model:</strong> {{ $job->asset?->manufacturer }} {{ $job->asset?->model }}</td>
                    <td><strong>Location:</strong> {{ $job->asset?->location?->name ?: '—' }}</td>
                </tr>
                <tr>
                    <td><strong>Contract:</strong> {{ $job->contract?->contract_number ?: '—' }}</td>
                    <td><strong>Vendor:</strong> {{ $job->contract?->vendor?->name ?: '—' }}</td>
                </tr>
                <tr>
                    <td>
                        <strong>Verification:</strong>
                        @php $color = $job->verification_color; @endphp
                        <span class="badge {{ $color === 'green' ? 'ok' : ($color === 'amber' ? 'warn' : ($color === 'red' ? 'bad' : '')) }}">
                            {{ $job->verification_status ?: 'n/a' }} {{ $color ? "($color)" : '' }}
                        </span>
                    </td>
                    <td><strong>Service Date:</strong> {{ optional($job->service_date)->toDateString() ?: '—' }}</td>
                </tr>
            </table>
        </div>

        <div class="section">
            <h2>Work Performed</h2>
            <p><strong>Technician:</strong> {{ $job->technician?->name ?: '—' }}</p>
            <p><strong>Ticket:</strong> {{ $job->ticket?->ticket_number }} — {{ $job->ticket?->title }}</p>
            <p>{{ $job->work_performed ?: '—' }}</p>
            <p><strong>Findings:</strong> {{ $job->findings ?: '—' }}</p>
            <p><strong>Recommendations:</strong> {{ $job->recommendations ?: '—' }}</p>
            <p><strong>Parts Replaced:</strong> {{ $job->parts_replaced ?: '—' }}</p>
        </div>

        <div class="section">
            <h2>Evidence</h2>
            <table class="lines">
                <thead>
                    <tr>
                        <th>Photo</th>
                        <th>Captured</th>
                        <th>GPS</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse($job->evidences as $ev)
                        <tr>
                            <td>
                                @if($ev->type === 'before')
                                    Before photo
                                @elseif($ev->type === 'after')
                                    After photo
                                @else
                                    {{ ucfirst($ev->type) }} photo
                                @endif
                            </td>
                            <td>{{ optional($ev->captured_at)->toDateTimeString() ?: '—' }}</td>
                            <td>
                                @if($ev->latitude && $ev->longitude)
                                    {{ $ev->latitude }}, {{ $ev->longitude }}
                                @else
                                    —
                                @endif
                            </td>
                        </tr>
                    @empty
                        <tr><td colspan="3">No evidence attached</td></tr>
                    @endforelse
                </tbody>
            </table>

            @if(!empty($evidenceImages))
                <table class="photos">
                    <tr>
                        @foreach($evidenceImages as $img)
                            <td>
                                <img src="{{ $img['dataUri'] }}" alt="{{ $img['label'] }}" width="240" height="160">
                                <div class="caption">{{ $img['label'] }}</div>
                            </td>
                            @if(($loop->iteration % 2) === 0 && ! $loop->last)
                                </tr><tr>
                            @endif
                        @endforeach
                        @if(count($evidenceImages) % 2 === 1)
                            <td></td>
                        @endif
                    </tr>
                </table>
            @endif
        </div>

        <div class="section">
            <h2>Approvals</h2>
            <table class="lines">
                <thead>
                    <tr>
                        <th>Role</th>
                        <th>Status</th>
                        <th>Name / Designation</th>
                        <th>Comments</th>
                        <th>Signed</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse($job->approvals as $approval)
                        <tr>
                            <td>{{ str_replace('_', ' ', $approval->role) }}</td>
                            <td>{{ $approval->status }}</td>
                            <td>{{ $approval->approver_name }} / {{ $approval->approver_designation }}</td>
                            <td>{{ $approval->comments ?: '—' }}</td>
                            <td>{{ $approval->signature_data ?: '—' }}</td>
                        </tr>
                    @empty
                        <tr><td colspan="5">No approvals recorded</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>

        <div class="footer">
            Generated by ServiceProof360 for {{ $job->organization?->name }}.
            This document is official proof of verified ICT maintenance service.
            Job {{ $job->job_number }} · Asset {{ $job->asset?->asset_tag }}
        </div>
    </div>
</body>
</html>
