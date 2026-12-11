import React from 'react';

interface BottomControlsProps {
  shakeCharges: number;
  hasCollectionBadge: boolean;
  onShake: () => void;
  onInviteForShake: () => void;
  onOpenPrizes: () => void;
}

export const BottomControls: React.FC<BottomControlsProps> = ({
  shakeCharges,
  hasCollectionBadge,
  onShake,
  onInviteForShake,
  onOpenPrizes,
}) => {
  const hasCharges = shakeCharges > 0;

  return (
    <footer className="px-4 pb-2.5 pt-1.5 grid grid-cols-2 gap-2.5 shrink-0 z-10">
      <button
        type="button"
        onClick={hasCharges ? onShake : onInviteForShake}
        className="h-[48px] sm:h-[52px] rounded-xl bg-[#FF5A1F] text-white font-semibold text-[13px] sm:text-[14px] tracking-[0.03em] uppercase flex items-center justify-center gap-1.5 tactile-btn cursor-pointer"
        data-testid="shake-button"
      >
        {hasCharges ? (
          <>
            <span>ТРЯХНУТЬ</span>
            <span className="font-mono-tabular font-bold">×{shakeCharges}</span>
          </>
        ) : (
          <span>+1 ЗА ДРУГА</span>
        )}
      </button>

      <button
        type="button"
        onClick={onOpenPrizes}
        className="h-[48px] sm:h-[52px] rounded-xl bg-[#1B1C1E] text-white font-semibold text-[13px] sm:text-[14px] tracking-[0.03em] uppercase flex items-center justify-center gap-2 tactile-btn cursor-pointer relative"
        data-testid="prizes-button"
      >
        <span>ПРИЗЫ</span>
        {hasCollectionBadge ? (
          <span
            className="w-2 h-2 rounded-full bg-[#FF5A1F] shrink-0"
            aria-label="Новое достижение"
          />
        ) : null}
      </button>
    </footer>
  );
};
