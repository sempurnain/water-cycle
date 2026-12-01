import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  Download,
  Monitor,
  Play,
  Plus,
  Search,
  Swords,
  Trophy,
  User,
  Users,
  Clock,
} from 'lucide-react';
import { TeacherLayout } from './TeacherLayout';
import { useAppStore } from '../../store/useAppStore';
import { saveTeacherSession } from '../../services/firebase';
import { ClassroomSession, GameMode, GameSessionRecord } from '../../types';
import { formatDurationCompact } from '../../engine/questionEngine';

interface NormalizedQuizReportItem {
  id: string;
  mode: GameMode;
  playedAt: string;
  durationSeconds: number;
  classId: string;
  className: string;
  winnerName: string;
  isDraw: boolean;
  participants: {
    name: string;
    score: number;
    correctCount: number;
    wrongCount: number;
    accuracy: number;
    memberNames?: string[];
  }[];
  stages: string[];
}

export function TeacherSessionsPage() {
  const {
    teacher,
    isDemoMode,
    classes,
    students,
    sessions,
    addSession,
    allowFreeAccess,
    firebaseGameSessions,
    firebaseLeaderboardEntries,
    gameSessions,
  } = useAppStore();

  // Filters for Quiz Report
  const [modeFilter, setModeFilter] = useState<'all' | GameMode>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Smartboard Session Launcher state
  const [showLauncher, setShowLauncher] = useState(false);
  const [title, setTitle] = useState('Sesi Siklus Air Kelas V');
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [mode, setMode] = useState<GameMode>('duel');
  const [activityType, setActivityType] =
    useState<ClassroomSession['activityType']>('arrange');

  // Lookup student name -> classId for automatic class attribution
  const studentClassLookup = useMemo(() => {
    const map = new Map<string, { classId: string; className: string }>();
    students.forEach((stu) => {
      const clsName = classes.find((c) => c.id === stu.classId)?.name || 'Kelas 5';
      map.set(stu.nickname.trim().toLowerCase(), {
        classId: stu.classId,
        className: clsName,
      });
    });
    return map;
  }, [students, classes]);

  // Combine RTDB online sessions + local sessions into unified deduplicated report
  const combinedQuizReports = useMemo<NormalizedQuizReportItem[]>(() => {
    const entryLookup = new Map<
      string,
      { accuracy: number; correctCount: number; wrongCount: number; classId?: string; className?: string }
    >();
    firebaseLeaderboardEntries.forEach((e) => {
      entryLookup.set(
        `${e.sessionId}::${e.participantName.trim().toLowerCase()}`,
        {
          accuracy: e.accuracy,
          correctCount: e.correctCount,
          wrongCount: e.wrongCount,
          classId: e.classId,
          className: e.className,
        },
      );
    });

    const mergedMap = new Map<string, GameSessionRecord>();
    gameSessions.forEach((s) => {
      if (s.status === 'completed') mergedMap.set(s.sessionId, s);
    });
    firebaseGameSessions.forEach((s) => {
      if (s.status === 'completed') {
        const existingLocal = mergedMap.get(s.sessionId);
        mergedMap.set(s.sessionId, existingLocal ? { ...s, participants: existingLocal.participants } : s);
      }
    });

    const items: NormalizedQuizReportItem[] = [];
    mergedMap.forEach((sess) => {
      const participants = sess.participants.map((p) => {
        const displayName = (p.teamName || p.name || 'Peserta').trim();
        const lbMatch = entryLookup.get(`${sess.sessionId}::${displayName.toLowerCase()}`);
        const accuracy = lbMatch ? lbMatch.accuracy : p.accuracy;
        const correctCount = lbMatch ? lbMatch.correctCount : p.correctCount;
        const wrongCount = lbMatch ? lbMatch.wrongCount : p.wrongCount;
        return {
          name: displayName,
          score: p.score,
          correctCount,
          wrongCount,
          accuracy,
          memberNames: p.members?.map((m) => m.name),
        };
      });

      // Resolve classId & className cleanly
      let resolvedClassId = sess.settings.classId || '';
      let resolvedClassName =
        classes.find((c) => c.id === resolvedClassId)?.name || '';

      if (!resolvedClassName) {
        for (const p of participants) {
          const lbMatch = entryLookup.get(`${sess.sessionId}::${p.name.toLowerCase()}`);
          if (lbMatch?.classId && lbMatch?.className) {
            resolvedClassId = lbMatch.classId;
            resolvedClassName = lbMatch.className;
            break;
          }
          const stuMatch = studentClassLookup.get(p.name.toLowerCase());
          if (stuMatch) {
            resolvedClassId = stuMatch.classId;
            resolvedClassName = stuMatch.className;
            break;
          }
        }
      }

      items.push({
        id: sess.sessionId,
        mode: sess.mode,
        playedAt: sess.completedAt || sess.startedAt,
        durationSeconds: sess.durationSeconds,
        classId: resolvedClassId || 'umum',
        className: resolvedClassName || 'Umum',
        winnerName:
          sess.winnerName ||
          (sess.isDraw ? 'Seri' : participants[0]?.name || 'Peserta'),
        isDraw: Boolean(sess.isDraw),
        participants,
        stages: sess.completedStages || [],
      });
    });

    return items.sort(
      (a, b) => new Date(b.playedAt).getTime() - new Date(a.playedAt).getTime(),
    );
  }, [
    firebaseGameSessions,
    firebaseLeaderboardEntries,
    gameSessions,
    classes,
    studentClassLookup,
  ]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return combinedQuizReports.filter((item) => {
      if (modeFilter !== 'all' && item.mode !== modeFilter) return false;
      if (classFilter !== 'all' && item.classId !== classFilter) return false;
      if (q) {
        const hay = `${item.className} ${item.winnerName} ${item.participants
          .map((p) => `${p.name} ${(p.memberNames || []).join(' ')}`)
          .join(' ')} ${item.stages.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [combinedQuizReports, modeFilter, classFilter, searchQuery]);

  const summaryCounts = useMemo(() => {
    const solo = combinedQuizReports.filter((r) => r.mode === 'solo').length;
    const duel = combinedQuizReports.filter((r) => r.mode === 'duel').length;
    const squad = combinedQuizReports.filter((r) => r.mode === 'squad').length;
    return { total: combinedQuizReports.length, solo, duel, squad };
  }, [combinedQuizReports]);

  const handleExportQuizCsv = () => {
    const header =
      'Tanggal,Mode,Kelas,Peserta/Tim,Skor,Benar,Salah,Akurasi(%),Durasi(dtk),Hasil\n';
    const rows: string[] = [];
    filteredReports.forEach((r) => {
      const dateStr = new Date(r.playedAt).toLocaleString('id-ID');
      r.participants.forEach((p) => {
        const statusStr = r.isDraw
          ? 'Seri'
          : r.mode === 'solo'
            ? 'Selesai'
            : p.name === r.winnerName
              ? 'Pemenang'
              : 'Peserta';
        rows.push(
          `"${dateStr}","${r.mode.toUpperCase()}","${r.className}","${p.name}",${p.score},${p.correctCount},${p.wrongCount},${p.accuracy},${r.durationSeconds},"${statusStr}"`,
        );
      });
    });

    const blob = new Blob([header + rows.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-hasil-kuis-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacher) return;
    const code = `AIR${Math.floor(100 + Math.random() * 899)}`;
    const newSession: ClassroomSession = {
      id: `sess-${Date.now()}`,
      teacherId: teacher.uid,
      classId: classId || classes[0]?.id || 'kelas-5a',
      sessionCode: code,
      title: title.trim() || 'Sesi Pembelajaran',
      mode,
      activityType,
      status: 'active',
      currentStep: 1,
      allowFreeAccess,
      createdAt: new Date().toISOString(),
      isDemo: isDemoMode,
    };
    addSession(newSession);
    if (!isDemoMode) {
      await saveTeacherSession(newSession).catch(() => {});
    }
  };

  return (
    <TeacherLayout title="Sesi Kelas & Laporan Hasil Kuis">
      {/* RINGKASAN SESI KUIS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-white rounded-2xl p-5 border border-[#24394D]/10">
          <ClipboardList className="w-5 h-5 text-[#1677B8] mb-2" />
          <p className="font-display text-2xl font-extrabold text-[#24394D]">
            {summaryCounts.total}
          </p>
          <p className="text-xs font-semibold text-[#24394D]/70">Total Sesi Kuis</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-[#24394D]/10">
          <User className="w-5 h-5 text-[#1677B8] mb-2" />
          <p className="font-display text-2xl font-extrabold text-[#24394D]">
            {summaryCounts.solo}
          </p>
          <p className="text-xs font-semibold text-[#24394D]/70">Kuis Mode Solo</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-[#24394D]/10">
          <Swords className="w-5 h-5 text-[#D98A00] mb-2" />
          <p className="font-display text-2xl font-extrabold text-[#24394D]">
            {summaryCounts.duel}
          </p>
          <p className="text-xs font-semibold text-[#24394D]/70">Kuis Mode Duo</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-[#24394D]/10">
          <Users className="w-5 h-5 text-[#4F8A47] mb-2" />
          <p className="font-display text-2xl font-extrabold text-[#24394D]">
            {summaryCounts.squad}
          </p>
          <p className="text-xs font-semibold text-[#24394D]/70">Kuis Mode Grup</p>
        </div>
      </div>

      {/* LAPORAN HASIL KUIS (SOLO, DUO, GRUP) */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#24394D]/10 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#24394D]">
              Laporan Hasil Kuis Siswa (Solo, Duo &amp; Grup)
            </h2>
            <p className="text-xs sm:text-sm text-[#24394D]/70">
              Rekap seluruh hasil kuis dan permainan siswa Kelas 5A dan 5B secara otomatis.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportQuizCsv}
            disabled={filteredReports.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1677B8] text-white font-display font-bold text-xs sm:text-sm hover:bg-[#126298] disabled:opacity-45 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Unduh Laporan Kuis (CSV)
          </button>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#24394D]/10">
          <div className="relative">
            <Search className="w-4 h-4 text-[#24394D]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama siswa atau tim..."
              className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-xs sm:text-sm font-semibold focus:outline-none focus:border-[#1677B8]"
            />
          </div>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value as 'all' | GameMode)}
            className="px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-xs sm:text-sm font-bold text-[#24394D]"
          >
            <option value="all">Semua Mode (Solo, Duo &amp; Grup)</option>
            <option value="solo">Mode Solo</option>
            <option value="duel">Mode Duo Battle</option>
            <option value="squad">Mode Group / Squad</option>
          </select>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-xs sm:text-sm font-bold text-[#24394D]"
          >
            <option value="all">Semua Kelas (5A &amp; 5B)</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Daftar Laporan Hasil Kuis */}
        {filteredReports.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#F4F7FA] border border-[#24394D]/10 text-center space-y-3">
            <Trophy className="w-10 h-10 text-[#F4C85A] mx-auto" />
            <p className="font-display text-base font-extrabold text-[#24394D]">
              Belum Ada Hasil Kuis Tercatat
            </p>
            <p className="text-xs text-[#24394D]/70 max-w-md mx-auto">
              Hasil kuis dari mode Solo Adventure, Duo Battle, dan Group / Squad Mission akan otomatis masuk dan terekap di halaman ini.
            </p>
            <Link
              to="/learn/games"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1677B8] text-white font-display font-bold text-xs hover:bg-[#126298]"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Buka Game Center
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredReports.map((report) => {
              const modeLabel =
                report.mode === 'solo'
                  ? 'Solo Adventure'
                  : report.mode === 'duel'
                    ? 'Duo Battle'
                    : 'Group / Squad';
              const modeBadgeClass =
                report.mode === 'solo'
                  ? 'bg-[#E3F4FC] text-[#1677B8]'
                  : report.mode === 'duel'
                    ? 'bg-[#FFF5D6] text-[#9A6700]'
                    : 'bg-[#E7F5E5] text-[#3B7334]';

              return (
                <div
                  key={report.id}
                  className="p-4 sm:p-5 rounded-2xl bg-[#F4F7FA] border border-[#24394D]/10 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-lg font-extrabold ${modeBadgeClass}`}
                      >
                        {modeLabel}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-white border border-[#24394D]/10 font-bold text-[#24394D]">
                        {report.className}
                      </span>
                      <span className="text-[#24394D]/65 font-semibold">
                        {new Date(report.playedAt).toLocaleString('id-ID')}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-[#24394D]/75 font-bold tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#1677B8]" />
                        {formatDurationCompact(report.durationSeconds)}
                      </span>
                      {report.mode !== 'solo' && (
                        <span className="px-2.5 py-0.5 rounded-lg bg-white border border-[#24394D]/10 text-[#3B7334]">
                          {report.isDraw ? 'Hasil: Seri' : `Juara: ${report.winnerName}`}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Participant Score Grid */}
                  <div
                    className={`grid gap-3 ${
                      report.participants.length > 1
                        ? 'grid-cols-1 md:grid-cols-2'
                        : 'grid-cols-1'
                    }`}
                  >
                    {report.participants.map((p, idx) => {
                      const isWinner =
                        report.mode !== 'solo' &&
                        !report.isDraw &&
                        p.name === report.winnerName;
                      return (
                        <div
                          key={`${report.id}-${idx}`}
                          className={`p-3.5 rounded-xl border bg-white flex items-center justify-between gap-3 ${
                            isWinner ? 'border-[#F4C85A] bg-[#FFFDF5]' : 'border-[#24394D]/10'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-display font-extrabold text-sm text-[#24394D] truncate">
                                {p.name}
                              </p>
                              {isWinner && (
                                <span className="text-[11px] font-extrabold text-[#9A6700]">
                                  · Juara
                                </span>
                              )}
                            </div>
                            {p.memberNames && p.memberNames.length > 0 && (
                              <p className="text-[11px] text-[#24394D]/65 truncate">
                                Anggota: {p.memberNames.join(', ')}
                              </p>
                            )}
                            <p className="text-xs text-[#24394D]/70 tabular-nums mt-0.5">
                              Benar {p.correctCount} · Salah {p.wrongCount} · Akurasi{' '}
                              <span className="font-bold text-[#3B7334]">{p.accuracy}%</span>
                            </p>
                          </div>

                          <div className="text-right shrink-0 tabular-nums">
                            <p className="font-display text-xl font-extrabold text-[#1677B8]">
                              {p.score}
                            </p>
                            <p className="text-[10px] font-bold text-[#24394D]/55 uppercase">
                              Poin
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* PELUNCUR SESI PAPAN INTERAKTIF (SMARTBOARD) */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#24394D]/10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#24394D] inline-flex items-center gap-2">
              <Monitor className="w-5 h-5 text-[#1677B8]" />
              Sesi Papan Interaktif Smartboard ({sessions.length})
            </h2>
            <p className="text-xs text-[#24394D]/70">
              Jalankan mode kelas langsung di layar Smartboard atau buat kode sesi kelas baru.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowLauncher((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-xs font-bold text-[#24394D] hover:bg-[#E3F4FC] cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#1677B8]" />
            {showLauncher ? 'Tutup Form Sesi' : 'Buat Sesi Smartboard'}
          </button>
        </div>

        {showLauncher && (
          <form
            onSubmit={handleCreateSession}
            className="p-4 rounded-xl bg-[#F4F7FA] border border-[#24394D]/10 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Judul Sesi"
                className="px-3.5 py-2.5 rounded-xl bg-white border border-[#24394D]/20 text-sm font-semibold"
              />
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-white border border-[#24394D]/20 text-sm font-semibold"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as GameMode)}
                className="px-3.5 py-2.5 rounded-xl bg-white border border-[#24394D]/20 text-sm font-semibold"
              >
                <option value="solo">Solo Mode</option>
                <option value="duel">Duel Mode (2 Pemain)</option>
                <option value="squad">Squad Mode (Kelompok)</option>
              </select>
              <select
                value={activityType}
                onChange={(e) =>
                  setActivityType(e.target.value as ClassroomSession['activityType'])
                }
                className="px-3.5 py-2.5 rounded-xl bg-white border border-[#24394D]/20 text-sm font-semibold"
              >
                <option value="arrange">Arrange the Water Cycle</option>
                <option value="match">Match the Process</option>
                <option value="build">Build the Water Cycle</option>
                <option value="save-aqua">Save the Water Drop</option>
                <option value="simulator">Simulasi Siklus Air 3D</option>
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1677B8] text-white font-display font-bold text-sm hover:bg-[#126298] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Simpan Sesi Smartboard
            </button>
          </form>
        )}

        <div className="space-y-2.5">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="p-4 rounded-xl bg-[#F4F7FA] border border-[#24394D]/10 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#1677B8]">
                  <span className="font-mono">Kode: {s.sessionCode}</span>
                  <span>·</span>
                  <span>Mode {s.mode.toUpperCase()}</span>
                </div>
                <h3 className="font-display text-base font-extrabold text-[#24394D] mt-0.5">
                  {s.title}
                </h3>
              </div>

              <Link
                to={`/classroom/${s.sessionCode}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F4C85A] text-[#24394D] font-display font-extrabold text-xs hover:bg-[#e5b848]"
              >
                <Monitor className="w-4 h-4" />
                <span>Jalankan Classroom Mode</span>
                <Play className="w-3.5 h-3.5 fill-current" />
              </Link>
            </div>
          ))}
        </div>
      </div>
    </TeacherLayout>
  );
}
