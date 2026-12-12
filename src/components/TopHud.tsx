import React, { useImperativeHandle, useRef } from 'react';
import { ITEMS_CONFIG } from '../config/items';

export interface DropTimerHandle {
  update: (ratio: number, secondsLeft: number, visible: boolean) => void;
}

interface TopHudProps {
  score: number;
  bestScore: number;
  nextLevel: number;
  unlockedLevels: number[];
  highlightedLevel: number | null;
  toastLevel: number | null;
  timerRef?: React.RefObject<DropTimerHandle | null>;
}

const DIAL_RADIUS = 19;
const DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS; // ~119.38

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function getTimerColor(ratio: number): string {
  const r = Math.max(0, Math.min(1, ratio));
  if (r >= 0.55) {
    const t = (1 - r) / 0.45;
    return `rgb(${lerpChannel(34, 234, t)}, ${lerpChannel(197, 179, t)}, ${lerpChannel(94, 8, t)})`;
  }
  if (r >= 0.22) {
    const t = (0.55 - r) / 0.33;
    return `rgb(${lerpChannel(234, 255, t)}, ${lerpChannel(179, 90, t)}, ${lerpChannel(8, 31, t)})`;
  }
  const t = (0.22 - r) / 0.22;
  return `rgb(${lerpChannel(255, 239, t)}, ${lerpChannel(90, 68, t)}, ${lerpChannel(31, 68, t)})`;
}

export function formatScore(value: number): string {
  return Math.max(0, Math.floor(value))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export const TopHud: React.FC<TopHudProps> = ({
  score,
  bestScore,
  nextLevel,
  unlockedLevels,
  highlightedLevel,
  toastLevel,
  timerRef,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const arcRef = useRef<SVGCircleElement | null>(null);
  const textRef = useRef<HTMLSpanElement | null>(null);
  const lastKeyRef = useRef<string>('');

  useImperativeHandle(
    timerRef,
    () => ({
      update: (ratio: number, secondsLeft: number, visible: boolean) => {
        const clamped = Math.max(0, Math.min(1, ratio));
        const secStr = Math.max(0, secondsLeft).toFixed(1);
        const quant = Math.round(clamped * 200);
        const urgent = clamped < 0.34 && visible;
        const pulseScale = urgent
          ? (1 + 0.06 * Math.sin(performance.now() * 0.024)).toFixed(3)
          : '1';
        const key = `${quant}|${secStr}|${visible ? 1 : 0}|${pulseScale}`;
        if (key === lastKeyRef.current) return;
        lastKeyRef.current = key;

        const color = getTimerColor(clamped);

        if (wrapRef.current) {
          wrapRef.current.style.opacity = visible ? '1' : '0.35';
          wrapRef.current.style.transform = `scale(${pulseScale})`;
        }

        if (arcRef.current) {
          arcRef.current.style.strokeDashoffset = (DIAL_CIRCUMFERENCE * (1 - clamped)).toFixed(2);
          arcRef.current.style.stroke = color;
        }

        if (textRef.current) {
          if (textRef.current.textContent !== secStr) {
            textRef.current.textContent = secStr;
          }
          textRef.current.style.color =
            clamped < 0.22 ? '#EF4444' : clamped < 0.45 ? '#FF5A1F' : '#1B1C1E';
        }
      },
    }),
    [],
  );

  const nextItem = ITEMS_CONFIG[nextLevel] ?? ITEMS_CONFIG[0];
  const unlockedSet = new Set(unlockedLevels);
  const toastItem = toastLevel !== null ? ITEMS_CONFIG[toastLevel] : null;

  return (
    <section className="relative px-4 pt-0.5 shrink-0 select-none">
      {/* Floating overlay toast (position: absolute -> zero layout shift) */}
      {toastItem ? (
        <div
          className="absolute left-4 right-4 top-0 z-30 pointer-events-none flex justify-center animate-toast-in"
          role="status"
          aria-live="polite"
        >
          <div className="w-full h-10 rounded-full bg-[#1B1C1E] border-[1.5px] border-[#FF5A1F] px-4 flex items-center justify-center gap-2.5 shadow-[0_8px_20px_rgba(27,28,30,0.22)]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF5A1F] animate-dot-pulse shrink-0" />
            <span className="text-white font-bold text-[12px] sm:text-[13px] tracking-[0.04em] uppercase truncate">
              НОВЫЙ УРОВЕНЬ: {toastItem.name}!
            </span>
          </div>
        </div>
      ) : null}

      {/* Score & Side Gauges Row */}
      <div className="flex items-center justify-between gap-2 py-1">
        <div className="min-w-0">
          <div
            className="font-mono-tabular font-bold text-[#1B1C1E] leading-[0.95] tracking-[-0.025em]"
            style={{ fontSize: 'clamp(28px, 8.2vw, 38px)' }}
            data-testid="score-value"
          >
            {formatScore(score)}
          </div>
          <div className="font-mono-tabular text-[11px] font-medium tracking-[0.04em] text-[#6E6C66] mt-1">
            РЕКОРД: {formatScore(bestScore)}
          </div>
        </div>

        {/* Fixed Side Gauges: Drop Timer Dial (СБРОС) + Next Item (СЛЕД) */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex flex-col items-center gap-0.5 shrink-0">
            <div
              ref={wrapRef}
              className="relative w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center transition-opacity duration-150"
              data-testid="drop-timer-dial"
              title="Таймер автоматического сброса"
            >
              <svg viewBox="0 0 48 48" className="w-full h-full overflow-visible">
                <circle
                  cx="24"
                  cy="24"
                  r={DIAL_RADIUS}
                  fill="#F5F3EE"
                  stroke="#DCD7CC"
                  strokeWidth="4.5"
                />
                <circle
                  ref={arcRef}
                  cx="24"
                  cy="24"
                  r={DIAL_RADIUS}
                  fill="none"
                  stroke="#22C55E"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={DIAL_CIRCUMFERENCE.toFixed(2)}
                  strokeDashoffset="0"
                  transform="rotate(-90 24 24)"
                  data-testid="drop-timer-arc"
                />
              </svg>
              <span
                ref={textRef}
                className="absolute inset-0 flex items-center justify-center font-mono-tabular font-bold text-[12px] sm:text-[13px] leading-none text-[#1B1C1E]"
                data-testid="drop-timer-text"
              >
                3.0
              </span>
            </div>
            <span className="font-mono-tabular text-[8.5px] font-bold tracking-[0.06em] uppercase text-[#6E6C66] leading-none">
              СБРОС
            </span>
          </div>

          <div className="flex flex-col items-center gap-0.5 shrink-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#E4E0D7] flex items-center justify-center border border-[#D8D4CA]">
              <img
                src={nextItem.sprite}
                alt={nextItem.name}
                className="w-8 h-8 sm:w-9 sm:h-9 object-contain pointer-events-none"
                draggable={false}
              />
            </div>
            <span className="font-mono-tabular text-[8.5px] font-bold tracking-[0.06em] uppercase text-[#6E6C66] leading-none">
              СЛЕД
            </span>
          </div>
        </div>
      </div>

      {/* Evolution Strip (7 items fit cleanly on 360px+) */}
      <div className="border-y border-[#D8D4CA] py-1.5 mt-1 flex items-center justify-between gap-0.5">
        {ITEMS_CONFIG.map((item, idx) => {
          const isUnlocked = unlockedSet.has(idx);
          const isHighlighted = highlightedLevel === idx;

          return (
            <React.Fragment key={item.id}>
              <div
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  isHighlighted
                    ? 'border-2 border-[#FF5A1F] bg-[#F5F3EE]'
                    : 'border border-transparent'
                }`}
                title={`${item.code} ${item.name}`}
              >
                <img
                  src={item.sprite}
                  alt={isUnlocked ? item.name : item.code}
                  className={`w-5 h-5 sm:w-6 sm:h-6 object-contain pointer-events-none ${
                    isUnlocked ? '' : 'item-locked'
                  }`}
                  draggable={false}
                />
              </div>
              {idx < ITEMS_CONFIG.length - 1 ? (
                <span
                  className="text-[#6E6C66] text-[10px] leading-none font-medium px-0 select-none"
                  aria-hidden="true"
                >
                  →
                </span>
              ) : null}
            </React.Fragment>
          );
        })}
      </div>
    </section>
  );
};
