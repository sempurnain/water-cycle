import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Pause,
  Play,
  SkipForward,
  FastForward,
  HelpCircle,
  Maximize2,
  Minimize2,
  Power,
  Droplets,
  Star,
  Clock,
  Sparkles,
  AlertTriangle,
  Users,
  Swords,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { ARENA_CONFIGS, GAME_QUESTION_BANK } from '../data/gameQuestionBank';
import {
  generateDuoPairedRounds,
  generateSoloDeck,
  generateSquadDecks,
  getSquadRolesForCount,
  mapTeacherQuestionsToRichBank,
  selectArenaForSession,
} from '../engine/questionEngine';
import {
  ChallengeSubmitPayload,
  ChallengeRenderer,
} from '../components/adventure/ChallengeRenderer';
import { AvatarBadge } from '../components/adventure/AvatarBadge';
import { ScenicGameBackdrop } from '../components/adventure/ScenicGameBackdrop';
import {
  GameAnswerRecord,
  GameParticipantResult,
  GameSessionRecord,
  WaterCycleTopic,
} from '../types';
import { audioService } from '../services/audioService';
import {
  saveGameResultToRealtimeDatabase,
  syncCompletedGameAttemptToFirestore,
} from '../services/firebase';

export function AdventurePlayPage() {
  const navigate = useNavigate();
  const {
    activeMode,
    soloPlayer,
    soloAvatar,
    duelPlayers,
    duelAvatars,
    squadTeamsConfig,
    gameSettings,
    questionBank,
    recentQuestionIds,
    addRecentQuestionIds,
    saveCompletedGameSession,
    markSessionSyncedToRealtimeDb,
    setFirebaseStatus,
    currentPlayerUid,
    teacher,
    classes,
  } = useAppStore();

  // Merge built-in bank + teacher custom questions
  const combinedPool = useMemo(() => {
    const custom = mapTeacherQuestionsToRichBank(questionBank);
    return [...GAME_QUESTION_BANK, ...custom];
  }, [questionBank]);

  // Generate session decks ONCE on mount
  const sessionIdRef = useRef(`sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const startedAtRef = useRef(new Date().toISOString());
  const startMsRef = useRef(Date.now());
  const completedRef = useRef(false);

  const arenaId = useMemo(
    () => selectArenaForSession(gameSettings.arenaMode),
    [gameSettings.arenaMode],
  );
  const arenaMeta = useMemo(
    () => ARENA_CONFIGS.find((a) => a.id === arenaId) || ARENA_CONFIGS[0],
    [arenaId],
  );

  const soloDeck = useMemo(() => {
    if (activeMode !== 'solo') return { questions: [], adjustmentNotice: undefined };
    return generateSoloDeck(combinedPool, gameSettings, recentQuestionIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const duoDeck = useMemo(() => {
    if (activeMode !== 'duel') {
      return { rounds: [], tieBreaker: undefined, adjustmentNotice: undefined };
    }
    return generateDuoPairedRounds(combinedPool, gameSettings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const squadDeck = useMemo(() => {
    if (activeMode !== 'squad') return { rounds: [], adjustmentNotice: undefined };
    return generateSquadDecks(combinedPool, gameSettings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const adjustmentNotice =
    soloDeck.adjustmentNotice || duoDeck.adjustmentNotice || squadDeck.adjustmentNotice;

  const totalRounds =
    activeMode === 'solo'
      ? soloDeck.questions.length
      : activeMode === 'duel'
        ? duoDeck.rounds.length
        : squadDeck.rounds.length;

  const [roundIdx, setRoundIdx] = useState(0);
  const [inTieBreaker, setInTieBreaker] = useState(false);

  // Classroom Control states
  const [isPaused, setIsPaused] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Timer per round
  const currentTimerMax = gameSettings.timeLimitSeconds;
  const [timeLeft, setTimeLeft] = useState<number>(currentTimerMax);
  const roundStartMsRef = useRef(Date.now());

  // Solo state
  const [soloScore, setSoloScore] = useState(0);
  const [soloSpeedBonus, setSoloSpeedBonus] = useState(0);
  const [soloSpecialBonus, setSoloSpecialBonus] = useState(0);
  const [soloCorrect, setSoloCorrect] = useState(0);
  const [soloWrong, setSoloWrong] = useState(0);
  const [soloLocked, setSoloLocked] = useState(false);

  // Duo state
  const [p1Score, setP1Score] = useState(0);
  const [p2Score, setP2Score] = useState(0);
  const [p1Correct, setP1Correct] = useState(0);
  const [p2Correct, setP2Correct] = useState(0);
  const [p1Wrong, setP1Wrong] = useState(0);
  const [p2Wrong, setP2Wrong] = useState(0);
  const [p1Locked, setP1Locked] = useState(false);
  const [p2Locked, setP2Locked] = useState(false);
  const [turnActivePlayer, setTurnActivePlayer] = useState<'p1' | 'p2'>('p1');

  // Squad state (Team 1 vs Team 2)
  const squadRoles = useMemo(
    () => getSquadRolesForCount(gameSettings.squadMemberCount),
    [gameSettings.squadMemberCount],
  );
  const [t1Score, setT1Score] = useState(0);
  const [t2Score, setT2Score] = useState(0);
  const [t1Collab, setT1Collab] = useState(0);
  const [t2Collab, setT2Collab] = useState(0);
  const [t1Correct, setT1Correct] = useState(0);
  const [t2Correct, setT2Correct] = useState(0);
  const [t1Wrong, setT1Wrong] = useState(0);
  const [t2Wrong, setT2Wrong] = useState(0);
  const [t1MemberScores, setT1MemberScores] = useState<number[]>(() =>
    Array.from({ length: gameSettings.squadMemberCount }, () => 0),
  );
  const [t2MemberScores, setT2MemberScores] = useState<number[]>(() =>
    Array.from({ length: gameSettings.squadMemberCount }, () => 0),
  );
  const [squadTurnTeam, setSquadTurnTeam] = useState<'t1' | 't2'>('t1');
  const [t1Locked, setT1Locked] = useState(false);
  const [t2Locked, setT2Locked] = useState(false);

  // Answers log
  const [answersLog, setAnswersLog] = useState<GameAnswerRecord[]>([]);

  // Reset per-round lock & timer
  const resetForNextRound = useCallback(() => {
    setSoloLocked(false);
    setP1Locked(false);
    setP2Locked(false);
    setTurnActivePlayer('p1');
    setT1Locked(false);
    setT2Locked(false);
    setSquadTurnTeam('t1');
    setShowExplanation(false);
    setTimeLeft(currentTimerMax);
    roundStartMsRef.current = Date.now();
  }, [currentTimerMax]);

  // Countdown tick
  const isRoundComplete =
    activeMode === 'solo'
      ? soloLocked
      : activeMode === 'duel'
        ? p1Locked && p2Locked
        : t1Locked && t2Locked;

  useEffect(() => {
    if (isPaused || isRoundComplete || confirmEndOpen || totalRounds === 0) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPaused, isRoundComplete, confirmEndOpen, totalRounds]);

  // Auto-lock when timer reaches 0
  useEffect(() => {
    if (timeLeft > 0 || isRoundComplete || totalRounds === 0) return;
    audioService.playError();
    if (activeMode === 'solo' && !soloLocked) {
      const q = soloDeck.questions[roundIdx];
      if (q) {
        setSoloWrong((w) => w + 1);
        setSoloLocked(true);
        setShowExplanation(true);
        setAnswersLog((prev) => [
          ...prev,
          {
            round: roundIdx + 1,
            participantId: 'solo',
            participantName: soloPlayer.nickname,
            questionId: q.id,
            prompt: q.prompt,
            category: q.category,
            challengeType: q.challengeType,
            selectedAnswer: '(Waktu Habis)',
            correctAnswer: q.correctAnswer,
            isCorrect: false,
            pointsEarned: 0,
            responseTimeMs: currentTimerMax * 1000,
            explanation: q.explanation,
          },
        ]);
      }
    } else if (activeMode === 'duel') {
      const pair = inTieBreaker ? duoDeck.tieBreaker : duoDeck.rounds[roundIdx];
      if (pair) {
        if (!p1Locked) {
          setP1Wrong((w) => w + 1);
          setP1Locked(true);
          setAnswersLog((prev) => [
            ...prev,
            {
              round: pair.round,
              participantId: 'p1',
              participantName: duelPlayers[0].name,
              questionId: pair.p1Question.id,
              prompt: pair.p1Question.prompt,
              category: pair.p1Question.category,
              challengeType: pair.p1Question.challengeType,
              selectedAnswer: '(Waktu Habis)',
              correctAnswer: pair.p1Question.correctAnswer,
              isCorrect: false,
              pointsEarned: 0,
              responseTimeMs: currentTimerMax * 1000,
              explanation: pair.p1Question.explanation,
            },
          ]);
        }
        if (!p2Locked) {
          setP2Wrong((w) => w + 1);
          setP2Locked(true);
          setAnswersLog((prev) => [
            ...prev,
            {
              round: pair.round,
              participantId: 'p2',
              participantName: duelPlayers[1].name,
              questionId: pair.p2Question.id,
              prompt: pair.p2Question.prompt,
              category: pair.p2Question.category,
              challengeType: pair.p2Question.challengeType,
              selectedAnswer: '(Waktu Habis)',
              correctAnswer: pair.p2Question.correctAnswer,
              isCorrect: false,
              pointsEarned: 0,
              responseTimeMs: currentTimerMax * 1000,
              explanation: pair.p2Question.explanation,
            },
          ]);
        }
        setShowExplanation(true);
      }
    } else if (activeMode === 'squad') {
      const pair = squadDeck.rounds[roundIdx];
      if (pair) {
        if (!t1Locked) {
          setT1Wrong((w) => w + 1);
          setT1Locked(true);
        }
        if (!t2Locked) {
          setT2Wrong((w) => w + 1);
          setT2Locked(true);
        }
        setShowExplanation(true);
      }
    }
  }, [
    timeLeft,
    isRoundComplete,
    totalRounds,
    activeMode,
    soloLocked,
    p1Locked,
    p2Locked,
    t1Locked,
    t2Locked,
    roundIdx,
    inTieBreaker,
    soloDeck.questions,
    duoDeck.rounds,
    duoDeck.tieBreaker,
    squadDeck.rounds,
    soloPlayer.nickname,
    duelPlayers,
    currentTimerMax,
  ]);

  const finishAndSaveSession = useCallback(
    async (finalAnswers: GameAnswerRecord[], totalsOverride?: {
      p1?: number;
      p2?: number;
      t1?: number;
      t2?: number;
    }) => {
      if (completedRef.current) return;
      completedRef.current = true;
      audioService.playVictory();

      const durationSeconds = Math.max(
        1,
        Math.round((Date.now() - startMsRef.current) / 1000),
      );
      const completedAt = new Date().toISOString();

      // Track used question IDs so next session prioritizes fresh ones
      addRecentQuestionIds(finalAnswers.map((a) => a.questionId));

      // Compute topic mastery
      const topicStats: Record<string, { ok: number; total: number }> = {};
      finalAnswers.forEach((a) => {
        if (!topicStats[a.category]) topicStats[a.category] = { ok: 0, total: 0 };
        topicStats[a.category].total += 1;
        if (a.isCorrect) topicStats[a.category].ok += 1;
      });
      const masteredTopics: WaterCycleTopic[] = [];
      const reviewTopics: WaterCycleTopic[] = [];
      (Object.keys(topicStats) as WaterCycleTopic[]).forEach((topic) => {
        const st = topicStats[topic];
        if (st.total > 0 && st.ok / st.total >= 0.7) {
          masteredTopics.push(topic);
        } else {
          reviewTopics.push(topic);
        }
      });

      const usedClassId = gameSettings.classId;
      const canSyncFirestore = Boolean(
        teacher && !teacher.isDemo && usedClassId && !usedClassId.startsWith('demo-'),
      );

      let participants: GameParticipantResult[] = [];
      let winnerName: string | undefined;
      let isDraw = false;

      if (activeMode === 'solo') {
        const totalAns = Math.max(1, soloCorrect + soloWrong);
        const accuracy = Math.round((soloCorrect / totalAns) * 100);
        const finalScore = totalsOverride?.p1 ?? soloScore;
        participants = [
          {
            participantId: 'solo',
            name: soloPlayer.nickname,
            avatar: soloAvatar,
            score: finalScore,
            speedBonus: soloSpeedBonus,
            specialBonus: soloSpecialBonus,
            collaborationBonus: 0,
            correctCount: soloCorrect,
            wrongCount: soloWrong,
            totalAnswered: soloCorrect + soloWrong,
            accuracy,
            totalTimeMs: durationSeconds * 1000,
          },
        ];
        winnerName = soloPlayer.nickname;
      } else if (activeMode === 'duel') {
        const s1 = totalsOverride?.p1 ?? p1Score;
        const s2 = totalsOverride?.p2 ?? p2Score;
        const p1Total = Math.max(1, p1Correct + p1Wrong);
        const p2Total = Math.max(1, p2Correct + p2Wrong);
        participants = [
          {
            participantId: 'p1',
            name: duelPlayers[0].name,
            avatar: duelAvatars[0],
            score: s1,
            speedBonus: 0,
            specialBonus: 0,
            collaborationBonus: 0,
            correctCount: p1Correct,
            wrongCount: p1Wrong,
            totalAnswered: p1Correct + p1Wrong,
            accuracy: Math.round((p1Correct / p1Total) * 100),
            totalTimeMs: durationSeconds * 1000,
          },
          {
            participantId: 'p2',
            name: duelPlayers[1].name,
            avatar: duelAvatars[1],
            score: s2,
            speedBonus: 0,
            specialBonus: 0,
            collaborationBonus: 0,
            correctCount: p2Correct,
            wrongCount: p2Wrong,
            totalAnswered: p2Correct + p2Wrong,
            accuracy: Math.round((p2Correct / p2Total) * 100),
            totalTimeMs: durationSeconds * 1000,
          },
        ];
        if (s1 > s2) winnerName = duelPlayers[0].name;
        else if (s2 > s1) winnerName = duelPlayers[1].name;
        else isDraw = true;
      } else {
        const s1 = totalsOverride?.t1 ?? t1Score;
        const s2 = totalsOverride?.t2 ?? t2Score;
        const t1Total = Math.max(1, t1Correct + t1Wrong);
        const t2Total = Math.max(1, t2Correct + t2Wrong);
        participants = [
          {
            participantId: 't1',
            name: squadTeamsConfig.team1Name,
            teamName: squadTeamsConfig.team1Name,
            avatar: squadTeamsConfig.team1Avatar,
            members: squadTeamsConfig.team1Members
              .slice(0, gameSettings.squadMemberCount)
              .map((m, idx) => ({
                name: m.name,
                role: squadRoles[idx % squadRoles.length].role,
                scoreContributed: t1MemberScores[idx] || 0,
              })),
            score: s1,
            speedBonus: 0,
            specialBonus: 0,
            collaborationBonus: t1Collab,
            correctCount: t1Correct,
            wrongCount: t1Wrong,
            totalAnswered: t1Correct + t1Wrong,
            accuracy: Math.round((t1Correct / t1Total) * 100),
            totalTimeMs: durationSeconds * 1000,
          },
          {
            participantId: 't2',
            name: squadTeamsConfig.team2Name,
            teamName: squadTeamsConfig.team2Name,
            avatar: squadTeamsConfig.team2Avatar,
            members: squadTeamsConfig.team2Members
              .slice(0, gameSettings.squadMemberCount)
              .map((m, idx) => ({
                name: m.name,
                role: squadRoles[idx % squadRoles.length].role,
                scoreContributed: t2MemberScores[idx] || 0,
              })),
            score: s2,
            speedBonus: 0,
            specialBonus: 0,
            collaborationBonus: t2Collab,
            correctCount: t2Correct,
            wrongCount: t2Wrong,
            totalAnswered: t2Correct + t2Wrong,
            accuracy: Math.round((t2Correct / t2Total) * 100),
            totalTimeMs: durationSeconds * 1000,
          },
        ];
        if (s1 > s2) winnerName = squadTeamsConfig.team1Name;
        else if (s2 > s1) winnerName = squadTeamsConfig.team2Name;
        else isDraw = true;
      }

      const completedStages = Array.from(
        new Set([
          ...finalAnswers.map((a) => String(a.category)),
          arenaMeta.name,
        ]),
      ).slice(0, 10);

      const record: GameSessionRecord = {
        sessionId: sessionIdRef.current,
        playerUid: currentPlayerUid || undefined,
        mode: activeMode,
        status: 'completed',
        arenaId,
        completedStages,
        startedAt: startedAtRef.current,
        completedAt,
        durationSeconds,
        settings: gameSettings,
        participants,
        answers: finalAnswers,
        winnerName,
        isDraw,
        masteredTopics,
        reviewTopics,
        storageMode: 'demo-local',
        syncedToRealtimeDb: false,
        adjustmentNotice,
      };

      saveCompletedGameSession(record);

      const selectedClassObj = classes.find((c) => c.id === usedClassId);

      // Sync to Firebase Realtime Database for ALL players (Anonymous Auth + Teacher)
      const rtdbSyncPromise = saveGameResultToRealtimeDatabase(
        record,
        selectedClassObj?.name,
      ).then((rtdbRes) => {
        if (rtdbRes.synced) {
          markSessionSyncedToRealtimeDb(record.sessionId, rtdbRes.uid);
        } else if (
          rtdbRes.reason === 'permission-denied' ||
          rtdbRes.reason === 'auth-error'
        ) {
          setFirebaseStatus('ERROR', rtdbRes.errorMessage || null);
        }
        return rtdbRes;
      });

      // Wait briefly for instant online sync without blocking offline navigation
      await Promise.race([
        rtdbSyncPromise,
        new Promise((resolve) => window.setTimeout(resolve, 900)),
      ]);

      if (teacher && !teacher.isDemo && canSyncFirestore && usedClassId) {
        const lead = participants[0];
        if (lead && selectedClassObj) {
          void syncCompletedGameAttemptToFirestore({
            attemptId: `att_${sessionIdRef.current}`,
            teacherId: teacher.uid,
            classId: usedClassId,
            studentId: lead.name.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'player',
            title: `${activeMode.toUpperCase()} · ${arenaMeta.name}`,
            score: lead.score,
            maxScore: Math.max(100, totalRounds * 150),
            correctCount: lead.correctCount,
            wrongCount: lead.wrongCount,
          });
        }
      }

      navigate(`/results/${record.sessionId}`);
    },
    [
      activeMode,
      addRecentQuestionIds,
      adjustmentNotice,
      arenaId,
      arenaMeta.name,
      classes,
      currentPlayerUid,
      duelAvatars,
      duelPlayers,
      gameSettings,
      markSessionSyncedToRealtimeDb,
      navigate,
      p1Correct,
      p1Score,
      p1Wrong,
      p2Correct,
      p2Score,
      p2Wrong,
      saveCompletedGameSession,
      setFirebaseStatus,
      soloAvatar,
      soloCorrect,
      soloPlayer.nickname,
      soloScore,
      soloSpecialBonus,
      soloSpeedBonus,
      soloWrong,
      squadRoles,
      squadTeamsConfig,
      t1Collab,
      t1Correct,
      t1MemberScores,
      t1Score,
      t1Wrong,
      t2Collab,
      t2Correct,
      t2MemberScores,
      t2Score,
      t2Wrong,
      teacher,
      totalRounds,
    ],
  );

  // Answer handlers
  const handleSoloAnswer = (payload: ChallengeSubmitPayload) => {
    if (soloLocked) return;
    const q = soloDeck.questions[roundIdx];
    if (!q) return;
    setSoloLocked(true);

    const elapsedMs = Date.now() - roundStartMsRef.current;
    const speedRatio = Math.max(0, timeLeft / currentTimerMax);
    const speedPts = payload.isCorrect ? Math.round(speedRatio * 25) : 0;
    const basePts = payload.isCorrect ? 100 : 0;
    const earned = basePts + speedPts + payload.specialBonus;

    if (payload.isCorrect) {
      setSoloScore((s) => s + earned);
      setSoloSpeedBonus((b) => b + speedPts);
      setSoloSpecialBonus((b) => b + payload.specialBonus);
      setSoloCorrect((c) => c + 1);
    } else {
      // Never harsh penalty on wrong answer
      setSoloWrong((w) => w + 1);
      setShowExplanation(true);
    }

    setAnswersLog((prev) => [
      ...prev,
      {
        round: roundIdx + 1,
        participantId: 'solo',
        participantName: soloPlayer.nickname,
        questionId: q.id,
        prompt: q.prompt,
        category: q.category,
        challengeType: q.challengeType,
        selectedAnswer: payload.selectedAnswer,
        correctAnswer: q.correctAnswer,
        isCorrect: payload.isCorrect,
        pointsEarned: earned,
        responseTimeMs: elapsedMs,
        explanation: q.explanation,
      },
    ]);
  };

  const handleDuoAnswer = (player: 'p1' | 'p2', payload: ChallengeSubmitPayload) => {
    const pair = inTieBreaker ? duoDeck.tieBreaker : duoDeck.rounds[roundIdx];
    if (!pair) return;
    if (player === 'p1' && p1Locked) return;
    if (player === 'p2' && p2Locked) return;

    const q = player === 'p1' ? pair.p1Question : pair.p2Question;
    const playerName = player === 'p1' ? duelPlayers[0].name : duelPlayers[1].name;
    const elapsedMs = Date.now() - roundStartMsRef.current;
    const speedPts = payload.isCorrect ? Math.round((timeLeft / currentTimerMax) * 20) : 0;
    const earned = payload.isCorrect ? q.points + speedPts + payload.specialBonus : 0;

    if (player === 'p1') {
      setP1Locked(true);
      if (payload.isCorrect) {
        setP1Score((s) => s + earned);
        setP1Correct((c) => c + 1);
      } else {
        setP1Wrong((w) => w + 1);
      }
      if (!gameSettings.duelSimultaneous && !p2Locked) {
        setTurnActivePlayer('p2');
      }
    } else {
      setP2Locked(true);
      if (payload.isCorrect) {
        setP2Score((s) => s + earned);
        setP2Correct((c) => c + 1);
      } else {
        setP2Wrong((w) => w + 1);
      }
    }

    setAnswersLog((prev) => [
      ...prev,
      {
        round: pair.round,
        participantId: player,
        participantName: playerName,
        questionId: q.id,
        prompt: q.prompt,
        category: q.category,
        challengeType: q.challengeType,
        selectedAnswer: payload.selectedAnswer,
        correctAnswer: q.correctAnswer,
        isCorrect: payload.isCorrect,
        pointsEarned: earned,
        responseTimeMs: elapsedMs,
        explanation: q.explanation,
      },
    ]);
  };

  const handleSquadAnswer = (team: 't1' | 't2', payload: ChallengeSubmitPayload) => {
    const pair = squadDeck.rounds[roundIdx];
    if (!pair) return;
    if (team === 't1' && t1Locked) return;
    if (team === 't2' && t2Locked) return;

    const q = team === 't1' ? pair.team1Question : pair.team2Question;
    const teamName =
      team === 't1' ? squadTeamsConfig.team1Name : squadTeamsConfig.team2Name;
    const memberIdx = roundIdx % gameSettings.squadMemberCount;
    const collabBonus =
      payload.isCorrect && pair.isCollaborationRound ? 25 : 0;
    const earned = payload.isCorrect ? q.points + payload.specialBonus + collabBonus : 0;
    const elapsedMs = Date.now() - roundStartMsRef.current;

    if (team === 't1') {
      setT1Locked(true);
      if (payload.isCorrect) {
        setT1Score((s) => s + earned);
        setT1Collab((c) => c + collabBonus);
        setT1Correct((c) => c + 1);
        setT1MemberScores((prev) =>
          prev.map((v, idx) => (idx === memberIdx ? v + earned : v)),
        );
      } else {
        setT1Wrong((w) => w + 1);
      }
      if (!t2Locked) setSquadTurnTeam('t2');
    } else {
      setT2Locked(true);
      if (payload.isCorrect) {
        setT2Score((s) => s + earned);
        setT2Collab((c) => c + collabBonus);
        setT2Correct((c) => c + 1);
        setT2MemberScores((prev) =>
          prev.map((v, idx) => (idx === memberIdx ? v + earned : v)),
        );
      } else {
        setT2Wrong((w) => w + 1);
      }
    }

    setAnswersLog((prev) => [
      ...prev,
      {
        round: pair.round,
        participantId: team,
        participantName: teamName,
        questionId: q.id,
        prompt: q.prompt,
        category: q.category,
        challengeType: q.challengeType,
        selectedAnswer: payload.selectedAnswer,
        correctAnswer: q.correctAnswer,
        isCorrect: payload.isCorrect,
        pointsEarned: earned,
        responseTimeMs: elapsedMs,
        explanation: q.explanation,
      },
    ]);
  };

  // Next / Skip handlers
  const advanceRound = () => {
    audioService.playClick();
    if (inTieBreaker) {
      finishAndSaveSession(answersLog);
      return;
    }

    if (roundIdx + 1 < totalRounds) {
      setRoundIdx((i) => i + 1);
      resetForNextRound();
      return;
    }

    // Check Duo Tie-Breaker condition
    if (
      activeMode === 'duel' &&
      p1Score === p2Score &&
      gameSettings.enableTieBreaker &&
      duoDeck.tieBreaker
    ) {
      setInTieBreaker(true);
      resetForNextRound();
      return;
    }

    finishAndSaveSession(answersLog);
  };

  const handleSkipQuestion = () => {
    audioService.playClick();
    if (inTieBreaker) {
      finishAndSaveSession(answersLog);
      return;
    }
    if (roundIdx + 1 < totalRounds) {
      setRoundIdx((i) => i + 1);
      resetForNextRound();
    } else {
      finishAndSaveSession(answersLog);
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  };

  // Empty guard
  if (totalRounds === 0) {
    return (
      <ScenicGameBackdrop imageUrl={arenaMeta.imageUrl} tone="arena" className="flex items-center justify-center p-6">
        <div className="bg-white/95 backdrop-blur-md rounded-3xl p-8 border border-white/75 shadow-2xl max-w-md w-full text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-[#D98A00] mx-auto" />
          <h1 className="font-display text-2xl font-extrabold text-[#24394D]">
            Soal Filter Tidak Mencukupi
          </h1>
          <p className="text-sm text-[#24394D]/75">
            Aktifkan lebih banyak topik atau jenis tantangan di Pengaturan Guru agar permainan dapat dimulai.
          </p>
          <button
            type="button"
            onClick={() => navigate('/learn/games')}
            className="px-6 py-3 rounded-xl bg-[#1677B8] text-white font-display font-bold text-sm cursor-pointer"
          >
            Kembali ke Game Center
          </button>
        </div>
      </ScenicGameBackdrop>
    );
  }

  const waterEnergyPercent =
    activeMode === 'solo'
      ? Math.min(100, Math.round((soloCorrect / Math.max(1, totalRounds)) * 100))
      : activeMode === 'duel'
        ? Math.min(
            100,
            Math.round(((p1Correct + p2Correct) / Math.max(1, totalRounds * 2)) * 100),
          )
        : Math.min(
            100,
            Math.round(((t1Correct + t2Correct) / Math.max(1, totalRounds * 2)) * 100),
          );

  const earnedStars =
    waterEnergyPercent >= 80 ? 3 : waterEnergyPercent >= 50 ? 2 : 1;

  const activeSoloQuestion = soloDeck.questions[roundIdx];
  const activeDuoPair = inTieBreaker ? duoDeck.tieBreaker : duoDeck.rounds[roundIdx];
  const activeSquadPair = squadDeck.rounds[roundIdx];
  const currentMemberIdx = roundIdx % gameSettings.squadMemberCount;
  const activeSquadRole = squadRoles[currentMemberIdx];

  return (
    <ScenicGameBackdrop imageUrl={arenaMeta.imageUrl} tone="arena" className="py-5 sm:py-7">
      <div className="max-w-[1520px] mx-auto px-3 sm:px-6 space-y-5">
        {/* TOP HUD & CLASSROOM CONTROL BAR */}
        <div className="bg-white/94 backdrop-blur-md rounded-2xl px-4 py-3.5 border border-white/75 shadow-xl flex flex-wrap items-center justify-between gap-3">
          {/* Arena + Progress */}
          <div className="flex items-center gap-3">
            <div
              className="px-3.5 py-2 rounded-xl text-white font-display font-extrabold text-xs sm:text-sm tracking-wide shadow-xs"
              style={{ backgroundColor: arenaMeta.accentColor }}
            >
              ARENA: {arenaMeta.name}
            </div>
            <div>
              <p className="text-xs font-extrabold text-[#1677B8]">
                {inTieBreaker
                  ? 'RONDE TIE-BREAKER (PENENTUAN JUARA!)'
                  : `Ronde ${roundIdx + 1} dari ${totalRounds}`}
              </p>
              <div className="flex items-center gap-2 mt-1">
                <div className="w-28 sm:w-40 h-2.5 bg-[#E3F4FC] rounded-full overflow-hidden border border-[#70C8E8]">
                  <div
                    className="h-full bg-[#1677B8] transition-all duration-500"
                    style={{ width: `${Math.round(((roundIdx + 1) / totalRounds) * 100)}%` }}
                  />
                </div>
                <span className="text-xs font-bold text-[#24394D] tabular-nums">
                  {Math.round(((roundIdx + 1) / totalRounds) * 100)}%
                </span>
              </div>
            </div>
          </div>

          {/* Water Energy, Stars, Timer */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3 py-1.5 rounded-xl bg-[#E3F4FC] border border-[#70C8E8] flex items-center gap-2 text-xs font-extrabold text-[#1677B8]">
              <Droplets className="w-4 h-4" />
              <span>Water Energy: {waterEnergyPercent}%</span>
            </div>

            <div className="px-3 py-1.5 rounded-xl bg-[#FFF5D6] border border-[#F4C85A] flex items-center gap-1 text-xs font-extrabold text-[#9A6700]">
              {[1, 2, 3].map((st) => (
                <Star
                  key={st}
                  className={`w-4 h-4 ${
                    st <= earnedStars ? 'text-[#F4C85A] fill-[#F4C85A]' : 'text-[#24394D]/20'
                  }`}
                />
              ))}
            </div>

            <div
              className={`px-3.5 py-1.5 rounded-xl border-2 font-display font-extrabold text-sm tabular-nums inline-flex items-center gap-1.5 ${
                timeLeft <= 5
                  ? 'bg-red-50 border-red-400 text-red-700 animate-pulse'
                  : 'bg-white border-[#24394D]/15 text-[#24394D]'
              }`}
            >
              <Clock className="w-4 h-4 text-[#1677B8]" />
              <span>{timeLeft}s</span>
            </div>
          </div>

          {/* Live Classroom Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                audioService.playClick();
                setIsPaused((p) => !p);
              }}
              className="px-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-xs font-bold text-[#24394D] hover:bg-[#E3F4FC] inline-flex items-center gap-1.5 min-h-[40px] cursor-pointer"
            >
              {isPaused ? <Play className="w-3.5 h-3.5 text-[#4F8A47]" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{isPaused ? 'Lanjutkan' : 'Jeda'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                audioService.playClick();
                setShowExplanation((v) => !v);
              }}
              className="px-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-xs font-bold text-[#24394D] hover:bg-[#E3F4FC] inline-flex items-center gap-1.5 min-h-[40px] cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#1677B8]" />
              <span className="hidden sm:inline">Pembahasan</span>
            </button>

            <button
              type="button"
              onClick={handleSkipQuestion}
              className="px-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-xs font-bold text-[#24394D] hover:bg-[#E3F4FC] inline-flex items-center gap-1.5 min-h-[40px] cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lewati</span>
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              title="Layar Penuh Smartboard"
              className="px-2.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-xs font-bold text-[#24394D] hover:bg-[#E3F4FC] min-h-[40px] cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                audioService.playClick();
                setConfirmEndOpen(true);
              }}
              className="px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 hover:bg-red-100 inline-flex items-center gap-1 min-h-[40px] cursor-pointer"
            >
              <Power className="w-3.5 h-3.5" />
              <span>Akhiri</span>
            </button>
          </div>
        </div>

        {/* Adjustment Notice if bank had fewer items than requested */}
        {adjustmentNotice && roundIdx === 0 && (
          <div className="bg-[#FFF5D6] border border-[#F4C85A] text-[#9A6700] px-4 py-2.5 rounded-xl text-xs font-bold">
            {adjustmentNotice}
          </div>
        )}

        {/* PAUSED BANNER */}
        {isPaused ? (
          <div className="max-w-3xl mx-auto bg-white/95 backdrop-blur-md rounded-3xl p-10 sm:p-12 border border-white/75 text-center space-y-4 shadow-2xl">
            <Pause className="w-12 h-12 text-[#1677B8] mx-auto" />
            <h2 className="font-display text-3xl font-extrabold text-[#24394D]">
              Permainan Dijeda oleh Guru
            </h2>
            <p className="text-sm text-[#24394D]/75 max-w-md mx-auto">
              Timer dihentikan sementara. Gunakan waktu ini untuk berdiskusi bersama kelas sebelum melanjutkan petualangan!
            </p>
            <button
              type="button"
              onClick={() => {
                audioService.playClick();
                setIsPaused(false);
              }}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#1677B8] text-white font-display font-extrabold text-sm hover:bg-[#126298] cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Lanjutkan Permainan</span>
            </button>
          </div>
        ) : (
          <>
            {/* ================= SOLO ADVENTURE STAGE ================= */}
            {activeMode === 'solo' && activeSoloQuestion && (
              <div className="max-w-5xl mx-auto bg-white/95 backdrop-blur-md rounded-3xl p-6 sm:p-8 border border-white/80 shadow-2xl space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
                  <div className="flex items-center gap-3.5">
                    <AvatarBadge avatar={soloAvatar} size="md" />
                    <div>
                      <p className="font-display text-lg sm:text-xl font-extrabold text-[#1D2F40]">
                        {soloPlayer.nickname}
                      </p>
                      <p className="text-xs font-semibold text-[#1677B8]">
                        No. Peserta {soloPlayer.studentNumber} · {activeSoloQuestion.indicator}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-5 tabular-nums">
                    <div className="text-right">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                        Benar / Salah
                      </p>
                      <p className="font-display font-extrabold text-base text-[#1D2F40]">
                        <span className="text-[#3B8249]">{soloCorrect}</span>
                        <span className="text-slate-300 mx-1">/</span>
                        <span className="text-[#D9433B]">{soloWrong}</span>
                      </p>
                    </div>
                    <div className="px-4 py-2 rounded-2xl bg-[#1677B8] text-white text-center shadow-xs">
                      <p className="text-[10px] font-bold uppercase tracking-wider opacity-85">
                        Skor
                      </p>
                      <p className="font-display text-2xl font-extrabold leading-none">
                        {soloScore}
                      </p>
                    </div>
                  </div>
                </div>

                <ChallengeRenderer
                  question={activeSoloQuestion}
                  locked={soloLocked}
                  showExplanation={showExplanation}
                  onAnswer={handleSoloAnswer}
                />

                {soloLocked && (
                  <div className="pt-2 flex justify-end border-t border-slate-200/75">
                    <button
                      type="button"
                      onClick={advanceRound}
                      className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-[#1D2F40] text-white font-display font-extrabold text-sm sm:text-base hover:bg-[#142230] min-h-[52px] shadow-md cursor-pointer"
                    >
                      <span>
                        {roundIdx + 1 < totalRounds
                          ? 'Lanjut ke Tantangan Berikutnya'
                          : 'Selesaikan Misi & Lihat Hasil'}
                      </span>
                      <FastForward className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ================= DUO BATTLE STAGE ================= */}
            {activeMode === 'duel' && activeDuoPair && (
              <div className="space-y-4">
                {/* Fair Random Pairing Header */}
                <div className="bg-white/94 backdrop-blur-md rounded-2xl px-4 sm:px-5 py-3 border border-white/75 shadow-lg flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#1677B8]">
                    <Swords className="w-4 h-4" />
                    <span>
                      Random Question Pairing · Topik: {activeDuoPair.p1Question.category} (Bobot Adil {activeDuoPair.p1Question.points} Poin)
                    </span>
                  </div>
                  <span className="text-xs font-extrabold text-[#1D2F40]">
                    {gameSettings.duelSimultaneous
                      ? 'Mode Bersamaan (Sentuh Panel Masing-masing)'
                      : `Mode Bergiliran · Giliran: ${
                          turnActivePlayer === 'p1' ? duelPlayers[0].name : duelPlayers[1].name
                        }`}
                  </span>
                </div>

                {/* Split-Screen Equal-Height 2-Player Columns */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
                  {/* PLAYER 1 PANEL */}
                  <div
                    className={`bg-white/95 backdrop-blur-md rounded-3xl p-5 sm:p-6 border-2 shadow-xl flex flex-col justify-between gap-4 transition-opacity ${
                      !gameSettings.duelSimultaneous && turnActivePlayer !== 'p1' && !p1Locked
                        ? 'opacity-80 border-white/60'
                        : 'border-[#1677B8]'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
                        <div className="flex items-center gap-3">
                          <AvatarBadge avatar={duelAvatars[0]} size="md" />
                          <div>
                            <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#1677B8]">
                              Pemain 1
                            </span>
                            <h2 className="font-display text-xl font-extrabold text-[#1D2F40]">
                              {duelPlayers[0].name}
                            </h2>
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="font-display text-2xl font-extrabold text-[#1677B8]">
                            {p1Score}
                          </p>
                          <p className="text-xs font-bold text-slate-500">
                            {p1Correct} benar · {p1Wrong} salah
                          </p>
                        </div>
                      </div>

                      <ChallengeRenderer
                        question={activeDuoPair.p1Question}
                        locked={
                          p1Locked || (!gameSettings.duelSimultaneous && turnActivePlayer !== 'p1')
                        }
                        showExplanation={showExplanation || (p1Locked && p2Locked)}
                        compact
                        accentTone="blue"
                        onAnswer={(payload) => handleDuoAnswer('p1', payload)}
                      />
                    </div>
                  </div>

                  {/* PLAYER 2 PANEL */}
                  <div
                    className={`bg-white/95 backdrop-blur-md rounded-3xl p-5 sm:p-6 border-2 shadow-xl flex flex-col justify-between gap-4 transition-opacity ${
                      !gameSettings.duelSimultaneous && turnActivePlayer !== 'p2' && !p2Locked
                        ? 'opacity-80 border-white/60'
                        : 'border-[#F4C85A]'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
                        <div className="flex items-center gap-3">
                          <AvatarBadge avatar={duelAvatars[1]} size="md" />
                          <div>
                            <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#9A6700]">
                              Pemain 2
                            </span>
                            <h2 className="font-display text-xl font-extrabold text-[#1D2F40]">
                              {duelPlayers[1].name}
                            </h2>
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="font-display text-2xl font-extrabold text-[#9A6700]">
                            {p2Score}
                          </p>
                          <p className="text-xs font-bold text-slate-500">
                            {p2Correct} benar · {p2Wrong} salah
                          </p>
                        </div>
                      </div>

                      <ChallengeRenderer
                        question={activeDuoPair.p2Question}
                        locked={
                          p2Locked || (!gameSettings.duelSimultaneous && turnActivePlayer !== 'p2')
                        }
                        showExplanation={showExplanation || (p1Locked && p2Locked)}
                        compact
                        accentTone="amber"
                        onAnswer={(payload) => handleDuoAnswer('p2', payload)}
                      />
                    </div>
                  </div>
                </div>

                {p1Locked && p2Locked && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={advanceRound}
                      className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-[#1D2F40] text-white font-display font-extrabold text-sm sm:text-base hover:bg-[#142230] shadow-xl min-h-[54px] cursor-pointer"
                    >
                      <span>
                        {inTieBreaker
                          ? 'Lihat Pemenang Tie-Breaker!'
                          : roundIdx + 1 < totalRounds
                            ? 'Lanjut Ronde Duel Berikutnya'
                            : p1Score === p2Score &&
                                gameSettings.enableTieBreaker &&
                                duoDeck.tieBreaker
                              ? 'Skor Seri! Masuk Ronde Tie-Breaker!'
                              : 'Lihat Pemenang Duel!'}
                      </span>
                      <FastForward className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ================= SQUAD MISSION STAGE ================= */}
            {activeMode === 'squad' && activeSquadPair && (
              <div className="space-y-4">
                {/* Role Rotation & Mission Mode Banner */}
                <div className="bg-white/94 backdrop-blur-md rounded-2xl px-4 sm:px-5 py-3.5 border border-white/75 shadow-lg flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#E7F5E5] text-[#3B8249] flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-extrabold text-[#1677B8]">
                        {activeSquadPair.challengeModeLabel}
                        {activeSquadPair.isCollaborationRound && ' · Bonus Kolaborasi +25'}
                      </p>
                      <p className="text-sm font-extrabold text-[#1D2F40]">
                        Peran Ronde Ini: {activeSquadRole.role} ({activeSquadRole.responsibility})
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-extrabold text-[#1677B8]">
                    Giliran Aktif:{' '}
                    {squadTurnTeam === 't1'
                      ? `${squadTeamsConfig.team1Name} (${squadTeamsConfig.team1Members[currentMemberIdx]?.name || 'Anggota'})`
                      : `${squadTeamsConfig.team2Name} (${squadTeamsConfig.team2Members[currentMemberIdx]?.name || 'Anggota'})`}
                  </span>
                </div>

                {/* Equal-Height Team 1 vs Team 2 Scoreboard & Active Challenges */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
                  {/* TEAM 1 */}
                  <div
                    className={`bg-white/95 backdrop-blur-md rounded-3xl p-5 sm:p-6 border-2 shadow-xl flex flex-col justify-between gap-4 transition-opacity ${
                      squadTurnTeam === 't1' || t1Locked
                        ? 'border-[#1677B8]'
                        : 'border-white/60 opacity-80'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
                        <div className="flex items-center gap-3">
                          <AvatarBadge avatar={squadTeamsConfig.team1Avatar} size="md" />
                          <div>
                            <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#1677B8]">
                              {squadTeamsConfig.team1Name}
                            </span>
                            <p className="font-display font-extrabold text-base text-[#1D2F40]">
                              {squadTeamsConfig.team1Members[currentMemberIdx]?.name || 'Anggota'} ·{' '}
                              {activeSquadRole.role}
                            </p>
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="font-display text-2xl font-extrabold text-[#1677B8]">
                            {t1Score}
                          </p>
                          <p className="text-[11px] font-bold text-[#3B8249]">
                            Kolaborasi: +{t1Collab}
                          </p>
                        </div>
                      </div>

                      <ChallengeRenderer
                        question={activeSquadPair.team1Question}
                        locked={t1Locked || squadTurnTeam !== 't1'}
                        showExplanation={showExplanation || (t1Locked && t2Locked)}
                        compact
                        accentTone="blue"
                        onAnswer={(payload) => handleSquadAnswer('t1', payload)}
                      />
                    </div>
                  </div>

                  {/* TEAM 2 */}
                  <div
                    className={`bg-white/95 backdrop-blur-md rounded-3xl p-5 sm:p-6 border-2 shadow-xl flex flex-col justify-between gap-4 transition-opacity ${
                      squadTurnTeam === 't2' || t2Locked
                        ? 'border-[#4F8A47]'
                        : 'border-white/60 opacity-80'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
                        <div className="flex items-center gap-3">
                          <AvatarBadge avatar={squadTeamsConfig.team2Avatar} size="md" />
                          <div>
                            <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#3B8249]">
                              {squadTeamsConfig.team2Name}
                            </span>
                            <p className="font-display font-extrabold text-base text-[#1D2F40]">
                              {squadTeamsConfig.team2Members[currentMemberIdx]?.name || 'Anggota'} ·{' '}
                              {activeSquadRole.role}
                            </p>
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="font-display text-2xl font-extrabold text-[#3B8249]">
                            {t2Score}
                          </p>
                          <p className="text-[11px] font-bold text-[#1677B8]">
                            Kolaborasi: +{t2Collab}
                          </p>
                        </div>
                      </div>

                      <ChallengeRenderer
                        question={activeSquadPair.team2Question}
                        locked={t2Locked || squadTurnTeam !== 't2'}
                        showExplanation={showExplanation || (t1Locked && t2Locked)}
                        compact
                        accentTone="green"
                        onAnswer={(payload) => handleSquadAnswer('t2', payload)}
                      />
                    </div>
                  </div>
                </div>

                {t1Locked && t2Locked && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={advanceRound}
                      className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-[#1D2F40] text-white font-display font-extrabold text-sm sm:text-base hover:bg-[#142230] shadow-xl min-h-[54px] cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-[#F4C85A]" />
                      <span>
                        {roundIdx + 1 < totalRounds
                          ? 'Lanjut Misi Squad Berikutnya'
                          : 'Selesaikan Misi Squad & Lihat Juara!'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* END GAME CONFIRMATION DIALOG */}
      {confirmEndOpen && (
        <div className="fixed inset-0 z-50 bg-[#24394D]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4 border border-[#24394D]/15 shadow-xl">
            <h2 className="font-display text-xl font-extrabold text-[#24394D]">
              Akhiri Permainan Sekarang?
            </h2>
            <p className="text-sm text-[#24394D]/75">
              Anda dapat menyelesaikan sesi sekarang untuk melihat rekap sementara, atau kembali ke Game Center tanpa menyimpan ke Leaderboard.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmEndOpen(false)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-xs font-extrabold text-[#24394D] cursor-pointer"
              >
                Lanjut Bermain
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmEndOpen(false);
                  navigate('/learn/games');
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red-50 border border-red-200 text-xs font-extrabold text-red-700 cursor-pointer"
              >
                Keluar Tanpa Simpan
              </button>
              {answersLog.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmEndOpen(false);
                    finishAndSaveSession(answersLog);
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#1677B8] text-xs font-extrabold text-white cursor-pointer"
                >
                  Simpan & Selesai
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </ScenicGameBackdrop>
  );
}
