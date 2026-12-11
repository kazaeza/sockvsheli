import React from 'react';
import { formatScore } from './TopHud';

interface StartScreenProps {
  bestScore: number;
  hasWonHeli: boolean;
  hasWonPs5: boolean;
  onStart: () => void;
  onOpenPrizes: () => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  bestScore,
  hasWonHeli,
  hasWonPs5,
  onStart,
  onOpenPrizes,
}) => {
  return (
    <div
      className="flex-1 min-h-0 flex flex-col px-4 pt-0.5 pb-2.5 overflow-hidden select-none"
      data-testid="start-screen"
    >
      {/* Top Bold Copy Block */}
      <div className="shrink-0">
        <div className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#E3DFD5] text-[#6E6C66] font-mono-tabular text-[10px] font-semibold tracking-[0.06em] uppercase">
          23 ФЕВРАЛЯ · СБОРКА ПОДАРКА
        </div>

        <h2
          className="mt-1 font-extrabold text-[#1B1C1E] tracking-[-0.03em] leading-[1.02] uppercase"
          style={{ fontSize: 'clamp(22px, 6.8vw, 30px)' }}
        >
          ХВАТИТ ДАРИТЬ НОСКИ.
        </h2>

        <p className="mt-1 text-[12.5px] sm:text-[13.5px] leading-[1.25] text-[#6E6C66] font-medium">
          Сплавь пену и гель — собери Вертолёт или PS5.
        </p>
      </div>

      {/* GIANT Full-Bleed Diorama Frame */}
      <div className="flex-1 min-h-0 my-2 relative rounded-2xl overflow-hidden border border-[#D8D4CA] bg-[#F5F2ED] flex items-end justify-center">
        <img
          src="./assets/intro_scene.jpg"
          alt="От носка до вертолёта и PS5"
          className="w-full h-full object-contain object-bottom pointer-events-none"
          draggable={false}
        />

        {/* Crisp Corner Registration Marks */}
        <span className="pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-[#1B1C1E]/25" />
        <span className="pointer-events-none absolute top-2 right-2 w-2.5 h-2.5 border-t border-r border-[#1B1C1E]/25" />
        <span className="pointer-events-none absolute bottom-2 left-2 w-2.5 h-2.5 border-b border-l border-[#1B1C1E]/25" />
        <span className="pointer-events-none absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r border-[#1B1C1E]/25" />

        {/* Top-Left Goal Badge (sits in clean open wall space) */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-[#1B1C1E]/95 border border-[#FF5A1F] flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#FF5A1F] animate-dot-pulse shrink-0" />
          <span className="font-mono-tabular text-[10px] font-bold tracking-[0.04em] text-white uppercase">
            ЦЕЛЬ: ВЕРТОЛЁТ → PS5
          </span>
        </div>

        {/* Bottom-Left Crossed-Out Routine Gifts Tag */}
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-full bg-[#F5F3EE]/95 border border-[#D8D4CA] flex items-center gap-1.5">
          <span className="font-mono-tabular text-[10px] font-bold tracking-[0.04em] text-[#FF5A1F] leading-none">
            ✕
          </span>
          <span className="font-mono-tabular text-[10px] font-semibold tracking-[0.04em] text-[#1B1C1E] line-through decoration-[#FF5A1F] decoration-2 uppercase">
            НОСКИ · ПЕНА · ГЕЛЬ
          </span>
        </div>
      </div>

      {/* Clear 1-Row Upgrade Formula Strip */}
      <div className="shrink-0 bg-[#F5F3EE] border border-[#D8D4CA] rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-1">
        <img
          src="./assets/items/sock.png"
          alt="Носок"
          className="w-6 h-6 sm:w-7 sm:h-7 object-contain pointer-events-none"
          draggable={false}
        />
        <span className="font-mono-tabular text-[11px] font-bold text-[#6E6C66]">+</span>
        <img
          src="./assets/items/sock.png"
          alt="Носок"
          className="w-6 h-6 sm:w-7 sm:h-7 object-contain pointer-events-none"
          draggable={false}
        />
        <span className="font-mono-tabular text-[11px] font-bold text-[#FF5A1F]">→</span>
        <img
          src="./assets/items/foam.png"
          alt="Пена"
          className="w-6 h-6 sm:w-7 sm:h-7 object-contain pointer-events-none"
          draggable={false}
        />
        <span className="font-mono-tabular text-[11px] font-bold text-[#6E6C66]">→</span>
        <img
          src="./assets/items/gel.png"
          alt="Гель"
          className="w-6 h-6 sm:w-7 sm:h-7 object-contain pointer-events-none"
          draggable={false}
        />
        <span className="font-mono-tabular text-[11px] font-bold text-[#6E6C66]">…→</span>
        <img
          src="./assets/items/heli.png"
          alt="Вертолёт"
          className="w-7 h-7 sm:w-8 sm:h-8 object-contain pointer-events-none"
          draggable={false}
        />
        <span className="font-mono-tabular text-[11px] font-bold text-[#FF5A1F]">→</span>
        <img
          src="./assets/items/ps5.png"
          alt="PS5"
          className="w-7 h-7 sm:w-8 sm:h-8 object-contain pointer-events-none"
          draggable={false}
        />
      </div>

      {/* Bottom Chunky CTA */}
      <div className="mt-2 shrink-0">
        <button
          type="button"
          onClick={onStart}
          className="w-full h-[48px] sm:h-[52px] rounded-xl bg-[#FF5A1F] text-white font-bold text-[13.5px] sm:text-[15px] tracking-[0.03em] uppercase tactile-btn cursor-pointer"
          data-testid="start-play-button"
        >
          СОБРАТЬ НОРМАЛЬНЫЙ ПОДАРОК
        </button>

        <div className="mt-1.5 flex items-center justify-center gap-3 text-[11px] sm:text-[12px] text-[#6E6C66] leading-tight">
          {bestScore > 0 ? (
            <>
              <span className="font-mono-tabular font-semibold text-[#1B1C1E]">
                РЕКОРД: {formatScore(bestScore)}
                {hasWonPs5 ? ' · PS5' : hasWonHeli ? ' · ВЕРТОЛЁТ' : ''}
              </span>
              <span className="text-[#D8D4CA]">|</span>
              <button
                type="button"
                onClick={onOpenPrizes}
                className="font-mono-tabular font-semibold text-[#FF5A1F] uppercase tracking-[0.04em] cursor-pointer hover:underline"
                data-testid="start-prizes-button"
              >
                ПРИЗЫ
              </button>
            </>
          ) : (
            <span>Розыгрыш консоли и гаджетов 24.02</span>
          )}
        </div>
      </div>
    </div>
  );
};
