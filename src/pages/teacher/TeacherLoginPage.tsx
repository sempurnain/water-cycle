import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  LayoutDashboard,
  Lock,
  LogIn,
  Mail,
  Presentation,
  ShieldCheck,
  Video,
} from 'lucide-react';
import {
  fetchTeacherClasses,
  fetchTeacherSessions,
  fetchTeacherStudents,
  signInTeacherWithEmail,
} from '../../services/firebase';
import { useAppStore } from '../../store/useAppStore';
import { audioService } from '../../services/audioService';

function mapAuthErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('EMAIL_NOT_VERIFIED')) {
    return 'Email guru belum terverifikasi. Tautan verifikasi telah dikirim ke kotak masuk email Anda; silakan verifikasi terlebih dahulu lalu masuk kembali.';
  }
  if (
    msg.includes('auth/invalid-credential') ||
    msg.includes('auth/wrong-password') ||
    msg.includes('auth/user-not-found')
  ) {
    return 'Email atau kata sandi salah, atau akun guru belum terdaftar.';
  }
  if (msg.includes('auth/invalid-email')) {
    return 'Format alamat email tidak valid.';
  }
  if (msg.includes('auth/too-many-requests')) {
    return 'Terlalu banyak percobaan masuk gagal. Silakan tunggu beberapa saat lalu coba lagi.';
  }
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Metode login Email & Kata Sandi belum diaktifkan di Firebase Console.';
  }
  if (msg.includes('auth/user-disabled')) {
    return 'Akun guru ini sedang dinonaktifkan oleh pengelola.';
  }
  return 'Gagal masuk ke Dasbor Guru. Periksa kembali email, kata sandi, dan koneksi internet Anda.';
}

export function TeacherLoginPage() {
  const navigate = useNavigate();
  const { teacher, setTeacherAuth, setClasses, setStudents, setSessions } = useAppStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    audioService.playClick();
    setLoading(true);
    setError(null);
    try {
      const profile = await signInTeacherWithEmail(email, password);
      setTeacherAuth(profile, false);
      const [classes, students, sessions] = await Promise.all([
        fetchTeacherClasses(profile.uid),
        fetchTeacherStudents(profile.uid),
        fetchTeacherSessions(profile.uid),
      ]);
      setClasses(classes);
      setStudents(students);
      setSessions(sessions);
      navigate('/teacher/dashboard');
    } catch (err) {
      setError(mapAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F4F7FA] py-10 sm:py-14 px-4 sm:px-6 lg:px-8 flex items-center">
      <div className="max-w-5xl w-full mx-auto space-y-8">
        {/* Header Portal Guru */}
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#1677B8]">
            Portal Guru · WATER CYCLE
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#24394D]">
            Pusat Pengajar &amp; Administrasi Kelas
          </h1>
          <p className="text-sm sm:text-base text-[#24394D]/75 leading-relaxed">
            Buka <strong>Perangkat Ajar Kelas</strong> untuk bahan bacaan, video pembelajaran,
            presentasi PPT Smart Screen, dan LKPD, atau masuk ke{' '}
            <strong>Portal Login Dasbor Guru</strong> dengan akun email terdaftar.
          </p>
        </div>

        {/* Dua Kartu Utama Portal Guru */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {/* Kartu 1: Perangkat Ajar Kelas */}
          <div className="bg-white rounded-2xl border border-[#24394D]/12 p-7 sm:p-8 shadow-sm flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#FFF8E6] border border-[#F4C85A] text-[#8A6300] flex items-center justify-center">
                <BookOpen className="w-6 h-6" />
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#8A6300]">
                  Pegangan Guru IPAS Kelas V
                </p>
                <h2 className="font-display text-2xl font-extrabold text-[#24394D]">
                  Perangkat Ajar Kelas
                </h2>
                <p className="text-sm text-[#24394D]/75 leading-relaxed">
                  Akses langsung seluruh perangkat ajar guru tanpa perlu login untuk persiapan
                  mengajar dan presentasi di papan tulis interaktif (Smart Screen).
                </p>
              </div>

              <ul className="space-y-2.5 pt-2 border-t border-[#24394D]/10 text-sm text-[#24394D]/85">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#83BC7A] shrink-0 mt-0.5" />
                  <span>Bahan bacaan pendamping &amp; panduan mengajar IPAS Siklus Air</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Video className="w-4 h-4 text-[#1677B8] shrink-0 mt-0.5" />
                  <span>Video pembelajaran interaktif lengkap dengan kontrol putar &amp; layar penuh</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Presentation className="w-4 h-4 text-[#1677B8] shrink-0 mt-0.5" />
                  <span>Presentasi PPT 9 halaman siap layar penuh &amp; geser slide</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <FileText className="w-4 h-4 text-[#8A6300] shrink-0 mt-0.5" />
                  <span>Pratinjau &amp; unduh langsung dokumen LKPD peserta didik</span>
                </li>
              </ul>
            </div>

            <Link
              to="/teacher/handbook"
              onClick={() => audioService.playClick()}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#F4C85A] hover:bg-[#e5b848] text-[#24394D] font-display font-extrabold text-sm transition-colors min-h-[48px]"
            >
              Perangkat Ajar Kelas
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Kartu 2: Portal Login Dasbor Guru (Email Terdaftar, Tanpa Pendaftaran Akun Baru) */}
          <div className="bg-white rounded-2xl border border-[#24394D]/12 p-7 sm:p-8 shadow-sm flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#EAF4FB] border border-[#70C8E8]/60 text-[#1677B8] flex items-center justify-center">
                <LayoutDashboard className="w-6 h-6" />
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#1677B8]">
                  Autentikasi Akun Terdaftar
                </p>
                <h2 className="font-display text-2xl font-extrabold text-[#24394D]">
                  Portal Login Dasbor Guru
                </h2>
                <p className="text-sm text-[#24394D]/75 leading-relaxed">
                  Masuk menggunakan email dan kata sandi guru yang sudah terdaftar untuk mengelola
                  kelas, siswa, sesi Smartboard, dan laporan belajar.
                </p>
              </div>

              {error && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-900 leading-relaxed">
                  {error}
                </div>
              )}

              {teacher && !teacher.isDemo ? (
                <div className="p-4 rounded-xl bg-[#EFF8EE] border border-[#83BC7A]/50 space-y-1">
                  <p className="text-xs font-extrabold text-[#3E7537]">Sesi Guru Aktif</p>
                  <p className="text-sm font-bold text-[#24394D]">{teacher.name}</p>
                  <p className="text-xs text-[#24394D]/70">{teacher.email}</p>
                </div>
              ) : (
                <form id="teacher-email-login-form" onSubmit={handleEmailLogin} className="space-y-3.5">
                  <label className="block space-y-1.5">
                    <span className="block text-xs font-bold text-[#24394D]/80">Email Guru</span>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#24394D]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@sekolah.sch.id"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#24394D]/20 text-sm text-[#24394D] focus:outline-none focus:border-[#1677B8]"
                      />
                    </div>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="block text-xs font-bold text-[#24394D]/80">Kata Sandi</span>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#24394D]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan kata sandi"
                        className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-[#24394D]/20 text-sm text-[#24394D] focus:outline-none focus:border-[#1677B8]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#24394D]/50 hover:text-[#1677B8] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </label>
                </form>
              )}

              <div className="pt-2 border-t border-[#24394D]/10 flex items-start gap-2.5 text-xs text-[#24394D]/70 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#83BC7A] shrink-0 mt-0.5" />
                <p>
                  Hanya akun guru yang sudah didaftarkan oleh pengelola di Firebase yang dapat
                  masuk. Penambahan atau pembuatan akun baru dari halaman ini dinonaktifkan.
                </p>
              </div>
            </div>

            <div>
              {teacher && !teacher.isDemo ? (
                <Link
                  to="/teacher/dashboard"
                  onClick={() => audioService.playClick()}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#1677B8] hover:bg-[#126298] text-white font-display font-bold text-sm transition-colors min-h-[48px]"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  Buka Dasbor Guru
                </Link>
              ) : (
                <button
                  type="submit"
                  form="teacher-email-login-form"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#1677B8] disabled:opacity-60 text-white font-display font-bold text-sm hover:bg-[#126298] transition-colors min-h-[48px] cursor-pointer"
                >
                  <LogIn className="w-5 h-5" />
                  {loading ? 'Memeriksa Akun...' : 'Masuk ke Dasbor Guru'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
