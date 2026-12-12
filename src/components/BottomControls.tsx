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

interface BoosterPadProps {
  testId: string;
  title: string;
  charges: number;
  active?: boolean;
  label: string;
  onClick: () => void;
  icon: React.ReactNode;
}

const BoosterPad: React.FC<BoosterPadProps> = ({
  testId,
  title,
  charges,
  active = false,
  label,
  onClick,
  icon,
}) => {
  const hasCharges = charges > 0;

  let padClass =
    'relative h-[52px] sm:h-[56px] rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer select-none transition-transform duration-75 ';
  if (active) {
    padClass +=
      'bg-[#1B1C1E] text-white border-[1.5px] border-[#38BDF8] shadow-[0_3px_0_#38BDF8] active:translate-y-[2px] active:shadow-[0_1px_0_#38BDF8]';
  } else if (hasCharges) {
    padClass +=
      'bg-[#F5F3EE] text-[#1B1C1E] border-[1.5px] border-[#1B1C1E] shadow-[0_3px_0_#1B1C1E] active:translate-y-[2px] active:shadow-[0_1px_0_#1B1C1E]';
  } else {
    padClass +=
      'bg-[#EDEAE2] text-[#1B1C1E] border-[1.5px] border-dashed border-[#FF5A1F] active:translate-y-[1px]';
  }

  let badgeClass =
    'absolute -top-1.5 -right-1 z-10 min-w-[22px] h-[18px] px-1 rounded-full font-mono-tabular font-extrabold text-[10px] leading-none flex items-center justify-center ring-2 ring-[#E3DFD5] ';
  if (active) {
    badgeClass += 'bg-[#38BDF8] text-[#1B1C1E]';
  } else if (hasCharges) {
    badgeClass += 'bg-[#FF5A1F] text-white';
  } else {
    badgeClass += 'bg-[#1B1C1E] text-[#FF5A1F]';
  }

  return (
    <button type="button" onClick={onClick} title={title} className={padClass} data-testid={testId}>
      <span className={badgeClass}>{active ? 'ON' : hasCharges ? `×${charges}` : '+1'}</span>
      <span className={!hasCharges && !active ? 'opacity-45 leading-none' : 'leading-none'}>
        {icon}
      </span>
      <span className="text-[8.5px] sm:text-[9px] font-extrabold tracking-[0.05em] uppercase leading-none whitespace-nowrap">
        {hasCharges || active ? label : 'ЗА ДРУГА'}
      </span>
    </button>
  );
};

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
      <footer className="px-3 pb-2.5 pt-1 grid grid-cols-[1fr_auto_1fr] gap-2 shrink-0 z-10">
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
          className="h-[78px] sm:h-[82px] rounded-2xl bg-[#FF5A1F] text-white border-2 border-[#1B1C1E] shadow-[0_3px_0_#1B1C1E] active:translate-y-[2px] active:shadow-[0_1px_0_#1B1C1E] transition-transform duration-75 font-bold text-[13px] tracking-[0.04em] uppercase flex items-center justify-center gap-1.5 touch-none select-none cursor-pointer"
          data-testid="tilt-left-button"
        >
          <span>◀</span>
          <span>ВЛЕВО</span>
        </button>

        <div
          className="h-[78px] sm:h-[82px] px-3.5 rounded-2xl bg-[#1B1C1E] text-white border border-[#FF5A1F] flex flex-col items-center justify-center gap-1 select-none"
          aria-live="polite"
        >
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#FF5A1F] animate-dot-pulse" />
            <span className="font-mono-tabular font-bold text-[11px] tracking-[0.06em]">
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
          className="h-[78px] sm:h-[82px] rounded-2xl bg-[#FF5A1F] text-white border-2 border-[#1B1C1E] shadow-[0_3px_0_#1B1C1E] active:translate-y-[2px] active:shadow-[0_1px_0_#1B1C1E] transition-transform duration-75 font-bold text-[13px] tracking-[0.04em] uppercase flex items-center justify-center gap-1.5 touch-none select-none cursor-pointer"
          data-testid="tilt-right-button"
        >
          <span>ВПРАВО</span>
          <span>▶</span>
        </button>
      </footer>
    );
  }

  return (
    <footer className="px-3 pb-2.5 pt-1 flex items-stretch gap-2 shrink-0 z-10">
      {/* Dedicated Recessed Hardware Booster Deck */}
      <div
        className="flex-1 min-w-0 bg-[#E3DFD5] border border-[#D4CFC4] rounded-2xl px-1.5 pt-1 pb-1.5 flex flex-col gap-1"
        aria-label="Бустеры"
      >
        <div className="flex items-center justify-center gap-1 leading-none pt-0.5 select-none">
          <svg width="10" height="10" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" fill="#FF5A1F" />
          </svg>
          <span className="font-mono-tabular text-[8.5px] font-bold tracking-[0.12em] uppercase text-[#6E6C66]">
            БУСТЕРЫ
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {/* 1. Shake Booster */}
          <BoosterPad
            testId="shake-button"
            title={boosts.shakeCharges > 0 ? 'Бустер ТРЯСКА: встряхнуть корзину' : '+1 Тряска за друга'}
            charges={boosts.shakeCharges}
            label="ТРЯСКА"
            onClick={boosts.shakeCharges > 0 ? onShake : () => onInviteForBoost('shake')}
            icon={
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                <path d="M5.5 8.5C4.1 11.4 4.1 16.6 5.5 19.5" stroke="#1B1C1E" strokeWidth="2.3" strokeLinecap="round" />
                <path d="M2.5 11C1.7 13 1.7 15 2.5 17" stroke="#1B1C1E" strokeWidth="2" strokeLinecap="round" />
                <path d="M22.5 8.5C23.9 11.4 23.9 16.6 22.5 19.5" stroke="#1B1C1E" strokeWidth="2.3" strokeLinecap="round" />
                <path d="M25.5 11C26.3 13 26.3 15 25.5 17" stroke="#1B1C1E" strokeWidth="2" strokeLinecap="round" />
                <g transform="rotate(-10 14 14)">
                  <rect x="8.5" y="5.5" width="11" height="17" rx="2.5" fill="#FF5A1F" stroke="#1B1C1E" strokeWidth="2" />
                  <line x1="11.5" y1="8.5" x2="11.5" y2="19.5" stroke="#FFF6EC" strokeWidth="2" strokeLinecap="round" />
                </g>
              </svg>
            }
          />

          {/* 2. Tilt Booster */}
          <BoosterPad
            testId="tilt-button"
            title={boosts.tiltCharges > 0 ? 'Бустер КРЕН: наклон корзины 6с' : '+1 Крен за друга'}
            charges={boosts.tiltCharges}
            label="КРЕН"
            onClick={boosts.tiltCharges > 0 ? onTilt : () => onInviteForBoost('tilt')}
            icon={
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                <path d="M7 9.5C9.5 6.2 13 5 17 5.5" stroke="#1B1C1E" strokeWidth="2.1" strokeLinecap="round" />
                <path d="M6.2 6.8L6.5 10.2L9.8 9.6" stroke="#1B1C1E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <g transform="rotate(-17 14 16)">
                  <rect x="4.5" y="11" width="19" height="10" rx="2.6" fill="#1B1C1E" />
                  <rect x="7" y="13.2" width="14" height="5.6" rx="1.4" fill="#FF5A1F" />
                </g>
                <line x1="5" y1="24.5" x2="23" y2="24.5" stroke="#6E6C66" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            }
          />

          {/* 3. Magnet Booster */}
          <BoosterPad
            testId="magnet-button"
            title={
              boosts.magnetCharges > 0
                ? 'Бустер МАГНИТ: свести пару одинаковых'
                : '+1 Магнит за друга'
            }
            charges={boosts.magnetCharges}
            active={boosts.magnetActive}
            label="МАГНИТ"
            onClick={boosts.magnetCharges > 0 ? onMagnet : () => onInviteForBoost('magnet')}
            icon={
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                {/* Bold horseshoe U-arch */}
                <path
                  d="M7 9.5V15.5C7 19.6 10.1 22.8 14 22.8C17.9 22.8 21 19.6 21 15.5V9.5"
                  stroke="#FF5A1F"
                  strokeWidth="5"
                  strokeLinecap="butt"
                />
                {/* Metallic pole caps */}
                <rect
                  x="4.5"
                  y="5.5"
                  width="5"
                  height="4.8"
                  rx="1"
                  fill={boosts.magnetActive ? '#FFFFFF' : '#1B1C1E'}
                />
                <rect
                  x="18.5"
                  y="5.5"
                  width="5"
                  height="4.8"
                  rx="1"
                  fill={boosts.magnetActive ? '#FFFFFF' : '#1B1C1E'}
                />
                {/* Attraction electric sparks */}
                <path d="M12.5 5.2L15.5 5.2" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M14 2.5L13 4.8H15L14 7.5" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            }
          />
        </div>
      </div>

      {/* Separated Dark Prizes Collection Button */}
      <button
        type="button"
        onClick={onOpenPrizes}
        className="w-[72px] sm:w-[80px] shrink-0 rounded-2xl bg-[#1B1C1E] text-white border-[1.5px] border-[#1B1C1E] shadow-[0_3px_0_#0A0B0C] active:translate-y-[2px] active:shadow-[0_1px_0_#0A0B0C] transition-transform duration-75 flex flex-col items-center justify-center gap-1 cursor-pointer relative select-none"
        data-testid="prizes-button"
      >
        {hasCollectionBadge ? (
          <span
            className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-[#FF5A1F] animate-dot-pulse"
            aria-label="Новое достижение"
          />
        ) : null}
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <path d="M7.5 6.5H4.5C3.4 6.5 2.5 7.4 2.5 8.5C2.5 11.2 4.4 13.2 7.5 13.5" stroke="#FFD166" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M20.5 6.5H23.5C24.6 6.5 25.5 7.4 25.5 8.5C25.5 11.2 23.6 13.2 20.5 13.5" stroke="#FFD166" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M7 4.5H21V12C21 15.9 17.9 19 14 19C10.1 19 7 15.9 7 12V4.5Z" fill="#FFD166" />
          <circle cx="14" cy="11" r="2.8" fill="#FF5A1F" />
          <rect x="12.2" y="18.5" width="3.6" height="3.5" fill="#EDEAE2" />
          <rect x="8.5" y="21.8" width="11" height="2.8" rx="1.2" fill="#EDEAE2" />
        </svg>
        <span className="text-[9.5px] font-extrabold tracking-[0.06em] uppercase leading-none">
          ПРИЗЫ
        </span>
      </button>
    </footer>
  );
};
