import React, { useState } from 'react';
import { ITEMS_CONFIG } from '../config/items';

interface CollectionViewProps {
  unlockedLevels: number[];
  hasWonHeli: boolean;
  hasWonPs5: boolean;
  onShare: () => void;
  onItemTap?: () => void;
}

export const CollectionView: React.FC<CollectionViewProps> = ({
  unlockedLevels,
  hasWonHeli,
  hasWonPs5,
  onShare,
  onItemTap,
}) => {
  const unlockedSet = new Set(unlockedLevels);
  const unlockedCount = unlockedSet.size;
  const heliItem = ITEMS_CONFIG[5];
  const ps5Item = ITEMS_CONFIG[6];
  const heroSpriteItem = hasWonPs5 ? ps5Item : heliItem;
  const heroLit = hasWonPs5 || hasWonHeli;

  const [selectedLevel, setSelectedLevel] = useState<number | null>(() => {
    const highest = unlockedLevels.length > 0 ? Math.max(...unlockedLevels) : 0;
    return highest;
  });

  const selectedItem =
    selectedLevel !== null && unlockedSet.has(selectedLevel)
      ? ITEMS_CONFIG[selectedLevel]
      : null;

  const handleCardClick = (level: number, isUnlocked: boolean) => {
    if (!isUnlocked) return;
    onItemTap?.();
    setSelectedLevel(level);
  };

  const baseItems = ITEMS_CONFIG.slice(0, 6);
  const ps5Unlocked = unlockedSet.has(6);
  const ps5Selected = selectedLevel === 6 && ps5Unlocked;

  return (
    <div
      className="flex-1 min-h-0 flex flex-col px-4 pt-0.5 pb-2 overflow-hidden select-none"
      data-testid="collection-view"
    >
      {/* Hero Card */}
      <div className="bg-[#1B1C1E] rounded-2xl px-3.5 py-2 sm:py-2.5 flex items-center gap-3 shrink-0">
        <div className="w-[64px] h-[56px] sm:w-[78px] sm:h-[68px] flex items-center justify-center shrink-0">
          <img
            src={heroSpriteItem.sprite}
            alt={heroSpriteItem.name}
            className="w-full h-full object-contain pointer-events-none"
            style={
              heroLit
                ? undefined
                : { opacity: 0.25, filter: 'brightness(0) invert(0.32)' }
            }
            draggable={false}
          />
        </div>

        <div className="min-w-0 flex-1">
          {hasWonPs5 ? (
            <>
              <div className="text-white font-bold text-[15px] sm:text-[18px] leading-[1.12] uppercase tracking-[0.01em]">
                ТЫ СОБРАЛ PS5!
              </div>
              <div className="inline-flex items-center mt-1.5 px-2.5 py-0.5 rounded-full bg-[#FF5A1F] text-white font-bold text-[10px] sm:text-[11px] tracking-[0.04em] uppercase">
                МЕГА-ПРИЗ · В РОЗЫГРЫШЕ
              </div>
            </>
          ) : hasWonHeli ? (
            <>
              <div className="text-white font-bold text-[15px] sm:text-[18px] leading-[1.12] uppercase tracking-[0.01em]">
                ТЫ СОБРАЛ ВЕРТОЛЁТ!
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FF5A1F] text-white font-bold text-[10px] sm:text-[11px] tracking-[0.04em] uppercase">
                  ТЫ В РОЗЫГРЫШЕ
                </span>
                <span className="font-mono-tabular text-[10px] text-[#A7A49D]">
                  2 вертолёта → PS5
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="text-white font-bold text-[15px] sm:text-[17px] leading-[1.12] uppercase tracking-[0.01em]">
                СОБЕРИ ВЕРТОЛЁТ
              </div>
              <div className="text-[#A7A49D] text-[11px] sm:text-[12px] leading-tight mt-0.5">
                чтобы попасть в розыгрыш
              </div>
              <div className="inline-flex items-center mt-1.5 px-2.5 py-0.5 rounded-full bg-[#2A2B2E] border border-[#3B3C40] text-white font-mono-tabular text-[11px] font-semibold">
                {unlockedCount} / 7
              </div>
            </>
          )}
        </div>
      </div>

      {/* Swiss 2x3 + Super-Prize PS5 Row */}
      <div
        className="grid grid-cols-2 gap-1.5 sm:gap-2 flex-1 min-h-0 mt-2"
        style={{ gridTemplateRows: 'repeat(3, minmax(0, 1fr)) minmax(54px, 0.78fr)' }}
      >
        {baseItems.map((item, idx) => {
          const isUnlocked = unlockedSet.has(idx);
          const isHeliWonCard = idx === 5 && hasWonHeli && !hasWonPs5;
          const isSelected = selectedLevel === idx && isUnlocked;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleCardClick(idx, isUnlocked)}
              disabled={!isUnlocked}
              className={`bg-[#F5F3EE] rounded-xl flex flex-col items-center justify-center p-1 sm:p-1.5 min-h-0 transition-colors ${
                isUnlocked ? 'cursor-pointer tactile-btn' : 'cursor-default'
              } ${
                isHeliWonCard
                  ? 'border-2 border-[#FF5A1F]'
                  : isSelected
                    ? 'border-[1.5px] border-[#1B1C1E]'
                    : 'border border-[#D8D4CA]'
              }`}
              data-testid={`collection-card-${item.id}`}
            >
              <div className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden">
                <img
                  src={item.sprite}
                  alt={isUnlocked ? item.name : 'Скрытый предмет'}
                  className={`max-h-full max-w-[74%] object-contain pointer-events-none ${
                    isUnlocked ? '' : 'item-locked'
                  }`}
                  draggable={false}
                />
              </div>
              <div className="font-mono-tabular text-[10px] sm:text-[11px] tracking-[0.04em] mt-0.5 flex items-center gap-1.5 leading-none shrink-0">
                <span className="text-[#6E6C66]">{item.code}</span>
                <span className="font-semibold text-[#1B1C1E]">
                  {isUnlocked ? item.name : '?'}
                </span>
              </div>
            </button>
          );
        })}

        {/* Level 07 PS5 Super-Prize Banner Card */}
        <button
          key={ps5Item.id}
          type="button"
          onClick={() => handleCardClick(6, ps5Unlocked)}
          disabled={!ps5Unlocked}
          className={`col-span-2 bg-[#F5F3EE] rounded-xl flex items-center justify-between px-3 py-1.5 min-h-0 transition-colors ${
            ps5Unlocked ? 'cursor-pointer tactile-btn' : 'cursor-default'
          } ${
            ps5Unlocked
              ? 'border-2 border-[#FF5A1F]'
              : ps5Selected
                ? 'border-[1.5px] border-[#1B1C1E]'
                : 'border border-[#D8D4CA]'
          }`}
          data-testid="collection-card-ps5"
        >
          <div className="flex items-center gap-2.5 h-full min-w-0">
            <div className="h-full aspect-square flex items-center justify-center shrink-0 overflow-hidden">
              <img
                src={ps5Item.sprite}
                alt={ps5Unlocked ? ps5Item.name : 'Скрытый предмет'}
                className={`max-h-full max-w-full object-contain pointer-events-none ${
                  ps5Unlocked ? '' : 'item-locked'
                }`}
                draggable={false}
              />
            </div>
            <div className="font-mono-tabular text-[11px] sm:text-[12px] tracking-[0.04em] flex items-center gap-1.5 leading-none truncate">
              <span className="text-[#6E6C66]">{ps5Item.code}</span>
              <span className="font-bold text-[#1B1C1E]">
                {ps5Unlocked ? ps5Item.name : '?'}
              </span>
            </div>
          </div>

          <span
            className={`px-2.5 py-1 rounded-full font-mono-tabular font-bold text-[10px] tracking-[0.05em] uppercase shrink-0 ${
              ps5Unlocked
                ? 'bg-[#FF5A1F] text-white'
                : 'bg-[#E3DFD5] text-[#6E6C66]'
            }`}
          >
            {ps5Unlocked ? 'СУПЕРПРИЗ' : 'СЕКРЕТНЫЙ ПРИЗ'}
          </span>
        </button>
      </div>

      {/* Single-line ironic caption bar (fixed height -> zero vertical scroll / shift) */}
      <div
        className="mt-1.5 min-h-[26px] px-2.5 py-1 rounded-lg bg-[#E3DFD5] border border-[#D8D4CA] flex items-center justify-center text-center shrink-0"
        data-testid="collection-caption"
      >
        <p className="text-[11px] leading-[1.2] text-[#1B1C1E] truncate">
          {selectedItem ? (
            <>
              <span className="font-mono-tabular font-semibold text-[#6E6C66] mr-1.5">
                {selectedItem.code}
              </span>
              {selectedItem.caption}
            </>
          ) : (
            <span className="text-[#6E6C66]">
              Нажми на открытый предмет, чтобы прочитать описание
            </span>
          )}
        </p>
      </div>

      {/* Full-width Share CTA */}
      <div className="mt-1.5 shrink-0">
        <button
          type="button"
          onClick={onShare}
          className="w-full h-11 sm:h-12 rounded-xl bg-[#FF5A1F] text-white font-semibold text-[13px] sm:text-[14px] tracking-[0.03em] uppercase tactile-btn cursor-pointer"
          data-testid="collection-share-button"
        >
          ПОХВАСТАТЬСЯ В MAX
        </button>
        <div className="text-center text-[11px] sm:text-[12px] text-[#6E6C66] mt-1 leading-tight">
          Розыгрыш консоли и гаджетов 24.02
        </div>
      </div>
    </div>
  );
};
