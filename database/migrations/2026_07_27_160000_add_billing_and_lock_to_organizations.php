<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('organizations', function (Blueprint $table) {
            $table->string('billing_email')->nullable()->after('email');
            $table->string('plan')->nullable()->after('planning_year_type');
            $table->string('subscription_status')->default('none')->after('plan');
            $table->timestamp('trial_ends_at')->nullable()->after('subscription_status');
            $table->timestamp('locked_at')->nullable()->after('is_active');
            $table->string('locked_reason')->nullable()->after('locked_at');
            $table->foreignId('locked_by')->nullable()->after('locked_reason')->constrained('users')->nullOnDelete();
        });

        $trialDays = (int) (env('BILLING_TRIAL_DAYS', 14));
        DB::table('organizations')->update([
            'subscription_status' => 'trialing',
            'trial_ends_at' => now()->addDays($trialDays),
        ]);
        DB::table('organizations')->whereNull('plan')->update(['plan' => 'pro']);
        DB::table('organizations')->whereNull('billing_email')->update([
            'billing_email' => DB::raw('email'),
        ]);
    }

    public function down(): void
    {
        Schema::table('organizations', function (Blueprint $table) {
            $table->dropConstrainedForeignId('locked_by');
            $table->dropColumn([
                'billing_email',
                'plan',
                'subscription_status',
                'trial_ends_at',
                'locked_at',
                'locked_reason',
            ]);
        });
    }
};
