<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('service_tickets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('asset_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('contract_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('reported_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->string('ticket_number');
            $table->string('type')->default('corrective'); // corrective, preventive
            $table->string('priority')->default('medium'); // low, medium, high, critical
            $table->string('status')->default('open'); // open, assigned, in_progress, resolved, closed, cancelled
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('fault_category')->nullable();
            $table->timestamp('due_at')->nullable();
            $table->timestamp('assigned_at')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['organization_id', 'ticket_number']);
            $table->index(['organization_id', 'status']);
            $table->index(['assigned_to', 'status']);
        });

        Schema::create('job_cards', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('service_ticket_id')->constrained()->cascadeOnDelete();
            $table->foreignId('asset_id')->constrained()->cascadeOnDelete();
            $table->foreignId('contract_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('technician_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('job_number');
            $table->string('status')->default('assigned');
            // assigned, on_site, verified, in_progress, evidence_complete,
            // awaiting_user, awaiting_ict, closed, rejected, blocked, cancelled
            $table->string('verification_status')->nullable(); // verified, needs_review, not_covered, not_found
            $table->string('verification_color')->nullable(); // green, amber, red
            $table->json('verification_checks')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->date('service_date')->nullable();
            $table->text('work_performed')->nullable();
            $table->text('findings')->nullable();
            $table->text('recommendations')->nullable();
            $table->text('parts_replaced')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['organization_id', 'job_number']);
            $table->index(['organization_id', 'status']);
            $table->index(['technician_id', 'status']);
        });

        Schema::create('service_evidences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_card_id')->constrained()->cascadeOnDelete();
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('type'); // before, after
            $table->string('file_path');
            $table->string('original_name')->nullable();
            $table->string('mime_type')->nullable();
            $table->unsignedBigInteger('file_size')->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->timestamp('captured_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['job_card_id', 'type']);
        });

        Schema::create('service_approvals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_card_id')->constrained()->cascadeOnDelete();
            $table->foreignId('approver_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('role'); // end_user, ict_officer
            $table->string('status'); // pending, approved, rejected
            $table->string('approver_name')->nullable();
            $table->string('approver_designation')->nullable();
            $table->text('comments')->nullable();
            $table->longText('signature_data')->nullable();
            $table->timestamp('acted_at')->nullable();
            $table->timestamps();

            $table->unique(['job_card_id', 'role']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('service_approvals');
        Schema::dropIfExists('service_evidences');
        Schema::dropIfExists('job_cards');
        Schema::dropIfExists('service_tickets');
    }
};
