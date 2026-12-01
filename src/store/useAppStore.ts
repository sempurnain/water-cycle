import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  ClassroomClass,
  ClassroomSession,
  DuelPlayer,
  EvaluationAttempt,
  EvaluationQuestion,
  FirebaseRealtimeStatus,
  GameAvatarId,
  GameMode,
  GameParticipantResult,
  GameResultRecord,
  GameSessionRecord,
  GameSessionSettings,
  LeaderboardEntry,
  RegionId,
  SoloPlayer,
  SquadMember,
  SquadPlayerConfig,
  SquadRole,
  SquadTeam,
  StudentRecord,
  TeacherProfile,
} from '../types';
import { EVALUATION_QUESTIONS } from '../data/waterCycleData';
import {
  DEFAULT_GRADE5_CLASSES,
  DEFAULT_GRADE5_STUDENTS,
  KELAS_5A_ID,
} from '../data/grade5Students';
import { audioService } from '../services/audioService';

const DEFAULT_SESSIONS: ClassroomSession[] = [
  {
    id: 'sess-5a-1',
    teacherId: 'teacher-default',
    classId: KELAS_5A_ID,
    sessionCode: 'AQUA5A',
    title: 'Sesi Papan Interaktif Siklus Air Kelas 5A',
    mode: 'duel',
    activityType: 'arrange',
    status: 'active',
    currentStep: 1,
    allowFreeAccess: false,
    createdAt: '2026-11-20T05:00:00Z',
  },
];

function syncClassCounts(
  classes: ClassroomClass[],
  students: StudentRecord[],
): ClassroomClass[] {
  return classes.map((cls) => ({
    ...cls,
    studentCount: students.filter((s) => s.classId === cls.id).length,
  }));
}

interface AppState {
  isMuted: boolean;
  toggleMute: () => void;

  // Game Mode & Players
  activeMode: GameMode;
  setActiveMode: (mode: GameMode) => void;
  soloPlayer: SoloPlayer;
  setSoloPlayer: (player: SoloPlayer) => void;
  duelPlayers: [DuelPlayer, DuelPlayer];
  setDuelNames: (p1Name: string, p2Name: string) => void;
  squadTeam: SquadTeam;
  setSquadTeam: (teamName: string, members: SquadMember[]) => void;

  // Student Learning Progress
  completedMaterials: string[];
  markMaterialCompleted: (id: string) => void;
  exploredRegions: RegionId[];
  markRegionExplored: (id: RegionId) => void;
  completedMissions: string[];
  completeMission: (missionId: string, score: number, stars: number) => void;
  completedGames: string[];
  markGameCompleted: (gameId: string) => void;
  unlockedBadges: string[];
  unlockBadge: (badgeId: string) => void;

  totalScore: number;
  personalBestScore: number;
  totalStars: number;
  addScoreAndStars: (points: number, stars?: number) => void;

  // Results & Evaluation
  resultsHistory: GameResultRecord[];
  saveGameResult: (record: GameResultRecord) => void;
  evaluationAttempts: EvaluationAttempt[];
  saveEvaluationAttempt: (attempt: EvaluationAttempt) => void;
  questionBank: EvaluationQuestion[];
  setQuestionBank: (questions: EvaluationQuestion[]) => void;
  addCustomQuestion: (question: EvaluationQuestion) => void;

  // Teacher & Classroom
  teacher: TeacherProfile | null;
  isDemoMode: boolean;
  allowFreeAccess: boolean;
  setAllowFreeAccess: (allow: boolean) => void;
  setTeacherAuth: (teacher: TeacherProfile | null, isDemo?: boolean) => void;
  classes: ClassroomClass[];
  setClasses: (classes: ClassroomClass[]) => void;
  addClass: (cls: ClassroomClass) => void;
  updateClass: (cls: ClassroomClass) => void;
  deleteClass: (id: string) => void;
  students: StudentRecord[];
  setStudents: (students: StudentRecord[]) => void;
  addStudent: (student: StudentRecord) => void;
  updateStudent: (student: StudentRecord) => void;
  deleteStudent: (id: string) => void;
  addStudentsBatch: (students: StudentRecord[]) => void;
  sessions: ClassroomSession[];
  setSessions: (sessions: ClassroomSession[]) => void;
  addSession: (session: ClassroomSession) => void;
  updateSessionStatus: (sessionCode: string, updates: Partial<ClassroomSession>) => void;
  resetDemoProgress: () => void;

  // Adventure Game Center & Leaderboard
  soloAvatar: GameAvatarId;
  setSoloAvatar: (avatar: GameAvatarId) => void;
  duelAvatars: [GameAvatarId, GameAvatarId];
  setDuelAvatars: (avatars: [GameAvatarId, GameAvatarId]) => void;
  squadTeamsConfig: {
    team1Name: string;
    team1Avatar: GameAvatarId;
    team1Members: SquadPlayerConfig[];
    team2Name: string;
    team2Avatar: GameAvatarId;
    team2Members: SquadPlayerConfig[];
  };
  setSquadTeamsConfig: (config: AppState['squadTeamsConfig']) => void;
  gameSettings: GameSessionSettings;
  setGameSettings: (updates: Partial<GameSessionSettings>) => void;
  recentQuestionIds: string[];
  addRecentQuestionIds: (ids: string[]) => void;
  gameSessions: GameSessionRecord[];
  leaderboardEntries: LeaderboardEntry[];
  firebaseLeaderboardEntries: LeaderboardEntry[];
  firebaseGameSessions: GameSessionRecord[];
  firebaseLeaderboardStatus: FirebaseRealtimeStatus;
  firebaseStatusDetail: string | null;
  currentPlayerUid: string | null;
  isRtdbConnected: boolean;
  setFirebaseLeaderboardEntries: (entries: LeaderboardEntry[]) => void;
  setFirebaseGameSessions: (sessions: GameSessionRecord[]) => void;
  setFirebaseStatus: (status: FirebaseRealtimeStatus, detail?: string | null) => void;
  setCurrentPlayerUid: (uid: string | null) => void;
  setIsRtdbConnected: (connected: boolean) => void;
  markSessionSyncedToRealtimeDb: (sessionId: string, playerUid?: string) => void;
  saveCompletedGameSession: (session: GameSessionRecord) => void;
  clearDemoLeaderboard: () => void;
}

const DEFAULT_GAME_SETTINGS: GameSessionSettings = {
  questionCount: 10,
  difficulty: 'progressive',
  topics: ['Evaporasi', 'Kondensasi', 'Presipitasi', 'Pengumpulan', 'Transpirasi'],
  challengeTypes: [
    'quick-quiz',
    'drag-cycle',
    'match-process',
    'true-false',
    'sequence-puzzle',
    'find-process',
    'mystery-wheel',
    'build-world',
  ],
  timeLimitSeconds: 20,
  arenaMode: 'random',
  shuffleQuestions: true,
  duelSimultaneous: true,
  squadTeam1Name: 'TEAM AQUA',
  squadTeam2Name: 'TEAM OCEAN',
  squadMemberCount: 4,
  enableTieBreaker: true,
  saveToLeaderboard: true,
};

const DEFAULT_SQUAD_MEMBERS: SquadMember[] = [
  { id: 'm1', name: 'Siswa 1', role: 'Explorer', scoreContributed: 0, turnsCompleted: 0 },
  { id: 'm2', name: 'Siswa 2', role: 'Scientist', scoreContributed: 0, turnsCompleted: 0 },
  { id: 'm3', name: 'Siswa 3', role: 'Builder', scoreContributed: 0, turnsCompleted: 0 },
  { id: 'm4', name: 'Siswa 4', role: 'Navigator', scoreContributed: 0, turnsCompleted: 0 },
];

const DEFAULT_SQUAD_TEAMS_CONFIG: AppState['squadTeamsConfig'] = {
  team1Name: 'TEAM AQUA',
  team1Avatar: 'aqua',
  team1Members: [
    { id: 't1-1', name: 'Raka', avatar: 'aqua' },
    { id: 't1-2', name: 'Nadia', avatar: 'cloudy' },
    { id: 't1-3', name: 'Bima', avatar: 'sunny' },
    { id: 't1-4', name: 'Ayu', avatar: 'flora' },
  ],
  team2Name: 'TEAM OCEAN',
  team2Avatar: 'rainy',
  team2Members: [
    { id: 't2-1', name: 'Siti', avatar: 'rainy' },
    { id: 't2-2', name: 'Dimas', avatar: 'sunny' },
    { id: 't2-3', name: 'Tari', avatar: 'flora' },
    { id: 't2-4', name: 'Bagus', avatar: 'cloudy' },
  ],
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      isMuted: false,
      toggleMute: () => {
        const next = !get().isMuted;
        audioService.setMuted(next);
        set({ isMuted: next });
      },

      activeMode: 'solo',
      setActiveMode: (mode) => set({ activeMode: mode }),

      soloPlayer: { nickname: 'Penjelajah Aqua', studentNumber: '01' },
      setSoloPlayer: (player) => set({ soloPlayer: player }),

      duelPlayers: [
        { id: 'p1', name: 'Pemain 1', score: 0, correctCount: 0, wrongCount: 0 },
        { id: 'p2', name: 'Pemain 2', score: 0, correctCount: 0, wrongCount: 0 },
      ],
      setDuelNames: (p1Name, p2Name) =>
        set((state) => ({
          duelPlayers: [
            { ...state.duelPlayers[0], name: p1Name || 'Pemain 1', score: 0, correctCount: 0, wrongCount: 0 },
            { ...state.duelPlayers[1], name: p2Name || 'Pemain 2', score: 0, correctCount: 0, wrongCount: 0 },
          ],
        })),

      squadTeam: {
        teamName: 'Tim Samudra',
        members: DEFAULT_SQUAD_MEMBERS,
        totalScore: 0,
        currentTurnIndex: 0,
      },
      setSquadTeam: (teamName, members) =>
        set({
          squadTeam: {
            teamName: teamName || 'Tim Samudra',
            members,
            totalScore: 0,
            currentTurnIndex: 0,
          },
        }),

      completedMaterials: [],
      markMaterialCompleted: (id) =>
        set((state) => {
          if (state.completedMaterials.includes(id)) return state;
          return { completedMaterials: [...state.completedMaterials, id] };
        }),

      exploredRegions: [],
      markRegionExplored: (id) =>
        set((state) => {
          const nextRegions = state.exploredRegions.includes(id)
            ? state.exploredRegions
            : [...state.exploredRegions, id];
          const badgeMap: Partial<Record<RegionId, string>> = {
            'sunlight-island': 'evaporation-explorer',
            'cloud-kingdom': 'cloud-creator',
            'rainy-mountain': 'rain-master',
            'river-valley': 'water-collector',
          };
          const newBadge = badgeMap[id];
          const nextBadges =
            newBadge && !state.unlockedBadges.includes(newBadge)
              ? [...state.unlockedBadges, newBadge]
              : state.unlockedBadges;
          return { exploredRegions: nextRegions, unlockedBadges: nextBadges };
        }),

      completedMissions: [],
      completeMission: (missionId, score, stars) =>
        set((state) => {
          const alreadyDone = state.completedMissions.includes(missionId);
          const nextMissions = alreadyDone
            ? state.completedMissions
            : [...state.completedMissions, missionId];
          const nextScore = alreadyDone ? state.totalScore : state.totalScore + score;
          const nextStars = alreadyDone ? state.totalStars : state.totalStars + stars;
          const nextBest = Math.max(state.personalBestScore, nextScore);
          const missionBadges: Record<string, string> = {
            'the-rising-water': 'evaporation-explorer',
            'the-cloud-maker': 'cloud-creator',
            'the-falling-rain': 'rain-master',
            'back-to-earth': 'water-collector',
          };
          const earned = missionBadges[missionId];
          let nextBadges =
            earned && !state.unlockedBadges.includes(earned)
              ? [...state.unlockedBadges, earned]
              : [...state.unlockedBadges];
          if (nextMissions.length >= 5 && !nextBadges.includes('master-of-water')) {
            nextBadges = [...nextBadges, 'master-of-water'];
          }
          return {
            completedMissions: nextMissions,
            totalScore: nextScore,
            totalStars: nextStars,
            personalBestScore: nextBest,
            unlockedBadges: nextBadges,
          };
        }),

      completedGames: [],
      markGameCompleted: (gameId) =>
        set((state) => {
          const nextGames = state.completedGames.includes(gameId)
            ? state.completedGames
            : [...state.completedGames, gameId];
          let nextBadges = [...state.unlockedBadges];
          if (nextGames.length >= 4 && !nextBadges.includes('water-hero')) {
            nextBadges.push('water-hero');
          }
          if (state.activeMode === 'squad' && !nextBadges.includes('teamwork-hero')) {
            nextBadges.push('teamwork-hero');
          }
          return { completedGames: nextGames, unlockedBadges: nextBadges };
        }),

      unlockedBadges: [],
      unlockBadge: (badgeId) =>
        set((state) =>
          state.unlockedBadges.includes(badgeId)
            ? state
            : { unlockedBadges: [...state.unlockedBadges, badgeId] },
        ),

      totalScore: 0,
      personalBestScore: 0,
      totalStars: 0,
      addScoreAndStars: (points, stars = 0) =>
        set((state) => {
          const nextScore = state.totalScore + points;
          const nextStars = state.totalStars + stars;
          let nextBadges = [...state.unlockedBadges];
          if (nextStars >= 10 && !nextBadges.includes('water-hero')) {
            nextBadges.push('water-hero');
          }
          return {
            totalScore: nextScore,
            totalStars: nextStars,
            personalBestScore: Math.max(state.personalBestScore, nextScore),
            unlockedBadges: nextBadges,
          };
        }),

      resultsHistory: [],
      saveGameResult: (record) =>
        set((state) => {
          let nextBadges = [...state.unlockedBadges];
          if (record.mode === 'squad' && !nextBadges.includes('teamwork-hero')) {
            nextBadges.push('teamwork-hero');
          }

          let participants: GameParticipantResult[] = [];
          let winnerName: string | undefined;
          let isDraw = false;

          if (record.mode === 'solo' && record.solo) {
            const totalAns = Math.max(1, record.solo.correctCount + record.solo.wrongCount);
            const accuracy = Math.round((record.solo.correctCount / totalAns) * 100);
            participants = [
              {
                participantId: 'solo',
                name: record.solo.nickname || 'Penjelajah Aqua',
                avatar: state.soloAvatar,
                score: record.solo.score,
                speedBonus: 0,
                specialBonus: 0,
                collaborationBonus: 0,
                correctCount: record.solo.correctCount,
                wrongCount: record.solo.wrongCount,
                totalAnswered: record.solo.correctCount + record.solo.wrongCount,
                accuracy,
                totalTimeMs: 60000,
              },
            ];
            winnerName = record.solo.nickname || 'Penjelajah Aqua';
          } else if (record.mode === 'duel' && record.duel) {
            const { p1, p2, winner } = record.duel;
            const p1Total = Math.max(1, p1.correctCount + p1.wrongCount);
            const p2Total = Math.max(1, p2.correctCount + p2.wrongCount);
            participants = [
              {
                participantId: 'p1',
                name: p1.name || 'Pemain 1',
                avatar: state.duelAvatars[0],
                score: p1.score,
                speedBonus: 0,
                specialBonus: 0,
                collaborationBonus: 0,
                correctCount: p1.correctCount,
                wrongCount: p1.wrongCount,
                totalAnswered: p1.correctCount + p1.wrongCount,
                accuracy: Math.round((p1.correctCount / p1Total) * 100),
                totalTimeMs: 60000,
              },
              {
                participantId: 'p2',
                name: p2.name || 'Pemain 2',
                avatar: state.duelAvatars[1],
                score: p2.score,
                speedBonus: 0,
                specialBonus: 0,
                collaborationBonus: 0,
                correctCount: p2.correctCount,
                wrongCount: p2.wrongCount,
                totalAnswered: p2.correctCount + p2.wrongCount,
                accuracy: Math.round((p2.correctCount / p2Total) * 100),
                totalTimeMs: 60000,
              },
            ];
            if (winner === 'draw') isDraw = true;
            else winnerName = winner === 'p1' ? p1.name : p2.name;
          } else if (record.mode === 'squad' && record.squad) {
            participants = [
              {
                participantId: 't1',
                name: record.squad.teamName || 'Tim Samudra',
                teamName: record.squad.teamName || 'Tim Samudra',
                avatar: state.squadTeamsConfig.team1Avatar,
                members: record.squad.members.map((m) => ({
                  name: m.name,
                  role: m.role,
                  scoreContributed: m.scoreContributed,
                })),
                score: record.squad.totalScore,
                speedBonus: 0,
                specialBonus: 0,
                collaborationBonus: 0,
                correctCount: Math.max(1, record.squad.missionsCompleted),
                wrongCount: 0,
                totalAnswered: Math.max(1, record.squad.missionsCompleted),
                accuracy: 100,
                totalTimeMs: 60000,
              },
            ];
            winnerName = record.squad.teamName || 'Tim Samudra';
          }

          let nextSessions = state.gameSessions;
          let nextLeaderboard = state.leaderboardEntries;

          if (
            participants.length > 0 &&
            !state.gameSessions.some((s) => s.sessionId === record.id)
          ) {
            const playerUid = state.currentPlayerUid || undefined;
            const completedStages = [record.gameTitle];
            const classicSession: GameSessionRecord = {
              sessionId: record.id,
              playerUid,
              mode: record.mode,
              status: 'completed',
              arenaId: 'sunlight-island',
              completedStages,
              startedAt: record.playedAt,
              completedAt: record.playedAt,
              durationSeconds: 60,
              settings: state.gameSettings,
              participants,
              answers: [],
              winnerName,
              isDraw,
              masteredTopics: [],
              reviewTopics: [],
              storageMode: 'demo-local',
              syncedToRealtimeDb: false,
            };
            nextSessions = [classicSession, ...state.gameSessions].slice(0, 60);

            if (state.gameSettings.saveToLeaderboard) {
              const classObj = state.classes.find((c) => c.id === state.gameSettings.classId);
              const entries: LeaderboardEntry[] = [];
              if (record.mode === 'solo' && participants[0]) {
                const p = participants[0];
                entries.push({
                  id: `lb_${record.id}_solo`,
                  sessionId: record.id,
                  playerUid,
                  mode: 'solo',
                  participantName: p.name,
                  avatar: p.avatar,
                  score: p.score,
                  accuracy: p.accuracy,
                  durationSeconds: 60,
                  correctCount: p.correctCount,
                  wrongCount: p.wrongCount,
                  completedStages,
                  isWinner: true,
                  classId: state.gameSettings.classId,
                  className: classObj?.name,
                  playedAt: record.playedAt,
                  storageMode: 'demo-local',
                });
              } else if (record.mode === 'duel' && participants.length >= 2) {
                const [p1, p2] = participants;
                entries.push(
                  {
                    id: `lb_${record.id}_p1`,
                    sessionId: record.id,
                    playerUid,
                    mode: 'duel',
                    participantName: p1.name,
                    avatar: p1.avatar,
                    opponentName: p2.name,
                    opponentScore: p2.score,
                    isDraw,
                    isWinner: !isDraw && p1.score > p2.score,
                    score: p1.score,
                    accuracy: p1.accuracy,
                    durationSeconds: 60,
                    correctCount: p1.correctCount,
                    wrongCount: p1.wrongCount,
                    completedStages,
                    classId: state.gameSettings.classId,
                    className: classObj?.name,
                    playedAt: record.playedAt,
                    storageMode: 'demo-local',
                  },
                  {
                    id: `lb_${record.id}_p2`,
                    sessionId: record.id,
                    playerUid,
                    mode: 'duel',
                    participantName: p2.name,
                    avatar: p2.avatar,
                    opponentName: p1.name,
                    opponentScore: p1.score,
                    isDraw,
                    isWinner: !isDraw && p2.score > p1.score,
                    score: p2.score,
                    accuracy: p2.accuracy,
                    durationSeconds: 60,
                    correctCount: p2.correctCount,
                    wrongCount: p2.wrongCount,
                    completedStages,
                    classId: state.gameSettings.classId,
                    className: classObj?.name,
                    playedAt: record.playedAt,
                    storageMode: 'demo-local',
                  },
                );
              } else if (record.mode === 'squad' && participants[0]) {
                const t1 = participants[0];
                entries.push({
                  id: `lb_${record.id}_t1`,
                  sessionId: record.id,
                  playerUid,
                  mode: 'squad',
                  participantName: t1.teamName || t1.name,
                  teamName: t1.teamName || t1.name,
                  avatar: t1.avatar,
                  isDraw: false,
                  isWinner: true,
                  score: t1.score,
                  accuracy: t1.accuracy,
                  durationSeconds: 60,
                  correctCount: t1.correctCount,
                  wrongCount: t1.wrongCount,
                  completedStages,
                  classId: state.gameSettings.classId,
                  className: classObj?.name,
                  playedAt: record.playedAt,
                  storageMode: 'demo-local',
                });
              }
              nextLeaderboard = [...entries, ...state.leaderboardEntries].slice(0, 120);
            }
          }

          return {
            resultsHistory: [record, ...state.resultsHistory].slice(0, 30),
            gameSessions: nextSessions,
            leaderboardEntries: nextLeaderboard,
            unlockedBadges: nextBadges,
          };
        }),

      evaluationAttempts: [],
      saveEvaluationAttempt: (attempt) =>
        set((state) => {
          let nextBadges = [...state.unlockedBadges];
          if (
            attempt.score >= 80 &&
            state.completedMissions.length >= 5 &&
            !nextBadges.includes('master-of-water')
          ) {
            nextBadges.push('master-of-water');
          }
          return {
            evaluationAttempts: [attempt, ...state.evaluationAttempts].slice(0, 20),
            unlockedBadges: nextBadges,
          };
        }),

      questionBank: EVALUATION_QUESTIONS,
      setQuestionBank: (questions) => set({ questionBank: questions }),
      addCustomQuestion: (question) =>
        set((state) => ({
          questionBank: [...state.questionBank, question],
        })),

      teacher: null,
      isDemoMode: false,
      allowFreeAccess: false,
      setAllowFreeAccess: (allow) => set({ allowFreeAccess: allow }),
      setTeacherAuth: (teacher, isDemo = false) =>
        set((state) => ({
          teacher,
          isDemoMode: isDemo,
          classes: state.classes.length === 0 ? DEFAULT_GRADE5_CLASSES : state.classes,
          students: state.students.length === 0 ? DEFAULT_GRADE5_STUDENTS : state.students,
          sessions: state.sessions.length === 0 ? DEFAULT_SESSIONS : state.sessions,
        })),

      classes: DEFAULT_GRADE5_CLASSES,
      setClasses: (classes) => set({ classes }),
      addClass: (cls) => set((state) => ({ classes: [cls, ...state.classes] })),
      updateClass: (cls) =>
        set((state) => ({
          classes: state.classes.map((c) => (c.id === cls.id ? cls : c)),
        })),
      deleteClass: (id) =>
        set((state) => ({
          classes: state.classes.filter((c) => c.id !== id),
          students: state.students.filter((s) => s.classId !== id),
        })),

      students: DEFAULT_GRADE5_STUDENTS,
      setStudents: (students) =>
        set((state) => ({
          students,
          classes: syncClassCounts(state.classes, students),
        })),
      addStudent: (student) =>
        set((state) => {
          const nextStudents = [student, ...state.students];
          return {
            students: nextStudents,
            classes: syncClassCounts(state.classes, nextStudents),
          };
        }),
      updateStudent: (student) =>
        set((state) => {
          const nextStudents = state.students.map((s) => (s.id === student.id ? student : s));
          return {
            students: nextStudents,
            classes: syncClassCounts(state.classes, nextStudents),
          };
        }),
      deleteStudent: (id) =>
        set((state) => {
          const nextStudents = state.students.filter((s) => s.id !== id);
          return {
            students: nextStudents,
            classes: syncClassCounts(state.classes, nextStudents),
          };
        }),
      addStudentsBatch: (batch) =>
        set((state) => {
          const nextStudents = [...batch, ...state.students];
          return {
            students: nextStudents,
            classes: syncClassCounts(state.classes, nextStudents),
          };
        }),

      sessions: DEFAULT_SESSIONS,
      setSessions: (sessions) => set({ sessions }),
      addSession: (session) => set((state) => ({ sessions: [session, ...state.sessions] })),
      updateSessionStatus: (sessionCode, updates) =>
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.sessionCode === sessionCode ? { ...s, ...updates } : s,
          ),
        })),

      resetDemoProgress: () =>
        set({
          completedMaterials: [],
          exploredRegions: [],
          completedMissions: [],
          completedGames: [],
          unlockedBadges: [],
          totalScore: 0,
          totalStars: 0,
          resultsHistory: [],
          evaluationAttempts: [],
        }),

      soloAvatar: 'aqua',
      setSoloAvatar: (avatar) => set({ soloAvatar: avatar }),
      duelAvatars: ['aqua', 'sunny'],
      setDuelAvatars: (avatars) => set({ duelAvatars: avatars }),
      squadTeamsConfig: DEFAULT_SQUAD_TEAMS_CONFIG,
      setSquadTeamsConfig: (config) => set({ squadTeamsConfig: config }),
      gameSettings: DEFAULT_GAME_SETTINGS,
      setGameSettings: (updates) =>
        set((state) => ({
          gameSettings: { ...state.gameSettings, ...updates },
        })),
      recentQuestionIds: [],
      addRecentQuestionIds: (ids) =>
        set((state) => ({
          recentQuestionIds: Array.from(new Set([...ids, ...state.recentQuestionIds])).slice(0, 30),
        })),
      gameSessions: [],
      leaderboardEntries: [],
      firebaseLeaderboardEntries: [],
      firebaseGameSessions: [],
      firebaseLeaderboardStatus: 'CONNECTING',
      firebaseStatusDetail: null,
      currentPlayerUid: null,
      isRtdbConnected: false,
      setFirebaseLeaderboardEntries: (entries) =>
        set({ firebaseLeaderboardEntries: entries }),
      setFirebaseGameSessions: (sessions) =>
        set({ firebaseGameSessions: sessions }),
      setFirebaseStatus: (status, detail = null) =>
        set({ firebaseLeaderboardStatus: status, firebaseStatusDetail: detail }),
      setCurrentPlayerUid: (uid) => set({ currentPlayerUid: uid }),
      setIsRtdbConnected: (connected) => set({ isRtdbConnected: connected }),
      markSessionSyncedToRealtimeDb: (sessionId, playerUid) =>
        set((state) => ({
          gameSessions: state.gameSessions.map((s) =>
            s.sessionId === sessionId
              ? {
                  ...s,
                  syncedToRealtimeDb: true,
                  storageMode: 'rtdb',
                  ...(playerUid ? { playerUid } : {}),
                }
              : s,
          ),
          leaderboardEntries: state.leaderboardEntries.map((e) =>
            e.sessionId === sessionId
              ? {
                  ...e,
                  storageMode: 'rtdb',
                  ...(playerUid ? { playerUid } : {}),
                }
              : e,
          ),
        })),
      saveCompletedGameSession: (session) =>
        set((state) => {
          // Strict completion & duplicate sessionId prevention
          if (session.status !== 'completed') return state;
          if (state.gameSessions.some((s) => s.sessionId === session.sessionId)) {
            return state;
          }

          const resolvedUid = session.playerUid || state.currentPlayerUid || undefined;
          const normalizedSession: GameSessionRecord = {
            ...session,
            playerUid: resolvedUid,
            syncedToRealtimeDb: session.syncedToRealtimeDb ?? false,
          };

          const nextSessions = [normalizedSession, ...state.gameSessions].slice(0, 60);

          let nextLeaderboard = [...state.leaderboardEntries];
          const classObj = state.classes.find((c) => c.id === session.settings.classId);

          if (session.settings.saveToLeaderboard) {
            const newEntries: LeaderboardEntry[] = [];
            if (session.mode === 'solo' && session.participants[0]) {
              const p = session.participants[0];
              newEntries.push({
                id: `lb_${session.sessionId}_${p.participantId}`,
                sessionId: session.sessionId,
                playerUid: resolvedUid,
                mode: 'solo',
                participantName: p.name,
                avatar: p.avatar,
                score: p.score,
                accuracy: p.accuracy,
                durationSeconds: session.durationSeconds,
                correctCount: p.correctCount,
                wrongCount: p.wrongCount,
                completedStages: session.completedStages,
                isWinner: true,
                classId: session.settings.classId,
                className: classObj?.name,
                playedAt: session.completedAt,
                storageMode: session.storageMode,
              });
            } else if (session.mode === 'duel' && session.participants.length >= 2) {
              const [p1, p2] = session.participants;
              const p1Won = !session.isDraw && p1.score > p2.score;
              const p2Won = !session.isDraw && p2.score > p1.score;
              newEntries.push({
                id: `lb_${session.sessionId}_p1`,
                sessionId: session.sessionId,
                playerUid: resolvedUid,
                mode: 'duel',
                participantName: p1.name,
                avatar: p1.avatar,
                opponentName: p2.name,
                opponentScore: p2.score,
                isDraw: session.isDraw,
                isWinner: p1Won,
                score: p1.score,
                accuracy: p1.accuracy,
                durationSeconds: session.durationSeconds,
                correctCount: p1.correctCount,
                wrongCount: p1.wrongCount,
                completedStages: session.completedStages,
                classId: session.settings.classId,
                className: classObj?.name,
                playedAt: session.completedAt,
                storageMode: session.storageMode,
              });
              newEntries.push({
                id: `lb_${session.sessionId}_p2`,
                sessionId: session.sessionId,
                playerUid: resolvedUid,
                mode: 'duel',
                participantName: p2.name,
                avatar: p2.avatar,
                opponentName: p1.name,
                opponentScore: p1.score,
                isDraw: session.isDraw,
                isWinner: p2Won,
                score: p2.score,
                accuracy: p2.accuracy,
                durationSeconds: session.durationSeconds,
                correctCount: p2.correctCount,
                wrongCount: p2.wrongCount,
                completedStages: session.completedStages,
                classId: session.settings.classId,
                className: classObj?.name,
                playedAt: session.completedAt,
                storageMode: session.storageMode,
              });
            } else if (session.mode === 'squad' && session.participants.length >= 2) {
              const [t1, t2] = session.participants;
              newEntries.push({
                id: `lb_${session.sessionId}_t1`,
                sessionId: session.sessionId,
                playerUid: resolvedUid,
                mode: 'squad',
                participantName: t1.teamName || t1.name,
                teamName: t1.teamName || t1.name,
                avatar: t1.avatar,
                opponentName: t2.teamName || t2.name,
                opponentScore: t2.score,
                isDraw: session.isDraw,
                isWinner: !session.isDraw && t1.score > t2.score,
                score: t1.score,
                accuracy: t1.accuracy,
                durationSeconds: session.durationSeconds,
                correctCount: t1.correctCount,
                wrongCount: t1.wrongCount,
                completedStages: session.completedStages,
                classId: session.settings.classId,
                className: classObj?.name,
                playedAt: session.completedAt,
                storageMode: session.storageMode,
              });
              newEntries.push({
                id: `lb_${session.sessionId}_t2`,
                sessionId: session.sessionId,
                playerUid: resolvedUid,
                mode: 'squad',
                participantName: t2.teamName || t2.name,
                teamName: t2.teamName || t2.name,
                avatar: t2.avatar,
                opponentName: t1.teamName || t1.name,
                opponentScore: t1.score,
                isDraw: session.isDraw,
                isWinner: !session.isDraw && t2.score > t1.score,
                score: t2.score,
                accuracy: t2.accuracy,
                durationSeconds: session.durationSeconds,
                correctCount: t2.correctCount,
                wrongCount: t2.wrongCount,
                completedStages: session.completedStages,
                classId: session.settings.classId,
                className: classObj?.name,
                playedAt: session.completedAt,
                storageMode: session.storageMode,
              });
            } else if (session.mode === 'squad' && session.participants[0]) {
              const t1 = session.participants[0];
              newEntries.push({
                id: `lb_${session.sessionId}_t1`,
                sessionId: session.sessionId,
                playerUid: resolvedUid,
                mode: 'squad',
                participantName: t1.teamName || t1.name,
                teamName: t1.teamName || t1.name,
                avatar: t1.avatar,
                isDraw: false,
                isWinner: true,
                score: t1.score,
                accuracy: t1.accuracy,
                durationSeconds: session.durationSeconds,
                correctCount: t1.correctCount,
                wrongCount: t1.wrongCount,
                completedStages: session.completedStages,
                classId: session.settings.classId,
                className: classObj?.name,
                playedAt: session.completedAt,
                storageMode: session.storageMode,
              });
            }
            nextLeaderboard = [...newEntries, ...nextLeaderboard].slice(0, 120);
          }

          let nextBadges = [...state.unlockedBadges];
          if (session.mode === 'squad' && !nextBadges.includes('teamwork-hero')) {
            nextBadges.push('teamwork-hero');
          }
          const topParticipant = session.participants[0];
          const starsEarned = topParticipant
            ? topParticipant.accuracy >= 85
              ? 3
              : topParticipant.accuracy >= 60
                ? 2
                : 1
            : 1;
          const totalPts = topParticipant ? topParticipant.score : 0;

          return {
            gameSessions: nextSessions,
            leaderboardEntries: nextLeaderboard,
            unlockedBadges: nextBadges,
            totalScore: state.totalScore + totalPts,
            totalStars: state.totalStars + starsEarned,
            personalBestScore: Math.max(state.personalBestScore, state.totalScore + totalPts),
          };
        }),
      clearDemoLeaderboard: () =>
        set({
          gameSessions: [],
          leaderboardEntries: [],
          recentQuestionIds: [],
        }),
    }),
    {
      name: 'water-cycle-storage-v1',
      version: 2,
      migrate: (persistedState: unknown, version: number) => {
        if (!persistedState || typeof persistedState !== 'object') {
          return persistedState as AppState;
        }
        const s = persistedState as Partial<AppState>;
        const existingClasses = Array.isArray(s.classes) ? s.classes : [];
        const hasLegacyDemoClass = existingClasses.some((c) => c.id.startsWith('demo-'));
        const hasBothGrade5 =
          existingClasses.some((c) => c.id === 'kelas-5a') &&
          existingClasses.some((c) => c.id === 'kelas-5b');

        if (version < 2 || hasLegacyDemoClass || !hasBothGrade5) {
          return {
            ...s,
            classes: DEFAULT_GRADE5_CLASSES,
            students: DEFAULT_GRADE5_STUDENTS,
            sessions:
              Array.isArray(s.sessions) && s.sessions.some((se) => !se.isDemo)
                ? s.sessions
                : DEFAULT_SESSIONS,
          } as AppState;
        }
        return persistedState as AppState;
      },
      partialize: (state) => ({
        isMuted: state.isMuted,
        activeMode: state.activeMode,
        soloPlayer: state.soloPlayer,
        soloAvatar: state.soloAvatar,
        duelPlayers: state.duelPlayers,
        duelAvatars: state.duelAvatars,
        squadTeam: state.squadTeam,
        squadTeamsConfig: state.squadTeamsConfig,
        gameSettings: state.gameSettings,
        recentQuestionIds: state.recentQuestionIds,
        gameSessions: state.gameSessions,
        leaderboardEntries: state.leaderboardEntries,
        completedMaterials: state.completedMaterials,
        exploredRegions: state.exploredRegions,
        completedMissions: state.completedMissions,
        completedGames: state.completedGames,
        unlockedBadges: state.unlockedBadges,
        totalScore: state.totalScore,
        personalBestScore: state.personalBestScore,
        totalStars: state.totalStars,
        resultsHistory: state.resultsHistory,
        evaluationAttempts: state.evaluationAttempts,
        questionBank: state.questionBank,
        allowFreeAccess: state.allowFreeAccess,
        classes: state.classes,
        students: state.students,
        sessions: state.sessions,
      }),
    },
  ),
);

export function createSquadMembersFromCount(count: number): SquadMember[] {
  const roles: SquadRole[] = ['Explorer', 'Scientist', 'Builder', 'Navigator', 'Reporter'];
  const clamped = Math.max(3, Math.min(5, count));
  return Array.from({ length: clamped }, (_, i) => ({
    id: `m-${i + 1}`,
    name: `Siswa ${i + 1}`,
    role: roles[i],
    scoreContributed: 0,
    turnsCompleted: 0,
  }));
}
