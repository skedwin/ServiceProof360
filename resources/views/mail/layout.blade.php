{{-- Shared ServiceProof360 transactional email shell (table-based for client compatibility) --}}
@php
    $title = $title ?? config('app.name', 'ServiceProof360');
@endphp
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <title>{{ $title }}</title>
    @if (! empty($preview))
        <span style="display:none !important; visibility:hidden; opacity:0; color:transparent; height:0; width:0; overflow:hidden; mso-hide:all;">
            {{ $preview }}
        </span>
    @endif
</head>
<body style="margin:0; padding:0; background-color:#eef2f7; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#eef2f7; padding:32px 12px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px; background-color:#ffffff; border-radius:16px; overflow:hidden; border:1px solid #dbe3ee; box-shadow:0 8px 24px rgba(15, 23, 42, 0.06);">
                    <tr>
                        <td style="background:linear-gradient(135deg, #0ea5e9 0%, #0369a1 100%); padding:28px 32px; text-align:left;">
                            <p style="margin:0; font-family:Segoe UI, Roboto, Helvetica, Arial, sans-serif; font-size:11px; letter-spacing:0.14em; text-transform:uppercase; color:rgba(255,255,255,0.82);">
                                ICT proof of service
                            </p>
                            <p style="margin:8px 0 0; font-family:Segoe UI, Roboto, Helvetica, Arial, sans-serif; font-size:22px; font-weight:700; color:#ffffff; line-height:1.25;">
                                ServiceProof360<span style="color:#bae6fd;">™</span>
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:32px; font-family:Segoe UI, Roboto, Helvetica, Arial, sans-serif; color:#0f172a; font-size:15px; line-height:1.6;">
                            @isset($eyebrow)
                                <p style="margin:0 0 18px; display:inline-block; padding:6px 12px; border-radius:999px; background:#f0f9ff; color:#0369a1; font-size:12px; font-weight:600; letter-spacing:0.04em; text-transform:uppercase;">
                                    {{ $eyebrow }}
                                </p>
                            @endisset

                            <h1 style="margin:0 0 16px; font-size:22px; line-height:1.3; font-weight:700; color:#0f172a;">
                                {{ $heading }}
                            </h1>

                            {!! $slot !!}

                            @isset($actionUrl)
                                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 8px;">
                                    <tr>
                                        <td style="border-radius:10px; background:#0284c7;">
                                            <a href="{{ $actionUrl }}"
                                               style="display:inline-block; padding:14px 22px; font-family:Segoe UI, Roboto, Helvetica, Arial, sans-serif; font-size:15px; font-weight:600; color:#ffffff; text-decoration:none;">
                                                {{ $actionLabel ?? 'Continue' }}
                                            </a>
                                        </td>
                                    </tr>
                                </table>
                                <p style="margin:12px 0 0; font-size:12px; color:#64748b; word-break:break-all; line-height:1.5;">
                                    Or copy this link:<br>
                                    <a href="{{ $actionUrl }}" style="color:#0284c7; text-decoration:underline;">{{ $actionUrl }}</a>
                                </p>
                            @endisset

                            @isset($note)
                                <p style="margin:24px 0 0; padding:14px 16px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; font-size:13px; color:#475569; line-height:1.5;">
                                    {{ $note }}
                                </p>
                            @endisset
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:18px 32px 28px; border-top:1px solid #e2e8f0; background:#f8fafc; font-family:Segoe UI, Roboto, Helvetica, Arial, sans-serif; font-size:12px; color:#64748b; line-height:1.5;">
                            <p style="margin:0;">
                                Sent by {{ config('app.name', 'ServiceProof360') }}
                                @if (! empty($organizationName))
                                    for <strong style="color:#334155;">{{ $organizationName }}</strong>
                                @endif
                            </p>
                            <p style="margin:8px 0 0;">
                                This is an automated message. If you weren’t expecting it, you can ignore this email.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
