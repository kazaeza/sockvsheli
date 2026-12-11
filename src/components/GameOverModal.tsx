import React from 'react';
import { ITEMS_CONFIG } from '../config/items';
import type { GameOverPayload } from '../types/game';
import { formatScore } from './TopHud';

interface GameOverModalProps {
  payload: GameOverPayload;
  onRestart: () => void;
  onShare: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  payload,
  onRestart,
  onShare,
}) => {
  const bestItem = ITEMS_CONFIG[payload.maxLevelReached] ?? ITEMS_CONFIG[0];

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center p-5 bg-[rgba(27,28,30,0.45)]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
      data-testid="gameover-modal"
    >
      <div className="w-full max-w-[336px] bg-[#F5F3EE] border border-[#D8D4CA] rounded-2xl p-5 flex flex-col items-center text-center shadow-[0_18px_42px_rgba(27,28,30,0.22)]">
        <div className="font-mono-tabular text-[11px] font-semibold tracking-[0.08em] uppercase text-[#6E6C66]">
          КОРОБКА ПЕРЕПОЛНЕНА
        </div>

        <h2
          id="gameover-title"
          className="text-[20px] font-bold tracking-[-0.02em] text-[#1B1C1E] mt-1"
        >
          Смена окончена
        </h2>

        {payload.isNewRecord ? (
          <span className="mt-2 px-3 py-0.5 rounded-full bg-[#FF5A1F] text-white font-bold text-[11px] tracking-[0.05em] uppercase">
            НОВЫЙ РЕКОРД!
          </span>
        ) : null}

        <div className="mt-3.5 w-20 h-20 rounded-full bg-[#E4E0D7] border border-[#D8D4CA] flex items-center justify-center">
          <img
            src={bestItem.sprite}
            alt={bestItem.name}
            className="w-14 h-14 object-contain pointer-events-none"
            draggable={false}
          />
        </div>
        <div className="font-mono-tabular text-[12px] font-semibold tracking-[0.04em] text-[#1B1C1E] mt-2">
          <span className="text-[#6E6C66] mr-1.5">{bestItem.code}</span>
          <span>{bestItem.name}</span>
        </div>

        <div className="w-full grid grid-cols-2 border border-[#D8D4CA] rounded-xl bg-[#EDEAE2] mt-4 overflow-hidden">
          <div className="py-2.5 px-2 border-r border-[#D8D4CA]">
            <div className="text-[10px] font-semibold tracking-[0.06em] uppercase text-[#6E6C66]">
              СЧЁТ
            </div>
            <div className="font-mono-tabular font-bold text-[20px] text-[#1B1C1E] mt-0.5">
              {formatScore(payload.score)}
            </div>
          </div>
          <div className="py-2.5 px-2">
            <div className="text-[10px] font-semibold tracking-[0.06em] uppercase text-[#6E6C66]">
              РЕКОРД
            </div>
            <div className="font-mono-tabular font-bold text-[20px] text-[#1B1C1E] mt-0.5">
              {formatScore(payload.bestScore)}
            </div>
          </div>
        </div>

        <div className="w-full flex flex-col gap-2 mt-4">
          <button
            type="button"
            onClick={onRestart}
            className="w-full h-12 rounded-xl bg-[#FF5A1F] text-white font-semibold text-[14px] tracking-[0.03em] uppercase tactile-btn cursor-pointer"
            data-testid="gameover-restart-button"
          >
            ИГРАТЬ ЕЩЁ
          </button>
          <button
            type="button"
            onClick={onShare}
            className="w-full h-11 rounded-xl bg-[#1B1C1E] text-white font-semibold text-[13px] tracking-[0.03em] uppercase tactile-btn cursor-pointer"
            data-testid="gameover-share-button"
          >
            ПОДЕЛИТЬСЯ В MAX
          </button>
        </div>
      </div>
    </div>
  );
};
