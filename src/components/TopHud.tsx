import React from 'react';
import { ITEMS_CONFIG } from '../config/items';

interface TopHudProps {
  score: number;
  bestScore: number;
  nextLevel: number;
  unlockedLevels: number[];
  highlightedLevel: number | null;
  toastLevel: number | null;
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
}) => {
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

      {/* Score & Next Item Row */}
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

        <div className="flex items-center gap-2 shrink-0">
          <span className="bg-[#E3DFD5] text-[#6E6C66] rounded-md px-2 py-1 text-[10px] font-semibold tracking-[0.06em] uppercase leading-none">
            СЛЕД:
          </span>
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#E4E0D7] flex items-center justify-center border border-[#D8D4CA]">
            <img
              src={nextItem.sprite}
              alt={nextItem.name}
              className="w-8 h-8 sm:w-9 sm:h-9 object-contain pointer-events-none"
              draggable={false}
            />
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
