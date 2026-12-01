<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('penilaian')) {
            return;
        }

        // Set the two zero-valued participation aspects to 0 for every student.
        DB::table('penilaian')
            ->whereIn('kegiatan', ['seven', 'dewan', 'adminigangkatan', 'adminigoffering'])
            ->update(['poin' => 0, 'updated_at' => now()]);

        // Set NAKO formal and non-formal presence to 50; keep the two performance aspects at 0.
        DB::table('penilaian')
            ->where('kegiatan', 'nako_0')
            ->update(['poin' => 50, 'updated_at' => now()]);

        DB::table('penilaian')
            ->where('kegiatan', 'nako_1')
            ->update(['poin' => 50, 'updated_at' => now()]);

        DB::table('penilaian')
            ->whereIn('kegiatan', ['nako_2', 'nako_3'])
            ->update(['poin' => 0, 'updated_at' => now()]);
    }

    public function down(): void
    {
        // No-op: this migration is a deliberate correction of existing assessment values.
    }
};
