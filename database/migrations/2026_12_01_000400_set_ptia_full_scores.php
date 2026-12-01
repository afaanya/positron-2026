<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('mahasiswa') || ! Schema::hasTable('penilaian')) {
            return;
        }

        // PTI/A may be stored in different format columns depending on migration history.
        $studentIds = DB::table('mahasiswa')
            ->where(function ($query) {
                $query->where('offering_code', 'S1 Pendidikan Teknik Informatika/A')
                    ->orWhere('offering', 'S1 Pendidikan Teknik Informatika/A')
                    ->orWhereRaw("CONCAT('S1 Pendidikan Teknik ', program_studi, '/', offering) = ?", [
                        'S1 Pendidikan Teknik Informatika/A',
                    ]);
            })
            ->pluck('id');

        if ($studentIds->isEmpty()) {
            return;
        }

        $maximums = [
            'forum' => 200,
            'ioh' => 100,
            'ldk' => 100,
            'nako' => 120,
            'arus' => 150,
            'buku' => 100,
            'partisipasi' => 250,
            'forum_0' => 60, 'forum_1' => 60, 'forum_2' => 40, 'forum_3' => 40,
            'ioh_0' => 45, 'ioh_1' => 15, 'ioh_2' => 15,
            'ldk_0' => 20, 'ldk_1' => 25, 'ldk_2' => 35, 'ldk_3' => 20,
            'nako_0' => 50, 'nako_1' => 50, 'nako_2' => 10, 'nako_3' => 10,
            'arus_0' => 75, 'arus_1' => 75,
            'journeytodtei' => 15, 'cv' => 10, 'mindmap' => 10, 'struktur' => 5, 'dosen' => 20,
            'denah' => 5, 'ttdoff' => 10, 'ttdkel' => 10, 'ttdhmd' => 15,
            'coffe' => 15, 'tetp' => 35, 'arak' => 20, 'ecup' => 15,
        ];

        $now = now();
        $rows = [];

        foreach ($studentIds as $studentId) {
            foreach ($maximums as $activity => $points) {
                $rows[] = [
                    'mahasiswa_id' => $studentId,
                    'kegiatan' => $activity,
                    'poin' => $points,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }

            foreach ([
                'staffmuda',
                'ioh_3',
                'dewan',
                'seven',
                'adminigangkatan',
                'adminigoffering',
            ] as $activity) {
                $rows[] = [
                    'mahasiswa_id' => $studentId,
                    'kegiatan' => $activity,
                    'poin' => 0,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        }

        DB::table('penilaian')->upsert(
            $rows,
            ['mahasiswa_id', 'kegiatan'],
            ['poin', 'updated_at']
        );

        // Remove duplicate legacy section totals when detailed rows are now authoritative.
        foreach ($studentIds as $studentId) {
            DB::table('penilaian')
                ->where('mahasiswa_id', $studentId)
                ->whereIn('kegiatan', ['forum', 'ioh', 'ldk', 'nako', 'arus', 'buku', 'partisipasi'])
                ->delete();
        }
    }

    public function down(): void
    {
        // No-op: the old PTI/A scores cannot be safely restored.
    }
};
