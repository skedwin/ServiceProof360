<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('organizations', function (Blueprint $table) {
            $table->string('planning_year_type')->default('fiscal')->after('logo_path'); // fiscal | calendar
        });

        Schema::table('maintenance_schedules', function (Blueprint $table) {
            $table->string('plan_frequency')->nullable()->after('frequency'); // original year-plan frequency
            $table->string('period_label')->nullable()->after('plan_frequency');
        });
    }

    public function down(): void
    {
        Schema::table('organizations', function (Blueprint $table) {
            $table->dropColumn('planning_year_type');
        });

        Schema::table('maintenance_schedules', function (Blueprint $table) {
            $table->dropColumn(['plan_frequency', 'period_label']);
        });
    }
};
