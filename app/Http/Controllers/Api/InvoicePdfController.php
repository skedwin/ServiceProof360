<?php

namespace App\Http\Controllers\Api;

use App\Support\Tenant;
use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Support\BuildsBrandedPdf;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class InvoicePdfController extends Controller
{
    use BuildsBrandedPdf;

    public function __invoke(Request $request, Invoice $invoice): Response
    {
        $orgId = Tenant::id();
        if ($orgId && $invoice->organization_id !== $orgId) {
            abort(404);
        }

        $invoice->load([
            'organization',
            'vendor',
            'contract',
            'submitter:id,name',
            'validator:id,name',
            'lines.jobCard.asset:id,asset_tag,serial_number,manufacturer,model,location_id',
            'lines.jobCard.asset.location:id,name',
            'lines.jobCard.technician:id,name',
            'lines.jobCard.ticket:id,ticket_number,title,type',
            'lines.jobCard.contract:id,contract_number,vendor_id',
            'lines.jobCard.approvals',
        ]);

        $invoice->syncContractFromLines();
        $invoice->loadMissing('contract');

        $pdf = $this->makeBrandedPdf();
        $pdf->loadView('pdf.invoice-summary', [
            'invoice' => $invoice,
            'logoDataUri' => $this->orgLogoDataUri($invoice->organization),
            'brandColor' => '#0f766e',
        ])->setPaper('a4');

        $safeNumber = preg_replace('/[^A-Za-z0-9_-]+/', '-', $invoice->invoice_number) ?: 'invoice';

        return $pdf->download($safeNumber.'-job-summary.pdf');
    }
}
