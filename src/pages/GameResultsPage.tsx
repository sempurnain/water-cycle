import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Trophy,
  Star,
  Users,
  RotateCcw,
  Home,
  Award,
  CheckCircle2,
  XCircle,
  BookOpen,
  Clock,
  ChevronDown,
  ChevronUp,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { AvatarBadge, AvatarSvg } from '../components/adventure/AvatarBadge';
import { ScenicGameBackdrop } from '../components/adventure/ScenicGameBackdrop';
import { formatDurationCompact } from '../engine/questionEngine';
import { ARENA_CONFIGS } from '../data/gameQuestionBank';
import { saveGameResultToRealtimeDatabase } from '../services/firebase';

const CONFETTI_PIECES = [
  { left: '8%', color: '#F4C85A', delay: '0s' },
  { left: '16%', color: '#70C8E8', delay: '0.2s' },
  { left: '25%', color: '#83BC7A', delay: '0.1s' },
  { left: '36%', color: '#1677B8', delay: '0.35s' },
  { left: '48%', color: '#F4C85A', delay: '0.15s' },
  { left: '59%', color: '#70C8E8', delay: '0.25s' },
  { left: '70%', color: '#83BC7A', delay: '0.05s' },
  { left: '82%', color: '#F4C85A', delay: '0.3s' },
  { left: '91%', color: '#1677B8', delay: '0.18s' },
];

export function GameResultsPage() {
  const { sessionId } = useParams();
  const {
    gameSessions,
    firebaseGameSessions,
    resultsHistory,
    classes,
    markSessionSyncedToRealtimeDb,
    setFirebaseStatus,
  } = useAppStore();
  const [showReview, setShowReview] = useState(false);
  const [retryingSync, setRetryingSync] = useState(false);
  const [retryFeedback, setRetryFeedback] = useState<string | null>(null);

  const adventureSession = useMemo(
    () =>
      gameSessions.find((s) => s.sessionId === sessionId) ||
      firebaseGameSessions.find((s) => s.sessionId === sessionId),
    [gameSessions, firebaseGameSessions, sessionId],
  );

  const legacyRecord = useMemo(
    () => resultsHistory.find((r) => r.id === sessionId) || (!adventureSession ? resultsHistory[0] : undefined),
    [resultsHistory, sessionId, adventureSession],
  );

  const handleManualRetry = async () => {
    if (!adventureSession || retryingSync) return;
    setRetryingSync(true);
    setRetryFeedback(null);
    const cls = classes.find((c) => c.id === adventureSession.settings.classId);
    const res = await saveGameResultToRealtimeDatabase(adventureSession, cls?.name);
    setRetryingSync(false);
    if (res.synced) {
      markSessionSyncedToRealtimeDb(adventureSession.sessionId, res.uid);
      setRetryFeedback('Berhasil dikirim ke Firebase Realtime Database!');
    } else {
      if (res.reason === 'permission-denied' || res.reason === 'auth-error') {
        setFirebaseStatus('ERROR', res.errorMessage || null);
      }
      setRetryFeedback(
        res.errorMessage || 'Belum berhasil mengirim. Periksa koneksi internet dan coba lagi.',
      );
    }
  };

  const showAdventureView = Boolean(adventureSession && (!legacyRecord || adventureSession.answers.length > 0));

  if (showAdventureView && adventureSession) {
    const arenaMeta = ARENA_CONFIGS.find((a) => a.id === adventureSession.arenaId) || ARENA_CONFIGS[0];
    const lead = adventureSession.participants[0];
    const totalCorrect = adventureSession.participants.reduce((a, b) => a + b.correctCount, 0);
    const totalWrong = adventureSession.participants.reduce((a, b) => a + b.wrongCount, 0);
    const totalAnswered = Math.max(1, totalCorrect + totalWrong);
    const overallAcc = Math.round((totalCorrect / totalAnswered) * 100);

    const aquaFeedback =
      overallAcc >= 85
        ? 'Luar biasa! Kamu dan tim sangat menguasai seluruh tahapan siklus air dengan cepat dan cermat!'
        : overallAcc >= 60
          ? 'Bagus sekali! Terus berlatih agar pemahaman tentang kondensasi, presipitasi, dan transpirasi makin sempurna!'
          : 'Tetap semangat! Ayo baca pembahasan di bawah bersama Aqua supaya sesi berikutnya meraih juara!';

    return (
      <ScenicGameBackdrop imageUrl={arenaMeta.imageUrl} tone="ocean" className="py-8 sm:py-12">
        {/* Lightweight Confetti */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 overflow-hidden" aria-hidden="true">
          {CONFETTI_PIECES.map((c, idx) => (
            <span
              key={idx}
              className="absolute top-2 w-3 h-3 rounded-sm opacity-85 animate-bounce"
              style={{ left: c.left, backgroundColor: c.color, animationDelay: c.delay }}
            />
          ))}
        </div>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6 relative z-10">
          <div className="bg-white/95 backdrop-blur-md rounded-3xl p-6 sm:p-9 border border-white/80 shadow-2xl space-y-6">
            {/* Winner & Mascot Celebration */}
            <div className="text-center space-y-3">
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-[#9A6700]">
                <Sparkles className="w-3.5 h-3.5" />
                Mission Completed! · {arenaMeta.name}
              </p>

              <div className="flex items-center justify-center gap-4 pt-1">
                <Trophy className="w-14 h-14 text-[#F4C85A]" />
                <div className="w-14 h-14 rounded-2xl bg-[#E3F4FC] p-1.5 border border-[#70C85A]">
                  <AvatarSvg avatar="aqua" className="w-full h-full" />
                </div>
              </div>

              {adventureSession.mode === 'solo' && lead && (
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#24394D]">
                  Hebat, {lead.name}!
                </h1>
              )}

              {adventureSession.mode === 'duel' && (
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#24394D]">
                  {adventureSession.isDraw
                    ? 'Pertandingan Berakhir Seri!'
                    : `Juara Duel: ${adventureSession.winnerName}!`}
                </h1>
              )}

              {adventureSession.mode === 'squad' && (
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#24394D]">
                  {adventureSession.isDraw
                    ? 'Kerja Sama Hebat — Kedua Tim Seri!'
                    : `Tim Pemenang: ${adventureSession.winnerName}!`}
                </h1>
              )}

              <p className="text-sm font-medium text-[#24394D]/80 max-w-xl mx-auto bg-[#F4F7FA] px-4 py-3 rounded-2xl border border-[#24394D]/10">
                <strong className="text-[#1677B8]">Aqua:</strong> “{aquaFeedback}”
              </p>
            </div>

            {/* Participants Score Cards */}
            <div
              className={`grid grid-cols-1 ${
                adventureSession.participants.length > 1 ? 'sm:grid-cols-2' : ''
              } gap-4`}
            >
              {adventureSession.participants.map((p) => {
                const isWinner =
                  !adventureSession.isDraw && adventureSession.winnerName === (p.teamName || p.name);
                return (
                  <div
                    key={p.participantId}
                    className={`rounded-2xl p-5 border-2 space-y-3 ${
                      isWinner
                        ? 'bg-[#FFF9E6] border-[#F4C85A]'
                        : 'bg-[#F4F7FA] border-[#24394D]/12'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <AvatarBadge avatar={p.avatar} size="md" />
                        <div>
                          <p className="text-[11px] font-extrabold text-[#1677B8] uppercase">
                            {isWinner ? 'Pemenang' : adventureSession.mode}
                          </p>
                          <h2 className="font-display text-xl font-extrabold text-[#24394D]">
                            {p.teamName || p.name}
                          </h2>
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="font-display text-3xl font-extrabold text-[#1677B8]">
                          {p.score}
                        </p>
                        <p className="text-xs font-bold text-[#4F8A47]">{p.accuracy}% akurat</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs font-semibold text-[#24394D]/75 pt-2 border-t border-[#24394D]/10">
                      <span>Benar: {p.correctCount}</span>
                      <span>· Salah: {p.wrongCount}</span>
                      {p.speedBonus > 0 && <span>· Bonus Cepat: +{p.speedBonus}</span>}
                      {p.specialBonus > 0 && <span>· Bonus Tantangan: +{p.specialBonus}</span>}
                      {p.collaborationBonus > 0 && (
                        <span>· Bonus Kolaborasi: +{p.collaborationBonus}</span>
                      )}
                    </div>

                    {p.members && p.members.length > 0 && (
                      <div className="grid grid-cols-2 gap-1.5 pt-1">
                        {p.members.map((m, idx) => (
                          <div
                            key={`${m.name}-${idx}`}
                            className="bg-white px-2.5 py-1.5 rounded-lg border border-[#24394D]/10 text-[11px] flex items-center justify-between"
                          >
                            <span className="font-bold text-[#24394D] truncate">
                              {m.name} ({m.role})
                            </span>
                            <span className="font-extrabold text-[#1677B8] ml-1">
                              +{m.scoreContributed}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* RESULT SUMMARY */}
            <div className="bg-[#F4F7FA] rounded-2xl p-5 border border-[#24394D]/10 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center tabular-nums">
                <div className="bg-white p-3 rounded-xl border border-[#24394D]/10">
                  <p className="text-[11px] font-bold text-[#24394D]/65">Total Jawaban</p>
                  <p className="font-display text-2xl font-extrabold text-[#24394D]">
                    {adventureSession.answers.length}
                  </p>
                </div>
                <div className="bg-white p-3 rounded-xl border border-[#24394D]/10">
                  <p className="text-[11px] font-bold text-[#24394D]/65">Benar / Salah</p>
                  <p className="font-display text-2xl font-extrabold">
                    <span className="text-[#4F8A47]">{totalCorrect}</span> /{' '}
                    <span className="text-[#B42318]">{totalWrong}</span>
                  </p>
                </div>
                <div className="bg-white p-3 rounded-xl border border-[#24394D]/10">
                  <p className="text-[11px] font-bold text-[#24394D]/65">Akurasi Rata-rata</p>
                  <p className="font-display text-2xl font-extrabold text-[#1677B8]">
                    {overallAcc}%
                  </p>
                </div>
                <div className="bg-white p-3 rounded-xl border border-[#24394D]/10">
                  <p className="text-[11px] font-bold text-[#24394D]/65">Durasi Bermain</p>
                  <p className="font-display text-xl font-extrabold text-[#24394D] inline-flex items-center gap-1 mt-0.5">
                    <Clock className="w-4 h-4 text-[#1677B8]" />
                    {formatDurationCompact(adventureSession.durationSeconds)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-[#E7F5E5] p-3.5 rounded-xl border border-[#83BC7A]/50">
                  <p className="font-extrabold text-[#3B7334] mb-1">Topik Sudah Dikuasai:</p>
                  <p className="font-semibold text-[#24394D]">
                    {adventureSession.masteredTopics.length > 0
                      ? adventureSession.masteredTopics.join(', ')
                      : 'Terus tingkatkan ketepatan di ronde berikutnya!'}
                  </p>
                </div>
                <div className="bg-[#FFF5D6] p-3.5 rounded-xl border border-[#F4C85A]/60">
                  <p className="font-extrabold text-[#9A6700] mb-1">Topik Perlu Dipelajari Ulang:</p>
                  <p className="font-semibold text-[#24394D]">
                    {adventureSession.reviewTopics.length > 0
                      ? adventureSession.reviewTopics.join(', ')
                      : 'Tidak ada — semua topik di atas 70%!'}
                  </p>
                </div>
              </div>
              {adventureSession.completedStages && adventureSession.completedStages.length > 0 && (
                <div className="bg-white p-3.5 rounded-xl border border-[#24394D]/10 text-xs">
                  <span className="font-extrabold text-[#1677B8]">Tahapan yang Diselesaikan: </span>
                  <span className="font-semibold text-[#24394D]">
                    {adventureSession.completedStages.join(' · ')}
                  </span>
                </div>
              )}
            </div>

            {/* Storage transparency */}
            <div className="text-center text-xs font-semibold text-[#24394D]/75 space-y-2">
              {adventureSession.syncedToRealtimeDb || adventureSession.storageMode === 'rtdb' ? (
                <span className="inline-flex items-center gap-1.5 text-[#3B7334] font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  Tersimpan &amp; tersinkron online ke Firebase Realtime Database (Lintas Perangkat).
                </span>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <span>
                    Tersimpan sementara di perangkat ini — menunggu sinkronisasi online ke Firebase Realtime Database.
                  </span>
                  <button
                    type="button"
                    disabled={retryingSync}
                    onClick={handleManualRetry}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E3F4FC] border border-[#70C8E8] text-[#1677B8] font-bold text-xs hover:bg-[#d2ecfa] cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${retryingSync ? 'animate-spin' : ''}`} />
                    <span>{retryingSync ? 'Mengirim...' : 'Kirim ke Leaderboard Online'}</span>
                  </button>
                  {retryFeedback && (
                    <span className="text-[#1677B8] font-bold">{retryFeedback}</span>
                  )}
                </div>
              )}
            </div>

            {/* 4 ACTION BUTTONS */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/leaderboard"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#F4C85A] text-[#24394D] font-display font-extrabold text-sm hover:bg-[#e5b848]"
              >
                <Trophy className="w-4 h-4" />
                <span>LIHAT LEADERBOARD</span>
              </Link>
              <Link
                to="/play/arena"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#1677B8] text-white font-display font-extrabold text-sm hover:bg-[#126298]"
              >
                <RotateCcw className="w-4 h-4" />
                <span>MAIN LAGI</span>
              </Link>
              <Link
                to="/learn/games"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-[#24394D] font-display font-bold text-sm hover:bg-[#E3F4FC]"
              >
                <Home className="w-4 h-4" />
                <span>KEMBALI KE GAME CENTER</span>
              </Link>
              <button
                type="button"
                onClick={() => setShowReview((v) => !v)}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#24394D] text-white font-display font-bold text-sm hover:bg-[#192938] cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>LIHAT PEMBAHASAN</span>
                {showReview ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* EXPANDABLE PEMBAHASAN */}
          {showReview && (
            <div className="bg-white/95 backdrop-blur-md rounded-3xl p-6 sm:p-8 border border-white/80 shadow-2xl space-y-4">
              <h2 className="font-display text-xl font-extrabold text-[#24394D]">
                Pembahasan Soal &amp; Jawaban Sesi Ini ({adventureSession.answers.length} Catatan)
              </h2>
              <div className="space-y-3">
                {adventureSession.answers.map((ans, idx) => (
                  <div
                    key={`${ans.questionId}-${ans.participantId}-${idx}`}
                    className={`p-4 rounded-2xl border ${
                      ans.isCorrect
                        ? 'bg-[#F3FAF2] border-[#83BC7A]/50'
                        : 'bg-[#FFF5F5] border-red-200'
                    } space-y-1.5`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                      <span className="text-[#1677B8]">
                        Ronde {ans.round} · {ans.participantName} · {ans.category}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        {ans.isCorrect ? (
                          <span className="text-[#3B7334] inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Benar (+{ans.pointsEarned})
                          </span>
                        ) : (
                          <span className="text-red-700 inline-flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5" /> Salah (0 poin)
                          </span>
                        )}
                      </span>
                    </div>
                    <p className="font-bold text-sm text-[#24394D]">{ans.prompt}</p>
                    <p className="text-xs text-[#24394D]/80">
                      Jawaban dipilih: <strong>{ans.selectedAnswer}</strong> · Kunci:{' '}
                      <strong className="text-[#3B7334]">{ans.correctAnswer}</strong>
                    </p>
                    <p className="text-xs text-[#24394D]/75 bg-white/80 p-2.5 rounded-xl border border-[#24394D]/10">
                      {ans.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </ScenicGameBackdrop>
    );
  }

  // Fallback for Classic 4 Mini Games results or empty state
  if (!legacyRecord) {
    return (
      <ScenicGameBackdrop preset="game-center" tone="ocean" className="flex items-center justify-center p-6">
        <div className="bg-white/95 backdrop-blur-md rounded-3xl p-8 border border-white/80 shadow-2xl max-w-md w-full text-center space-y-4">
          <Trophy className="w-10 h-10 text-[#F4C85A] mx-auto" />
          <h1 className="font-display text-2xl font-extrabold text-[#24394D]">
            Belum Ada Hasil Permainan
          </h1>
          <p className="text-sm text-[#24394D]/75">
            Mainkan salah satu mode di Game Center terlebih dahulu untuk melihat rekap skor dan penghargaanmu.
          </p>
          <Link
            to="/learn/games"
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#1677B8] text-white font-display font-bold text-sm"
          >
            Buka Game Center
          </Link>
        </div>
      </ScenicGameBackdrop>
    );
  }

  return (
    <ScenicGameBackdrop preset="game-center" tone="ocean" className="py-12">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="bg-white/95 backdrop-blur-md rounded-3xl p-7 sm:p-9 border border-white/80 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <p className="text-xs font-bold text-[#1677B8]">
              MISSION COMPLETED · {legacyRecord.gameTitle}
            </p>
            <Trophy className="w-12 h-12 text-[#F4C85A] mx-auto" />
            {legacyRecord.mode === 'solo' && legacyRecord.solo && (
              <>
                <h1 className="font-display text-3xl font-extrabold text-[#24394D]">
                  Hebat, {legacyRecord.solo.nickname}!
                </h1>
                <p className="text-sm text-[#24394D]/70">
                  Nomor Peserta: {legacyRecord.solo.studentNumber}
                </p>
              </>
            )}
            {legacyRecord.mode === 'duel' && legacyRecord.duel && (
              <h1 className="font-display text-3xl font-extrabold text-[#24394D]">
                {legacyRecord.duel.winner === 'draw'
                  ? 'Hasil Seri!'
                  : legacyRecord.duel.winner === 'p1'
                    ? `Pemenang: ${legacyRecord.duel.p1.name}!`
                    : `Pemenang: ${legacyRecord.duel.p2.name}!`}
              </h1>
            )}
            {legacyRecord.mode === 'squad' && legacyRecord.squad && (
              <h1 className="font-display text-3xl font-extrabold text-[#24394D]">
                Kerja Sama Luar Biasa, {legacyRecord.squad.teamName}!
              </h1>
            )}
          </div>

          {legacyRecord.mode === 'solo' && legacyRecord.solo && (
            <div className="grid grid-cols-3 gap-4 bg-[#F4F7FA] rounded-xl p-5 border border-[#24394D]/10 text-center tabular-nums">
              <div>
                <p className="text-xs font-bold text-[#24394D]/65">Skor Akhir</p>
                <p className="font-display text-3xl font-extrabold text-[#1677B8]">
                  {legacyRecord.solo.score}
                </p>
              </div>
              <div>
                <p className="text-xs font-bold text-[#24394D]/65">Bintang</p>
                <p className="font-display text-3xl font-extrabold text-[#24394D] inline-flex items-center gap-1">
                  {legacyRecord.solo.stars}
                  <Star className="w-6 h-6 text-[#F4C85A] fill-[#F4C85A]" />
                </p>
              </div>
              <div>
                <p className="text-xs font-bold text-[#24394D]/65">Ketepatan</p>
                <p className="font-display text-2xl font-extrabold text-[#4F8A47]">
                  {legacyRecord.solo.correctCount} benar
                </p>
              </div>
            </div>
          )}

          {legacyRecord.mode === 'duel' && legacyRecord.duel && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 tabular-nums">
              {[legacyRecord.duel.p1, legacyRecord.duel.p2].map((player, idx) => (
                <div key={player.id} className="rounded-xl p-5 border bg-[#F4F7FA]">
                  <p className="text-xs font-bold text-[#1677B8]">Pemain {idx + 1}</p>
                  <h2 className="font-display text-xl font-extrabold text-[#24394D]">{player.name}</h2>
                  <p className="font-display text-3xl font-extrabold text-[#1677B8]">{player.score} Poin</p>
                </div>
              ))}
            </div>
          )}

          {legacyRecord.mode === 'squad' && legacyRecord.squad && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-4 bg-[#F4F7FA] rounded-xl p-5 text-center tabular-nums">
                <div>
                  <p className="text-xs font-bold text-[#24394D]/65">Total Skor</p>
                  <p className="font-display text-3xl font-extrabold text-[#1677B8]">{legacyRecord.squad.totalScore}</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[#24394D]/65">Misi</p>
                  <p className="font-display text-3xl font-extrabold text-[#4F8A47]">{legacyRecord.squad.missionsCompleted}</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[#24394D]/65">Lencana</p>
                  <p className="font-display text-base font-extrabold text-[#24394D] inline-flex items-center gap-1 mt-1">
                    <Award className="w-4 h-4 text-[#F4C85A]" />
                    {legacyRecord.squad.badgeEarned}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {legacyRecord.squad.members.map((m) => (
                  <div key={m.id} className="p-3 rounded-xl bg-[#F4F7FA] flex items-center justify-between text-sm">
                    <span className="font-bold text-[#24394D] inline-flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-[#1677B8]" /> {m.name} ({m.role})
                    </span>
                    <span className="font-display font-extrabold">+{m.scoreContributed}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="text-center text-xs font-semibold text-[#24394D]/75 space-y-2">
            {adventureSession?.syncedToRealtimeDb || adventureSession?.storageMode === 'rtdb' ? (
              <span className="inline-flex items-center gap-1.5 text-[#3B7334] font-bold">
                <CheckCircle2 className="w-4 h-4" />
                Hasil permainan tersimpan di Leaderboard &amp; tersinkron online ke Firebase Realtime Database.
              </span>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <span>
                  Tersimpan sementara di perangkat ini — menunggu sinkronisasi online ke Firebase Realtime Database.
                </span>
                {adventureSession && (
                  <button
                    type="button"
                    disabled={retryingSync}
                    onClick={handleManualRetry}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E3F4FC] border border-[#70C8E8] text-[#1677B8] font-bold text-xs hover:bg-[#d2ecfa] cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${retryingSync ? 'animate-spin' : ''}`} />
                    <span>{retryingSync ? 'Mengirim...' : 'Kirim ke Leaderboard Online'}</span>
                  </button>
                )}
                {retryFeedback && (
                  <span className="text-[#1677B8] font-bold">{retryFeedback}</span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-4 border-t border-[#24394D]/10">
            <Link
              to="/leaderboard"
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#F4C85A] text-[#24394D] font-display font-extrabold text-sm"
            >
              <Trophy className="w-4 h-4" />
              <span>LIHAT LEADERBOARD</span>
            </Link>
            <Link
              to="/learn/games"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#1677B8] text-white font-display font-bold text-sm hover:bg-[#126298]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>KEMBALI KE GAME CENTER</span>
            </Link>
          </div>
        </div>
      </div>
    </ScenicGameBackdrop>
  );
}
