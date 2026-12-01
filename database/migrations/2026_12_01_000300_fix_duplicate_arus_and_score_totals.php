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

        // Remove duplicated ARUS aspects 3 and 4; ARUS consists of only two 75-point aspects.
        DB::table('penilaian')->whereIn('kegiatan', ['arus_2', 'arus_3'])->delete();

        // Detailed aspect scores are authoritative. Remove duplicate legacy section totals
        // only for students who already have detailed scores for that section.
        $sections = config('penilaian.sections', []);
        foreach ($sections as $section => $config) {
            $aspectKeys = array_keys($config['aspects'] ?? []);
            if (! $aspectKeys) {
                continue;
            }

            DB::table('penilaian as section_score')
                ->where('section_score.kegiatan', $section)
                ->whereExists(function ($query) use ($aspectKeys) {
                    $query->selectRaw('1')
                        ->from('penilaian as aspect_score')
                        ->whereColumn('aspect_score.mahasiswa_id', 'section_score.mahasiswa_id')
                        ->whereIn('aspect_score.kegiatan', $aspectKeys);
                })
                ->delete();
        }
    }

    public function down(): void
    {
        // No-op: deleted rows were duplicate/invalid scoring records; recreating them risks double totals.
    }
};
