import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Layers, GitCompare, Wrench, ShieldCheck } from 'lucide-react';
import { WorkspaceBar } from '../components/WorkspaceBar';
import { ArrangeGame } from '../features/games/ArrangeGame';
import { MatchGame } from '../features/games/MatchGame';
import { BuildGame } from '../features/games/BuildGame';
import { SaveAquaGame } from '../features/games/SaveAquaGame';
import { useAppStore } from '../store/useAppStore';
import { GameResultRecord } from '../types';
import { audioService } from '../services/audioService';
import { saveGameResultToRealtimeDatabase } from '../services/firebase';
import { ScenicGameBackdrop } from '../components/adventure/ScenicGameBackdrop';

type MiniGameKey = 'arrange' | 'match' | 'build' | 'save-aqua';

const GAMES_META: {
  id: MiniGameKey;
  title: string;
  desc: string;
  icon: typeof Layers;
}[] = [
  {
    id: 'arrange',
    title: '1. Arrange the Water Cycle',
    desc: 'Susun urutan tahapan siklus air secara tepat.',
    icon: Layers,
  },
  {
    id: 'match',
    title: '2. Match the Process',
    desc: 'Cocokkan gambar, nama proses, dan penjelasan.',
    icon: GitCompare,
  },
  {
    id: 'build',
    title: '3. Build the Water Cycle',
    desc: 'Rancang posisi Matahari, awan, hujan, dan sungai.',
    icon: Wrench,
  },
  {
    id: 'save-aqua',
    title: '4. Save the Water Drop',
    desc: 'Bantu Aqua melewati 5 rintangan wilayah alam.',
    icon: ShieldCheck,
  },
];

export function MiniGamesPage() {
  const navigate = useNavigate();
  const { completedGames, classes, markSessionSyncedToRealtimeDb, setFirebaseStatus } =
    useAppStore();
  const [activeGame, setActiveGame] = useState<MiniGameKey>('arrange');

  const handleFinish = async (record: GameResultRecord) => {
    const latestSession = useAppStore
      .getState()
      .gameSessions.find((s) => s.sessionId === record.id);
    if (latestSession) {
      const cls = classes.find((c) => c.id === latestSession.settings.classId);
      const syncPromise = saveGameResultToRealtimeDatabase(latestSession, cls?.name).then(
        (res) => {
          if (res.synced) {
            markSessionSyncedToRealtimeDb(latestSession.sessionId, res.uid);
          } else if (res.reason === 'permission-denied' || res.reason === 'auth-error') {
            setFirebaseStatus('ERROR', res.errorMessage || null);
          }
          return res;
        },
      );
      await Promise.race([
        syncPromise,
        new Promise((resolve) => window.setTimeout(resolve, 900)),
      ]);
    }
    navigate(`/results/${record.id}`);
  };

  return (
    <ScenicGameBackdrop preset="game-center" tone="ocean">
      <WorkspaceBar title="Mini Games Edukatif" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Game Selector Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {GAMES_META.map((g) => {
            const Icon = g.icon;
            const isSelected = activeGame === g.id;
            const isDone = completedGames.includes(g.id);
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  audioService.playClick();
                  setActiveGame(g.id);
                }}
                className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer backdrop-blur-md shadow-lg ${
                  isSelected
                    ? 'bg-white border-[#1677B8] shadow-xl ring-2 ring-white/75'
                    : 'bg-white/90 border-white/70 hover:bg-white hover:border-[#70C8E8]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="w-9 h-9 rounded-xl bg-[#E3F4FC] text-[#1677B8] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  {isDone && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#3B8249]">
                      <CheckCircle2 className="w-4 h-4" /> Tuntas
                    </span>
                  )}
                </div>
                <h2 className="font-display text-sm font-extrabold text-[#1D2F40]">
                  {g.title}
                </h2>
                <p className="text-xs text-slate-600 mt-1">{g.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Active Game Stage */}
        <div className="bg-white/95 backdrop-blur-md rounded-3xl p-4 sm:p-6 border border-white/80 shadow-2xl">
          {activeGame === 'arrange' && <ArrangeGame onFinish={handleFinish} />}
          {activeGame === 'match' && <MatchGame onFinish={handleFinish} />}
          {activeGame === 'build' && <BuildGame onFinish={handleFinish} />}
          {activeGame === 'save-aqua' && <SaveAquaGame onFinish={handleFinish} />}
        </div>
      </div>
    </ScenicGameBackdrop>
  );
}
