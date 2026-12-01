<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Status penilaian yang diatur manual oleh mentor (null = dihitung otomatis dari nilai).
    public function up(): void
    {
        Schema::table('mahasiswa', function (Blueprint $table) {
            $table->string('status_penilaian', 10)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('mahasiswa', function (Blueprint $table) {
            $table->dropColumn('status_penilaian');
        });
    }
};
