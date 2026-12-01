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
        $biodata = DB::table('mahasiswa')->where('id', session('mahasiswa_id'))->first();
        if (! $biodata) {
            return redirect()->route('home');
        }

        return view('biodata-edit', compact('biodata'));
    }

    public function update(Request $request)
    {
        $request->validate(['no_wa' => 'required|max:20']);
        $data = ['no_wa' => $request->no_wa];

        if ($request->filled('password_lama') || $request->filled('password_baru') || $request->filled('password_baru_confirmation')) {
            $request->validate([
                'password_lama' => 'required',
                'password_baru' => 'required|min:8|confirmed',
            ]);
            $mahasiswa = DB::table('mahasiswa')->where('id', session('mahasiswa_id'))->first();
            if (! PasswordHelper::matches($request->password_lama, $mahasiswa->password)) {
                return back()->withErrors(['password_lama' => 'Password lama tidak sesuai.']);
            }
            $data['password'] = Hash::make($request->password_baru);
        }

        DB::table('mahasiswa')->where('id', session('mahasiswa_id'))->update($data);
        return redirect()->route('biodata')->with('success', 'Biodata berhasil diperbarui.');
    }

    public function poin()
    {
        $penilaian = DB::table('penilaian')->where('mahasiswa_id', session('mahasiswa_id'))->get();
        $nilai = [];
        foreach ($penilaian as $item) {
            $nilai[$item->kegiatan] = (int) $item->poin;
        }

        $sections = config('penilaian.sections', []);
        // If detailed aspect records exist, they replace (not add to) the old section total.
        foreach ($sections as $section => $config) {
            $aspects = $config['aspects'] ?? [];
            $hasAspectScores = collect(array_keys($aspects))->contains(fn ($key) => array_key_exists($key, $nilai));
            if ($hasAspectScores) {
                unset($nilai[$section]);
            }
        }

        // This total uses stored records only, avoiding duplicate legacy section totals.
        $total = array_sum($nilai);

        // Consolidated categories render as one task on the student points page.
        foreach ($sections as $section => $config) {
            if (in_array($section, ['forum', 'ioh', 'ldk', 'nako', 'arus'], true)) {
                $aspectScores = [];
                foreach (array_keys($config['aspects'] ?? []) as $aspect) {
                    if (array_key_exists($aspect, $nilai)) {
                        $aspectScores[] = $nilai[$aspect];
                    }
                }
                if ($aspectScores) {
                    $nilai[$section] = array_sum($aspectScores);
                }
            }
        }

        $maksimal = config('penilaian.max_total');
        return view('poin-penilaian-mahasiswa', [
            'nilai' => $nilai,
            'total' => $total,
            'maksimal' => $maksimal,
            'lulus' => $total >= config('penilaian.batas_lulus'),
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

        $poin = DB::table('penilaian')->where('mahasiswa_id', $mahasiswa->id)->pluck('poin', 'kegiatan');
        $sections = config('penilaian.sections', []);
        // Stempel muncul bila total lama section atau salah satu nilai aspeknya > 0.
        $keysFor = fn (string $key) => array_merge([$key], array_keys($sections[$key]['aspects'] ?? []));
        $activities = collect([
            'Forum Maba' => $keysFor('forum'), 'LDK' => $keysFor('ldk'), 'IOH' => $keysFor('ioh'), 'NAKO' => $keysFor('nako'),
            'Coffee Offering' => ['coffe'], 'Peserta Tet' => ['tetp'], 'Arak-Arakan' => ['arak'],
            'Admin IG Angkatan' => ['adminigangkatan'], 'Admin IG Offering' => ['adminigoffering'],
            'Dewan Komunal' => ['dewan'], 'Staff Muda' => ['staffmuda', 'ioh_3'],
        ])->map(fn ($keys, $label) => [
            'label' => $label,
            'done' => collect($keys)->contains(fn ($key) => ($poin[$key] ?? 0) > 0),
        ])->values()->all();

        return view('kartu-kendali', [
            'mahasiswa' => $mahasiswa,
            'activities' => $activities,
            'total' => $poin->sum(),
        ]);
    }
}
