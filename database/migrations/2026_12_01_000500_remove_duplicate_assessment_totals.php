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

        // Detailed aspect rows are authoritative; legacy section totals must not also count.
        $sections = [
            'forum' => ['forum_0', 'forum_1', 'forum_2', 'forum_3'],
            'ioh' => ['ioh_0', 'ioh_1', 'ioh_2', 'ioh_3'],
            'ldk' => ['ldk_0', 'ldk_1', 'ldk_2', 'ldk_3'],
            'nako' => ['nako_0', 'nako_1', 'nako_2', 'nako_3'],
            'arus' => ['arus_0', 'arus_1'],
            'buku' => ['journeytodtei', 'cv', 'mindmap', 'struktur', 'dosen', 'denah', 'ttdoff', 'ttdkel', 'ttdhmd'],
            'partisipasi' => ['dewan', 'seven', 'coffe', 'tetp', 'arak', 'ecup', 'adminigangkatan', 'adminigoffering'],
        ];

        foreach ($sections as $section => $aspects) {
            DB::table('penilaian as section_score')
                ->where('section_score.kegiatan', $section)
                ->whereExists(function ($query) use ($aspects) {
                    $query->selectRaw('1')
                        ->from('penilaian as aspect_score')
                        ->whereColumn('aspect_score.mahasiswa_id', 'section_score.mahasiswa_id')
                        ->whereIn('aspect_score.kegiatan', $aspects);
                })
                ->delete();
        }

        // Remove old extra ARUS records that are not valid aspects.
        DB::table('penilaian')->whereIn('kegiatan', ['arus_2', 'arus_3'])->delete();
    }

    public function down(): void
    {
        // No-op: legacy totals are intentionally not recreated because that would double count.
    }
};
