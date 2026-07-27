<?php

namespace Database\Seeders;

use App\Models\Asset;
use App\Models\AssetCategory;
use App\Models\Contract;
use App\Models\Department;
use App\Models\Invoice;
use App\Models\Location;
use App\Models\MaintenanceSchedule;
use App\Models\Organization;
use App\Models\ServiceEvidence;
use App\Models\ServiceTicket;
use App\Models\User;
use App\Models\Vendor;
use App\Services\JobCardWorkflow;
use App\Services\PreventiveMaintenanceService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        $permissions = [
            'view dashboard',
            'view assets',
            'manage assets',
            'view contracts',
            'manage contracts',
            'view tickets',
            'manage tickets',
            'view job cards',
            'manage job cards',
            'approve services',
            'view invoices',
            'manage invoices',
            'validate invoices',
            'view reports',
            'view audit logs',
            'manage users',
            'manage roles',
            'manage settings',
        ];

        foreach ($permissions as $permission) {
            Permission::findOrCreate($permission);
        }

        $superAdmin = Role::findOrCreate('Super Administrator');
        $superAdmin->syncPermissions(Permission::all());

        $ictOfficer = Role::findOrCreate('ICT Officer');
        $ictOfficer->syncPermissions([
            'view dashboard',
            'view assets',
            'manage assets',
            'view contracts',
            'manage contracts',
            'view tickets',
            'manage tickets',
            'view job cards',
            'manage job cards',
            'approve services',
            'view invoices',
            'manage invoices',
            'view reports',
            'view audit logs',
            'manage settings',
        ]);

        $finance = Role::findOrCreate('Finance Approver');
        $finance->syncPermissions([
            'view dashboard',
            'view contracts',
            'view invoices',
            'validate invoices',
            'view reports',
        ]);

        $technician = Role::findOrCreate('Technician');
        $technician->syncPermissions([
            'view dashboard',
            'view assets',
            'view tickets',
            'manage tickets',
            'view job cards',
            'manage job cards',
        ]);

        $organization = Organization::create([
            'name' => 'Demo County ICT',
            'code' => 'DEMO-ICT',
            'type' => 'government',
            'email' => 'ict@demo.gov',
            'billing_email' => 'ict@demo.gov',
            'phone' => '+254700000000',
            'city' => 'Nairobi',
            'country' => 'Kenya',
            'logo_path' => $this->demoOrgLogo(),
            'plan' => 'pro',
            'subscription_status' => 'trialing',
            'trial_ends_at' => now()->addDays(config('billing.trial_days', 14)),
            'onboarding_status' => 'approved',
            'approved_at' => now(),
        ]);

        $platform = User::create([
            'organization_id' => null,
            'name' => 'Platform Administrator',
            'email' => 'platform@serviceproof360.test',
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);
        $platform->assignRole($superAdmin);

        $vendor = Vendor::create([
            'organization_id' => $organization->id,
            'name' => 'Apex ICT Services Ltd',
            'code' => 'APEX',
            'contact_person' => 'Jane Technician',
            'email' => 'ops@apexict.test',
            'phone' => '+254711000000',
        ]);

        $dept = Department::create([
            'organization_id' => $organization->id,
            'name' => 'ICT Directorate',
            'code' => 'ICT',
        ]);

        $location = Location::create([
            'organization_id' => $organization->id,
            'name' => 'HQ Server Room',
            'building' => 'Main Block',
            'floor' => 'Ground',
            'room' => 'SR-01',
        ]);

        $categories = collect([
            'Desktop Computers',
            'Laptops',
            'Printers',
            'UPS Systems',
            'Network Switches',
        ])->map(fn (string $name) => AssetCategory::create([
            'name' => $name,
            'slug' => Str::slug($name),
        ]));

        $admin = User::create([
            'organization_id' => $organization->id,
            'name' => 'System Administrator',
            'email' => 'admin@serviceproof360.test',
            'phone' => '+254722000000',
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);
        $admin->assignRole($superAdmin);

        $ict = User::create([
            'organization_id' => $organization->id,
            'name' => 'ICT Officer',
            'email' => 'ict@serviceproof360.test',
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);
        $ict->assignRole($ictOfficer);

        $tech = User::create([
            'organization_id' => $organization->id,
            'vendor_id' => $vendor->id,
            'name' => 'Field Technician',
            'email' => 'tech@serviceproof360.test',
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);
        $tech->assignRole($technician);

        $tech2 = User::create([
            'organization_id' => $organization->id,
            'vendor_id' => $vendor->id,
            'name' => 'Mobile Technician',
            'email' => 'tech2@serviceproof360.test',
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);
        $tech2->assignRole($technician);

        $financeUser = User::create([
            'organization_id' => $organization->id,
            'name' => 'Finance Approver',
            'email' => 'finance@serviceproof360.test',
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);
        $financeUser->assignRole($finance);

        $assets = collect([
            ['tag' => 'AST-001', 'serial' => 'SN-LAP-1001', 'model' => 'Latitude 5440', 'manufacturer' => 'Dell', 'category' => 'Laptops'],
            ['tag' => 'AST-002', 'serial' => 'SN-PC-2001', 'model' => 'OptiPlex 7090', 'manufacturer' => 'Dell', 'category' => 'Desktop Computers'],
            ['tag' => 'AST-003', 'serial' => 'SN-PRT-3001', 'model' => 'LaserJet Pro', 'manufacturer' => 'HP', 'category' => 'Printers'],
            ['tag' => 'AST-004', 'serial' => 'SN-UPS-4001', 'model' => 'Smart-UPS 1500', 'manufacturer' => 'APC', 'category' => 'UPS Systems'],
            ['tag' => 'AST-005', 'serial' => 'SN-SW-5001', 'model' => 'Catalyst 2960', 'manufacturer' => 'Cisco', 'category' => 'Network Switches'],
        ])->map(function (array $row) use ($organization, $dept, $location, $categories) {
            $category = $categories->firstWhere('name', $row['category']);

            return Asset::create([
                'organization_id' => $organization->id,
                'asset_category_id' => $category?->id,
                'department_id' => $dept->id,
                'location_id' => $location->id,
                'asset_tag' => $row['tag'],
                'serial_number' => $row['serial'],
                'model' => $row['model'],
                'manufacturer' => $row['manufacturer'],
                'status' => 'active',
                'warranty_expiry' => now()->addYear()->toDateString(),
            ]);
        });

        // One uncovered asset for red verification demos
        Asset::create([
            'organization_id' => $organization->id,
            'asset_category_id' => $categories->firstWhere('name', 'Laptops')?->id,
            'department_id' => $dept->id,
            'location_id' => $location->id,
            'asset_tag' => 'AST-099',
            'serial_number' => 'SN-UNCOVERED-99',
            'model' => 'ThinkPad T14',
            'manufacturer' => 'Lenovo',
            'status' => 'active',
        ]);

        $contract = Contract::create([
            'organization_id' => $organization->id,
            'vendor_id' => $vendor->id,
            'contract_number' => 'CNT-2026-001',
            'title' => 'Annual ICT Preventive Maintenance',
            'contract_value' => 2500000,
            'currency' => 'KES',
            'start_date' => now()->subMonths(2)->toDateString(),
            'end_date' => now()->addMonths(10)->toDateString(),
            'sla_response_hours' => 4,
            'sla_resolution_hours' => 24,
            'status' => 'active',
        ]);

        $contract->assets()->sync($assets->pluck('id')->all());

        $workflow = app(JobCardWorkflow::class);

        $ticket = ServiceTicket::create([
            'organization_id' => $organization->id,
            'asset_id' => $assets->first()->id,
            'contract_id' => $contract->id,
            'reported_by' => $ict->id,
            'assigned_to' => $tech->id,
            'ticket_number' => $workflow->nextTicketNumber($organization->id),
            'type' => 'corrective',
            'priority' => 'high',
            'status' => 'assigned',
            'title' => 'Laptop overheating during boot',
            'description' => 'User reports fan noise and thermal shutdown on AST-001.',
            'fault_category' => 'Hardware',
            'assigned_at' => now(),
            'due_at' => now()->addDay(),
        ]);

        $job = $workflow->createFromTicket($ticket, $tech->id);

        // Second open ticket without job card yet (SLA breached for dashboard demo)
        ServiceTicket::create([
            'organization_id' => $organization->id,
            'asset_id' => $assets->get(2)->id,
            'contract_id' => $contract->id,
            'reported_by' => $ict->id,
            'ticket_number' => $workflow->nextTicketNumber($organization->id),
            'type' => 'corrective',
            'priority' => 'medium',
            'status' => 'open',
            'title' => 'Printer paper jam recurring',
            'description' => 'Frequent paper jams on floor printer.',
            'fault_category' => 'Hardware',
            'due_at' => now()->subHours(6),
        ]);

        // Advance first job through full proof loop for invoice demo
        $workflow->transition($job, 'on_site');
        $workflow->transition($job->fresh(), 'verified');
        $workflow->transition($job->fresh(), 'in_progress', [
            'work_performed' => 'Cleaned cooling vents and replaced thermal paste.',
            'findings' => 'Dust buildup causing high CPU temperatures.',
            'recommendations' => 'Schedule quarterly cleaning.',
            'parts_replaced' => 'Thermal paste',
        ]);

        $job = $job->fresh();
        Storage::disk('public')->makeDirectory('evidence/'.$job->id);
        foreach (['before' => '1e3a5f', 'after' => '0f766e'] as $type => $color) {
            $path = 'evidence/'.$job->id.'/'.$type.'.png';
            $png = $this->demoEvidencePng(strtoupper($type).' SERVICE', $color);
            Storage::disk('public')->put($path, $png);
            ServiceEvidence::create([
                'job_card_id' => $job->id,
                'uploaded_by' => $tech->id,
                'type' => $type,
                'file_path' => $path,
                'original_name' => $type.'.png',
                'mime_type' => 'image/png',
                'file_size' => strlen($png),
                'captured_at' => now(),
            ]);
        }

        $workflow->transition($job->fresh(), 'evidence_complete');
        $workflow->transition($job->fresh(), 'awaiting_user');
        $workflow->transition($job->fresh(), 'awaiting_ict', [
            'decision' => 'approved',
            'approver_id' => $ict->id,
            'approver_name' => 'End User Demo',
            'approver_designation' => 'Department User',
            'signature_data' => 'End User Demo',
            'comments' => 'Work confirmed on site.',
        ]);
        $workflow->transition($job->fresh(), 'closed', [
            'decision' => 'approved',
            'approver_id' => $ict->id,
            'approver_name' => $ict->name,
            'approver_designation' => 'ICT Officer',
            'signature_data' => $ict->name,
            'comments' => 'ICT verified and approved.',
        ]);

        $closedJob = $job->fresh();
        Invoice::create([
            'organization_id' => $organization->id,
            'vendor_id' => $vendor->id,
            'contract_id' => $contract->id,
            'submitted_by' => $admin->id,
            'invoice_number' => 'INV-2026-001',
            'invoice_date' => now()->toDateString(),
            'due_date' => now()->addDays(30)->toDateString(),
            'amount' => 15000,
            'currency' => 'KES',
            'status' => 'submitted',
            'submitted_at' => now(),
        ])->lines()->create([
            'job_card_id' => $closedJob->id,
            'description' => $closedJob->job_number.' corrective service',
            'amount' => 15000,
        ]);

        MaintenanceSchedule::create([
            'organization_id' => $organization->id,
            'contract_id' => $contract->id,
            'title' => 'Quarterly Preventive Maintenance',
            'frequency' => 'quarterly',
            'interval_months' => PreventiveMaintenanceService::intervalForFrequency('quarterly'),
            'start_date' => now()->subMonths(3)->toDateString(),
            'next_due_date' => now()->toDateString(),
            'status' => 'active',
            'notes' => 'Quarterly PM for all contract-covered assets.',
            'created_by' => $ict->id,
            'default_technician_id' => null, // auto-balance by open job workload
        ]);
    }

    private function demoOrgLogo(): string
    {
        $img = imagecreatetruecolor(320, 120);
        $bg = imagecolorallocate($img, 15, 118, 110);
        $fg = imagecolorallocate($img, 255, 255, 255);
        imagefilledrectangle($img, 0, 0, 320, 120, $bg);
        imagestring($img, 5, 70, 50, 'Demo County ICT', $fg);
        ob_start();
        imagepng($img);
        $data = (string) ob_get_clean();
        imagedestroy($img);

        Storage::disk('public')->makeDirectory('branding');
        $path = 'branding/demo-county-logo.png';
        Storage::disk('public')->put($path, $data);

        return $path;
    }

    private function demoEvidencePng(string $label, string $colorHex): string
    {
        $img = imagecreatetruecolor(640, 400);
        $bg = imagecolorallocate(
            $img,
            hexdec(substr($colorHex, 0, 2)),
            hexdec(substr($colorHex, 2, 2)),
            hexdec(substr($colorHex, 4, 2))
        );
        $fg = imagecolorallocate($img, 255, 255, 255);
        imagefilledrectangle($img, 0, 0, 640, 400, $bg);
        imagestring($img, 5, 220, 190, $label, $fg);
        ob_start();
        imagepng($img);
        $data = (string) ob_get_clean();
        imagedestroy($img);

        return $data;
    }
}
