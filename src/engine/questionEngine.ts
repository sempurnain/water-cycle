import {
  ChallengeType,
  EvaluationQuestion,
  GameSessionSettings,
  LeaderboardEntry,
  QuestionDifficulty,
  RegionId,
  RichGameQuestion,
  SquadRole,
  WaterCycleTopic,
} from '../types';
import { ARENA_CONFIGS, GAME_QUESTION_BANK, WATER_CYCLE_TOPICS } from '../data/gameQuestionBank';
import { assetUrl } from '../utils/assetUrl';

export function fisherYatesShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function normalizeTopic(rawTopic: string): WaterCycleTopic {
  const lower = rawTopic.toLowerCase();
  if (lower.includes('evap')) return 'Evaporasi';
  if (lower.includes('kond') || lower.includes('awan')) return 'Kondensasi';
  if (lower.includes('pres') || lower.includes('hujan')) return 'Presipitasi';
  if (lower.includes('trans') || lower.includes('hutan') || lower.includes('daun')) return 'Transpirasi';
  return 'Pengumpulan';
}

export function topicToArenaId(topic: WaterCycleTopic): RegionId {
  const found = ARENA_CONFIGS.find((a) => a.topic === topic);
  return found ? found.id : 'sunlight-island';
}

export function mapTeacherQuestionsToRichBank(
  teacherQuestions: EvaluationQuestion[],
): RichGameQuestion[] {
  const baseIds = new Set(GAME_QUESTION_BANK.map((q) => q.id));
  const customOnly = teacherQuestions.filter(
    (q) => !baseIds.has(q.id) && !q.id.startsWith('q'),
  );

  return customOnly.map((q): RichGameQuestion => {
    const category = normalizeTopic(q.topic);
    const challengeType: ChallengeType =
      q.type === 'true-false' ? 'true-false' : 'quick-quiz';
    return {
      id: `teacher-${q.id}`,
      prompt: q.prompt,
      category,
      indicator: `Soal Guru · ${q.topic}`,
      difficulty: 'medium',
      challengeType,
      arenaId: topicToArenaId(category),
      options: q.options && q.options.length >= 2 ? q.options : ['Benar', 'Salah'],
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
      points: 110,
      timeLimitSeconds: 20,
      imageRef: assetUrl('src/assets/images/aqua_hero_artwork_1795181990401.jpg'),
    };
  });
}

export function prepareQuestionForPlay(
  q: RichGameQuestion,
  timeOverride?: number,
  shuffleOpts = true,
): RichGameQuestion {
  const shouldShuffleOptions =
    shuffleOpts &&
    q.challengeType !== 'true-false' &&
    q.challengeType !== 'drag-cycle' &&
    q.challengeType !== 'sequence-puzzle' &&
    q.challengeType !== 'match-process' &&
    q.challengeType !== 'build-world' &&
    q.options.length > 2;

  return {
    ...q,
    timeLimitSeconds: timeOverride ?? q.timeLimitSeconds,
    options: shouldShuffleOptions ? fisherYatesShuffle(q.options) : [...q.options],
  };
}

function filterPool(
  pool: RichGameQuestion[],
  settings: GameSessionSettings,
): RichGameQuestion[] {
  const topicSet = new Set(
    settings.topics.length > 0 ? settings.topics : WATER_CYCLE_TOPICS,
  );
  const typeSet = new Set(settings.challengeTypes);

  return pool.filter((q) => {
    const topicMatch = topicSet.has(q.category);
    const typeMatch = typeSet.size === 0 || typeSet.has(q.challengeType);
    const diffMatch =
      settings.difficulty === 'all' ||
      settings.difficulty === 'progressive' ||
      q.difficulty === settings.difficulty;
    return topicMatch && typeMatch && diffMatch;
  });
}

export interface SoloDeckResult {
  questions: RichGameQuestion[];
  adjustmentNotice?: string;
}

export function generateSoloDeck(
  fullPool: RichGameQuestion[],
  settings: GameSessionSettings,
  recentIds: string[] = [],
): SoloDeckResult {
  const candidates = filterPool(fullPool, settings);
  const recentSet = new Set(recentIds);

  // Prefer unseen questions first, then fall back to remaining candidates (still unique within deck)
  const fresh = fisherYatesShuffle(candidates.filter((q) => !recentSet.has(q.id)));
  const older = fisherYatesShuffle(candidates.filter((q) => recentSet.has(q.id)));
  const combined = [...fresh, ...older];

  const targetCount = settings.questionCount;
  let picked: RichGameQuestion[] = [];

  if (settings.difficulty === 'progressive') {
    const easy = combined.filter((q) => q.difficulty === 'easy');
    const med = combined.filter((q) => q.difficulty === 'medium');
    const hard = combined.filter((q) => q.difficulty === 'hard');

    const buckets: Record<QuestionDifficulty, RichGameQuestion[]> = {
      easy,
      medium: med,
      hard,
    };

    const usedIds = new Set<string>();
    const easyCount = Math.max(1, Math.round(targetCount * 0.4));
    const medCount = Math.max(1, Math.round(targetCount * 0.35));
    const hardCount = Math.max(0, targetCount - easyCount - medCount);

    const takeBalanced = (bucket: RichGameQuestion[], limit: number) => {
      const taken: RichGameQuestion[] = [];
      let topicCursor = 0;
      const activeTopics =
        settings.topics.length > 0 ? settings.topics : WATER_CYCLE_TOPICS;

      while (taken.length < limit) {
        const wantedTopic = activeTopics[topicCursor % activeTopics.length];
        topicCursor += 1;
        const match = bucket.find(
          (q) => !usedIds.has(q.id) && q.category === wantedTopic,
        );
        if (match) {
          usedIds.add(match.id);
          taken.push(match);
          continue;
        }
        const anyRemaining = bucket.find((q) => !usedIds.has(q.id));
        if (!anyRemaining) break;
        usedIds.add(anyRemaining.id);
        taken.push(anyRemaining);
      }
      return taken;
    };

    picked = [
      ...takeBalanced(buckets.easy, easyCount),
      ...takeBalanced(buckets.medium, medCount),
      ...takeBalanced(buckets.hard, hardCount),
    ];

    // Fill up to targetCount if any difficulty bucket ran short
    if (picked.length < targetCount) {
      for (const q of combined) {
        if (picked.length >= targetCount) break;
        if (!usedIds.has(q.id)) {
          usedIds.add(q.id);
          picked.push(q);
        }
      }
    }
  } else {
    // Round-robin balanced topic selection
    const usedIds = new Set<string>();
    const activeTopics =
      settings.topics.length > 0 ? settings.topics : WATER_CYCLE_TOPICS;
    let guard = 0;
    let cursor = 0;
    while (picked.length < targetCount && guard < combined.length * 3) {
      guard += 1;
      const topic = activeTopics[cursor % activeTopics.length];
      cursor += 1;
      const found = combined.find((q) => !usedIds.has(q.id) && q.category === topic);
      if (found) {
        usedIds.add(found.id);
        picked.push(found);
      }
    }
    for (const q of combined) {
      if (picked.length >= targetCount) break;
      if (!usedIds.has(q.id)) {
        usedIds.add(q.id);
        picked.push(q);
      }
    }
  }

  const finalQuestions = (settings.shuffleQuestions && settings.difficulty !== 'progressive'
    ? fisherYatesShuffle(picked)
    : picked
  ).map((q) => prepareQuestionForPlay(q, settings.timeLimitSeconds, true));

  const adjustmentNotice =
    finalQuestions.length < targetCount
      ? `Bank soal sesuai filter saat ini memiliki ${finalQuestions.length} soal unik. Jumlah ronde disesuaikan otomatis agar tidak ada soal yang berulang.`
      : undefined;

  return { questions: finalQuestions, adjustmentNotice };
}

export interface DuoRoundPair {
  round: number;
  p1Question: RichGameQuestion;
  p2Question: RichGameQuestion;
}

export interface DuoDeckResult {
  rounds: DuoRoundPair[];
  tieBreaker?: DuoRoundPair;
  adjustmentNotice?: string;
}

export function generateDuoPairedRounds(
  fullPool: RichGameQuestion[],
  settings: GameSessionSettings,
): DuoDeckResult {
  const candidates = fisherYatesShuffle(filterPool(fullPool, settings));
  const usedIds = new Set<string>();
  const rounds: DuoRoundPair[] = [];

  const targetRounds = settings.questionCount;
  const activeTopics =
    settings.topics.length > 0 ? settings.topics : WATER_CYCLE_TOPICS;

  for (let r = 0; r < targetRounds; r += 1) {
    const preferredTopic = activeTopics[r % activeTopics.length];
    const available = candidates.filter((q) => !usedIds.has(q.id));
    if (available.length < 2) break;

    // 1. Try strict pair: same category AND same difficulty, strictly distinct IDs
    let p1 =
      available.find((q) => q.category === preferredTopic) || available[0];
    let p2 = available.find(
      (q) =>
        q.id !== p1.id &&
        q.category === p1.category &&
        q.difficulty === p1.difficulty,
    );

    // 2. Fallback: same category, any difficulty
    if (!p2) {
      p2 = available.find((q) => q.id !== p1.id && q.category === p1.category);
    }

    // 3. Fallback: try another topic that has >=2 remaining questions
    if (!p2) {
      const altP1 = available.find((cand) =>
        available.some(
          (other) => other.id !== cand.id && other.category === cand.category,
        ),
      );
      if (altP1) {
        p1 = altP1;
        p2 = available.find(
          (other) => other.id !== p1.id && other.category === p1.category,
        );
      }
    }

    // 4. Last fallback: same difficulty across remaining pool
    if (!p2) {
      p2 =
        available.find((q) => q.id !== p1.id && q.difficulty === p1.difficulty) ||
        available.find((q) => q.id !== p1.id);
    }

    if (!p1 || !p2 || p1.id === p2.id) break;

    usedIds.add(p1.id);
    usedIds.add(p2.id);

    // Normalize fair points & timer for both players in the round
    const fairPoints = Math.max(p1.points, p2.points);
    const fairTime = settings.timeLimitSeconds;

    rounds.push({
      round: rounds.length + 1,
      p1Question: {
        ...prepareQuestionForPlay(p1, fairTime, true),
        points: fairPoints,
      },
      p2Question: {
        ...prepareQuestionForPlay(p2, fairTime, true),
        points: fairPoints,
      },
    });
  }

  // Optional sudden-death tie-breaker pair if 2 distinct questions remain
  let tieBreaker: DuoRoundPair | undefined;
  const remaining = candidates.filter((q) => !usedIds.has(q.id));
  if (settings.enableTieBreaker && remaining.length >= 2) {
    const tb1 = remaining[0];
    const tb2 =
      remaining.find((q) => q.id !== tb1.id && q.category === tb1.category) ||
      remaining[1];
    tieBreaker = {
      round: rounds.length + 1,
      p1Question: {
        ...prepareQuestionForPlay(tb1, 15, true),
        points: 150,
      },
      p2Question: {
        ...prepareQuestionForPlay(tb2, 15, true),
        points: 150,
      },
    };
  }

  const adjustmentNotice =
    rounds.length < targetRounds
      ? `Tersedia ${rounds.length} pasangan soal unik berbeda untuk kedua pemain sesuai filter ini.`
      : undefined;

  return { rounds, tieBreaker, adjustmentNotice };
}

export interface SquadRoundPair {
  round: number;
  challengeModeLabel: string;
  isCollaborationRound: boolean;
  team1Question: RichGameQuestion;
  team2Question: RichGameQuestion;
}

export interface SquadDecksResult {
  rounds: SquadRoundPair[];
  adjustmentNotice?: string;
}

export function generateSquadDecks(
  fullPool: RichGameQuestion[],
  settings: GameSessionSettings,
): SquadDecksResult {
  const duoEquivalent = generateDuoPairedRounds(fullPool, settings);
  const rounds: SquadRoundPair[] = duoEquivalent.rounds.map((pair, idx) => {
    const total = duoEquivalent.rounds.length;
    const isFinal = idx === total - 1;
    const isCollab = idx % 2 === 1 || isFinal;
    let challengeModeLabel = 'Tantangan Individu Bergilir';
    if (isFinal) challengeModeLabel = 'Pertempuran Akhir Tim';
    else if (pair.p1Question.challengeType === 'sequence-puzzle' || pair.p1Question.challengeType === 'drag-cycle') {
      challengeModeLabel = 'Misi Urutan Kelompok';
    } else if (pair.p1Question.challengeType === 'build-world' || pair.p1Question.challengeType === 'find-process') {
      challengeModeLabel = 'Misi Kolaborasi Arena';
    } else if (isCollab) {
      challengeModeLabel = 'Diskusi Tim Cepat';
    }

    return {
      round: pair.round,
      challengeModeLabel,
      isCollaborationRound: isCollab,
      team1Question: pair.p1Question,
      team2Question: pair.p2Question,
    };
  });

  return { rounds, adjustmentNotice: duoEquivalent.adjustmentNotice };
}

export function getSquadRolesForCount(count: 3 | 4 | 5): {
  role: SquadRole;
  responsibility: string;
}[] {
  if (count === 3) {
    return [
      { role: 'Explorer', responsibility: 'Mengamati peta & menemukan proses alam' },
      { role: 'Scientist', responsibility: 'Menjelaskan konsep ilmiah & sebab-akibat' },
      { role: 'Builder', responsibility: 'Menyusun siklus, strategi tim & laporan akhir' },
    ];
  }
  if (count === 4) {
    return [
      { role: 'Explorer', responsibility: 'Mengamati fenomena alam & titik arena' },
      { role: 'Scientist', responsibility: 'Menganalisis bukti ilmiah jawaban' },
      { role: 'Builder', responsibility: 'Menyusun urutan & komponen ekosistem' },
      { role: 'Reporter', responsibility: 'Mengonfirmasi & membacakan hasil tim' },
    ];
  }
  return [
    { role: 'Explorer', responsibility: 'Menjelajahi arena & mengamati petunjuk' },
    { role: 'Scientist', responsibility: 'Menguji kebenaran konsep ilmiah' },
    { role: 'Builder', responsibility: 'Merakit urutan tahapan & dunia air' },
    { role: 'Navigator', responsibility: 'Mengatur waktu & urutan langkah tim' },
    { role: 'Reporter', responsibility: 'Menyampaikan jawaban akhir kelompok' },
  ];
}

export function detectMultiTouchSupport(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (navigator.maxTouchPoints ?? 0) >= 2;
}

export function selectArenaForSession(arenaMode: 'random' | RegionId): RegionId {
  if (arenaMode !== 'random') return arenaMode;
  const idx = Math.floor(Math.random() * ARENA_CONFIGS.length);
  return ARENA_CONFIGS[idx].id;
}

export function sortLeaderboardEntries(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
    if (a.durationSeconds !== b.durationSeconds) return a.durationSeconds - b.durationSeconds;
    return new Date(b.playedAt).getTime() - new Date(a.playedAt).getTime();
  });
}

export function formatDurationCompact(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.max(0, Math.floor(seconds % 60));
  if (m === 0) return `${s} dtk`;
  return `${m}m ${s.toString().padStart(2, '0')}d`;
}
