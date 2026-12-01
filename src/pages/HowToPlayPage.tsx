import { Link } from 'react-router-dom';
import {
  User,
  Swords,
  Users,
  Monitor,
  Compass,
  Trophy,
  Sparkles,
  SlidersHorizontal,
} from 'lucide-react';

export function HowToPlayPage() {
  const steps = [
    {
      icon: User,
      title: '1. Solo Adventure (Belajar Mandiri)',
      desc: 'Masukkan nama siswa, pilih avatar Aqua/Sunny/Cloudy/Rainy/Flora, dan hadapi 10 tantangan acak progresif (Mudah → Sedang → Sulit). Jawaban benar mendapat +100 poin & bonus kecepatan, tanpa pengurangan skor jika salah!',
    },
    {
      icon: Swords,
      title: '2. Duo Battle (Random Question Pairing)',
      desc: 'Kompetisi adil 2 pemain di depan Smartboard! Setiap ronde memberi 2 soal berbeda dengan topik & bobot setara. Guru dapat memilih Mode Bersamaan (multi-touch) atau Mode Bergiliran, lengkap dengan Ronde Tie-Breaker jika skor seri.',
    },
    {
      icon: Users,
      title: '3. Squad Mission (Team Aqua vs Team Ocean)',
      desc: 'Dua kelompok berisi 3–5 siswa bertanding menyelesaikan misi dengan 5 peran bergantian (Explorer, Scientist, Builder, Navigator, Reporter). Kolaborasi tim mendapat hingga +50 bonus poin!',
    },
    {
      icon: Sparkles,
      title: '4. 8 Jenis Tantangan & 5 Arena Alam',
      desc: 'Nikmati Quick Quiz, Drag the Water Cycle, Match the Process, True or False, Sequence Puzzle, Find the Process, Mystery Wheel, dan Build the Water World melintasi Sunlight Island, Cloud Kingdom, Rainy Mountain, River Valley, dan Forest of Life.',
    },
    {
      icon: SlidersHorizontal,
      title: '5. Classroom Control untuk Guru',
      desc: 'Atur jumlah soal (5/10/15), batas waktu (15/20/30 detik), topik, dan arena sebelum bermain. Saat permainan berlangsung, guru bisa Jeda, Lanjut, Tampilkan Pembahasan, Lewati Soal, Layar Penuh, atau Akhiri Sesi.',
    },
    {
      icon: Trophy,
      title: '6. Aqua Leaderboard & Pembahasan',
      desc: 'Setiap sesi tuntas otomatis tersimpan ke Leaderboard (Solo Podium, Duo Matches, Squad Ranking, dan Classroom Championship) lengkap dengan evaluasi topik yang sudah dikuasai atau perlu diulang.',
    },
    {
      icon: Compass,
      title: '7. Eksplorasi & Simulasi 3D',
      desc: 'Jelajahi dunia 3D siklus air di menu Peta Petualangan atau kendalikan intensitas Matahari & pendinginan awan di Simulasi 3D.',
    },
    {
      icon: Monitor,
      title: '8. Portal Guru & Perangkat Ajar',
      desc: 'Guru dapat masuk ke Portal Guru untuk membuka Bahan Bacaan, Video Pembelajaran, Presentasi Smart Screen 9 Slide, LKPD, serta mengelola kelas dan bank soal kustom.',
    },
  ];

  return (
    <div className="bg-[#F4F7FA] py-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="bg-white rounded-2xl p-7 sm:p-10 border border-[#24394D]/10">
          <p className="text-xs font-bold text-[#1677B8] mb-2">Panduan Penggunaan · Smartboard & Perangkat Siswa</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#24394D] mb-3">
            Petunjuk Permainan WATER CYCLE
          </h1>
          <p className="text-sm sm:text-base text-[#24394D]/80 max-w-2xl leading-relaxed">
            Permainan dirancang untuk Interactive Flat Panel (IFP) / Smartboard layar lebar 1920×1080 maupun laptop dan tablet langsung di browser tanpa instalasi tambahan.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.title}
                className="bg-white rounded-2xl p-6 border border-[#24394D]/10 flex flex-col gap-3"
              >
                <div className="w-11 h-11 rounded-xl bg-[#70C8E8]/25 text-[#1677B8] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="font-display text-lg font-extrabold text-[#24394D]">
                  {s.title}
                </h2>
                <p className="text-sm text-[#24394D]/75 leading-relaxed">{s.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="bg-[#24394D] text-white rounded-2xl p-7 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <h2 className="font-display text-xl font-extrabold mb-1">
              Siap Memulai Petualangan Bersama Aqua?
            </h2>
            <p className="text-sm text-white/75">
              Masuk ke Game Center untuk memilih Solo Adventure, Duo Battle, atau Squad Mission!
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/leaderboard"
              className="px-5 py-3.5 rounded-xl bg-white/15 border border-white/25 text-white font-display font-bold text-sm hover:bg-white/25 transition-colors whitespace-nowrap"
            >
              Lihat Leaderboard
            </Link>
            <Link
              to="/learn/games"
              className="px-6 py-3.5 rounded-xl bg-[#F4C85A] text-[#24394D] font-display font-extrabold text-sm hover:bg-[#e5b848] transition-colors whitespace-nowrap"
            >
              Buka Game Center
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
