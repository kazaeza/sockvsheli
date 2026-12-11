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
      className="flex-1 min-h-0 flex flex-col justify-between px-4 pt-1 pb-2.5 overflow-hidden select-none"
      data-testid="start-screen"
    >
      {/* Top Copy Block */}
      <div className="shrink-0">
        <div className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#E3DFD5] text-[#6E6C66] font-mono-tabular text-[10px] font-semibold tracking-[0.06em] uppercase">
          23 ФЕВРАЛЯ · ОПЕРАЦИЯ «ОБМЕН»
        </div>

        <h2
          className="mt-1.5 font-extrabold text-[#1B1C1E] tracking-[-0.025em] leading-[1.05] uppercase"
          style={{ fontSize: 'clamp(20px, 6vw, 26px)' }}
        >
          НОСКИ, ПЕНА И ГЕЛЬ —
          <br />
          ЭТО НЕ ПОДАРОК.
        </h2>

        <p className="mt-1 text-[12px] sm:text-[13px] leading-[1.3] text-[#6E6C66]">
          Сплавь дежурный хлам в Вертолёт или PS5 и залетай в розыгрыш.
        </p>
      </div>

      {/* Ironic 2-Stage Visual Scene */}
      <div className="flex flex-col justify-center my-1.5 min-h-0 shrink">
        {/* Stage 1: Meh / Bad gifts */}
        <div className="bg-[#F5F3EE] border border-[#D8D4CA] rounded-2xl px-3 py-2 sm:py-2.5 flex items-center gap-2.5">
          <div className="w-14 h-14 sm:w-[74px] sm:h-[74px] shrink-0 flex items-center justify-center">
            <img
              src="./assets/faces/face_meh.png"
              alt="Опять носки..."
              className="w-full h-full object-contain pointer-events-none"
              draggable={false}
            />
          </div>

          <div className="min-w-0 flex-1 flex flex-col items-start">
            <span className="px-2 py-0.5 rounded-md bg-[#E3DFD5] text-[#6E6C66] font-mono-tabular text-[9px] sm:text-[10px] font-semibold tracking-[0.05em] uppercase">
              ОПЯТЬ ЭТО... · НЕ ПОДАРОК
            </span>

            <div className="relative mt-1.5 flex items-center gap-2 sm:gap-3 px-1">
              <img
                src="./assets/items/sock.png"
                alt="Носок"
                className="w-9 h-9 sm:w-11 sm:h-11 object-contain opacity-80 pointer-events-none"
                draggable={false}
              />
              <img
                src="./assets/items/foam.png"
                alt="Пена"
                className="w-9 h-9 sm:w-11 sm:h-11 object-contain opacity-80 pointer-events-none"
                draggable={false}
              />
              <img
                src="./assets/items/gel.png"
                alt="Гель"
                className="w-9 h-9 sm:w-11 sm:h-11 object-contain opacity-80 pointer-events-none"
                draggable={false}
              />
              <svg
                viewBox="0 0 160 44"
                className="absolute inset-0 w-full h-full pointer-events-none"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <line
                  x1="4"
                  y1="38"
                  x2="156"
                  y2="6"
                  stroke="#FF5A1F"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  opacity="0.88"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Connector Pill */}
        <div className="-my-2.5 z-10 self-center">
          <div className="px-3 py-1 rounded-full bg-[#FF5A1F] text-white font-mono-tabular font-bold text-[10px] tracking-[0.05em] uppercase shadow-[0_3px_10px_rgba(255,90,31,0.28)]">
            ↓ СЛИВАЙ ОДИНАКОВЫЕ ↓
          </div>
        </div>

        {/* Stage 2: Happy / Real gifts */}
        <div className="bg-[#1B1C1E] border-[1.5px] border-[#FF5A1F] rounded-2xl px-3 py-2 sm:py-2.5 flex items-center gap-2.5">
          <div className="w-14 h-14 sm:w-[74px] sm:h-[74px] shrink-0 flex items-center justify-center">
            <img
              src="./assets/faces/face_happy.png"
              alt="Нормальный подарок!"
              className="w-full h-full object-contain pointer-events-none"
              draggable={false}
            />
          </div>

          <div className="min-w-0 flex-1 flex flex-col items-start">
            <span className="px-2 py-0.5 rounded-full bg-[#FF5A1F] text-white font-mono-tabular text-[9px] sm:text-[10px] font-bold tracking-[0.05em] uppercase">
              НОРМАЛЬНЫЙ ПОДАРОК
            </span>

            <div className="mt-1.5 flex items-center gap-1 sm:gap-1.5">
              <img
                src="./assets/items/drill.png"
                alt="Дрель"
                className="w-8 h-8 sm:w-10 sm:h-10 object-contain pointer-events-none"
                draggable={false}
              />
              <span className="text-[#6E6C66] text-[10px] font-bold">→</span>
              <img
                src="./assets/items/console.png"
                alt="Консоль"
                className="w-8 h-8 sm:w-10 sm:h-10 object-contain pointer-events-none"
                draggable={false}
              />
              <span className="text-[#6E6C66] text-[10px] font-bold">→</span>
              <img
                src="./assets/items/heli.png"
                alt="Вертолёт"
                className="w-9 h-9 sm:w-11 sm:h-11 object-contain pointer-events-none"
                draggable={false}
              />
              <span className="text-[#FF5A1F] text-[10px] font-bold">→</span>
              <img
                src="./assets/items/ps5.png"
                alt="PS5"
                className="w-9 h-9 sm:w-11 sm:h-11 object-contain pointer-events-none"
                draggable={false}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Micro Mechanics Strip */}
      <div className="border-y border-[#D8D4CA] py-1.5 text-center font-mono-tabular text-[10px] font-semibold tracking-[0.04em] text-[#6E6C66] uppercase shrink-0">
        КИДАЙ СВЕРХУ · НАКЛОНЯЙ БОКС · НЕ ПЕРЕПОЛНИ
      </div>

      {/* Bottom CTA Block */}
      <div className="mt-2 shrink-0">
        <button
          type="button"
          onClick={onStart}
          className="w-full h-[48px] sm:h-[52px] rounded-xl bg-[#FF5A1F] text-white font-bold text-[14px] sm:text-[15px] tracking-[0.03em] uppercase tactile-btn cursor-pointer"
          data-testid="start-play-button"
        >
          ПОГНАЛИ ЗА ВЕРТОЛЁТОМ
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
