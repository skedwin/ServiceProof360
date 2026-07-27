<?php

use App\Http\Controllers\Api\BillingController;
use App\Http\Controllers\Api\PasswordResetController;
use App\Http\Controllers\Api\Platform\AuditLogController as PlatformAuditLogController;
use App\Http\Controllers\Api\Platform\DashboardController as PlatformDashboardController;
use App\Http\Controllers\Api\Platform\ImpersonationController as PlatformImpersonationController;
use App\Http\Controllers\Api\Platform\InstitutionController as PlatformInstitutionController;
use App\Http\Controllers\Api\Platform\MailSettingsController as PlatformMailSettingsController;
use App\Http\Controllers\Api\AssetController;
use App\Http\Controllers\Api\AssetQrController;
use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BrandingController;
use App\Http\Controllers\Api\ContractController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DepartmentController;
use App\Http\Controllers\Api\InvitationController;
use App\Http\Controllers\Api\InvoiceController;
use App\Http\Controllers\Api\JobCardController;
use App\Http\Controllers\Api\InvoicePdfController;
use App\Http\Controllers\Api\JobCardPdfController;
use App\Http\Controllers\Api\LocationController;
use App\Http\Controllers\Api\MaintenanceScheduleController;
use App\Http\Controllers\Api\MetaController;
use App\Http\Controllers\Api\OrganizationController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\ServiceTicketController;
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\VendorController;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login'])
    ->middleware('throttle:login');

Route::post('/forgot-password', [PasswordResetController::class, 'forgot'])
    ->middleware('throttle:login');

Route::post('/reset-password', [PasswordResetController::class, 'reset'])
    ->middleware('throttle:login');

Route::post('/organizations/register', [OrganizationController::class, 'register'])
    ->middleware('throttle:login');

Route::get('/branding', BrandingController::class)
    ->middleware('throttle:api');

Route::get('/invitations/{token}', [InvitationController::class, 'show'])
    ->middleware('throttle:api');

Route::post('/invitations/{token}/accept', [InvitationController::class, 'accept'])
    ->middleware('throttle:login');

Route::middleware(['auth:sanctum', 'tenant', 'throttle:api'])->group(function () {
    Route::get('/user', [AuthController::class, 'user']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::middleware('institution.access')->group(function () {
        Route::middleware('permission:manage settings')->group(function () {
            Route::get('/billing', [BillingController::class, 'show']);
            Route::get('/billing/plans', [BillingController::class, 'plans']);
            Route::post('/billing/checkout', [BillingController::class, 'checkout']);
            Route::post('/billing/portal', [BillingController::class, 'portal']);
        });

    Route::get('/dashboard', DashboardController::class)
        ->middleware('permission:view dashboard');

    Route::middleware('permission:view contracts|manage contracts|view invoices|manage invoices|validate invoices')->group(function () {
        Route::get('/vendors', [VendorController::class, 'index']);
    });

    Route::middleware('permission:manage contracts')->group(function () {
        Route::post('/vendors', [VendorController::class, 'store']);
        Route::put('/vendors/{vendor}', [VendorController::class, 'update']);
    });

    Route::middleware('permission:view assets|manage assets|manage settings')->group(function () {
        Route::get('/departments', [DepartmentController::class, 'index']);
        Route::get('/locations', [LocationController::class, 'index']);
    });

    Route::middleware('permission:manage assets|manage settings')->group(function () {
        Route::post('/departments', [DepartmentController::class, 'store']);
        Route::put('/departments/{department}', [DepartmentController::class, 'update']);
        Route::post('/locations', [LocationController::class, 'store']);
        Route::put('/locations/{location}', [LocationController::class, 'update']);
    });

    Route::middleware('permission:view assets|manage assets')->group(function () {
        Route::get('/assets', [AssetController::class, 'index']);
        Route::get('/assets/meta/form-options', [MetaController::class, 'assetFormOptions']);
        Route::get('/assets/{asset}', [AssetController::class, 'show']);
        Route::get('/assets/{asset}/qr', AssetQrController::class);
        Route::post('/assets/scan', [AssetController::class, 'scan']);
    });

    Route::middleware('permission:manage assets')->group(function () {
        Route::post('/assets', [AssetController::class, 'store']);
        Route::put('/assets/{asset}', [AssetController::class, 'update']);
    });

    Route::middleware('permission:view contracts|manage contracts')->group(function () {
        Route::get('/contracts', [ContractController::class, 'index']);
        Route::get('/contracts/meta/form-options', [MetaController::class, 'contractFormOptions']);
        Route::get('/contracts/{contract}', [ContractController::class, 'show']);
    });

    Route::middleware('permission:manage contracts')->group(function () {
        Route::post('/contracts', [ContractController::class, 'store']);
        Route::put('/contracts/{contract}', [ContractController::class, 'update']);
    });

    Route::middleware('permission:view tickets|manage tickets')->group(function () {
        Route::get('/tickets', [ServiceTicketController::class, 'index']);
        Route::get('/tickets/meta/technicians', [ServiceTicketController::class, 'technicians']);
        Route::get('/tickets/{ticket}', [ServiceTicketController::class, 'show']);
        Route::get('/schedules', [MaintenanceScheduleController::class, 'index']);
        Route::get('/schedules/year-plan/preview', [MaintenanceScheduleController::class, 'yearPlanPreview']);
        Route::get('/schedules/{schedule}', [MaintenanceScheduleController::class, 'show']);
    });

    Route::middleware('permission:manage tickets')->group(function () {
        Route::post('/tickets', [ServiceTicketController::class, 'store']);
        Route::put('/tickets/{ticket}', [ServiceTicketController::class, 'update']);
        Route::post('/schedules', [MaintenanceScheduleController::class, 'store']);
        Route::post('/schedules/year-plan', [MaintenanceScheduleController::class, 'storeYearPlan']);
        Route::put('/schedules/{schedule}', [MaintenanceScheduleController::class, 'update']);
        Route::delete('/schedules/{schedule}', [MaintenanceScheduleController::class, 'destroy']);
        Route::post('/schedules/generate-due', [MaintenanceScheduleController::class, 'generateDue']);
        Route::post('/schedules/{schedule}/generate', [MaintenanceScheduleController::class, 'generate']);
    });

    Route::middleware('permission:view job cards|manage job cards|approve services')->group(function () {
        Route::get('/job-cards', [JobCardController::class, 'index']);
        Route::get('/job-cards/approvals/inbox', [JobCardController::class, 'approvalsInbox']);
        Route::get('/job-cards/{jobCard}', [JobCardController::class, 'show']);
        Route::get('/job-cards/{jobCard}/pdf', JobCardPdfController::class);
    });

    Route::middleware('permission:manage job cards')->group(function () {
        Route::post('/job-cards', [JobCardController::class, 'store']);
        Route::put('/job-cards/{jobCard}', [JobCardController::class, 'update']);
        Route::post('/job-cards/{jobCard}/assign', [JobCardController::class, 'assign']);
        Route::post('/job-cards/{jobCard}/transition', [JobCardController::class, 'transition']);
        Route::post('/job-cards/{jobCard}/evidence', [JobCardController::class, 'storeEvidence']);
        Route::delete('/job-cards/{jobCard}/evidence/{evidence}', [JobCardController::class, 'destroyEvidence']);
    });

    Route::post('/job-cards/{jobCard}/approve', [JobCardController::class, 'approve'])
        ->middleware('permission:approve services');

    Route::middleware('permission:view invoices|manage invoices|validate invoices')->group(function () {
        Route::get('/invoices', [InvoiceController::class, 'index']);
        Route::get('/invoices/meta/billable-jobs', [InvoiceController::class, 'billableJobs']);
        Route::get('/invoices/{invoice}', [InvoiceController::class, 'show']);
        Route::get('/invoices/{invoice}/pdf', InvoicePdfController::class);
    });

    Route::middleware('permission:manage invoices')->group(function () {
        Route::post('/invoices', [InvoiceController::class, 'store']);
        Route::post('/invoices/{invoice}/submit', [InvoiceController::class, 'submit']);
    });

    Route::middleware('permission:validate invoices')->group(function () {
        Route::post('/invoices/{invoice}/validate', [InvoiceController::class, 'validateInvoice']);
        Route::post('/invoices/{invoice}/approve-payment', [InvoiceController::class, 'approvePayment']);
        Route::post('/invoices/{invoice}/dispute', [InvoiceController::class, 'dispute']);
    });

    Route::get('/reports', ReportController::class)
        ->middleware('permission:view reports');

    Route::get('/audit-logs', [AuditLogController::class, 'index'])
        ->middleware('permission:view audit logs');

    Route::middleware('permission:manage users')->group(function () {
        Route::get('/users', [UserController::class, 'index']);
        Route::get('/users/meta/roles', [UserController::class, 'roles']);
        Route::post('/users', [UserController::class, 'store']);
        Route::put('/users/{user}', [UserController::class, 'update']);

        Route::get('/invitations', [InvitationController::class, 'index']);
        Route::post('/invitations', [InvitationController::class, 'store']);
        Route::post('/invitations/{invitation}/revoke', [InvitationController::class, 'revoke']);
    });

    Route::middleware('permission:manage settings')->group(function () {
        Route::get('/settings', [SettingsController::class, 'show']);
        Route::put('/settings', [SettingsController::class, 'update']);
        Route::post('/settings', [SettingsController::class, 'update']); // multipart logo upload
    });
    }); // institution.access
});

Route::middleware(['auth:sanctum', 'platform', 'throttle:api'])->group(function () {
    Route::get('/platform/dashboard', PlatformDashboardController::class);
    Route::get('/platform/audit-logs', [PlatformAuditLogController::class, 'index']);
    Route::get('/platform/institutions', [PlatformInstitutionController::class, 'index']);
    Route::post('/platform/institutions', [PlatformInstitutionController::class, 'store']);
    Route::get('/platform/institutions/{organization}', [PlatformInstitutionController::class, 'show']);
    Route::put('/platform/institutions/{organization}', [PlatformInstitutionController::class, 'update']);
    Route::post('/platform/institutions/{organization}/lock', [PlatformInstitutionController::class, 'lock']);
    Route::post('/platform/institutions/{organization}/unlock', [PlatformInstitutionController::class, 'unlock']);
    Route::post('/platform/institutions/{organization}/approve', [PlatformInstitutionController::class, 'approve']);
    Route::post('/platform/institutions/{organization}/reject', [PlatformInstitutionController::class, 'reject']);
    Route::post('/platform/institutions/{organization}/enter', [PlatformImpersonationController::class, 'enter']);
    Route::post('/platform/exit-institution', [PlatformImpersonationController::class, 'exit']);

    Route::get('/platform/mail', [PlatformMailSettingsController::class, 'show']);
    Route::put('/platform/mail', [PlatformMailSettingsController::class, 'update']);
    Route::post('/platform/mail/test', [PlatformMailSettingsController::class, 'test']);
});

