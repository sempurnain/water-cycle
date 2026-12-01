import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Sparkles,
  RotateCw,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  Sun,
  Cloud,
  CloudRain,
  Waves,
  Trees,
  MousePointerClick,
} from 'lucide-react';
import { RichGameQuestion, WaterCycleStage } from '../../types';
import { CHALLENGE_TYPE_META } from '../../data/gameQuestionBank';
import { fisherYatesShuffle } from '../../engine/questionEngine';
import { audioService } from '../../services/audioService';

export interface ChallengeSubmitPayload {
  selectedAnswer: string;
  isCorrect: boolean;
  specialBonus: number;
}

interface ChallengeRendererProps {
  question: RichGameQuestion;
  locked: boolean;
  showExplanation: boolean;
  compact?: boolean;
  accentTone?: 'blue' | 'amber' | 'green';
  onAnswer: (payload: ChallengeSubmitPayload) => void;
}

const STAGE_ZONES: {
  stage: WaterCycleStage;
  label: string;
  posClass: string;
  icon: typeof Sun;
  color: string;
}[] = [
  {
    stage: 'evaporasi',
    label: 'Permukaan Laut & Matahari',
    posClass: 'left-3 bottom-3 sm:left-5 sm:bottom-5',
    icon: Sun,
    color: 'bg-[#F4C85A] text-[#24394D] border-[#D98A00]',
  },
  {
    stage: 'kondensasi',
    label: 'Gugusan Awan Langit',
    posClass: 'left-1/2 -translate-x-1/2 top-3 sm:top-4',
    icon: Cloud,
    color: 'bg-white text-[#1677B8] border-[#70C8E8]',
  },
  {
    stage: 'presipitasi',
    label: 'Puncak Gunung Hujan',
    posClass: 'right-3 top-1/3 sm:right-5',
    icon: CloudRain,
    color: 'bg-[#1677B8] text-white border-[#0E5180]',
  },
  {
    stage: 'pengumpulan',
    label: 'Aliran Sungai Lembah',
    posClass: 'left-1/2 -translate-x-1/2 bottom-3 sm:bottom-5',
    icon: Waves,
    color: 'bg-[#70C8E8] text-[#24394D] border-[#1677B8]',
  },
  {
    stage: 'transpirasi',
    label: 'Kanopi Hutan',
    posClass: 'right-3 bottom-3 sm:right-5 sm:bottom-5',
    icon: Trees,
    color: 'bg-[#83BC7A] text-[#24394D] border-[#4F8A47]',
  },
];

export function ChallengeRenderer({
  question,
  locked,
  showExplanation,
  compact = false,
  accentTone = 'blue',
  onAnswer,
}: ChallengeRendererProps) {
  const typeMeta = CHALLENGE_TYPE_META[question.challengeType];

  // Shared selection state for quick-quiz / true-false / mystery-wheel
  const [pickedOption, setPickedOption] = useState<string | null>(null);

  // Drag / Sequence state
  const shuffledSource = useMemo(
    () =>
      fisherYatesShuffle(
        question.sequenceItems || ['Evaporasi', 'Kondensasi', 'Presipitasi', 'Pengumpulan'],
      ),
    [question.id, question.sequenceItems],
  );
  const [dragSlots, setDragSlots] = useState<(string | null)[]>([null, null, null, null]);
  const [selectedChip, setSelectedChip] = useState<string | null>(null);
  const [seqOrder, setSeqOrder] = useState<string[]>(shuffledSource);

  // Match process state
  const matchPairs = useMemo(
    () =>
      question.matchPairs || [
        { left: 'Evaporasi', right: 'Air menguap akibat panas Matahari' },
        { left: 'Kondensasi', right: 'Uap air mendingin membentuk awan' },
        { left: 'Presipitasi', right: 'Hujan turun ke permukaan Bumi' },
      ],
    [question.matchPairs],
  );
  const shuffledRights = useMemo(
    () => fisherYatesShuffle(matchPairs.map((p) => p.right)),
    [question.id, matchPairs],
  );
  const [activeLeft, setActiveLeft] = useState<string | null>(null);
  const [pairedMap, setPairedMap] = useState<Record<string, string>>({});

  // Mystery Wheel state
  const [wheelSpun, setWheelSpun] = useState(false);
  const [wheelSpinning, setWheelSpinning] = useState(false);
  const [wheelDeg, setWheelDeg] = useState(0);
  const [wheelBonus, setWheelBonus] = useState(50);

  // Build World state
  const buildParts = useMemo(
    () =>
      fisherYatesShuffle(
        question.buildRequiredParts || [
          'Energi Panas Matahari',
          'Atmosfer Dingin (Awan)',
          'Gaya Gravitasi (Hujan)',
          'Sungai & Tanah Resapan',
        ],
      ),
    [question.id, question.buildRequiredParts],
  );
  const [activeParts, setActiveParts] = useState<string[]>([]);

  // Find Process state
  const [pickedZone, setPickedZone] = useState<string | null>(null);

  // Reset local interactive controls whenever question changes
  useEffect(() => {
    setPickedOption(null);
    setDragSlots([null, null, null, null]);
    setSelectedChip(null);
    setSeqOrder(shuffledSource);
    setActiveLeft(null);
    setPairedMap({});
    setWheelSpun(false);
    setWheelSpinning(false);
    setWheelDeg(0);
    setWheelBonus(50);
    setActiveParts([]);
    setPickedZone(null);
  }, [question.id, shuffledSource]);

  const accentBorder =
    accentTone === 'amber'
      ? 'border-[#D98A00]'
      : accentTone === 'green'
        ? 'border-[#4F8A47]'
        : 'border-[#1677B8]';

  const difficultyDisplay =
    question.difficulty === 'easy'
      ? { label: 'Mudah', marker: '●', tone: 'text-[#3B7334]' }
      : question.difficulty === 'medium'
        ? { label: 'Sedang', marker: '◆', tone: 'text-[#9A6700]' }
        : { label: 'Sulit', marker: '▲', tone: 'text-[#B42318]' };

  const handleSimplePick = (option: string, extraBonus = 0) => {
    if (locked) return;
    setPickedOption(option);
    const isCorrect = option === question.correctAnswer;
    if (isCorrect) audioService.playSuccess();
    else audioService.playError();
    onAnswer({
      selectedAnswer: option,
      isCorrect,
      specialBonus: isCorrect ? extraBonus : 0,
    });
  };

  // Drag-Cycle handlers (supports BOTH drag-drop AND tap-to-place for Smartboards!)
  const remainingDragChips = shuffledSource.filter((item) => !dragSlots.includes(item));

  const placeIntoSlot = (slotIndex: number, chip: string) => {
    if (locked) return;
    audioService.playClick();
    setDragSlots((prev) => {
      const cleaned = prev.map((v) => (v === chip ? null : v));
      cleaned[slotIndex] = chip;
      return cleaned;
    });
    setSelectedChip(null);
  };

  const quickTapChip = (chip: string) => {
    if (locked) return;
    if (selectedChip === chip) {
      setSelectedChip(null);
      return;
    }
    const firstEmpty = dragSlots.findIndex((s) => s === null);
    if (firstEmpty !== -1) {
      placeIntoSlot(firstEmpty, chip);
    } else {
      setSelectedChip(chip);
    }
  };

  const submitDragCycle = () => {
    if (locked || dragSlots.some((s) => s === null)) return;
    const expected =
      question.sequenceItems || ['Evaporasi', 'Kondensasi', 'Presipitasi', 'Pengumpulan'];
    const joined = dragSlots.join(' -> ');
    const isCorrect = dragSlots.every((val, idx) => val === expected[idx]);
    if (isCorrect) audioService.playSuccess();
    else audioService.playError();
    onAnswer({
      selectedAnswer: joined,
      isCorrect,
      specialBonus: isCorrect ? typeMeta.bonusPts : 0,
    });
  };

  // Sequence Puzzle handlers
  const moveSequenceItem = (idx: number, dir: -1 | 1) => {
    if (locked) return;
    const target = idx + dir;
    if (target < 0 || target >= seqOrder.length) return;
    audioService.playClick();
    setSeqOrder((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const submitSequence = () => {
    if (locked) return;
    const expected = question.sequenceItems || [];
    const joined = seqOrder.join(' -> ');
    const isCorrect =
      expected.length > 0 && seqOrder.every((val, i) => val === expected[i]);
    if (isCorrect) audioService.playSuccess();
    else audioService.playError();
    onAnswer({
      selectedAnswer: joined,
      isCorrect,
      specialBonus: isCorrect ? typeMeta.bonusPts : 0,
    });
  };

  // Match Process handlers
  const handleSelectRightMatch = (rightVal: string) => {
    if (locked || !activeLeft) return;
    audioService.playClick();
    setPairedMap((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        if (next[k] === rightVal) delete next[k];
      });
      next[activeLeft] = rightVal;
      return next;
    });
    setActiveLeft(null);
  };

  const submitMatchProcess = () => {
    if (locked || Object.keys(pairedMap).length < matchPairs.length) return;
    const allCorrect = matchPairs.every((p) => pairedMap[p.left] === p.right);
    if (allCorrect) audioService.playSuccess();
    else audioService.playError();
    onAnswer({
      selectedAnswer: allCorrect
        ? 'Semua pasangan tepat'
        : `${matchPairs.filter((p) => pairedMap[p.left] === p.right).length}/${matchPairs.length} pasangan cocok`,
      isCorrect: allCorrect,
      specialBonus: allCorrect ? typeMeta.bonusPts : 0,
    });
  };

  // Mystery Wheel handler
  const spinWheel = () => {
    if (wheelSpinning || wheelSpun || locked) return;
    audioService.playWaterDrop();
    setWheelSpinning(true);
    const bonuses = [50, 35, 40, 50];
    const pickedBonus = bonuses[Math.floor(Math.random() * bonuses.length)];
    setWheelBonus(pickedBonus);
    setWheelDeg(1080 + Math.floor(Math.random() * 240));
    window.setTimeout(() => {
      setWheelSpinning(false);
      setWheelSpun(true);
      audioService.playSuccess();
    }, 1150);
  };

  // Build World handler
  const toggleBuildPart = (part: string) => {
    if (locked) return;
    audioService.playClick();
    setActiveParts((prev) =>
      prev.includes(part) ? prev.filter((p) => p !== part) : [...prev, part],
    );
  };

  const submitBuildWorld = () => {
    if (locked) return;
    const isCorrect = buildParts.every((p) => activeParts.includes(p));
    if (isCorrect) audioService.playVictory();
    else audioService.playError();
    onAnswer({
      selectedAnswer: isCorrect
        ? 'Semua komponen aktif dan terhubung'
        : `Baru ${activeParts.length}/${buildParts.length} komponen diaktifkan`,
      isCorrect,
      specialBonus: isCorrect ? typeMeta.bonusPts : 0,
    });
  };

  const showSideIllustration = !compact && question.challengeType !== 'find-process';

  return (
    <div className="space-y-5">
      {/* Clean Typographic Metadata Header (Zero-Pill Rule) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80 text-xs font-bold">
        <div className="flex flex-wrap items-center gap-2 text-slate-600">
          <span className="inline-flex items-center gap-1.5 text-[#1677B8] font-extrabold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            {typeMeta.label}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="text-[#24394D] font-bold">{question.category}</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className={`font-extrabold ${difficultyDisplay.tone}`}>
            {difficultyDisplay.marker} {difficultyDisplay.label}
          </span>
        </div>

        {typeMeta.bonusPts > 0 && (
          <span className="text-[#9A6700] font-extrabold tabular-nums">
            +{typeMeta.bonusPts} Poin Bonus
          </span>
        )}
      </div>

      {/* Upper Question Stage: Clear Prompt + Well-Proportioned Visual Hint */}
      <div
        className={`grid grid-cols-1 ${
          showSideIllustration ? 'md:grid-cols-12 gap-5 items-center' : ''
        }`}
      >
        <div className={showSideIllustration ? 'md:col-span-8 space-y-2' : 'space-y-2'}>
          <h3
            className={`font-display font-extrabold text-[#1D2F40] tracking-tight ${
              compact
                ? 'text-base sm:text-lg leading-snug min-h-[3.25rem] flex items-center'
                : 'text-xl sm:text-[26px] leading-[1.35] max-w-[46ch]'
            }`}
          >
            {question.prompt}
          </h3>
          {!compact && (
            <p className="text-xs sm:text-sm font-medium text-slate-500">
              {typeMeta.shortDesc}
            </p>
          )}
        </div>

        {showSideIllustration && (
          <div className="md:col-span-4">
            <div className="rounded-2xl overflow-hidden border border-slate-200 bg-[#E3F4FC] aspect-[16/10] shadow-xs">
              <img
                src={question.imageRef}
                alt={question.category}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        )}
      </div>

      {/* Full-Width Ergonomic Interactive Answer Zone */}
      <div className="pt-1">
        {/* A. QUICK QUIZ */}
        {question.challengeType === 'quick-quiz' && (
          <div
            className={`grid grid-cols-1 ${
              compact ? 'gap-2.5' : 'sm:grid-cols-2 gap-3.5'
            }`}
          >
            {question.options.map((opt, idx) => {
              const isSelected = pickedOption === opt;
              const isRight = opt === question.correctAnswer;
              const letter = String.fromCharCode(65 + idx);
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={locked}
                  onClick={() => handleSimplePick(opt)}
                  className={`group w-full text-left px-4 py-3.5 rounded-2xl border-2 font-semibold transition-all cursor-pointer flex items-center gap-3.5 ${
                    compact
                      ? 'min-h-[54px] text-xs sm:text-sm'
                      : 'min-h-[68px] text-sm sm:text-base'
                  } ${
                    locked
                      ? isRight
                        ? 'bg-[#E9F7EC] border-[#3B8249] text-[#1D3B26] shadow-xs'
                        : isSelected
                          ? 'bg-[#FFF1F0] border-[#D9433B] text-[#7A1B16]'
                          : 'bg-slate-50/90 border-slate-200/80 text-slate-400'
                      : isSelected
                        ? `bg-[#E6F4FC] ${accentBorder} text-[#1D2F40] shadow-sm`
                        : 'bg-slate-50/75 border-slate-200 text-[#1D2F40] hover:bg-white hover:border-[#1677B8] hover:shadow-sm'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl font-display font-extrabold text-sm flex items-center justify-center shrink-0 transition-colors ${
                      locked
                        ? isRight
                          ? 'bg-[#3B8249] text-white'
                          : isSelected
                            ? 'bg-[#D9433B] text-white'
                            : 'bg-slate-200 text-slate-500'
                        : 'bg-white border border-slate-200 text-[#1677B8] group-hover:bg-[#1677B8] group-hover:text-white group-hover:border-[#1677B8]'
                    }`}
                  >
                    {letter}
                  </span>
                  <span className="flex-1 leading-snug">{opt}</span>
                  {locked && isRight && (
                    <CheckCircle2 className="w-5 h-5 text-[#3B8249] shrink-0" />
                  )}
                  {locked && isSelected && !isRight && (
                    <XCircle className="w-5 h-5 text-[#D9433B] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* D. TRUE OR FALSE */}
        {question.challengeType === 'true-false' && (
          <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
            {['Benar', 'Salah'].map((choice) => {
              const isSelected = pickedOption === choice;
              const isRight = choice === question.correctAnswer;
              const isTrueBtn = choice === 'Benar';
              return (
                <button
                  key={choice}
                  type="button"
                  disabled={locked}
                  onClick={() => handleSimplePick(choice)}
                  className={`py-5 px-4 rounded-2xl border-2 font-display transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5 ${
                    compact ? 'min-h-[76px]' : 'min-h-[96px]'
                  } ${
                    locked
                      ? isRight
                        ? 'bg-[#E9F7EC] border-[#3B8249] text-[#1D3B26] shadow-xs'
                        : isSelected
                          ? 'bg-[#FFF1F0] border-[#D9433B] text-[#7A1B16]'
                          : 'bg-slate-50 border-slate-200 text-slate-400'
                      : isTrueBtn
                        ? 'bg-[#F2FAF3] border-[#83BC7A] text-[#224B24] hover:bg-[#4F8A47] hover:border-[#4F8A47] hover:text-white hover:shadow-md'
                        : 'bg-[#FFF5F4] border-[#EB8C85] text-[#8E1B13] hover:bg-[#D9433B] hover:border-[#D9433B] hover:text-white hover:shadow-md'
                  }`}
                >
                  <div className="inline-flex items-center gap-2 font-extrabold text-lg sm:text-xl">
                    {isTrueBtn ? (
                      <CheckCircle2 className="w-6 h-6" />
                    ) : (
                      <XCircle className="w-6 h-6" />
                    )}
                    <span>{choice.toUpperCase()}</span>
                  </div>
                  <span className="text-[11px] font-semibold opacity-80">
                    {isTrueBtn ? 'Pernyataan Tepat' : 'Kurang Tepat'}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* B. DRAG THE WATER CYCLE */}
        {question.challengeType === 'drag-cycle' && (
          <div className="space-y-4 pt-2 border-t border-slate-200/75">
            <p className="text-xs sm:text-sm font-bold text-[#1677B8]">
              Seret kartu atau ketuk kartu tahapan untuk menempatkannya ke Slot 1–4:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {dragSlots.map((val, idx) => (
                <div
                  key={idx}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const dropped = e.dataTransfer.getData('text/plain');
                    if (dropped) placeIntoSlot(idx, dropped);
                  }}
                  onClick={() => {
                    if (locked) return;
                    if (selectedChip) {
                      placeIntoSlot(idx, selectedChip);
                    } else if (val) {
                      setDragSlots((prev) => prev.map((v, i) => (i === idx ? null : v)));
                    }
                  }}
                  className={`min-h-[78px] rounded-2xl border-2 p-3 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                    val
                      ? 'bg-[#EDF7FD] border-[#1677B8] text-[#1D2F40] shadow-xs'
                      : 'border-dashed bg-slate-50/85 border-slate-300 text-slate-500 hover:border-[#1677B8] hover:bg-white'
                  }`}
                >
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#1677B8] inline-flex items-center gap-1">
                    Tahap {idx + 1}
                    {idx < 3 && <ArrowRight className="w-3 h-3 opacity-60" />}
                  </span>
                  <span className="font-display font-extrabold text-xs sm:text-sm mt-1">
                    {val || 'Ketuk / Letakkan'}
                  </span>
                </div>
              ))}
            </div>

            {remainingDragChips.length > 0 && (
              <div className="flex flex-wrap gap-2.5 pt-1">
                {remainingDragChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    draggable={!locked}
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', chip)}
                    onClick={() => quickTapChip(chip)}
                    disabled={locked}
                    className={`px-4 py-2.5 rounded-xl border-2 font-display font-bold text-xs sm:text-sm cursor-grab active:cursor-grabbing min-h-[46px] transition-all ${
                      selectedChip === chip
                        ? 'bg-[#1677B8] border-[#1677B8] text-white shadow-sm'
                        : 'bg-white border-[#70C8E8] text-[#1D2F40] hover:bg-[#E8F6FE] hover:border-[#1677B8]'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            )}

            {!locked && (
              <button
                type="button"
                disabled={dragSlots.some((s) => s === null)}
                onClick={submitDragCycle}
                className="w-full py-3.5 rounded-2xl bg-[#1677B8] disabled:opacity-45 text-white font-display font-extrabold text-sm sm:text-base hover:bg-[#126298] min-h-[52px] cursor-pointer transition-colors"
              >
                Periksa Susunan Siklus Air
              </button>
            )}
          </div>
        )}

        {/* E. SEQUENCE PUZZLE */}
        {question.challengeType === 'sequence-puzzle' && (
          <div className="space-y-3 pt-2 border-t border-slate-200/75">
            <p className="text-xs sm:text-sm font-bold text-[#1677B8]">
              Gunakan tombol panah naik/turun untuk menyusun langkah ke-1 hingga ke-{seqOrder.length}:
            </p>
            <div className="space-y-2.5">
              {seqOrder.map((step, idx) => (
                <div
                  key={step}
                  className="flex items-center justify-between gap-3 bg-slate-50/85 px-4 py-3 rounded-2xl border border-slate-200"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-[#1677B8] text-white font-display font-extrabold text-sm flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-[#1D2F40] leading-snug">
                      {step}
                    </span>
                  </div>
                  {!locked && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveSequenceItem(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Naikkan urutan"
                        className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#1D2F40] disabled:opacity-30 hover:bg-[#E8F6FE] hover:border-[#1677B8] cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSequenceItem(idx, 1)}
                        disabled={idx === seqOrder.length - 1}
                        aria-label="Turunkan urutan"
                        className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#1D2F40] disabled:opacity-30 hover:bg-[#E8F6FE] hover:border-[#1677B8] cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            {!locked && (
              <button
                type="button"
                onClick={submitSequence}
                className="w-full py-3.5 rounded-2xl bg-[#1677B8] text-white font-display font-extrabold text-sm sm:text-base hover:bg-[#126298] min-h-[52px] cursor-pointer transition-colors"
              >
                Kunci Urutan Proses
              </button>
            )}
          </div>
        )}

        {/* C. MATCH THE PROCESS */}
        {question.challengeType === 'match-process' && (
          <div className="space-y-3.5 pt-2 border-t border-slate-200/75">
            <p className="text-xs sm:text-sm font-bold text-[#1677B8]">
              1) Ketuk istilah di kolom kiri, lalu 2) ketuk penjelasan pasangannya di kolom kanan:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-stretch">
              <div className="space-y-2.5 flex flex-col justify-between">
                {matchPairs.map((pair, idx) => {
                  const isPaired = Boolean(pairedMap[pair.left]);
                  const isActive = activeLeft === pair.left;
                  return (
                    <button
                      key={pair.left}
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        audioService.playClick();
                        setActiveLeft(pair.left);
                      }}
                      className={`w-full text-left px-4 py-3.5 rounded-2xl border-2 text-xs sm:text-sm font-bold cursor-pointer min-h-[56px] flex items-center justify-between gap-2 transition-all ${
                        isActive
                          ? 'bg-[#1677B8] border-[#1677B8] text-white shadow-sm'
                          : isPaired
                            ? 'bg-[#E8F6FE] border-[#70C8E8] text-[#1D2F40]'
                            : 'bg-slate-50/85 border-slate-200 text-[#1D2F40] hover:bg-white hover:border-[#1677B8]'
                      }`}
                    >
                      <span>
                        {idx + 1}. {pair.left}
                      </span>
                      {isPaired && (
                        <span className="text-[11px] font-extrabold text-[#1677B8] bg-white px-2 py-0.5 rounded-md">
                          Cocok
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="space-y-2.5 flex flex-col justify-between">
                {shuffledRights.map((rightVal) => {
                  const matchedLeftIdx = matchPairs.findIndex(
                    (p) => pairedMap[p.left] === rightVal,
                  );
                  return (
                    <button
                      key={rightVal}
                      type="button"
                      disabled={locked || !activeLeft}
                      onClick={() => handleSelectRightMatch(rightVal)}
                      className={`w-full text-left px-4 py-3.5 rounded-2xl border-2 text-xs sm:text-sm font-medium cursor-pointer min-h-[56px] flex items-center justify-between gap-2 transition-all ${
                        matchedLeftIdx !== -1
                          ? 'bg-[#E9F7EC] border-[#83BC7A] text-[#1D3B26] font-semibold'
                          : activeLeft
                            ? 'bg-white border-[#70C8E8] text-[#1D2F40] hover:bg-[#E8F6FE]'
                            : 'bg-slate-50/75 border-slate-200 text-slate-500'
                      }`}
                    >
                      <span className="leading-snug">{rightVal}</span>
                      {matchedLeftIdx !== -1 && (
                        <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-[#3B8249] text-white shrink-0 tabular-nums">
                          #{matchedLeftIdx + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            {!locked && (
              <button
                type="button"
                disabled={Object.keys(pairedMap).length < matchPairs.length}
                onClick={submitMatchProcess}
                className="w-full py-3.5 rounded-2xl bg-[#1677B8] disabled:opacity-45 text-white font-display font-extrabold text-sm sm:text-base hover:bg-[#126298] min-h-[52px] cursor-pointer transition-colors"
              >
                Cocokkan Semua Pasangan
              </button>
            )}
          </div>
        )}

        {/* F. FIND THE PROCESS (Interactive Landscape Hotspot) */}
        {question.challengeType === 'find-process' && (
          <div className="relative rounded-2xl overflow-hidden border-2 border-[#70C8E8] bg-gradient-to-b from-[#9AD8F5] via-[#CFEAF8] to-[#D9EED4] min-h-[280px] sm:min-h-[340px]">
            <img
              src={question.imageRef}
              alt="Pemandangan siklus air interaktif"
              referrerPolicy="no-referrer"
              className="w-full h-[280px] sm:h-[340px] object-cover"
            />
            <div className="absolute inset-0 bg-[#0C2C45]/25" />
            <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-xs px-3.5 py-2 rounded-xl text-xs font-extrabold text-[#1677B8] inline-flex items-center gap-1.5 shadow-sm">
              <MousePointerClick className="w-4 h-4" />
              Sentuh langsung titik wilayah yang tepat!
            </div>
            {STAGE_ZONES.map((zone) => {
              const Icon = zone.icon;
              const isPicked = pickedZone === zone.label;
              const isRight = zone.label === question.correctAnswer;
              return (
                <button
                  key={zone.stage}
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    setPickedZone(zone.label);
                    handleSimplePick(zone.label, typeMeta.bonusPts);
                  }}
                  className={`absolute ${zone.posClass} px-3.5 py-2.5 rounded-xl border-2 font-display font-bold text-xs shadow-lg flex items-center gap-1.5 transition-transform hover:scale-105 active:scale-95 min-h-[46px] cursor-pointer ${
                    locked
                      ? isRight
                        ? 'bg-[#3B8249] border-[#265730] text-white scale-105'
                        : isPicked
                          ? 'bg-[#D9433B] border-[#9E241E] text-white'
                          : 'bg-white/80 border-white/60 text-slate-500'
                      : zone.color
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{zone.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* G. MYSTERY WHEEL */}
        {question.challengeType === 'mystery-wheel' && (
          <div className="space-y-4">
            {!wheelSpun ? (
              <div className="bg-gradient-to-br from-[#FFF9E6] to-[#E9F6FE] rounded-2xl p-6 border-2 border-[#F4C85A] flex flex-col sm:flex-row items-center gap-6">
                <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
                  <div
                    className="w-32 h-32 rounded-full border-4 border-[#24394D] shadow-md transition-transform duration-1000 ease-out"
                    style={{
                      transform: `rotate(${wheelDeg}deg)`,
                      background:
                        'conic-gradient(#F4C85A 0deg 90deg, #70C8E8 90deg 180deg, #83BC7A 180deg 270deg, #1677B8 270deg 360deg)',
                    }}
                  />
                  <div className="absolute -top-2 w-4 h-5 bg-[#E5534B] rounded-b-full border-2 border-white shadow" />
                  <div className="absolute w-10 h-10 rounded-full bg-white border-2 border-[#24394D] flex items-center justify-center font-display font-extrabold text-xs text-[#24394D]">
                    AQUA
                  </div>
                </div>
                <div className="space-y-2.5 text-center sm:text-left">
                  <p className="font-display text-lg font-extrabold text-[#1D2F40]">
                    Putar Mystery Wheel untuk Tantangan Bonus!
                  </p>
                  <p className="text-xs sm:text-sm text-slate-600 max-w-md">
                    Raih hingga +50 poin energi air tambahan jika menjawab pertanyaan misteri ini dengan benar.
                  </p>
                  <button
                    type="button"
                    disabled={wheelSpinning || locked}
                    onClick={spinWheel}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F4C85A] text-[#1D2F40] font-display font-extrabold text-sm hover:bg-[#e7b744] min-h-[48px] cursor-pointer shadow-xs"
                  >
                    <RotateCw className={`w-4 h-4 ${wheelSpinning ? 'animate-spin' : ''}`} />
                    <span>{wheelSpinning ? 'Memutar Roda...' : 'Putar Roda Misteri!'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                <p className="text-xs sm:text-sm font-extrabold text-[#9A6700] inline-flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  Hasil Roda: Bonus +{wheelBonus} Poin Energi Air aktif jika benar!
                </p>
                <div
                  className={`grid grid-cols-1 ${
                    compact ? 'gap-2.5' : 'sm:grid-cols-2 gap-3.5'
                  }`}
                >
                  {question.options.map((opt, idx) => {
                    const isSelected = pickedOption === opt;
                    const isRight = opt === question.correctAnswer;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={locked}
                        onClick={() => handleSimplePick(opt, wheelBonus)}
                        className={`w-full text-left px-4 py-3.5 rounded-2xl border-2 text-sm sm:text-base font-semibold transition-all cursor-pointer min-h-[64px] flex items-center gap-3.5 ${
                          locked
                            ? isRight
                              ? 'bg-[#E9F7EC] border-[#3B8249] text-[#1D3B26]'
                              : isSelected
                                ? 'bg-[#FFF1F0] border-[#D9433B] text-[#7A1B16]'
                                : 'bg-slate-50 border-slate-200 text-slate-400'
                            : 'bg-white border-[#F4C85A] text-[#1D2F40] hover:bg-[#FFF9E6]'
                        }`}
                      >
                        <span className="w-9 h-9 rounded-xl bg-[#FFF4D1] text-[#9A6700] font-display font-extrabold text-sm flex items-center justify-center shrink-0">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="flex-1 leading-snug">{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* H. BUILD THE WATER WORLD */}
        {question.challengeType === 'build-world' && (
          <div className="space-y-3.5 pt-2 border-t border-slate-200/75">
            <p className="text-xs sm:text-sm font-bold text-[#1677B8]">
              Pilih dan aktifkan semua komponen ekosistem alam berikut agar siklus air berjalan sempurna:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {buildParts.map((part) => {
                const isActive = activeParts.includes(part);
                return (
                  <button
                    key={part}
                    type="button"
                    disabled={locked}
                    onClick={() => toggleBuildPart(part)}
                    className={`px-4 py-3.5 rounded-2xl border-2 text-left text-xs sm:text-sm font-bold transition-all cursor-pointer min-h-[58px] flex items-center justify-between gap-2 ${
                      isActive
                        ? 'bg-[#E9F7EC] border-[#3B8249] text-[#1D3B26] shadow-xs'
                        : 'bg-slate-50/85 border-slate-200 text-[#1D2F40] hover:bg-white hover:border-[#70C8E8]'
                    }`}
                  >
                    <span className="leading-snug">{part}</span>
                    <span
                      className={`text-[11px] font-extrabold px-2.5 py-1 rounded-lg shrink-0 ${
                        isActive
                          ? 'bg-[#3B8249] text-white'
                          : 'bg-white border border-slate-200 text-slate-500'
                      }`}
                    >
                      {isActive ? 'AKTIF' : 'PASANG'}
                    </span>
                  </button>
                );
              })}
            </div>
            {!locked && (
              <button
                type="button"
                disabled={activeParts.length === 0}
                onClick={submitBuildWorld}
                className="w-full py-3.5 rounded-2xl bg-[#3B8249] disabled:opacity-45 text-white font-display font-extrabold text-sm sm:text-base hover:bg-[#2F6A3B] min-h-[52px] cursor-pointer transition-colors"
              >
                Aktifkan Dunia Siklus Air ({activeParts.length}/{buildParts.length} Komponen)
              </button>
            )}
          </div>
        )}
      </div>

      {/* Scientific Explanation Banner */}
      {(locked || showExplanation) && (
        <div
          className={`p-4 sm:p-5 rounded-2xl border text-sm leading-relaxed flex items-start gap-3 ${
            pickedOption === question.correctAnswer || showExplanation
              ? 'bg-[#E9F6FE] border-[#70C8E8] text-[#1D2F40]'
              : 'bg-[#FFF8E1] border-[#F4C85A] text-[#1D2F40]'
          }`}
        >
          <Sparkles className="w-5 h-5 text-[#1677B8] shrink-0 mt-0.5" />
          <div className="max-w-[70ch]">
            <p className="font-display font-extrabold text-xs uppercase tracking-wide text-[#1677B8] mb-1">
              Pembahasan Ilmiah Aqua
            </p>
            <p className="font-medium text-slate-700">{question.explanation}</p>
          </div>
        </div>
      )}
    </div>
  );
}
