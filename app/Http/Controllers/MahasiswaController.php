<?php

namespace App\Http\Controllers;

use App\Support\PasswordHelper;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class MahasiswaController extends Controller
{
    public function edit()
    {
        $biodata = DB::table('mahasiswa')
            ->where('id', session('mahasiswa_id'))
            ->first();

        if (! $biodata) {
            return redirect()->route('home');
        }

        return view('biodata-edit', compact('biodata'));
    }
    public function update(Request $request)
    {
        $request->validate([
            'no_wa' => 'required|max:20',
        ]);

        $data = [
            'no_wa' => $request->no_wa,
        ];

        if (
            $request->filled('password_lama') ||
            $request->filled('password_baru') ||
            $request->filled('password_baru_confirmation')
        ) {
            $request->validate([
                'password_lama' => 'required',
                'password_baru' => 'required|min:8|confirmed',
            ]);
            $mahasiswa = DB::table('mahasiswa')
                ->where('id', session('mahasiswa_id'))
                ->first();
            if (! PasswordHelper::matches($request->password_lama, $mahasiswa->password)) {
                return back()->withErrors([
                    'password_lama' => 'Password lama tidak sesuai.'
                ]);
            }
            $data['password'] = Hash::make($request->password_baru);
        }

        DB::table('mahasiswa')
            ->where('id', session('mahasiswa_id'))
            ->update($data);

        return redirect()->route('biodata')
            ->with('success', 'Biodata berhasil diperbarui.');
    }
    public function poin()
    {
        $poin = DB::table('penilaian')
            ->where('mahasiswa_id', session('mahasiswa_id'))
            ->pluck('poin', 'kegiatan');

        [$nilai, $total] = $this->rekapPoin($poin->all());

        return view('poin-penilaian-mahasiswa', [
            'nilai' => $nilai,
            'total' => $total,
            'maksimal' => 815,
            'lulus' => $total >= 575,
        ]);
    }

    public function kartuKendali()
    {
        $mahasiswa = DB::table('mahasiswa')
            ->leftJoin('kelompok', 'kelompok.id', '=', 'mahasiswa.kelompok_id')
            ->where('mahasiswa.id', session('mahasiswa_id'))
            ->select('mahasiswa.*', 'kelompok.nama as kelompok_nama')
            ->first();

        if (! $mahasiswa) {
            return redirect()->route('home');
        }

        $poin = DB::table('penilaian')
            ->where('mahasiswa_id', $mahasiswa->id)
            ->pluck('poin', 'kegiatan');

        // Urutan = urutan stempel di kartu; stempel muncul kalau kegiatan sudah dinilai (> 0).
        $activities = collect([
            'Forum Maba' => 'forum', 'LDK' => 'ldk', 'IOH' => 'ioh', 'NAKO' => 'nako',
            'Coffee Offering' => 'coffe', 'Peserta Tet' => 'tetp', 'Arak-Arakan' => 'arak',
            'Admin IG Angkatan' => 'adminigangkatan', 'Admin IG Offering' => 'adminigoffering',
            'Dewan Komunal' => 'dewan', 'Staff Muda' => 'staffmuda',
        ])->map(fn ($key, $label) => ['label' => $label, 'done' => ($poin[$key] ?? 0) > 0])->values()->all();

        return view('kartu-kendali', [
            'mahasiswa'  => $mahasiswa,
            'activities' => $activities,
            'total'      => $this->rekapPoin($poin->all())[1],
        ]);
    }

    /**
     * Poin per section = jumlah rincian aspek bila ada, selain itu total lama section.
     * Mencegah total lama dan rincian aspek terhitung dua kali.
     */
    private function rekapPoin(array $rows): array
    {
        $nilai = array_map('intval', $rows);
        $total = 0;

        foreach (config('penilaian.sections') as $section => $cfg) {
            $rincian = array_intersect_key($nilai, $cfg['aspects'] ?? []);
            $nilai[$section] = $rincian ? array_sum($rincian) : ($nilai[$section] ?? 0);
            $total += $nilai[$section];
        }

        return [$nilai, $total];
    }
}
