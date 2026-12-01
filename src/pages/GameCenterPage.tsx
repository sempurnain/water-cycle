import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Swords,
  Users,
  Trophy,
  BookOpen,
  Play,
  SlidersHorizontal,
  Sparkles,
  Check,
  Gamepad2,
  Hand,
  RefreshCw,
  MapPin,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { WaterCycleWorld3D } from '../three/WaterCycleWorld3D';
import { useAppStore } from '../store/useAppStore';
import {
  ARENA_CONFIGS,
  CHALLENGE_TYPE_META,
  WATER_CYCLE_TOPICS,
} from '../data/gameQuestionBank';
import {
  ChallengeType,
  GameAvatarId,
  GameMode,
  QuestionDifficulty,
  RegionId,
  WaterCycleTopic,
} from '../types';
import { AvatarBadge, AvatarPicker, AvatarSvg } from '../components/adventure/AvatarBadge';
import { ScenicGameBackdrop } from '../components/adventure/ScenicGameBackdrop';
import { StudentSearchInput } from '../components/adventure/StudentSearchInput';
import { detectMultiTouchSupport, getSquadRolesForCount } from '../engine/questionEngine';
import { audioService } from '../services/audioService';

export function GameCenterPage() {
  const navigate = useNavigate();
  const {
    activeMode,
    setActiveMode,
    soloPlayer,
    setSoloPlayer,
    soloAvatar,
    setSoloAvatar,
    duelPlayers,
    setDuelNames,
    duelAvatars,
    setDuelAvatars,
    squadTeamsConfig,
    setSquadTeamsConfig,
    gameSettings,
    setGameSettings,
    classes,
    firebaseLeaderboardEntries,
  } = useAppStore();

  const totalLeaderboardCount = useMemo(() => {
    const keys = new Set<string>();
    firebaseLeaderboardEntries.forEach((e) =>
      keys.add(`${e.playerUid || 'anon'}::${e.sessionId}::${e.id}`),
    );
    return keys.size;
  }, [firebaseLeaderboardEntries]);

  const [selectedMode, setSelectedMode] = useState<GameMode>(activeMode);
  const [showTeacherControls, setShowTeacherControls] = useState(false);

  // Local controlled inputs
  const [soloNick, setSoloNick] = useState(soloPlayer.nickname);
  const [soloNum, setSoloNum] = useState(soloPlayer.studentNumber);
  const [p1Name, setP1Name] = useState(duelPlayers[0].name);
  const [p2Name, setP2Name] = useState(duelPlayers[1].name);
  const [p1Avatar, setP1Avatar] = useState<GameAvatarId>(duelAvatars[0]);
  const [p2Avatar, setP2Avatar] = useState<GameAvatarId>(duelAvatars[1]);

  const hasMultiTouch = useMemo(() => detectMultiTouchSupport(), []);
  const squadRoles = useMemo(
    () => getSquadRolesForCount(gameSettings.squadMemberCount),
    [gameSettings.squadMemberCount],
  );

  const toggleTopic = (topic: WaterCycleTopic) => {
    audioService.playClick();
    const exists = gameSettings.topics.includes(topic);
    if (exists && gameSettings.topics.length === 1) return;
    setGameSettings({
      topics: exists
        ? gameSettings.topics.filter((t) => t !== topic)
        : [...gameSettings.topics, topic],
    });
  };

  const toggleChallengeType = (ct: ChallengeType) => {
    audioService.playClick();
    const exists = gameSettings.challengeTypes.includes(ct);
    if (exists && gameSettings.challengeTypes.length === 1) return;
    setGameSettings({
      challengeTypes: exists
        ? gameSettings.challengeTypes.filter((c) => c !== ct)
        : [...gameSettings.challengeTypes, ct],
    });
  };

  const handleSquadCountChange = (count: 3 | 4 | 5) => {
    audioService.playClick();
    setGameSettings({ squadMemberCount: count });
    const ensureList = (
      current: typeof squadTeamsConfig.team1Members,
      prefix: string,
      defaultNames: string[],
    ) => {
      const avatars: GameAvatarId[] = ['aqua', 'cloudy', 'sunny', 'flora', 'rainy'];
      return Array.from({ length: count }, (_, idx) => ({
        id: current[idx]?.id || `${prefix}-${idx + 1}`,
        name: current[idx]?.name || defaultNames[idx] || `Siswa ${idx + 1}`,
        avatar: current[idx]?.avatar || avatars[idx % avatars.length],
      }));
    };
    setSquadTeamsConfig({
      ...squadTeamsConfig,
      team1Members: ensureList(squadTeamsConfig.team1Members, 't1', [
        'Raka',
        'Nadia',
        'Bima',
        'Ayu',
        'Fajar',
      ]),
      team2Members: ensureList(squadTeamsConfig.team2Members, 't2', [
        'Siti',
        'Dimas',
        'Tari',
        'Bagus',
        'Putri',
      ]),
    });
  };

  const handleStartAdventure = () => {
    audioService.playWaterDrop();
    setActiveMode(selectedMode);
    if (selectedMode === 'solo') {
      setSoloPlayer({
        nickname: soloNick.trim() || 'Penjelajah Aqua',
        studentNumber: soloNum.trim() || '01',
      });
    } else if (selectedMode === 'duel') {
      setDuelNames(p1Name.trim() || 'Pemain 1', p2Name.trim() || 'Pemain 2');
      setDuelAvatars([p1Avatar, p2Avatar]);
    }
    navigate('/play/arena');
  };

  const modeCards: {
    id: GameMode;
    title: string;
    subtitle: string;
    playersInfo: string;
    roundsInfo: string;
    scoringInfo: string;
    bestFor: string;
    icon: typeof User;
    accentBorder: string;
    badgeBg: string;
  }[] = [
    {
      id: 'solo',
      title: 'Solo Adventure',
      subtitle: 'Petualangan mandiri bersama Aqua melewati tantangan bertingkat.',
      playersInfo: '1 Siswa',
      roundsInfo: `${gameSettings.questionCount} Tantangan Acak (Tak Berulang)`,
      scoringInfo: '+100 Benar · +25 Cepat · +50 Bonus · 0 Salah',
      bestFor: 'Belajar mandiri & evaluasi cepat di laptop/tablet',
      icon: User,
      accentBorder: 'border-[#1677B8]',
      badgeBg: 'bg-[#E3F4FC] text-[#1677B8]',
    },
    {
      id: 'duel',
      title: 'Duo Battle',
      subtitle: 'Duel 2 pemain dengan Random Question Pairing adil & berbeda.',
      playersInfo: '2 Siswa (P1 vs P2)',
      roundsInfo: `${gameSettings.questionCount} Ronde Pasangan Soal Unik`,
      scoringInfo: 'Soal berbeda tiap pemain · Topik & bobot setara',
      bestFor: 'Kompetisi sehat bersebelahan di Smartboard kelas',
      icon: Swords,
      accentBorder: 'border-[#F4C85A]',
      badgeBg: 'bg-[#FFF5D6] text-[#9A6700]',
    },
    {
      id: 'squad',
      title: 'Group / Squad Mission',
      subtitle: 'Pertarungan dua kelompok dengan peran bergantian & bonus kolaborasi.',
      playersInfo: `${gameSettings.squadMemberCount} Siswa per Kelompok (2 Tim)`,
      roundsInfo: `${gameSettings.questionCount} Ronde Misi & Pertempuran Akhir`,
      scoringInfo: 'Skor Tim + Water Energy + Bonus Kolaborasi (maks +50)',
      bestFor: 'Kerja sama kelompok & diskusi seluruh kelas di IFP',
      icon: Users,
      accentBorder: 'border-[#83BC7A]',
      badgeBg: 'bg-[#E7F5E5] text-[#3B7334]',
    },
  ];

  return (
    <ScenicGameBackdrop preset="game-center" tone="ocean" className="py-6 sm:py-8">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* HERO GAME CENTER WITH 3D ENVIRONMENT OVER BLURRED PHOTO */}
        <section className="relative overflow-hidden rounded-3xl bg-[#0A2D4A]/60 backdrop-blur-md border border-white/25 text-white shadow-2xl">
          <div className="px-6 sm:px-8 lg:px-10 py-7 lg:py-9 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-4 relative z-10">
              <p className="inline-flex items-center gap-2 text-xs font-extrabold tracking-widest uppercase text-[#F4C85A]">
                <Sparkles className="w-4 h-4" />
                <span>Game Center · The Journey of a Water Drop</span>
              </p>

              <div className="flex items-center gap-4">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/95 p-2 shadow-lg shrink-0">
                  <AvatarSvg avatar="aqua" className="w-full h-full" />
                </div>
                <div>
                  <h1 className="font-hero text-3xl sm:text-5xl font-bold tracking-wide leading-tight">
                    PILIH PETUALANGANMU!
                  </h1>
                  <p className="text-sm sm:text-base text-white/90 mt-1.5 max-w-xl leading-relaxed">
                    Media permainan edukatif interaktif IPAS Kelas V SD/MI untuk Smartboard dan perangkat siswa. Selesaikan misi siklus air, kumpulkan Water Energy, dan raih juara!
                  </p>
                </div>
              </div>

              {/* Quick Navigation Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleStartAdventure}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#F4C85A] text-[#1D2F40] font-display font-extrabold text-sm sm:text-base hover:bg-[#e5b848] shadow-md transition-all min-h-[48px] cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>Mulai Permainan ({selectedMode.toUpperCase()})</span>
                </button>

                <Link
                  to="/leaderboard"
                  onClick={() => audioService.playClick()}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-white text-[#1677B8] font-display font-extrabold text-sm hover:bg-[#E8F6FE] transition-colors min-h-[48px] shadow-xs"
                >
                  <Trophy className="w-4 h-4 text-[#D98A00]" />
                  <span>Leaderboard ({totalLeaderboardCount})</span>
                </Link>

                <Link
                  to="/guide"
                  onClick={() => audioService.playClick()}
                  className="inline-flex items-center gap-2 px-4 py-3.5 rounded-2xl bg-white/15 border border-white/30 text-white font-display font-bold text-sm hover:bg-white/25 transition-colors min-h-[48px]"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Petunjuk Permainan</span>
                </Link>

                <Link
                  to="/learn/classic-games"
                  onClick={() => audioService.playClick()}
                  className="inline-flex items-center gap-2 px-4 py-3.5 rounded-2xl bg-white/10 border border-white/25 text-white font-display font-bold text-sm hover:bg-white/20 transition-colors min-h-[48px]"
                >
                  <Gamepad2 className="w-4 h-4" />
                  <span>4 Mini Games Klasik</span>
                </Link>
              </div>
            </div>

            {/* 3D Interactive World Preview */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-white/35 shadow-2xl bg-[#CFEAF8] h-[240px] sm:h-[280px] relative">
                <WaterCycleWorld3D
                  mode="hero"
                  activeStage="all"
                  showLabels={false}
                  className="w-full h-full"
                />
                <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between bg-[#112A3E]/85 backdrop-blur-xs text-white px-3.5 py-2 rounded-xl text-xs font-bold">
                  <span>5 Arena Petualangan Siklus Air 3D</span>
                  <span className="text-[#F4C85A]">Siap Smartboard</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3 GAME MODE CARDS */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="text-white">
              <h2 className="font-display text-2xl font-extrabold drop-shadow-xs">
                1. Pilih Mode Petualangan
              </h2>
              <p className="text-sm text-white/85">
                Ketuk salah satu mode di bawah untuk mengatur pemain dan tantangan.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
            {modeCards.map((card) => {
              const Icon = card.icon;
              const isSelected = selectedMode === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    audioService.playClick();
                    setSelectedMode(card.id);
                  }}
                  className={`text-left rounded-3xl p-6 border-2 transition-all cursor-pointer flex flex-col justify-between gap-4 backdrop-blur-md ${
                    isSelected
                      ? `bg-white ${card.accentBorder} shadow-2xl ring-2 ring-white/80`
                      : 'bg-white/92 border-white/70 hover:bg-white hover:border-[#70C8E8] shadow-xl'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${card.badgeBg}`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-[#1677B8] text-white text-xs font-extrabold">
                          <Check className="w-3.5 h-3.5" /> Dipilih
                        </span>
                      )}
                    </div>
                    <div>
                      <h3 className="font-display text-2xl font-extrabold text-[#1D2F40]">
                        {card.title}
                      </h3>
                      <p className="text-sm text-slate-600 mt-1">{card.subtitle}</p>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-3 border-t border-slate-200/80 text-xs">
                    <p className="font-bold text-[#1D2F40]">
                      Pemain: <span className="text-[#1677B8]">{card.playersInfo}</span>
                    </p>
                    <p className="font-semibold text-slate-600">
                      Tantangan: {card.roundsInfo}
                    </p>
                    <p className="font-semibold text-slate-600">
                      Skor: {card.scoringInfo}
                    </p>
                    <p className="text-[#3B8249] font-bold pt-1">Cocok untuk: {card.bestFor}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* MODE SETUP & AVATAR CONFIG */}
        <section className="bg-white/95 backdrop-blur-md rounded-3xl p-6 sm:p-8 border border-white/80 space-y-6 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#24394D]/10 pb-4">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#24394D]">
                2. Pengaturan Pemain · {selectedMode === 'solo' ? 'Solo Adventure' : selectedMode === 'duel' ? 'Duo Battle' : 'Squad Mission'}
              </h2>
              <p className="text-xs sm:text-sm text-[#24394D]/70">
                Lengkapi nama peserta dan pilih karakter avatar sebelum memulai petualangan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                audioService.playClick();
                setShowTeacherControls((v) => !v);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-[#24394D] font-display font-bold text-xs sm:text-sm hover:bg-[#E3F4FC] cursor-pointer min-h-[44px]"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#1677B8]" />
              <span>
                {showTeacherControls ? 'Tutup Pengaturan Guru' : 'Pengaturan Soal & Kontrol Guru'}
              </span>
            </button>
          </div>

          {/* SOLO SETUP */}
          {selectedMode === 'solo' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="block">
                    <span className="block text-xs font-bold text-[#24394D]/80 mb-1.5">
                      Cari / Nama Siswa Kelas 5
                    </span>
                    <StudentSearchInput
                      value={soloNick}
                      maxLength={60}
                      onChange={(val) => setSoloNick(val)}
                      onSelectStudent={(stu, clsName) => {
                        audioService.playClick();
                        const shortClass = clsName.replace(/^Kelas\s*/i, '').trim();
                        setSoloNick(stu.nickname);
                        setSoloNum(`${stu.studentNumber} / ${shortClass}`);
                        setGameSettings({ classId: stu.classId });
                      }}
                      placeholder="Ketik nama siswa 5A / 5B..."
                    />
                  </div>
                  <label className="block">
                    <span className="block text-xs font-bold text-[#24394D]/80 mb-1.5">
                      Nomor Absen / Kelas
                    </span>
                    <input
                      type="text"
                      maxLength={20}
                      value={soloNum}
                      onChange={(e) => setSoloNum(e.target.value)}
                      placeholder="Contoh: 01 / 5A"
                      className="w-full px-4 py-3 rounded-xl border border-[#24394D]/20 text-sm font-bold focus:outline-none focus:border-[#1677B8]"
                    />
                  </label>
                </div>
                <div>
                  <span className="block text-xs font-bold text-[#24394D]/80 mb-2">
                    Pilih Karakter Pendamping:
                  </span>
                  <AvatarPicker
                    value={soloAvatar}
                    onChange={(av) => {
                      audioService.playClick();
                      setSoloAvatar(av);
                    }}
                  />
                </div>
              </div>
              <div className="lg:col-span-5 bg-[#F4F7FA] rounded-2xl p-5 border border-[#24394D]/10 flex items-center gap-4">
                <AvatarBadge avatar={soloAvatar} size="lg" />
                <div className="space-y-1 text-xs sm:text-sm">
                  <p className="font-display font-extrabold text-[#24394D] text-base">
                    {soloNick.trim() || 'Penjelajah Aqua'}
                  </p>
                  <p className="text-[#24394D]/75">
                    {gameSettings.questionCount} Tantangan · Kesulitan{' '}
                    <span className="font-bold text-[#1677B8]">
                      {gameSettings.difficulty === 'progressive'
                        ? 'Mudah → Sedang → Sulit'
                        : gameSettings.difficulty}
                    </span>
                  </p>
                  <p className="text-[#4F8A47] font-bold">
                    Setiap jawaban benar menambah Water Energy &amp; Lencana!
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* DUEL SETUP */}
          {selectedMode === 'duel' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="p-5 rounded-2xl bg-[#E3F4FC]/60 border-2 border-[#70C8E8] space-y-3">
                  <div className="flex items-center gap-3">
                    <AvatarBadge avatar={p1Avatar} size="md" />
                    <div className="flex-1">
                      <span className="block text-xs font-extrabold text-[#1677B8] mb-1">
                        PEMAIN 1 (PANEL KIRI SMARTBOARD)
                      </span>
                      <StudentSearchInput
                        value={p1Name}
                        maxLength={60}
                        onChange={(val) => setP1Name(val)}
                        onSelectStudent={(stu) => {
                          audioService.playClick();
                          setP1Name(stu.nickname);
                          if (!gameSettings.classId) {
                            setGameSettings({ classId: stu.classId });
                          }
                        }}
                        placeholder="Ketik nama Pemain 1 (5A / 5B)..."
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white border border-[#24394D]/20 text-sm font-bold focus:outline-none focus:border-[#1677B8]"
                      />
                    </div>
                  </div>
                  <AvatarPicker
                    compact
                    value={p1Avatar}
                    onChange={(av) => {
                      audioService.playClick();
                      setP1Avatar(av);
                    }}
                  />
                </div>

                <div className="p-5 rounded-2xl bg-[#FFF5D6]/60 border-2 border-[#F4C85A] space-y-3">
                  <div className="flex items-center gap-3">
                    <AvatarBadge avatar={p2Avatar} size="md" />
                    <div className="flex-1">
                      <span className="block text-xs font-extrabold text-[#9A6700] mb-1">
                        PEMAIN 2 (PANEL KANAN SMARTBOARD)
                      </span>
                      <StudentSearchInput
                        value={p2Name}
                        maxLength={60}
                        onChange={(val) => setP2Name(val)}
                        onSelectStudent={(stu) => {
                          audioService.playClick();
                          setP2Name(stu.nickname);
                          if (!gameSettings.classId) {
                            setGameSettings({ classId: stu.classId });
                          }
                        }}
                        placeholder="Ketik nama Pemain 2 (5A / 5B)..."
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white border border-[#24394D]/20 text-sm font-bold focus:outline-none focus:border-[#1677B8]"
                      />
                    </div>
                  </div>
                  <AvatarPicker
                    compact
                    value={p2Avatar}
                    onChange={(av) => {
                      audioService.playClick();
                      setP2Avatar(av);
                    }}
                  />
                </div>
              </div>

              {/* Simultaneous vs Turn-based Honest Smartboard Toggle */}
              <div className="p-4 rounded-2xl bg-[#F4F7FA] border border-[#24394D]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 text-sm font-extrabold text-[#24394D]">
                    <Hand className="w-4 h-4 text-[#1677B8]" />
                    <span>Sistem Interaksi Duo Battle (Random Question Pairing)</span>
                  </div>
                  <p className="text-xs text-[#24394D]/75">
                    {hasMultiTouch
                      ? 'Layar sentuh multi-touch terdeteksi: kedua pemain dapat menyentuh panel masing-masing bersamaan.'
                      : 'Perangkat saat ini memakai mouse/single-touch. Anda tetap bisa mencoba Mode Bersamaan atau pilih Mode Bergiliran yang nyaman.'}
                  </p>
                </div>
                <div className="inline-flex rounded-xl bg-white p-1 border border-[#24394D]/12 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      audioService.playClick();
                      setGameSettings({ duelSimultaneous: true });
                    }}
                    className={`px-3.5 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
                      gameSettings.duelSimultaneous
                        ? 'bg-[#1677B8] text-white'
                        : 'text-[#24394D]'
                    }`}
                  >
                    Mode Bersamaan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioService.playClick();
                      setGameSettings({ duelSimultaneous: false });
                    }}
                    className={`px-3.5 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
                      !gameSettings.duelSimultaneous
                        ? 'bg-[#1677B8] text-white'
                        : 'text-[#24394D]'
                    }`}
                  >
                    Mode Bergiliran
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SQUAD SETUP */}
          {selectedMode === 'squad' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 bg-[#F4F7FA] p-4 rounded-2xl border border-[#24394D]/10">
                <div>
                  <p className="text-xs font-bold text-[#1677B8]">Jumlah Anggota per Tim</p>
                  <p className="text-xs text-[#24394D]/70">
                    Peran berputar otomatis tiap ronde: {squadRoles.map((r) => r.role).join(' · ')}
                  </p>
                </div>
                <div className="inline-flex rounded-xl bg-white p-1 border border-[#24394D]/12">
                  {([3, 4, 5] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => handleSquadCountChange(cnt)}
                      className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
                        gameSettings.squadMemberCount === cnt
                          ? 'bg-[#4F8A47] text-white'
                          : 'text-[#24394D]'
                      }`}
                    >
                      {cnt} Anggota
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Team 1 */}
                <div className="p-5 rounded-2xl bg-[#E3F4FC]/60 border-2 border-[#70C8E8] space-y-3">
                  <div className="flex items-center gap-3">
                    <AvatarBadge avatar={squadTeamsConfig.team1Avatar} size="md" />
                    <div className="flex-1">
                      <span className="block text-[11px] font-extrabold text-[#1677B8]">
                        TIM 1 (BIRU)
                      </span>
                      <input
                        type="text"
                        maxLength={28}
                        value={squadTeamsConfig.team1Name}
                        onChange={(e) =>
                          setSquadTeamsConfig({
                            ...squadTeamsConfig,
                            team1Name: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#24394D]/20 text-sm font-extrabold"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {squadTeamsConfig.team1Members
                      .slice(0, gameSettings.squadMemberCount)
                      .map((m, idx) => (
                        <div key={m.id} className="bg-white p-2.5 rounded-xl border border-[#24394D]/10 space-y-1">
                          <span className="text-[10px] font-extrabold text-[#1677B8]">
                            Anggota {idx + 1} · {squadRoles[idx % squadRoles.length].role}
                          </span>
                          <StudentSearchInput
                            compact
                            maxLength={60}
                            value={m.name}
                            onChange={(val) => {
                              const next = [...squadTeamsConfig.team1Members];
                              next[idx] = { ...m, name: val };
                              setSquadTeamsConfig({ ...squadTeamsConfig, team1Members: next });
                            }}
                            onSelectStudent={(stu) => {
                              audioService.playClick();
                              const next = [...squadTeamsConfig.team1Members];
                              next[idx] = { ...m, name: stu.nickname };
                              setSquadTeamsConfig({ ...squadTeamsConfig, team1Members: next });
                              if (!gameSettings.classId) {
                                setGameSettings({ classId: stu.classId });
                              }
                            }}
                            placeholder="Cari nama siswa..."
                          />
                        </div>
                      ))}
                  </div>
                </div>

                {/* Team 2 */}
                <div className="p-5 rounded-2xl bg-[#E7F5E5]/60 border-2 border-[#83BC7A] space-y-3">
                  <div className="flex items-center gap-3">
                    <AvatarBadge avatar={squadTeamsConfig.team2Avatar} size="md" />
                    <div className="flex-1">
                      <span className="block text-[11px] font-extrabold text-[#4F8A47]">
                        TIM 2 (HIJAU)
                      </span>
                      <input
                        type="text"
                        maxLength={28}
                        value={squadTeamsConfig.team2Name}
                        onChange={(e) =>
                          setSquadTeamsConfig({
                            ...squadTeamsConfig,
                            team2Name: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#24394D]/20 text-sm font-extrabold"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {squadTeamsConfig.team2Members
                      .slice(0, gameSettings.squadMemberCount)
                      .map((m, idx) => (
                        <div key={m.id} className="bg-white p-2.5 rounded-xl border border-[#24394D]/10 space-y-1">
                          <span className="text-[10px] font-extrabold text-[#4F8A47]">
                            Anggota {idx + 1} · {squadRoles[idx % squadRoles.length].role}
                          </span>
                          <StudentSearchInput
                            compact
                            maxLength={60}
                            value={m.name}
                            onChange={(val) => {
                              const next = [...squadTeamsConfig.team2Members];
                              next[idx] = { ...m, name: val };
                              setSquadTeamsConfig({ ...squadTeamsConfig, team2Members: next });
                            }}
                            onSelectStudent={(stu) => {
                              audioService.playClick();
                              const next = [...squadTeamsConfig.team2Members];
                              next[idx] = { ...m, name: stu.nickname };
                              setSquadTeamsConfig({ ...squadTeamsConfig, team2Members: next });
                              if (!gameSettings.classId) {
                                setGameSettings({ classId: stu.classId });
                              }
                            }}
                            placeholder="Cari nama siswa..."
                          />
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* CLASSROOM CONTROL / TEACHER CONFIGURATION DRAWER */}
          {showTeacherControls && (
            <div className="pt-5 border-t border-[#24394D]/12 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-extrabold text-[#24394D] inline-flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#1677B8]" />
                  Classroom Control (Pengaturan Guru Sebelum Bermain)
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setGameSettings({
                      questionCount: 10,
                      difficulty: 'progressive',
                      topics: WATER_CYCLE_TOPICS,
                      challengeTypes: Object.keys(CHALLENGE_TYPE_META) as ChallengeType[],
                      timeLimitSeconds: 20,
                      arenaMode: 'random',
                      shuffleQuestions: true,
                      enableTieBreaker: true,
                      saveToLeaderboard: true,
                    })
                  }
                  className="text-xs font-bold text-[#1677B8] inline-flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reset Bawaan
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Question Count */}
                <div className="p-4 rounded-xl bg-[#F4F7FA] border border-[#24394D]/10 space-y-2">
                  <p className="text-xs font-bold text-[#24394D]">Jumlah Soal / Ronde</p>
                  <div className="flex gap-2">
                    {([5, 10, 15] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setGameSettings({ questionCount: cnt })}
                        className={`flex-1 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
                          gameSettings.questionCount === cnt
                            ? 'bg-[#1677B8] text-white'
                            : 'bg-white text-[#24394D]'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Timer */}
                <div className="p-4 rounded-xl bg-[#F4F7FA] border border-[#24394D]/10 space-y-2">
                  <p className="text-xs font-bold text-[#24394D] inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#1677B8]" /> Batas Waktu per Soal
                  </p>
                  <div className="flex gap-2">
                    {([15, 20, 30] as const).map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setGameSettings({ timeLimitSeconds: sec })}
                        className={`flex-1 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
                          gameSettings.timeLimitSeconds === sec
                            ? 'bg-[#1677B8] text-white'
                            : 'bg-white text-[#24394D]'
                        }`}
                      >
                        {sec} dtk
                      </button>
                    ))}
                  </div>
                </div>

                {/* Difficulty */}
                <div className="p-4 rounded-xl bg-[#F4F7FA] border border-[#24394D]/10 space-y-2">
                  <p className="text-xs font-bold text-[#24394D]">Tingkat Kesulitan</p>
                  <select
                    value={gameSettings.difficulty}
                    onChange={(e) =>
                      setGameSettings({
                        difficulty: e.target.value as QuestionDifficulty | 'progressive' | 'all',
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-[#24394D]/15 text-xs font-bold text-[#24394D]"
                  >
                    <option value="progressive">Progresif (Mudah → Sedang → Sulit)</option>
                    <option value="all">Semua Tingkat (Acak)</option>
                    <option value="easy">Mudah</option>
                    <option value="medium">Sedang</option>
                    <option value="hard">Sulit</option>
                  </select>
                </div>

                {/* Arena Picker */}
                <div className="p-4 rounded-xl bg-[#F4F7FA] border border-[#24394D]/10 space-y-2">
                  <p className="text-xs font-bold text-[#24394D] inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#1677B8]" /> Arena Permainan
                  </p>
                  <select
                    value={gameSettings.arenaMode}
                    onChange={(e) =>
                      setGameSettings({ arenaMode: e.target.value as 'random' | RegionId })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-[#24394D]/15 text-xs font-bold text-[#24394D]"
                  >
                    <option value="random">Acak Otomatis (5 Arena)</option>
                    {ARENA_CONFIGS.map((ar) => (
                      <option key={ar.id} value={ar.id}>
                        {ar.name} ({ar.topic})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Topic Filters */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#24394D]">Pilih Topik Materi Siklus Air:</p>
                <div className="flex flex-wrap gap-2">
                  {WATER_CYCLE_TOPICS.map((topic) => {
                    const active = gameSettings.topics.includes(topic);
                    return (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => toggleTopic(topic)}
                        className={`px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                          active
                            ? 'bg-[#1677B8] border-[#1677B8] text-white'
                            : 'bg-white border-[#24394D]/15 text-[#24394D]'
                        }`}
                      >
                        {topic}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 8 Challenge Types Filter */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#24394D]">
                  Jenis Tantangan Interaktif Aktif (A–H):
                </p>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(CHALLENGE_TYPE_META) as ChallengeType[]).map((ct) => {
                    const active = gameSettings.challengeTypes.includes(ct);
                    return (
                      <button
                        key={ct}
                        type="button"
                        onClick={() => toggleChallengeType(ct)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                          active
                            ? 'bg-[#E3F4FC] border-[#1677B8] text-[#1677B8]'
                            : 'bg-white border-[#24394D]/15 text-[#24394D]/60'
                        }`}
                      >
                        {CHALLENGE_TYPE_META[ct].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Toggles & Class Link */}
              <div className="flex flex-wrap items-center gap-5 pt-1 text-xs font-bold text-[#24394D]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gameSettings.shuffleQuestions}
                    onChange={(e) => setGameSettings({ shuffleQuestions: e.target.checked })}
                    className="w-4 h-4 accent-[#1677B8]"
                  />
                  <span>Acak Soal Otomatis</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gameSettings.enableTieBreaker}
                    onChange={(e) => setGameSettings({ enableTieBreaker: e.target.checked })}
                    className="w-4 h-4 accent-[#1677B8]"
                  />
                  <span>Ronde Tie-Breaker jika Seri</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gameSettings.saveToLeaderboard}
                    onChange={(e) => setGameSettings({ saveToLeaderboard: e.target.checked })}
                    className="w-4 h-4 accent-[#1677B8]"
                  />
                  <span>Simpan Skor ke Leaderboard</span>
                </label>

                {classes.length > 0 && (
                  <label className="inline-flex items-center gap-2">
                    <span>Kelas Championship:</span>
                    <select
                      value={gameSettings.classId || ''}
                      onChange={(e) =>
                        setGameSettings({ classId: e.target.value || undefined })
                      }
                      className="px-3 py-1.5 rounded-lg bg-[#F4F7FA] border border-[#24394D]/15 text-xs font-bold"
                    >
                      <option value="">Umum / Tanpa Kelas</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </div>
          )}

          {/* Primary Launch Action */}
          <div className="pt-4 border-t border-[#24394D]/10 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs sm:text-sm text-[#24394D]/75">
              Semua soal diacak otomatis setiap sesi sehingga tidak monoton dan adil untuk seluruh siswa.
            </p>
            <button
              type="button"
              onClick={handleStartAdventure}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-xl bg-[#1677B8] text-white font-display font-extrabold text-base hover:bg-[#126298] shadow-md transition-all min-h-[54px] cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>MULAI PETUALANGAN SEKARANG</span>
            </button>
          </div>
        </section>

        {/* 5 ARENA SHOWCASE */}
        <section className="space-y-4">
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white drop-shadow-xs">
            5 Arena Petualangan Siklus Air
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {ARENA_CONFIGS.map((arena) => (
              <div
                key={arena.id}
                className="bg-white/95 backdrop-blur-md rounded-2xl overflow-hidden border border-white/80 shadow-xl flex flex-col"
              >
                <div className="aspect-[16/10] bg-[#CFEAF8] overflow-hidden relative">
                  <img
                    src={arena.imageUrl}
                    alt={arena.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <span
                    className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold text-white shadow-xs"
                    style={{ backgroundColor: arena.accentColor }}
                  >
                    {arena.topic}
                  </span>
                </div>
                <div className="p-4 space-y-1">
                  <h3 className="font-display font-extrabold text-sm text-[#1D2F40]">
                    {arena.name}
                  </h3>
                  <p className="text-xs text-slate-600 leading-snug">{arena.tagline}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </ScenicGameBackdrop>
  );
}
