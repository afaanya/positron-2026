<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Populate missing aspect scores for every current student with that aspect's maximum.
     * Existing scores are deliberately preserved so mentors can continue editing them.
     */
    public function up(): void
    {
        if (! Schema::hasTable('mahasiswa') || ! Schema::hasTable('penilaian')) {
            return;
        }

        foreach (['mahasiswa_id', 'kegiatan', 'poin'] as $column) {
            if (! Schema::hasColumn('penilaian', $column)) {
                throw new RuntimeException(
                    "Cannot backfill assessment scores: penilaian.{$column} is missing."
                );
            }
        }

        $sections = config('penilaian.sections', []);
        DB::table('mahasiswa')->select('id')->orderBy('id')->chunkById(250, function ($students) use ($sections) {
            $now = now();
            $rows = [];

            foreach ($students as $student) {
                foreach ($sections as $section => $config) {
                    foreach ($config['aspects'] ?? [] as $aspect => $maximum) {
                        $rows[] = [
                            'mahasiswa_id' => $student->id,
                            'kegiatan' => (string) $aspect,
                            'poin' => (int) $maximum,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ];
                    }
                }
            }

            if ($rows) {
                // Requires the unique (mahasiswa_id, kegiatan) index; existing manual scores win.
                DB::table('penilaian')->insertOrIgnore($rows);
            }
        });
    }

    /**
     * This backfill is intentionally irreversible: deleting rows on rollback could erase
     * scores that mentors have edited after the migration ran.
     */
    public function down(): void
    {
        // No-op to preserve existing and subsequently edited assessment data.
    }
};
