<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('vendors', function (Blueprint $table) {
            $table->foreignId('organization_id')->nullable()->after('id')->constrained()->cascadeOnDelete();
        });

        $pairs = DB::table('contracts')
            ->select('organization_id', 'vendor_id')
            ->whereNotNull('vendor_id')
            ->distinct()
            ->get();

        $claimed = [];
        foreach ($pairs as $pair) {
            $vendorId = (int) $pair->vendor_id;
            if (isset($claimed[$vendorId])) {
                continue;
            }
            DB::table('vendors')
                ->where('id', $vendorId)
                ->whereNull('organization_id')
                ->update(['organization_id' => $pair->organization_id]);
            $claimed[$vendorId] = true;
        }

        $fallbackOrgId = DB::table('organizations')->orderBy('id')->value('id');
        if ($fallbackOrgId) {
            DB::table('vendors')
                ->whereNull('organization_id')
                ->update(['organization_id' => $fallbackOrgId]);
        }

        Schema::table('vendors', function (Blueprint $table) {
            $table->dropUnique(['code']);
            $table->unique(['organization_id', 'code']);
        });
    }

    public function down(): void
    {
        Schema::table('vendors', function (Blueprint $table) {
            $table->dropUnique(['organization_id', 'code']);
            $table->dropConstrainedForeignId('organization_id');
            $table->unique('code');
        });
    }
};
