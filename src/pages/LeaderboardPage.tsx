import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Trophy,
  Medal,
  Search,
  Swords,
  Users,
  User,
  GraduationCap,
  Clock,
  CheckCircle2,
  Trash2,
  Play,
  AlertTriangle,
  Wifi,
  WifiOff,
  Loader2,
  RefreshCw,
  Award,
  HardDrive,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import {
  FirebaseRealtimeStatus,
  GameMode,
  GameSessionRecord,
  LeaderboardEntry,
} from '../types';
import { formatDurationCompact, sortLeaderboardEntries } from '../engine/questionEngine';
import { AvatarBadge } from '../components/adventure/AvatarBadge';
import { ScenicGameBackdrop } from '../components/adventure/ScenicGameBackdrop';
import { audioService } from '../services/audioService';
import { saveGameResultToRealtimeDatabase } from '../services/firebase';

type LeaderboardTab = 'solo' | 'duel' | 'squad' | 'classroom';
type TimeFilter = 'all' | 'today' | 'week';

const STATUS_BADGE_STYLES: Record<
  FirebaseRealtimeStatus,
  { label: string; desc: string; className: string }
> = {
  ONLINE: {
    label: 'ONLINE',
    desc: 'Realtime Database Terhubung',
    className: 'bg-emerald-500/25 border-emerald-300/70 text-white',
  },
  CONNECTING: {
    label: 'CONNECTING',
    desc: 'Menghubungkan ke Realtime Database...',
    className: 'bg-amber-400/20 border-amber-200/60 text-white',
  },
  OFFLINE: {
    label: 'OFFLINE',
    desc: 'Tidak Ada Koneksi Internet',
    className: 'bg-slate-900/40 border-white/30 text-white/90',
  },
  ERROR: {
    label: 'ERROR',
    desc: 'Periksa Rules / Anonymous Auth Firebase',
    className: 'bg-red-500/35 border-red-300/75 text-white',
  },
};

export function LeaderboardPage() {
  const {
    leaderboardEntries,
    firebaseLeaderboardEntries,
    firebaseGameSessions,
    firebaseLeaderboardStatus,
    firebaseStatusDetail,
    currentPlayerUid,
    gameSessions,
    classes,
    markSessionSyncedToRealtimeDb,
    setFirebaseStatus,
    clearDemoLeaderboard,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<LeaderboardTab>('solo');
  const [modeFilter, setModeFilter] = useState<'all' | GameMode>('all');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [confirmClear, setConfirmClear] = useState(false);
  const [syncingLocal, setSyncingLocal] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Strictly Online Entries from Firebase Realtime Database
  const onlineEntries = useMemo(() => {
    const map = new Map<string, LeaderboardEntry>();
    firebaseLeaderboardEntries.forEach((entry) => {
      const key = `${entry.playerUid || 'anon'}::${entry.sessionId}::${entry.id}`;
      map.set(key, entry);
    });
    return Array.from(map.values());
  }, [firebaseLeaderboardEntries]);

  // Strictly Online Completed Game Sessions from Firebase Realtime Database
  const onlineSessions = useMemo(() => {
    const entryLookup = new Map<string, LeaderboardEntry>();
    onlineEntries.forEach((e) => {
      entryLookup.set(
        `${e.playerUid || ''}::${e.sessionId}::${e.participantName.toLowerCase()}`,
        e,
      );
    });

    const localById = new Map<string, GameSessionRecord>();
    gameSessions.forEach((s) => localById.set(s.sessionId, s));

    return firebaseGameSessions
      .map((remoteSess) => {
        const localMatch = localById.get(remoteSess.sessionId);
        const enrichedParticipants = remoteSess.participants.map((p) => {
          const matched = entryLookup.get(
            `${remoteSess.playerUid || ''}::${remoteSess.sessionId}::${(p.teamName || p.name).toLowerCase()}`,
          );
          if (!matched) return p;
          return {
            ...p,
            avatar: matched.avatar,
            accuracy: matched.accuracy,
            correctCount: matched.correctCount,
            wrongCount: matched.wrongCount,
          };
        });
        return {
          ...remoteSess,
          answers: localMatch?.answers || remoteSess.answers,
          participants: enrichedParticipants,
        };
      })
      .sort(
        (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
      );
  }, [firebaseGameSessions, onlineEntries, gameSessions]);

  // Local-only completed sessions that have NOT been confirmed synced to RTDB yet
  const unsyncedLocalSessions = useMemo(
    () => gameSessions.filter((s) => s.status === 'completed' && !s.syncedToRealtimeDb),
    [gameSessions],
  );

  const handleSyncLocalToRealtimeDb = async () => {
    if (unsyncedLocalSessions.length === 0) return;
    audioService.playClick();
    setSyncingLocal(true);
    setSyncNotice(null);
    let successCount = 0;
    let lastError: string | null = null;

    for (const sess of unsyncedLocalSessions) {
      const cls = classes.find((c) => c.id === sess.settings.classId);
      const res = await saveGameResultToRealtimeDatabase(sess, cls?.name);
      if (res.synced) {
        markSessionSyncedToRealtimeDb(sess.sessionId, res.uid);
        successCount += 1;
      } else {
        lastError = res.errorMessage || null;
        if (res.reason === 'permission-denied' || res.reason === 'auth-error') {
          setFirebaseStatus('ERROR', res.errorMessage || null);
          break;
        }
      }
    }

    if (successCount > 0) {
      setFirebaseStatus('ONLINE', null);
    }

    setSyncingLocal(false);
    setSyncNotice(
      successCount > 0
        ? `${successCount} hasil permainan berhasil dikirim ke Firebase Realtime Database (/leaderboard/${currentPlayerUid || 'uid'}).`
        : lastError ||
            'Gagal mengirim ke Firebase Realtime Database. Pastikan koneksi internet aktif dan Rules/Anonymous Auth sudah siap.',
    );
  };

  const filteredEntries = useMemo(() => {
    const now = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;
    const sevenDaysMs = 7 * oneDayMs;
    const q = searchQuery.trim().toLowerCase();

    return sortLeaderboardEntries(
      onlineEntries.filter((entry) => {
        if (modeFilter !== 'all' && entry.mode !== modeFilter) return false;
        if (selectedClassId !== 'all' && entry.classId !== selectedClassId) return false;

        const playedMs = new Date(entry.playedAt).getTime();
        if (timeFilter === 'today') {
          const todayStr = new Date().toDateString();
          if (new Date(entry.playedAt).toDateString() !== todayStr) return false;
        } else if (timeFilter === 'week') {
          if (now - playedMs > sevenDaysMs) return false;
        }

        if (q) {
          const hay = `${entry.participantName} ${entry.teamName || ''} ${entry.opponentName || ''} ${entry.className || ''} ${(entry.completedStages || []).join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      }),
    );
  }, [onlineEntries, modeFilter, selectedClassId, timeFilter, searchQuery]);

  const soloEntries = useMemo(
    () => filteredEntries.filter((e) => e.mode === 'solo'),
    [filteredEntries],
  );
  const squadEntries = useMemo(
    () => filteredEntries.filter((e) => e.mode === 'squad'),
    [filteredEntries],
  );

  // Current Logged-In Player's Online Rank (across active mode or overall)
  const currentPlayerRankInfo = useMemo(() => {
    if (!currentPlayerUid) return null;
    const targetList =
      activeTab === 'solo'
        ? sortLeaderboardEntries(onlineEntries.filter((e) => e.mode === 'solo'))
        : activeTab === 'squad'
          ? sortLeaderboardEntries(onlineEntries.filter((e) => e.mode === 'squad'))
          : sortLeaderboardEntries(onlineEntries);

    const bestIdx = targetList.findIndex((e) => e.playerUid === currentPlayerUid);
    if (bestIdx === -1) {
      return {
        rank: null,
        total: targetList.length,
        entry: null,
        scopeLabel:
          activeTab === 'solo' ? 'Solo' : activeTab === 'squad' ? 'Squad' : 'Semua Mode',
      };
    }
    return {
      rank: bestIdx + 1,
      total: targetList.length,
      entry: targetList[bestIdx],
      scopeLabel:
        activeTab === 'solo' ? 'Solo' : activeTab === 'squad' ? 'Squad' : 'Semua Mode',
    };
  }, [currentPlayerUid, onlineEntries, activeTab]);

  // Completed Online Duel Sessions
  const duelSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return onlineSessions.filter((s) => {
      if (s.status !== 'completed' || s.mode !== 'duel') return false;
      if (selectedClassId !== 'all' && s.settings.classId !== selectedClassId) return false;
      if (q) {
        const names = s.participants.map((p) => p.name.toLowerCase()).join(' ');
        if (!names.includes(q)) return false;
      }
      return true;
    });
  }, [onlineSessions, searchQuery, selectedClassId]);

  // Classroom Championship Analytics from Online Sessions & Entries
  const classroomAnalytics = useMemo(() => {
    const relevantSessions = onlineSessions.filter(
      (s) =>
        s.status === 'completed' &&
        (selectedClassId === 'all' || s.settings.classId === selectedClassId),
    );
    const relevantEntries = filteredEntries;

    const topScorer = relevantEntries[0] || null;
    const bestSquad =
      sortLeaderboardEntries(relevantEntries.filter((e) => e.mode === 'squad'))[0] || null;
    const highestAccuracy =
      [...relevantEntries].sort(
        (a, b) => b.accuracy - a.accuracy || b.score - a.score || a.durationSeconds - b.durationSeconds,
      )[0] || null;

    const topicMissCount: Record<string, { wrong: number; total: number }> = {};
    relevantSessions.forEach((sess) => {
      sess.answers.forEach((ans) => {
        if (!topicMissCount[ans.category]) {
          topicMissCount[ans.category] = { wrong: 0, total: 0 };
        }
        topicMissCount[ans.category].total += 1;
        if (!ans.isCorrect) topicMissCount[ans.category].wrong += 1;
      });
    });
    const mostMissedTopic = Object.entries(topicMissCount)
      .filter(([, st]) => st.wrong > 0)
      .sort((a, b) => b[1].wrong / b[1].total - a[1].wrong / a[1].total)[0];

    return {
      totalSessions: relevantSessions.length,
      topScorer,
      bestSquad,
      highestAccuracy,
      mostMissedTopic: mostMissedTopic
        ? `${mostMissedTopic[0]} (${mostMissedTopic[1].wrong} salah dari ${mostMissedTopic[1].total})`
        : 'Belum ada kesalahan tercatat',
    };
  }, [onlineSessions, filteredEntries, selectedClassId]);

  const handleTabChange = (tab: LeaderboardTab) => {
    audioService.playClick();
    setActiveTab(tab);
    if (tab === 'solo') setModeFilter('solo');
    else if (tab === 'duel') setModeFilter('duel');
    else if (tab === 'squad') setModeFilter('squad');
    else setModeFilter('all');
  };

  const statusMeta = STATUS_BADGE_STYLES[firebaseLeaderboardStatus];

  return (
    <ScenicGameBackdrop preset="leaderboard" tone="emerald" className="py-8 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* HEADER */}
        <div className="bg-[#09323E]/65 backdrop-blur-md border border-white/25 rounded-3xl p-6 sm:p-8 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-2xl">
          <div className="space-y-2">
            <p className="inline-flex items-center gap-2 text-xs font-extrabold tracking-widest uppercase text-[#F4C85A]">
              <Trophy className="w-4 h-4" />
              <span>Online Leaderboard · Firebase Realtime Database</span>
            </p>
            <h1 className="font-hero text-3xl sm:text-5xl font-bold tracking-wide">
              WATER CYCLE LEADERBOARD
            </h1>
            <p className="text-xs sm:text-sm text-white/90 max-w-2xl leading-relaxed">
              Peringkat langsung lintas perangkat untuk mode Solo, Duel, dan Squad (Urutan: Skor Tertinggi → Waktu Tercepat → Akurasi).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* 4-STATE CONNECTION STATUS INDICATOR */}
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-extrabold ${statusMeta.className}`}
            >
              {firebaseLeaderboardStatus === 'ONLINE' && (
                <Wifi className="w-4 h-4 text-emerald-200" />
              )}
              {firebaseLeaderboardStatus === 'CONNECTING' && (
                <Loader2 className="w-4 h-4 animate-spin text-amber-200" />
              )}
              {firebaseLeaderboardStatus === 'OFFLINE' && (
                <WifiOff className="w-4 h-4 text-white/80" />
              )}
              {firebaseLeaderboardStatus === 'ERROR' && (
                <AlertTriangle className="w-4 h-4 text-red-200" />
              )}
              <span>
                {statusMeta.label} · {statusMeta.desc}
              </span>
            </div>

            {unsyncedLocalSessions.length > 0 && (
              <button
                type="button"
                disabled={syncingLocal}
                onClick={handleSyncLocalToRealtimeDb}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#1677B8] font-display font-extrabold text-xs sm:text-sm hover:bg-[#E8F6FE] cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${syncingLocal ? 'animate-spin' : ''}`} />
                <span>
                  {syncingLocal
                    ? 'Mengirim...'
                    : `Kirim Skor Lokal (${unsyncedLocalSessions.length})`}
                </span>
              </button>
            )}

            <Link
              to="/learn/games"
              onClick={() => audioService.playClick()}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#F4C85A] text-[#24394D] font-display font-extrabold text-sm hover:bg-[#e5b848]"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Main Lagi</span>
            </Link>
          </div>
        </div>

        {/* STATUS ERROR / OFFLINE DETAIL BANNER */}
        {(firebaseLeaderboardStatus === 'ERROR' || firebaseLeaderboardStatus === 'OFFLINE') &&
          firebaseStatusDetail && (
            <div
              className={`rounded-2xl px-4 py-3.5 border backdrop-blur-md shadow-lg text-xs sm:text-sm font-bold flex items-start gap-2.5 ${
                firebaseLeaderboardStatus === 'ERROR'
                  ? 'bg-red-50/95 border-red-200 text-red-800'
                  : 'bg-amber-50/95 border-amber-200 text-amber-900'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{firebaseStatusDetail}</span>
            </div>
          )}

        {syncNotice && (
          <div className="bg-white/95 backdrop-blur-md rounded-2xl px-4 py-3.5 border border-[#70C8E8] shadow-lg text-xs sm:text-sm font-bold text-[#1677B8]">
            {syncNotice}
          </div>
        )}

        {/* CURRENT PLAYER RANK BANNER */}
        <div className="bg-white/95 backdrop-blur-md rounded-3xl p-5 border border-white/80 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#E3F4FC] text-[#1677B8] flex items-center justify-center shrink-0">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#1677B8]">
                Peringkat Anda Saat Ini ({currentPlayerRankInfo?.scopeLabel || 'Online'})
                {currentPlayerUid && (
                  <span className="ml-2 font-mono font-semibold text-slate-500 normal-case">
                    · UID: {currentPlayerUid.slice(0, 8)}...
                  </span>
                )}
              </p>
              {currentPlayerRankInfo?.entry ? (
                <p className="font-display text-lg sm:text-xl font-extrabold text-[#1D2F40]">
                  Peringkat #{currentPlayerRankInfo.rank} dari {currentPlayerRankInfo.total} peserta ·{' '}
                  <span className="text-[#1677B8]">{currentPlayerRankInfo.entry.participantName}</span>
                </p>
              ) : (
                <p className="text-xs sm:text-sm font-bold text-slate-600 mt-0.5">
                  Belum ada skor online dari perangkat/akun ini pada kategori {currentPlayerRankInfo?.scopeLabel || 'ini'}.
                </p>
              )}
            </div>
          </div>

          {currentPlayerRankInfo?.entry && (
            <div className="flex items-center gap-4 text-xs sm:text-sm tabular-nums bg-slate-50/90 px-4 py-2.5 rounded-2xl border border-slate-200/80">
              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase">Skor Terbaik</p>
                <p className="font-display font-extrabold text-base text-[#1677B8]">
                  {currentPlayerRankInfo.entry.score} Poin
                </p>
              </div>
              <div className="w-px h-7 bg-slate-200" />
              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase">Waktu</p>
                <p className="font-display font-extrabold text-sm text-[#1D2F40]">
                  {formatDurationCompact(currentPlayerRankInfo.entry.durationSeconds)}
                </p>
              </div>
              <div className="w-px h-7 bg-slate-200" />
              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase">Akurasi</p>
                <p className="font-display font-extrabold text-sm text-[#3B8249]">
                  {currentPlayerRankInfo.entry.accuracy}%
                </p>
              </div>
            </div>
          )}
        </div>

        {/* SEPARATE UNSYNCED LOCAL CACHE NOTICE (HONEST ONLINE VS LOCAL) */}
        {unsyncedLocalSessions.length > 0 && (
          <div className="bg-[#FFF9E6]/95 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-[#F4C85A] shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <HardDrive className="w-5 h-5 text-[#9A6700] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1D2F40]">
                  Catatan Lokal Perangkat (Belum Tersinkron Online)
                </h2>
                <p className="text-xs text-slate-700 mt-0.5">
                  Terdapat {unsyncedLocalSessions.length} hasil permainan yang baru tersimpan di perangkat ini dan belum masuk Leaderboard Online. Klik kirim ulang atau tunggu koneksi ONLINE.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={syncingLocal}
              onClick={handleSyncLocalToRealtimeDb}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#9A6700] text-white font-display font-extrabold text-xs hover:bg-[#7D5300] cursor-pointer disabled:opacity-60 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingLocal ? 'animate-spin' : ''}`} />
              <span>{syncingLocal ? 'Mengirim...' : 'Kirim Sekarang'}</span>
            </button>
          </div>
        )}

        {/* TABS & FILTER BAR */}
        <div className="bg-white/95 backdrop-blur-md rounded-3xl p-4 sm:p-5 border border-white/80 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'solo', label: 'Solo Ranking', icon: User },
                  { id: 'duel', label: 'Duo Matches', icon: Swords },
                  { id: 'squad', label: 'Group / Squad Ranking', icon: Users },
                  { id: 'classroom', label: 'Classroom Championship', icon: GraduationCap },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleTabChange(t.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-display font-extrabold transition-colors cursor-pointer min-h-[44px] ${
                      active
                        ? 'bg-[#1677B8] text-white'
                        : 'bg-[#F4F7FA] text-[#24394D] hover:bg-[#E3F4FC]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {(leaderboardEntries.length > 0 || gameSessions.length > 0) && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Bersihkan Cache Lokal</span>
              </button>
            )}
          </div>

          {/* Search & Period Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#24394D]/10">
            <div className="relative">
              <Search className="w-4 h-4 text-[#24394D]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama siswa, tim, atau materi..."
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-xs sm:text-sm font-semibold focus:outline-none focus:border-[#1677B8]"
              />
            </div>

            <select
              value={timeFilter}
              onChange={(e) => setTimeFilter(e.target.value as TimeFilter)}
              className="px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-xs sm:text-sm font-bold text-[#24394D]"
            >
              <option value="all">Semua Waktu</option>
              <option value="today">Hari Ini</option>
              <option value="week">Minggu Ini (7 Hari)</option>
            </select>

            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value as 'all' | GameMode)}
              className="px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-xs sm:text-sm font-bold text-[#24394D]"
            >
              <option value="all">Semua Mode</option>
              <option value="solo">Solo Adventure</option>
              <option value="duel">Duo Battle</option>
              <option value="squad">Group / Squad Mission</option>
            </select>

            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-xs sm:text-sm font-bold text-[#24394D]"
            >
              <option value="all">Semua Kelas</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* EMPTY STATE */}
        {onlineEntries.length === 0 ? (
          <div className="bg-white/95 backdrop-blur-md rounded-3xl p-10 border border-white/80 shadow-xl text-center space-y-4">
            <Trophy className="w-12 h-12 text-[#F4C85A] mx-auto" />
            <h2 className="font-display text-2xl font-extrabold text-[#1D2F40]">
              {firebaseLeaderboardStatus === 'CONNECTING'
                ? 'Memuat Leaderboard Online...'
                : 'Belum Ada Juara di Leaderboard Online'}
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Selesaikan satu sesi permainan di mode Solo Adventure, Duo Battle, atau Squad Mission untuk mencatat skor resmi secara real-time di Firebase Realtime Database!
            </p>
            <Link
              to="/learn/games"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#1677B8] text-white font-display font-bold text-sm hover:bg-[#126298]"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Buka Game Center</span>
            </Link>
          </div>
        ) : (
          <>
            {/* ================= TAB: SOLO & SQUAD PODIUM + TABLE ================= */}
            {(activeTab === 'solo' || activeTab === 'squad') && (
              <div className="space-y-6">
                {(() => {
                  const list = activeTab === 'solo' ? soloEntries : squadEntries;
                  if (list.length === 0) {
                    return (
                      <div className="bg-white/95 backdrop-blur-md rounded-3xl p-8 text-center text-sm font-semibold text-slate-600 border border-white/80 shadow-xl">
                        Belum ada data online {activeTab === 'solo' ? 'Solo Adventure' : 'Squad Mission'} sesuai filter saat ini.
                      </div>
                    );
                  }
                  const top3 = list.slice(0, 3);
                  const podiumColors = [
                    'bg-gradient-to-b from-[#FFF4CC]/95 to-white/95 border-[#F4C85A]',
                    'bg-gradient-to-b from-[#EFF4F8]/95 to-white/95 border-[#94A3B8]',
                    'bg-gradient-to-b from-[#FDECE2]/95 to-white/95 border-[#D9824C]',
                  ];
                  const rankLabels = ['JUARA 1 · EMAS', 'JUARA 2 · PERAK', 'JUARA 3 · PERUNGGU'];

                  return (
                    <>
                      {/* TOP 3 PODIUM */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                        {top3.map((entry, idx) => {
                          const isMe = Boolean(currentPlayerUid && entry.playerUid === currentPlayerUid);
                          return (
                            <div
                              key={`${entry.playerUid || 'u'}-${entry.sessionId}-${entry.id}`}
                              className={`rounded-3xl p-5 border-2 backdrop-blur-md shadow-xl flex items-center gap-4 ${podiumColors[idx]}`}
                            >
                              <AvatarBadge avatar={entry.avatar} size="lg" />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#1677B8]">
                                    <Medal className="w-3.5 h-3.5 text-[#D98A00]" />
                                    {rankLabels[idx]}
                                  </span>
                                  {isMe && (
                                    <span className="text-[11px] font-extrabold text-[#1677B8]">
                                      · Anda
                                    </span>
                                  )}
                                </div>
                                <h3 className="font-display text-lg font-extrabold text-[#1D2F40] truncate">
                                  {entry.participantName}
                                </h3>
                                <p className="font-display text-2xl font-extrabold text-[#1677B8] tabular-nums">
                                  {entry.score} Poin
                                </p>
                                <p className="text-xs font-semibold text-slate-600 tabular-nums">
                                  {formatDurationCompact(entry.durationSeconds)} · Akurasi {entry.accuracy}%
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* FULL RANKED TABLE */}
                      <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-white/80 shadow-xl overflow-hidden">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm">
                            <thead className="bg-[#F4F7FA] text-xs font-extrabold text-[#24394D]/75 border-b border-[#24394D]/10">
                              <tr>
                                <th className="px-4 py-3">Peringkat</th>
                                <th className="px-4 py-3">{activeTab === 'solo' ? 'Nama Siswa' : 'Nama Tim'}</th>
                                <th className="px-4 py-3">Skor</th>
                                <th className="px-4 py-3">Waktu</th>
                                <th className="px-4 py-3">Akurasi</th>
                                <th className="px-4 py-3">Benar/Salah</th>
                                <th className="px-4 py-3">Tanggal</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#24394D]/10">
                              {list.map((entry, idx) => {
                                const isMe = Boolean(
                                  currentPlayerUid && entry.playerUid === currentPlayerUid,
                                );
                                return (
                                  <tr
                                    key={`${entry.playerUid || 'u'}-${entry.sessionId}-${entry.id}`}
                                    className={
                                      isMe
                                        ? 'bg-[#E3F4FC]/55 hover:bg-[#E3F4FC]/80'
                                        : 'hover:bg-[#F7FBFF]'
                                    }
                                  >
                                    <td className="px-4 py-3 font-display font-extrabold text-[#1677B8]">
                                      #{idx + 1}
                                    </td>
                                    <td className="px-4 py-3">
                                      <div className="flex items-center gap-2.5">
                                        <AvatarBadge avatar={entry.avatar} size="sm" />
                                        <div>
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            <p className="font-bold text-[#24394D]">
                                              {entry.participantName}
                                            </p>
                                            {isMe && (
                                              <span className="px-1.5 py-0.5 rounded bg-[#1677B8] text-white text-[10px] font-extrabold">
                                                Anda
                                              </span>
                                            )}
                                          </div>
                                          {entry.completedStages && entry.completedStages.length > 0 && (
                                            <p className="text-[11px] text-[#24394D]/60">
                                              Tahapan: {entry.completedStages.slice(0, 3).join(', ')}
                                            </p>
                                          )}
                                          {entry.className && (
                                            <p className="text-[11px] text-[#1677B8] font-semibold">
                                              {entry.className}
                                            </p>
                                          )}
                                        </div>
                                      </div>
                                    </td>
                                    <td className="px-4 py-3 font-display font-extrabold text-[#24394D] tabular-nums">
                                      {entry.score}
                                    </td>
                                    <td className="px-4 py-3 text-xs font-bold text-[#24394D]/80 tabular-nums">
                                      {formatDurationCompact(entry.durationSeconds)}
                                    </td>
                                    <td className="px-4 py-3 font-bold text-[#4F8A47] tabular-nums">
                                      {entry.accuracy}%
                                    </td>
                                    <td className="px-4 py-3 text-xs font-semibold tabular-nums">
                                      {entry.correctCount} / {entry.wrongCount}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-[#24394D]/65">
                                      {new Date(entry.playedAt).toLocaleDateString('id-ID')}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            {/* ================= TAB: DUO MATCHES ================= */}
            {activeTab === 'duel' && (
              <div className="space-y-4">
                {duelSessions.length === 0 ? (
                  <div className="bg-white/95 backdrop-blur-md rounded-3xl p-8 text-center text-sm font-semibold text-slate-600 border border-white/80 shadow-xl">
                    Belum ada riwayat pertandingan Duo Battle online yang tuntas.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                    {duelSessions.map((sess) => {
                      const [p1, p2] = sess.participants;
                      if (!p1 || !p2) return null;
                      const isMe = Boolean(currentPlayerUid && sess.playerUid === currentPlayerUid);
                      return (
                        <div
                          key={`${sess.playerUid || 'u'}-${sess.sessionId}`}
                          className={`bg-white/95 backdrop-blur-md rounded-3xl p-5 border shadow-xl space-y-3 ${
                            isMe ? 'border-[#1677B8] ring-2 ring-[#70C8E8]/50' : 'border-white/80'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs font-bold text-[#24394D]/65">
                            <span className="inline-flex items-center gap-1.5">
                              {new Date(sess.completedAt).toLocaleString('id-ID')}
                              {isMe && (
                                <span className="px-1.5 py-0.5 rounded bg-[#1677B8] text-white text-[10px]">
                                  Perangkat Ini
                                </span>
                              )}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              {formatDurationCompact(sess.durationSeconds)}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 items-center gap-2 text-center">
                            <div
                              className={`p-3 rounded-xl border ${
                                !sess.isDraw && p1.score > p2.score
                                  ? 'bg-[#FFF9E6] border-[#F4C85A]'
                                  : 'bg-[#F4F7FA] border-transparent'
                              }`}
                            >
                              <div className="flex justify-center mb-1">
                                <AvatarBadge avatar={p1.avatar} size="sm" />
                              </div>
                              <p className="font-display font-extrabold text-sm text-[#24394D] truncate">
                                {p1.name}
                              </p>
                              <p className="font-display text-xl font-extrabold text-[#1677B8] tabular-nums">
                                {p1.score}
                              </p>
                              <p className="text-[11px] font-semibold text-[#24394D]/65">
                                {p1.accuracy}% akurasi
                              </p>
                            </div>

                            <div className="space-y-1">
                              <span className="font-display font-extrabold text-xs text-[#24394D]/50">
                                VS
                              </span>
                              <div
                                className={`px-2 py-1 rounded-lg text-[11px] font-extrabold ${
                                  sess.isDraw
                                    ? 'bg-[#E3F4FC] text-[#1677B8]'
                                    : 'bg-[#E7F5E5] text-[#3B7334]'
                                }`}
                              >
                                {sess.isDraw ? 'SERI' : `Juara: ${sess.winnerName}`}
                              </div>
                            </div>

                            <div
                              className={`p-3 rounded-xl border ${
                                !sess.isDraw && p2.score > p1.score
                                  ? 'bg-[#FFF9E6] border-[#F4C85A]'
                                  : 'bg-[#F4F7FA] border-transparent'
                              }`}
                            >
                              <div className="flex justify-center mb-1">
                                <AvatarBadge avatar={p2.avatar} size="sm" />
                              </div>
                              <p className="font-display font-extrabold text-sm text-[#24394D] truncate">
                                {p2.name}
                              </p>
                              <p className="font-display text-xl font-extrabold text-[#9A6700] tabular-nums">
                                {p2.score}
                              </p>
                              <p className="text-[11px] font-semibold text-[#24394D]/65">
                                {p2.accuracy}% akurasi
                              </p>
                            </div>
                          </div>

                          {sess.completedStages && sess.completedStages.length > 0 && (
                            <p className="text-[11px] text-[#24394D]/65 font-semibold pt-1 border-t border-[#24394D]/10">
                              Tahapan selesai: {sess.completedStages.join(', ')}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ================= TAB: CLASSROOM CHAMPIONSHIP ================= */}
            {activeTab === 'classroom' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
                  <div className="bg-white/95 backdrop-blur-md rounded-2xl p-5 border border-white/80 shadow-xl space-y-1.5">
                    <p className="text-xs font-bold text-[#1677B8]">Skor Tertinggi Online</p>
                    <p className="font-display text-xl font-extrabold text-[#1D2F40]">
                      {classroomAnalytics.topScorer?.participantName || '-'}
                    </p>
                    <p className="text-sm font-bold text-[#3B8249] tabular-nums">
                      {classroomAnalytics.topScorer
                        ? `${classroomAnalytics.topScorer.score} Poin (${classroomAnalytics.topScorer.mode.toUpperCase()})`
                        : 'Belum ada data'}
                    </p>
                  </div>

                  <div className="bg-white/95 backdrop-blur-md rounded-2xl p-5 border border-white/80 shadow-xl space-y-1.5">
                    <p className="text-xs font-bold text-[#3B8249]">Tim Squad Terbaik</p>
                    <p className="font-display text-xl font-extrabold text-[#1D2F40]">
                      {classroomAnalytics.bestSquad?.participantName || '-'}
                    </p>
                    <p className="text-sm font-bold text-[#1677B8] tabular-nums">
                      {classroomAnalytics.bestSquad
                        ? `${classroomAnalytics.bestSquad.score} Poin`
                        : 'Belum ada sesi Squad'}
                    </p>
                  </div>

                  <div className="bg-white/95 backdrop-blur-md rounded-2xl p-5 border border-white/80 shadow-xl space-y-1.5">
                    <p className="text-xs font-bold text-[#9A6700]">Akurasi Tertinggi</p>
                    <p className="font-display text-xl font-extrabold text-[#1D2F40]">
                      {classroomAnalytics.highestAccuracy?.participantName || '-'}
                    </p>
                    <p className="text-sm font-bold text-[#3B8249] tabular-nums">
                      {classroomAnalytics.highestAccuracy
                        ? `${classroomAnalytics.highestAccuracy.accuracy}% tepat`
                        : '-'}
                    </p>
                  </div>

                  <div className="bg-white/95 backdrop-blur-md rounded-2xl p-5 border border-white/80 shadow-xl space-y-1.5">
                    <p className="text-xs font-bold text-[#B42318]">Topik Perlu Diulang</p>
                    <p className="font-display text-sm font-extrabold text-[#1D2F40] leading-snug">
                      {classroomAnalytics.mostMissedTopic}
                    </p>
                    <p className="text-xs text-slate-500">
                      Total sesi online tuntas: {classroomAnalytics.totalSessions}
                    </p>
                  </div>
                </div>

                {/* All Mixed Online Leaderboard Entries */}
                <div className="bg-white/95 backdrop-blur-md rounded-3xl p-5 sm:p-6 border border-white/80 shadow-xl space-y-3">
                  <h3 className="font-display text-lg font-extrabold text-[#24394D] inline-flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-[#4F8A47]" />
                    Gabungan Juara Semua Mode (Online)
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filteredEntries.slice(0, 12).map((entry, idx) => {
                      const isMe = Boolean(
                        currentPlayerUid && entry.playerUid === currentPlayerUid,
                      );
                      return (
                        <div
                          key={`${entry.playerUid || 'u'}-${entry.sessionId}-${entry.id}`}
                          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                            isMe
                              ? 'bg-[#E3F4FC]/60 border-[#1677B8]/40'
                              : 'bg-[#F4F7FA] border-[#24394D]/10'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="font-display font-extrabold text-sm text-[#1677B8] w-6">
                              #{idx + 1}
                            </span>
                            <AvatarBadge avatar={entry.avatar} size="sm" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="font-bold text-sm text-[#24394D] truncate">
                                  {entry.participantName}
                                </p>
                                {isMe && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#1677B8] text-white text-[10px] font-extrabold">
                                    Anda
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] font-semibold text-[#24394D]/65 uppercase">
                                {entry.mode} · {formatDurationCompact(entry.durationSeconds)} ·{' '}
                                {entry.accuracy}% akurasi
                              </p>
                            </div>
                          </div>
                          <span className="font-display font-extrabold text-base text-[#1677B8] tabular-nums shrink-0">
                            {entry.score}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* CONFIRM CLEAR LOCAL CACHE DIALOG */}
      {confirmClear && (
        <div className="fixed inset-0 z-50 bg-[#24394D]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full space-y-4 border border-[#24394D]/15 shadow-xl">
            <div className="flex items-center gap-2 text-red-700 font-display font-extrabold text-lg">
              <AlertTriangle className="w-5 h-5" />
              <span>Hapus Cache Lokal Perangkat?</span>
            </div>
            <p className="text-xs sm:text-sm text-[#24394D]/75">
              Catatan lokal di browser ini akan dikosongkan. Data yang sudah tersinkron ke Firebase Realtime Database tetap aman di server online.
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="flex-1 py-2.5 rounded-xl bg-[#F4F7FA] text-xs font-extrabold text-[#24394D] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  clearDemoLeaderboard();
                  setConfirmClear(false);
                }}
                className="flex-1 py-2.5 rounded-xl bg-red-600 text-xs font-extrabold text-white cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </ScenicGameBackdrop>
  );
}

