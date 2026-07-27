<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>{{ $invoice->invoice_number }} Job Card Summary</title>
    <style>
        body { font-family: Garamond, DejaVu Serif, serif; font-size: 12px; color: #111827; margin: 0; }
        .banner { background: {{ $brandColor ?? '#0f766e' }}; color: #fff; padding: 14px 18px; }
        .banner h1 { font-family: Garamond, DejaVu Serif, serif; font-size: 18px; margin: 0 0 2px; font-weight: bold; }
        .banner .org { font-size: 13px; opacity: 0.95; }
        .banner .meta { font-size: 10px; opacity: 0.85; margin-top: 4px; }
        .wrap { padding: 16px 18px; }
        h2 { font-family: Garamond, DejaVu Serif, serif; font-size: 14px; margin: 16px 0 8px; color: {{ $brandColor ?? '#0f766e' }}; border-bottom: 1.5px solid {{ $brandColor ?? '#0f766e' }}; padding-bottom: 3px; }
        .muted { color: #6b7280; }
        .grid { width: 100%; border-collapse: collapse; }
        .grid td { vertical-align: top; padding: 3px 8px 3px 0; }
        .badge { display: inline-block; padding: 2px 8px; border-radius: 10px; background: #e5e7eb; text-transform: uppercase; font-size: 9px; font-family: DejaVu Sans, sans-serif; }
        .ok { background: #d1fae5; }
        .warn { background: #fef3c7; }
        .bad { background: #fee2e2; }
        table.lines { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
        table.lines th, table.lines td { border: 1px solid #d1d5db; padding: 6px 7px; text-align: left; font-size: 11px; }
        table.lines th { background: #f3f4f6; font-size: 10px; text-transform: uppercase; letter-spacing: 0.02em; }
        table.lines td.num, table.lines th.num { text-align: right; }
        .totals { width: 45%; margin-left: auto; border-collapse: collapse; margin-top: 8px; }
        .totals td { padding: 5px 0; }
        .totals .grand { font-size: 14px; font-weight: bold; border-top: 1.5px solid {{ $brandColor ?? '#0f766e' }}; padding-top: 8px; color: {{ $brandColor ?? '#0f766e' }}; }
        .footer { margin-top: 22px; padding-top: 8px; border-top: 1px solid #e5e7eb; font-size: 10px; color: #6b7280; }
        .logo { max-height: 52px; max-width: 120px; }
        .summary-box { background: #f8fafc; border: 1px solid #e2e8f0; padding: 10px 12px; margin-top: 10px; }
        .job-note { font-size: 10px; color: #4b5563; margin-top: 2px; }
    </style>
</head>
<body>
    @php
        $org = $invoice->organization;
        $lines = $invoice->lines ?? collect();
        $jobCount = $lines->count();
        $fmtDate = fn ($d) => $d ? \Carbon\Carbon::parse($d)->format('j M Y') : '—';
        $contractLabel = $invoice->contract?->contract_number
            ?: $lines->map(fn ($l) => $l->jobCard?->contract?->contract_number)->filter()->unique()->implode(', ');
        $contractLabel = $contractLabel !== '' ? $contractLabel : '—';
    @endphp

    <div class="banner">
        <table class="grid">
            <tr>
                <td style="width:130px;">
                    @if(!empty($logoDataUri))
                        <img class="logo" src="{{ $logoDataUri }}" alt="Logo">
                    @endif
                </td>
                <td>
                    <h1>Vendor Job Card Summary</h1>
                    <div class="org">{{ $org?->name ?: 'ServiceProof360' }}</div>
                    <div class="meta">
                        @if($org?->city || $org?->country)
                            {{ collect([$org?->city, $org?->country])->filter()->implode(', ') }}
                        @endif
                        @if($org?->email)
                            &nbsp;·&nbsp; {{ $org->email }}
                        @endif
                        @if($org?->phone)
                            &nbsp;·&nbsp; {{ $org->phone }}
                        @endif
                    </div>
                </td>
                <td style="text-align:right; width:150px;">
                    <div style="font-size:11px; opacity:0.9;">Invoice</div>
                    <div style="font-size:14px; font-weight:bold;">{{ $invoice->invoice_number }}</div>
                    <div style="font-size:10px; margin-top:4px; opacity:0.85;">{{ strtoupper(str_replace('_', ' ', $invoice->status)) }}</div>
                </td>
            </tr>
        </table>
    </div>

    <div class="wrap">
        <table class="grid">
            <tr>
                <td>
                    <strong style="font-size:15px;">{{ $invoice->vendor?->name ?: 'Vendor' }}</strong>
                    <div class="muted" style="margin-top:2px;">Consolidated service jobs for invoice billing</div>
                </td>
                <td style="text-align:right;" class="muted">
                    Generated {{ now()->timezone(config('app.timezone'))->format('j M Y, H:i') }}
                </td>
            </tr>
        </table>

        <div class="summary-box">
            <table class="grid">
                <tr>
                    <td><strong>Vendor:</strong> {{ $invoice->vendor?->name ?: '—' }}</td>
                    <td><strong>Contract:</strong> {{ $contractLabel }}</td>
                </tr>
                <tr>
                    <td><strong>Invoice Date:</strong> {{ $fmtDate($invoice->invoice_date) }}</td>
                    <td><strong>Due Date:</strong> {{ $fmtDate($invoice->due_date) }}</td>
                </tr>
                <tr>
                    <td><strong>Job Cards:</strong> {{ $jobCount }}</td>
                    <td><strong>Currency:</strong> {{ $invoice->currency ?: 'KES' }}</td>
                </tr>
                @if($invoice->submitter)
                <tr>
                    <td><strong>Submitted By:</strong> {{ $invoice->submitter->name }}</td>
                    <td><strong>Validated By:</strong> {{ $invoice->validator?->name ?: '—' }}</td>
                </tr>
                @endif
            </table>
        </div>

        <h2>Job Cards Included</h2>
        <table class="lines">
            <thead>
                <tr>
                    <th style="width:28px;">#</th>
                    <th>Job</th>
                    <th>Asset</th>
                    <th>Service Date</th>
                    <th>Technician</th>
                    <th>Verification</th>
                    <th class="num">Amount</th>
                </tr>
            </thead>
            <tbody>
                @forelse($lines as $i => $line)
                    @php
                        $job = $line->jobCard;
                        $color = $job?->verification_color;
                        $badgeClass = $color === 'green' ? 'ok' : ($color === 'amber' ? 'warn' : ($color === 'red' ? 'bad' : ''));
                    @endphp
                    <tr>
                        <td>{{ $i + 1 }}</td>
                        <td>
                            <strong>{{ $job?->job_number ?: '—' }}</strong>
                            @if($job?->ticket)
                                <div class="job-note">{{ $job->ticket->ticket_number }} · {{ $job->ticket->type }}</div>
                            @endif
                            @if($line->description)
                                <div class="job-note">{{ $line->description }}</div>
                            @endif
                        </td>
                        <td>
                            {{ $job?->asset?->asset_tag ?: '—' }}
                            @if($job?->asset?->serial_number)
                                <div class="job-note">S/N {{ $job->asset->serial_number }}</div>
                            @endif
                            @if($job?->asset?->location?->name)
                                <div class="job-note">{{ $job->asset->location->name }}</div>
                            @endif
                        </td>
                        <td>{{ $fmtDate($job?->service_date) }}</td>
                        <td>{{ $job?->technician?->name ?: '—' }}</td>
                        <td>
                            @if($job?->verification_status)
                                <span class="badge {{ $badgeClass }}">
                                    {{ $job->verification_status }}{{ $color ? " ($color)" : '' }}
                                </span>
                            @else
                                —
                            @endif
                        </td>
                        <td class="num">{{ number_format((float) $line->amount, 2) }}</td>
                    </tr>
                @empty
                    <tr>
                        <td colspan="7" class="muted">No job cards on this invoice.</td>
                    </tr>
                @endforelse
            </tbody>
        </table>

        <table class="totals">
            <tr>
                <td class="muted">Jobs on invoice</td>
                <td style="text-align:right;">{{ $jobCount }}</td>
            </tr>
            <tr>
                <td class="grand">Invoice Total ({{ $invoice->currency ?: 'KES' }})</td>
                <td class="grand" style="text-align:right;">{{ number_format((float) $invoice->amount, 2) }}</td>
            </tr>
        </table>

        @if($invoice->validation_notes)
            <h2>Validation Notes</h2>
            <p>{{ $invoice->validation_notes }}</p>
        @endif

        @if($invoice->dispute_reason)
            <h2>Dispute</h2>
            <p style="color:#b91c1c;">{{ $invoice->dispute_reason }}</p>
        @endif

        <div class="footer">
            This document consolidates closed job cards billed by {{ $invoice->vendor?->name ?: 'the vendor' }}
            under invoice {{ $invoice->invoice_number }}. Individual service proofs remain available per job card.
            &nbsp;·&nbsp; ServiceProof360™
        </div>
    </div>
</body>
</html>
