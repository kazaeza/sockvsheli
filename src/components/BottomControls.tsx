import React from 'react';
import type { BoostType, BoostUiState } from '../types/game';

interface BottomControlsProps {
  boosts: BoostUiState;
  hasCollectionBadge: boolean;
  onShake: () => void;
  onTilt: () => void;
  onMagnet: () => void;
  onInviteForBoost: (boost: BoostType) => void;
  onManualTilt: (dir: -1 | 0 | 1) => void;
  onOpenPrizes: () => void;
}

export const BottomControls: React.FC<BottomControlsProps> = ({
  boosts,
  hasCollectionBadge,
  onShake,
  onTilt,
  onMagnet,
  onInviteForBoost,
  onManualTilt,
  onOpenPrizes,
}) => {
  if (boosts.tiltActive) {
    return (
      <footer className="px-3 pb-2.5 pt-1.5 grid grid-cols-[1fr_auto_1fr] gap-2 shrink-0 z-10">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onManualTilt(-1);
          }}
          onPointerUp={() => onManualTilt(0)}
          onPointerLeave={() => onManualTilt(0)}
          onPointerCancel={() => onManualTilt(0)}
          onContextMenu={(e) => e.preventDefault()}
          className="h-[54px] sm:h-[58px] rounded-xl bg-[#FF5A1F] text-white border-2 border-[#1B1C1E] font-bold text-[13px] tracking-[0.04em] uppercase flex items-center justify-center gap-1.5 tactile-btn touch-none select-none cursor-pointer"
          data-testid="tilt-left-button"
        >
          <span>◀</span>
          <span>ВЛЕВО</span>
        </button>

        <div
          className="h-[54px] sm:h-[58px] px-3 rounded-xl bg-[#1B1C1E] text-white border border-[#FF5A1F] flex flex-col items-center justify-center gap-0.5 select-none"
          aria-live="polite"
        >
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#FF5A1F] animate-dot-pulse" />
            <span className="font-mono-tabular font-bold text-[10px] tracking-[0.06em]">
              КРЕН
            </span>
          </div>
          <span className="font-mono-tabular text-[9px] text-[#A8A49B] tracking-[0.04em]">
            ГИРО · ◀▶
          </span>
        </div>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onManualTilt(1);
          }}
          onPointerUp={() => onManualTilt(0)}
          onPointerLeave={() => onManualTilt(0)}
          onPointerCancel={() => onManualTilt(0)}
          onContextMenu={(e) => e.preventDefault()}
          className="h-[54px] sm:h-[58px] rounded-xl bg-[#FF5A1F] text-white border-2 border-[#1B1C1E] font-bold text-[13px] tracking-[0.04em] uppercase flex items-center justify-center gap-1.5 tactile-btn touch-none select-none cursor-pointer"
          data-testid="tilt-right-button"
        >
          <span>ВПРАВО</span>
          <span>▶</span>
        </button>
      </footer>
    );
  }

  const hasShake = boosts.shakeCharges > 0;
  const hasTilt = boosts.tiltCharges > 0;
  const hasMagnet = boosts.magnetCharges > 0;

  return (
    <footer className="px-3 pb-2.5 pt-1.5 grid grid-cols-4 gap-1.5 shrink-0 z-10">
      {/* 1. Shake */}
      <button
        type="button"
        onClick={hasShake ? onShake : () => onInviteForBoost('shake')}
        title={hasShake ? 'Тряхнуть корзину' : '+1 Тряска за друга'}
        className={
          hasShake
            ? 'h-[54px] sm:h-[58px] rounded-xl bg-[#FF5A1F] text-white border border-[#E04914] flex flex-col items-center justify-center gap-0.5 tactile-btn cursor-pointer relative select-none'
            : 'h-[54px] sm:h-[58px] rounded-xl bg-[#F5F3EE] text-[#1B1C1E] border border-dashed border-[#FF5A1F] flex flex-col items-center justify-center gap-0.5 tactile-btn cursor-pointer relative select-none'
        }
        data-testid="shake-button"
      >
        <div className="flex items-center gap-1 leading-none">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 8v8" />
            <path d="M19 8v8" />
            <rect x="8.5" y="5" width="7" height="14" rx="1.5" />
          </svg>
          <span
            className={
              hasShake
                ? 'font-mono-tabular font-bold text-[11px] leading-none'
                : 'font-mono-tabular font-bold text-[11px] leading-none text-[#FF5A1F]'
            }
          >
            {hasShake ? `×${boosts.shakeCharges}` : '+1'}
          </span>
        </div>
        <span className="text-[9.5px] sm:text-[10px] font-bold tracking-[0.04em] uppercase leading-none whitespace-nowrap">
          {hasShake ? 'ТРЯСКА' : 'ЗА ДРУГА'}
        </span>
      </button>

      {/* 2. Tilt (Active Ability) */}
      <button
        type="button"
        onClick={hasTilt ? onTilt : () => onInviteForBoost('tilt')}
        title={hasTilt ? 'Крен корзины на 6 секунд' : '+1 Крен за друга'}
        className={
          hasTilt
            ? 'h-[54px] sm:h-[58px] rounded-xl bg-[#F5F3EE] text-[#1B1C1E] border border-[#D8D4CA] flex flex-col items-center justify-center gap-0.5 tactile-btn cursor-pointer relative select-none'
            : 'h-[54px] sm:h-[58px] rounded-xl bg-[#F5F3EE] text-[#1B1C1E] border border-dashed border-[#FF5A1F] flex flex-col items-center justify-center gap-0.5 tactile-btn cursor-pointer relative select-none'
        }
        data-testid="tilt-button"
      >
        <div className="flex items-center gap-1 leading-none">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <g transform="rotate(-18 12 12)">
              <rect x="5" y="7" width="14" height="10" rx="2" />
              <line x1="12" y1="9" x2="12" y2="15" />
            </g>
            <path d="M4 19h16" />
          </svg>
          <span className="font-mono-tabular font-bold text-[11px] leading-none text-[#FF5A1F]">
            {hasTilt ? `×${boosts.tiltCharges}` : '+1'}
          </span>
        </div>
        <span className="text-[9.5px] sm:text-[10px] font-bold tracking-[0.04em] uppercase leading-none whitespace-nowrap">
          {hasTilt ? 'КРЕН' : 'ЗА ДРУГА'}
        </span>
      </button>

      {/* 3. Magnet */}
      <button
        type="button"
        onClick={hasMagnet ? onMagnet : () => onInviteForBoost('magnet')}
        title={hasMagnet ? 'Магнит: притянуть пару одинаковых' : '+1 Магнит за друга'}
        className={
          boosts.magnetActive
            ? 'h-[54px] sm:h-[58px] rounded-xl bg-[#1B1C1E] text-white border border-[#38BDF8] flex flex-col items-center justify-center gap-0.5 tactile-btn cursor-pointer relative select-none'
            : hasMagnet
              ? 'h-[54px] sm:h-[58px] rounded-xl bg-[#F5F3EE] text-[#1B1C1E] border border-[#D8D4CA] flex flex-col items-center justify-center gap-0.5 tactile-btn cursor-pointer relative select-none'
              : 'h-[54px] sm:h-[58px] rounded-xl bg-[#F5F3EE] text-[#1B1C1E] border border-dashed border-[#FF5A1F] flex flex-col items-center justify-center gap-0.5 tactile-btn cursor-pointer relative select-none'
        }
        data-testid="magnet-button"
      >
        <div className="flex items-center gap-1 leading-none">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke={boosts.magnetActive ? '#38BDF8' : 'currentColor'}
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 5v7a6 6 0 0 0 12 0V5" />
            <path d="M6 5h3v7a3 3 0 0 0 6 0V5h3" />
          </svg>
          <span
            className={
              boosts.magnetActive
                ? 'font-mono-tabular font-bold text-[11px] leading-none text-[#38BDF8]'
                : 'font-mono-tabular font-bold text-[11px] leading-none text-[#FF5A1F]'
            }
          >
            {boosts.magnetActive ? '•••' : hasMagnet ? `×${boosts.magnetCharges}` : '+1'}
          </span>
        </div>
        <span className="text-[9.5px] sm:text-[10px] font-bold tracking-[0.04em] uppercase leading-none whitespace-nowrap">
          {boosts.magnetActive || hasMagnet ? 'МАГНИТ' : 'ЗА ДРУГА'}
        </span>
      </button>

      {/* 4. Prizes */}
      <button
        type="button"
        onClick={onOpenPrizes}
        className="h-[54px] sm:h-[58px] rounded-xl bg-[#1B1C1E] text-white border border-[#1B1C1E] flex flex-col items-center justify-center gap-0.5 tactile-btn cursor-pointer relative select-none"
        data-testid="prizes-button"
      >
        <div className="flex items-center gap-1 leading-none">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
            <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
            <path d="M4 22h16" />
            <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
            <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
            <path d="M18 2H6v7a6 6 0 0 0 12 0V2z" />
          </svg>
          {hasCollectionBadge ? (
            <span
              className="w-2 h-2 rounded-full bg-[#FF5A1F] animate-dot-pulse shrink-0"
              aria-label="Новое достижение"
            />
          ) : null}
        </div>
        <span className="text-[9.5px] sm:text-[10px] font-bold tracking-[0.04em] uppercase leading-none whitespace-nowrap">
          ПРИЗЫ
        </span>
      </button>
    </footer>
  );
};
