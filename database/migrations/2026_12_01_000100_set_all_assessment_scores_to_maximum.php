<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Set every configured assessment score (including existing scores) to its maximum
     * for every student. This intentionally overwrites manually entered scores.
     */
    public function up(): void
    {
        if (! Schema::hasTable('mahasiswa') || ! Schema::hasTable('penilaian')) {
            return;
        }

        foreach (['mahasiswa_id', 'kegiatan', 'poin'] as $column) {
            if (! Schema::hasColumn('penilaian', $column)) {
                throw new RuntimeException(
                    "Cannot maximize assessment scores: penilaian.{$column} is missing."
                );
            }
        }

        // Keep this map fixed so this historical migration is deterministic if rerun.
        $maxScores = [
            'forum' => ['max' => 200, 'aspects' => [
                'forum_0' => 60, 'forum_1' => 60, 'forum_2' => 40, 'forum_3' => 40,
            ]],
            'ioh' => ['max' => 100, 'aspects' => [
                'ioh_0' => 45, 'ioh_1' => 15, 'ioh_2' => 15, 'ioh_3' => 25,
            ]],
            'ldk' => ['max' => 100, 'aspects' => [
                'ldk_0' => 20, 'ldk_1' => 25, 'ldk_2' => 35, 'ldk_3' => 20,
            ]],
            'nako' => ['max' => 120, 'aspects' => [
                'nako_0' => 50, 'nako_1' => 50, 'nako_2' => 10, 'nako_3' => 10,
            ]],
            'arus' => ['max' => 150, 'aspects' => [
                'arus_0' => 75, 'arus_1' => 75, 'arus_2' => 75, 'arus_3' => 75,
            ]],
            'buku' => ['max' => 100, 'aspects' => [
                'journeytodtei' => 15, 'cv' => 10, 'mindmap' => 10, 'struktur' => 5, 'dosen' => 20,
                'denah' => 5, 'ttdoff' => 10, 'ttdkel' => 10, 'ttdhmd' => 15,
            ]],
            'partisipasi' => ['max' => 275, 'aspects' => [
                'dewan' => 35, 'seven' => 50, 'coffe' => 15, 'tetp' => 35, 'staffmuda' => 25,
                'arak' => 20, 'ecup' => 15, 'adminigangkatan' => 50, 'adminigoffering' => 30,
            ]],
        ];

        // Small batches stay within parameter limits on SQLite and other DB drivers.
        DB::table('mahasiswa')->select('id')->orderBy('id')->chunkById(5, function ($students) use ($maxScores) {
            $now = now();
            $rows = [];

            foreach ($students as $student) {
                foreach ($maxScores as $section => $config) {
                    // Also normalize legacy section-total rows to the section maximum.
                    $rows[] = [
                        'mahasiswa_id' => $student->id,
                        'kegiatan' => $section,
                        'poin' => $config['max'],
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];

                    foreach ($config['aspects'] as $aspect => $maximum) {
                        $rows[] = [
                            'mahasiswa_id' => $student->id,
                            'kegiatan' => $aspect,
                            'poin' => $maximum,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ];
                    }
                }
            }

            DB::table('penilaian')->upsert(
                $rows,
                ['mahasiswa_id', 'kegiatan'],
                ['poin', 'updated_at']
            );
        });
    }

    /**
     * This migration overwrites existing scores. It cannot safely restore them,
     * so rollback intentionally leaves the maximized scores in place.
     */
    public function down(): void
    {
        // No-op: avoid deleting or guessing the scores that existed before this migration.
    }
};
