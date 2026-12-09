import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  HelpCircle,
  Lock,
  Shuffle,
  Sparkles,
  Timer,
  Wand2,
  X,
} from 'lucide-react';
import {
  calculateTaskPayout,
  COWORKERS,
  formatRupiah,
  getPuzzleTierConfig,
  OVERTIME_PAY_MULTIPLIER,
} from '../data/officeData';
import { DailyTask, ProjectScale } from '../types/game';
import { audioSynth } from '../utils/audioSynth';
import { getPuzzleArtworkUrl } from '../utils/puzzleArt';

interface PuzzleMiniGameModalProps {
  task: DailyTask;
  projectScale: ProjectScale;
  isOvertimeShift?: boolean;
  feeBonusRatio?: number;
  speedLimitMultiplier?: number;
  energyCost: number;
  hasUltrawideHint: boolean;
  onComplete: (
    taskId: string,
    movesUsed: number,
    elapsedSeconds: number
  ) => void;
  onClose: () => void;
}

function createShuffledBoard(gridSize: number): number[] {
  const total = gridSize * gridSize;
  const arr = Array.from({ length: total }, (_, idx) => idx);
  do {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  } while (arr.every((val, idx) => val === idx));
  return arr;
}

function formatElapsedMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const PuzzleMiniGameModal: React.FC<PuzzleMiniGameModalProps> = ({
  task,
  projectScale,
  isOvertimeShift = false,
  feeBonusRatio = 0,
  speedLimitMultiplier = 1,
  energyCost,
  hasUltrawideHint,
  onComplete,
  onClose,
}) => {
  const tierConfig = useMemo(
    () => getPuzzleTierConfig(projectScale),
    [projectScale]
  );
  const gridSize = tierConfig.gridSize;
  const totalTiles = gridSize * gridSize;

  const [tiles, setTiles] = useState<number[]>(() =>
    createShuffledBoard(gridSize)
  );
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [swappedPair, setSwappedPair] = useState<[number, number] | null>(null);
  const [hintSlots, setHintSlots] = useState<[number, number] | null>(null);
  const [moves, setMoves] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showNumbers, setShowNumbers] = useState(true);
  const [showPreview, setShowPreview] = useState(false);
  const [solved, setSolved] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const artworkUrl = useMemo(
    () => getPuzzleArtworkUrl(task.puzzleTheme),
    [task.puzzleTheme]
  );

  const coworker = COWORKERS[task.targetCoworkerId];
  const correctCount = tiles.filter((tileId, slot) => tileId === slot).length;
  const payout = useMemo(
    () =>
      calculateTaskPayout(projectScale, elapsedSeconds, isOvertimeShift, {
        feeBonusRatio,
        speedLimitMultiplier,
      }),
    [
      elapsedSeconds,
      feeBonusRatio,
      isOvertimeShift,
      projectScale,
      speedLimitMultiplier,
    ]
  );

  useEffect(() => {
    setTiles(createShuffledBoard(gridSize));
    setSelectedSlot(null);
    setSwappedPair(null);
    setHintSlots(null);
    setMoves(0);
    setElapsedSeconds(0);
    setSolved(false);
    setSubmitted(false);
  }, [gridSize, task.id]);

  // Live elapsed timer (stops immediately upon solving)
  useEffect(() => {
    if (solved) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((sec) => sec + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [solved]);

  useEffect(() => {
    if (!solved && tiles.every((tileId, slot) => tileId === slot)) {
      setSolved(true);
      setHintSlots(null);
      setSelectedSlot(null);
      audioSynth.playPuzzleSolved();
    }
  }, [tiles, solved]);

  useEffect(() => {
    if (!swappedPair) return;
    const timeout = window.setTimeout(() => setSwappedPair(null), 220);
    return () => window.clearTimeout(timeout);
  }, [swappedPair]);

  const handleTileClick = (slotIndex: number) => {
    if (solved) return;

    if (selectedSlot === null) {
      audioSynth.playTileClick();
      setSelectedSlot(slotIndex);
      return;
    }

    if (selectedSlot === slotIndex) {
      setSelectedSlot(null);
      return;
    }

    audioSynth.playTileSwap();
    const firstSlot = selectedSlot;
    setTiles((prev) => {
      const next = [...prev];
      [next[firstSlot], next[slotIndex]] = [next[slotIndex], next[firstSlot]];
      return next;
    });
    setSwappedPair([firstSlot, slotIndex]);
    setMoves((m) => m + 1);
    setSelectedSlot(null);
    setHintSlots(null);
  };

  // Monitor Ultrawide Buff: highlights a misplaced tile and its target slot
  const handleUltrawideHint = () => {
    if (solved || !hasUltrawideHint) return;
    const targetSlot = tiles.findIndex((tileId, idx) => tileId !== idx);
    if (targetSlot === -1) return;
    const sourceSlot = tiles.indexOf(targetSlot);
    audioSynth.playUiSelect();
    setHintSlots([targetSlot, sourceSlot]);
    setSelectedSlot(sourceSlot);
  };

  const handleReshuffle = () => {
    if (solved) return;
    audioSynth.playUiSelect();
    setTiles(createShuffledBoard(gridSize));
    setSelectedSlot(null);
    setSwappedPair(null);
    setHintSlots(null);
    setMoves(0);
  };

  const handleAutoSolve = () => {
    if (solved) return;
    setTiles(Array.from({ length: totalTiles }, (_, idx) => idx));
    setSelectedSlot(null);
    setSwappedPair(null);
    setHintSlots(null);
    setMoves((m) => m + 1);
  };

  const speedBonusActive = elapsedSeconds < payout.effectiveSpeedLimitSec;
  const gridGapClass =
    gridSize === 5 ? 'gap-1 p-1.5' : 'gap-1.5 p-2';
  const tileRadiusClass = gridSize === 5 ? 'rounded-md' : 'rounded-lg';
  const numberBadgeClass =
    gridSize === 5
      ? 'top-0.5 left-0.5 px-1 py-0 text-[9px] leading-tight'
      : gridSize === 4
        ? 'top-1 left-1 px-1 py-0.5 text-[10px] leading-none'
        : 'top-1 left-1 px-1.5 py-0.5 text-[11px] leading-none';
  const checkBadgeClass =
    gridSize === 5
      ? 'top-0.5 right-0.5 w-3.5 h-3.5'
      : gridSize === 4
        ? 'top-1 right-1 w-4 h-4'
        : 'top-1 right-1 w-4.5 h-4.5';
  const checkIconSize = gridSize === 5 ? 9 : gridSize === 4 ? 10 : 12;
  const bgStepPct = 100 / (gridSize - 1);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/84 p-2.5 sm:p-4 pt-safe pb-safe"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-3xl max-h-[94dvh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl">
        {/* Header */}
        <div className="px-4 py-3 sm:px-5 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-3 sticky top-0 z-20 bg-slate-900">
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs text-amber-400 font-semibold truncate">
              Meja Kerja PM · Tukar Posisi {gridSize}×{gridSize} (Proyek{' '}
              {tierConfig.scaleLabel})
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-50 truncate">
              {task.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-extrabold font-mono-tabular flex items-center gap-1.5 ${
                solved
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                  : speedBonusActive
                    ? 'bg-sky-500/15 border-sky-500/40 text-sky-200'
                    : 'bg-slate-800 border-slate-700 text-slate-300'
              }`}
            >
              <Clock size={13} />
              <span>Waktu: {formatElapsedMMSS(elapsedSeconds)}</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
              title="Tutup"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-3.5 sm:p-5 grid grid-cols-1 md:grid-cols-[1fr_280px] gap-4 sm:gap-5 items-start">
          {/* Dynamic NxN Click-to-Swap Grid */}
          <div>
            <div
              className={`aspect-square w-full max-w-[min(86vw,380px)] md:max-w-[400px] mx-auto grid ${gridGapClass} rounded-xl bg-slate-950 border border-slate-800`}
              style={{
                gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
              }}
            >
              {tiles.map((tileId, slotIndex) => {
                const origRow = Math.floor(tileId / gridSize);
                const origCol = tileId % gridSize;
                const isSelected = selectedSlot === slotIndex;
                const isInCorrectSpot = tileId === slotIndex;
                const isSwapped =
                  swappedPair !== null &&
                  (swappedPair[0] === slotIndex || swappedPair[1] === slotIndex);
                const isHintTarget =
                  hintSlots !== null && hintSlots[0] === slotIndex;
                const isHintSource =
                  hintSlots !== null && hintSlots[1] === slotIndex;

                return (
                  <button
                    key={slotIndex}
                    type="button"
                    onClick={() => handleTileClick(slotIndex)}
                    className={`relative aspect-square ${tileRadiusClass} overflow-hidden transition-transform duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                      isSelected
                        ? 'ring-3 ring-amber-400 scale-[0.94] shadow-lg shadow-amber-500/30 z-10'
                        : isHintTarget
                          ? 'ring-3 ring-sky-400 scale-[0.96] shadow-lg shadow-sky-500/25 z-10'
                          : isHintSource
                            ? 'ring-3 ring-cyan-400 scale-[0.96] z-10'
                            : solved
                              ? 'ring-2 ring-emerald-400/80'
                              : isSwapped
                                ? 'scale-[1.04] ring-2 ring-amber-300/80 z-10'
                                : isInCorrectSpot
                                  ? 'ring-2 ring-emerald-400/75 shadow-[0_0_10px_rgba(52,211,153,0.2)] hover:scale-[0.98]'
                                  : 'ring-1 ring-slate-700 hover:ring-sky-400 hover:scale-[0.98]'
                    }`}
                    style={{
                      backgroundImage: `url(${artworkUrl})`,
                      backgroundSize: `${gridSize * 100}% ${gridSize * 100}%`,
                      backgroundPosition: `${origCol * bgStepPct}% ${origRow * bgStepPct}%`,
                    }}
                    aria-label={`Kotak ${tileId + 1} di posisi ${slotIndex + 1}`}
                  >
                    {showNumbers && !solved && (
                      <span
                        className={`absolute ${numberBadgeClass} rounded font-bold font-mono-tabular ${
                          isInCorrectSpot
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-slate-950/88 text-slate-100'
                        }`}
                      >
                        {tileId + 1}
                      </span>
                    )}

                    {isInCorrectSpot && !solved && (
                      <span
                        aria-hidden="true"
                        className={`absolute ${checkBadgeClass} rounded-full bg-emerald-500/95 text-slate-950 flex items-center justify-center shadow`}
                      >
                        <Check size={checkIconSize} strokeWidth={3} />
                      </span>
                    )}

                    {(isHintTarget || isHintSource) && !solved && gridSize <= 4 && (
                      <span
                        className={`absolute bottom-1 right-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                          isHintTarget
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-amber-400 text-slate-950'
                        }`}
                      >
                        {isHintTarget ? 'Target' : 'Tukar'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <p className="text-center text-xs text-slate-300 font-medium mt-2.5">
              {solved
                ? 'Diagram tugas tersusun sempurna! Siap dikirim ke tim.'
                : selectedSlot !== null
                  ? 'Klik kotak kedua untuk menukar posisi'
                  : 'Klik 2 kotak untuk menukar posisi'}
            </p>
          </div>

          {/* Right / Bottom Panel */}
          <div className="flex flex-col justify-between h-full space-y-3">
            <div className="space-y-2.5">
              {/* Progress & Speed Bonus Card */}
              <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Posisi Benar</span>
                  <span className="font-mono-tabular font-bold text-emerald-400">
                    {correctCount} / {totalTiles}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Jumlah Tukar</span>
                  <span className="font-mono-tabular font-bold text-slate-100">
                    {moves}×
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Biaya Energi</span>
                  <span className="font-mono-tabular font-bold text-amber-300">
                    -{energyCost}%
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Penerima</span>
                  <span className="font-semibold text-slate-200">
                    {coworker.name.split(' ')[0]}
                  </span>
                </div>

                {/* Live Payout & Speed Target */}
                <div className="pt-2 mt-1 border-t border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      Fee Dasar ({tierConfig.scaleLabel} {gridSize}×{gridSize})
                    </span>
                    <span className="font-mono-tabular font-bold text-amber-300">
                      +{formatRupiah(tierConfig.baseFeeRp)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 flex items-center gap-1">
                      <Timer size={12} className="text-sky-400 shrink-0" />
                      <span>
                        Bonus Cepat (&lt; {payout.effectiveSpeedLimitSec} dtk)
                      </span>
                    </span>
                    <span
                      className={`font-mono-tabular font-bold ${
                        speedBonusActive ? 'text-emerald-300' : 'text-slate-500 line-through'
                      }`}
                    >
                      +{formatRupiah(tierConfig.speedBonusRp)}
                    </span>
                  </div>

                  {feeBonusRatio > 0 && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-amber-300 font-semibold">
                        Bonus Pangkat &amp; Prestige
                      </span>
                      <span className="font-mono-tabular font-bold text-amber-300">
                        +{Math.round(feeBonusRatio * 100)}%
                      </span>
                    </div>
                  )}

                  {isOvertimeShift && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-indigo-300 font-semibold">
                        Lembur / Akhir Pekan
                      </span>
                      <span className="font-mono-tabular font-bold text-indigo-300">
                        ×{OVERTIME_PAY_MULTIPLIER.toFixed(1)}
                      </span>
                    </div>
                  )}

                  <div className="pt-1.5 border-t border-slate-800/80 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-200">
                      {solved ? 'Total Diterima (Dompet)' : 'Potensi Pendapatan'}
                    </span>
                    <span className="font-mono-tabular font-extrabold text-emerald-300">
                      +{formatRupiah(payout.totalRp)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Speed Bonus Outcome Banner when Solved */}
              {solved && (
                <div
                  className={`rounded-xl p-2.5 border text-xs flex items-start gap-2 ${
                    payout.earnedSpeedBonus
                      ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                      : 'bg-slate-950/90 border-slate-700 text-slate-300'
                  }`}
                >
                  <Sparkles
                    size={15}
                    className={
                      payout.earnedSpeedBonus
                        ? 'text-emerald-400 shrink-0 mt-0.5'
                        : 'text-amber-400 shrink-0 mt-0.5'
                    }
                  />
                  <div>
                    <div className="font-bold">
                      {payout.earnedSpeedBonus
                        ? `Bonus Kecepatan Tercapai (${elapsedSeconds} dtk)!`
                        : `Selesai dalam ${elapsedSeconds} detik`}
                    </div>
                    <div className="text-[11px] opacity-90 mt-0.5">
                      {payout.earnedSpeedBonus
                        ? `Tambahan +${formatRupiah(tierConfig.speedBonusRp)}${
                            isOvertimeShift ? ' (×1,5 Lembur)' : ''
                          } masuk ke Dompet Pribadi!`
                        : `Selesaikan di bawah ${payout.effectiveSpeedLimitSec} dtk pada tugas berikutnya untuk Bonus Cepat.`}
                    </div>
                  </div>
                </div>
              )}

              {/* Reference Preview */}
              <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3">
                <button
                  type="button"
                  onClick={() => setShowPreview((p) => !p)}
                  className="w-full min-h-[34px] flex items-center justify-between text-xs font-semibold text-slate-300 cursor-pointer"
                >
                  <span>Panduan Gambar</span>
                  <span className="text-slate-400 flex items-center gap-1">
                    {showPreview ? <EyeOff size={14} /> : <Eye size={14} />}
                    <span>{showPreview ? 'Tutup' : 'Lihat'}</span>
                  </span>
                </button>
                {showPreview && (
                  <img
                    src={artworkUrl}
                    alt={`Referensi ${task.title}`}
                    className="mt-2 w-full max-w-[180px] md:max-w-none mx-auto aspect-square rounded-lg border border-slate-800 object-cover"
                  />
                )}
              </div>

              {!solved && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setShowNumbers((n) => !n)}
                      className="min-h-[42px] py-2 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer"
                    >
                      {showNumbers ? 'Sembunyi No' : 'Tampil No'}
                    </button>
                    <button
                      type="button"
                      onClick={handleReshuffle}
                      className="min-h-[42px] py-2 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Shuffle size={13} />
                      <span>Acak Ulang</span>
                    </button>
                  </div>

                  {/* Monitor Ultrawide Buff: Petunjuk (Hint) */}
                  <button
                    type="button"
                    disabled={!hasUltrawideHint}
                    onClick={handleUltrawideHint}
                    className={`w-full min-h-[42px] py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      hasUltrawideHint
                        ? 'bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/60 text-sky-300 cursor-pointer'
                        : 'bg-slate-800/60 border border-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {hasUltrawideHint ? (
                      <HelpCircle size={14} />
                    ) : (
                      <Lock size={13} />
                    )}
                    <span>
                      {hasUltrawideHint
                        ? 'Petunjuk (Hint)'
                        : 'Hint (Perlu Monitor Ultrawide)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAutoSolve}
                    className="w-full min-h-[40px] py-2 px-3 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-[11px] font-medium text-amber-300 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Wand2 size={13} />
                    <span>Auto-Solve (Debug)</span>
                  </button>
                </div>
              )}
            </div>

            {solved && (
              <button
                type="button"
                disabled={submitted}
                onClick={() => {
                  if (submitted) return;
                  setSubmitted(true);
                  onComplete(task.id, moves, elapsedSeconds);
                }}
                className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-lg"
              >
                <CheckCircle2 size={18} />
                <span>Selesai &amp; Kirim ke {coworker.name.split(' ')[0]}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
