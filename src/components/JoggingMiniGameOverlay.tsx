import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, CheckCircle2, Timer, Wind } from 'lucide-react';
import {
  JOGGING_BASE_STRESS_RELIEF,
  JOGGING_GOOD_BUFF_PCT,
  JOGGING_GOOD_STRESS_RELIEF,
  JOGGING_HUNGER_COST,
  JOGGING_MAX_BREATHS,
  JOGGING_MINIGAME_SECONDS,
  JOGGING_PERFECT_BUFF_PCT,
  JOGGING_PERFECT_STRESS_RELIEF,
} from '../data/officeData';
import { audioSynth } from '../utils/audioSynth';

interface JoggingMiniGameOverlayProps {
  onComplete: (hits: number) => void;
}

type BreathFeedback = {
  text: 'Tepat!' | 'Terlalu Cepat' | 'Terlalu Lambat';
  tone: 'hit' | 'miss';
  seq: number;
};

type ZoneSlot = 'left' | 'center' | 'right';

const ZONE_SLOTS: Record<ZoneSlot, { min: number; max: number }> = {
  left: { min: 10, max: 36 },
  center: { min: 37, max: 63 },
  right: { min: 64, max: 90 },
};

const SLOT_KEYS: ZoneSlot[] = ['left', 'center', 'right'];

function pickRandomZoneSlot(exclude?: ZoneSlot): ZoneSlot {
  const pool = exclude ? SLOT_KEYS.filter((k) => k !== exclude) : SLOT_KEYS;
  return pool[Math.floor(Math.random() * pool.length)];
}

const SWING_OMEGA = 2.75; // rad/s smooth comfortable pace

export const JoggingMiniGameOverlay: React.FC<JoggingMiniGameOverlayProps> = ({
  onComplete,
}) => {
  const [timeLeft, setTimeLeft] = useState<number>(JOGGING_MINIGAME_SECONDS);
  const [markerPct, setMarkerPct] = useState<number>(50);
  const [zoneSlot, setZoneSlot] = useState<ZoneSlot>(() => pickRandomZoneSlot());
  const [attempts, setAttempts] = useState<number>(0);
  const [hits, setHits] = useState<number>(0);
  const [attemptResults, setAttemptResults] = useState<('hit' | 'miss')[]>([]);
  const [feedback, setFeedback] = useState<BreathFeedback | null>(null);
  const [isFinished, setIsFinished] = useState<boolean>(false);

  const startTimeRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);
  const markerPosRef = useRef<number>(50);
  const markerDirRef = useRef<number>(1);
  const zoneSlotRef = useRef<ZoneSlot>(zoneSlot);
  const attemptsRef = useRef<number>(0);
  const hitsRef = useRef<number>(0);
  const finishedRef = useRef<boolean>(false);
  const lastTapMsRef = useRef<number>(0);
  const autoCompleteTimerRef = useRef<number>(0);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const finishMiniGame = useCallback((finalHits: number) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setIsFinished(true);
    window.clearTimeout(autoCompleteTimerRef.current);
    autoCompleteTimerRef.current = window.setTimeout(() => {
      onCompleteRef.current(finalHits);
    }, 1150);
  }, []);

  useEffect(() => {
    const step = (now: number) => {
      if (finishedRef.current) return;
      if (startTimeRef.current === null) {
        startTimeRef.current = now;
      }
      const elapsedSec = (now - startTimeRef.current) / 1000;
      const remaining = Math.max(0, JOGGING_MINIGAME_SECONDS - elapsedSec);
      setTimeLeft(remaining);

      const angle = elapsedSec * SWING_OMEGA;
      const pos = 50 + 46 * Math.sin(angle);
      const dir = Math.cos(angle) >= 0 ? 1 : -1;
      markerPosRef.current = pos;
      markerDirRef.current = dir;
      setMarkerPct(pos);

      if (remaining <= 0) {
        finishMiniGame(hitsRef.current);
        return;
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafRef.current);
      window.clearTimeout(autoCompleteTimerRef.current);
    };
  }, [finishMiniGame]);

  const handleBreathTap = useCallback(() => {
    if (finishedRef.current) return;
    if (attemptsRef.current >= JOGGING_MAX_BREATHS) return;

    const nowMs = performance.now();
    if (nowMs - lastTapMsRef.current < 160) return;
    lastTapMsRef.current = nowMs;

    const pos = markerPosRef.current;
    const dir = markerDirRef.current;
    const activeZone = ZONE_SLOTS[zoneSlotRef.current];
    const isHit = pos >= activeZone.min && pos <= activeZone.max;

    let label: BreathFeedback['text'] = 'Tepat!';
    if (!isHit) {
      const movingTowardZone =
        (dir > 0 && pos < activeZone.min) || (dir < 0 && pos > activeZone.max);
      label = movingTowardZone ? 'Terlalu Cepat' : 'Terlalu Lambat';
    }

    const nextAttempts = attemptsRef.current + 1;
    const nextHits = hitsRef.current + (isHit ? 1 : 0);
    attemptsRef.current = nextAttempts;
    hitsRef.current = nextHits;

    setAttempts(nextAttempts);
    setHits(nextHits);
    setAttemptResults((prev) => [...prev, isHit ? 'hit' : 'miss']);
    setFeedback({
      text: label,
      tone: isHit ? 'hit' : 'miss',
      seq: nextAttempts,
    });

    if (isHit) {
      audioSynth.playClockIn();
    } else {
      audioSynth.playUiSelect();
    }

    if (nextAttempts >= JOGGING_MAX_BREATHS) {
      finishMiniGame(nextHits);
    } else {
      const nextSlot = pickRandomZoneSlot(zoneSlotRef.current);
      zoneSlotRef.current = nextSlot;
      setZoneSlot(nextSlot);
    }
  }, [finishMiniGame]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (e.repeat) return;
        if (finishedRef.current) {
          window.clearTimeout(autoCompleteTimerRef.current);
          onCompleteRef.current(hitsRef.current);
          return;
        }
        handleBreathTap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBreathTap]);

  const resultLabel =
    hits >= 4
      ? 'Sempurna!'
      : hits >= 1
        ? 'Cukup Baik!'
        : 'Jogging Santai';
  const resultStress =
    hits >= 4
      ? JOGGING_PERFECT_STRESS_RELIEF
      : hits >= 1
        ? JOGGING_GOOD_STRESS_RELIEF
        : JOGGING_BASE_STRESS_RELIEF;
  const resultBuffPct =
    hits >= 4
      ? JOGGING_PERFECT_BUFF_PCT
      : hits >= 1
        ? JOGGING_GOOD_BUFF_PCT
        : 0;

  return (
    <div
      role="region"
      aria-label="Jogging Taman Atur Napas"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (isFinished) return;
        e.preventDefault();
        handleBreathTap();
      }}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{ touchAction: 'manipulation', userSelect: 'none' }}
      className="fixed inset-0 z-40 flex flex-col justify-end items-center px-3 pb-3 sm:pb-5 pt-safe pb-safe touch-manipulation-strict cursor-pointer"
    >
      <div className="w-full max-w-md rounded-2xl bg-slate-950/92 backdrop-blur-md border border-sky-400/50 shadow-2xl p-3 sm:p-4 text-slate-100 touch-manipulation-strict">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0">
              <Activity size={16} />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-extrabold text-white truncate">
                Jogging Taman · Atur Napas
              </h3>
              <p className="text-[11px] text-sky-300/95 font-medium truncate">
                Ketuk Layar / Tekan Spasi saat jarum di zona hijau
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 border border-slate-700/80 text-xs font-mono-tabular font-bold text-amber-300">
              <Timer size={12} />
              <span>{Math.ceil(timeLeft)} dtk</span>
            </div>
          </div>
        </div>

        {/* Breath Progress Dots & Live Feedback */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: JOGGING_MAX_BREATHS }).map((_, idx) => {
              const res = attemptResults[idx];
              return (
                <span
                  key={idx}
                  className={`w-5 h-2 rounded-full transition-colors ${
                    res === 'hit'
                      ? 'bg-emerald-400'
                      : res === 'miss'
                        ? 'bg-rose-400/85'
                        : 'bg-slate-700/90'
                  }`}
                />
              );
            })}
            <span className="ml-1 text-[11px] font-bold text-slate-300 font-mono-tabular">
              Tepat {hits}/{attempts}
            </span>
          </div>

          <div className="h-5 flex items-center">
            {feedback ? (
              <span
                key={feedback.seq}
                className={`px-2 py-0.5 rounded text-[11px] font-extrabold ${
                  feedback.tone === 'hit'
                    ? 'bg-emerald-500/25 border border-emerald-400/50 text-emerald-300'
                    : 'bg-amber-500/20 border border-amber-400/45 text-amber-300'
                }`}
              >
                {feedback.text}
              </span>
            ) : (
              <span className="text-[11px] text-slate-500 font-medium">
                Ketuk mana saja...
              </span>
            )}
          </div>
        </div>

        {/* Pace Gauge Bar */}
        <div className="relative mb-2.5">
          <div className="relative h-7 rounded-xl bg-slate-900 border border-slate-700/90 overflow-hidden shadow-inner">
            {/* Dynamic Green Target Zone (Left / Center / Right) */}
            <div
              className="absolute top-0 bottom-0 bg-emerald-500/30 border-x-2 border-emerald-400/80 flex items-center justify-center transition-all duration-300 ease-out px-1 overflow-hidden"
              style={{
                left: `${ZONE_SLOTS[zoneSlot].min}%`,
                width: `${ZONE_SLOTS[zoneSlot].max - ZONE_SLOTS[zoneSlot].min}%`,
              }}
            >
              <span className="text-[8px] sm:text-[9px] font-extrabold uppercase tracking-tight text-emerald-200/95 select-none whitespace-nowrap">
                Zona Napas Stabil
              </span>
            </div>

            {/* Moving Marker */}
            <div
              className="absolute top-0.5 bottom-0.5 w-2 -ml-1 rounded-full bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.9)] border border-white"
              style={{ left: `${markerPct}%` }}
            />
          </div>
        </div>

        {/* Action Button or Completion Summary */}
        {!isFinished ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleBreathTap();
            }}
            style={{ touchAction: 'manipulation', userSelect: 'none' }}
            className="w-full min-h-[44px] py-2 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 active:scale-[0.99] text-slate-950 font-extrabold text-sm shadow-lg flex items-center justify-center gap-2 transition cursor-pointer touch-manipulation-strict"
          >
            <Wind size={16} />
            <span>Atur Napas</span>
            <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-950/20 text-slate-950">
              Ketuk Layar / Spasi
            </span>
          </button>
        ) : (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="rounded-xl bg-emerald-500/15 border border-emerald-400/50 px-3 py-2 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 size={18} className="text-emerald-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-emerald-200">
                  {resultLabel} ({hits}/{JOGGING_MAX_BREATHS} Tepat)
                </div>
                <div className="text-[11px] text-slate-200 truncate">
                  -{resultStress}% Stress · -{JOGGING_HUNGER_COST}% Kenyang
                  {resultBuffPct > 0 ? ` · Bugar +${resultBuffPct}%` : ''}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                window.clearTimeout(autoCompleteTimerRef.current);
                onCompleteRef.current(hitsRef.current);
              }}
              style={{ touchAction: 'manipulation', userSelect: 'none' }}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold shrink-0 cursor-pointer touch-manipulation-strict"
            >
              Selesai
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
