import React from 'react';

interface HeaderBarProps {
  isMaxApp: boolean;
  isCollectionOpen: boolean;
  soundEnabled: boolean;
  onBack: () => void;
  onToggleSound: () => void;
  onRestart: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  isMaxApp,
  isCollectionOpen,
  soundEnabled,
  onBack,
  onToggleSound,
  onRestart,
}) => {
  if (isMaxApp) {
    return (
      <header className="h-8 px-4 flex items-center justify-between shrink-0 z-10">
        <div className="flex items-center">
          {isCollectionOpen ? (
            <button
              type="button"
              onClick={onBack}
              className="h-7 px-2 -ml-2 rounded-lg flex items-center gap-1 text-[12px] font-semibold text-[#1B1C1E] tactile-btn cursor-pointer"
              aria-label="Назад к игре"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 18l-6-6 6-6" />
              </svg>
              <span>К игре</span>
            </button>
          ) : null}
        </div>
        <div className="flex items-center gap-1">
          <UtilityButtons
            soundEnabled={soundEnabled}
            onToggleSound={onToggleSound}
            onRestart={onRestart}
          />
        </div>
      </header>
    );
  }

  return (
    <header className="h-11 px-4 flex items-center justify-between shrink-0 z-10">
      <button
        type="button"
        onClick={onBack}
        className="w-8 h-8 -ml-1.5 rounded-lg flex items-center justify-center text-[#1B1C1E] hover:bg-[#E3DFD5] tactile-btn cursor-pointer"
        aria-label={isCollectionOpen ? 'Назад к игре' : 'Закрыть'}
        title={isCollectionOpen ? 'Назад к игре' : 'Закрыть'}
      >
        {isCollectionOpen ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5" />
            <path d="M12 19l-7-7 7-7" />
          </svg>
        ) : (
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 6L6 18" />
            <path d="M6 6l12 12" />
          </svg>
        )}
      </button>

      <h1 className="text-[16px] font-semibold tracking-[-0.015em] text-[#1B1C1E] whitespace-nowrap select-none">
        Опять носки
      </h1>

      <div className="flex items-center gap-0.5 -mr-1.5">
        <UtilityButtons
          soundEnabled={soundEnabled}
          onToggleSound={onToggleSound}
          onRestart={onRestart}
        />
      </div>
    </header>
  );
};

interface UtilityButtonsProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onRestart: () => void;
}

const UtilityButtons: React.FC<UtilityButtonsProps> = ({
  soundEnabled,
  onToggleSound,
  onRestart,
}) => (
  <>
    <button
      type="button"
      onClick={onToggleSound}
      className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[#E3DFD5] tactile-btn cursor-pointer"
      style={{ color: soundEnabled ? '#1B1C1E' : '#6E6C66' }}
      aria-label={soundEnabled ? 'Выключить звук' : 'Включить звук'}
      title={soundEnabled ? 'Звук включён' : 'Звук выключен'}
    >
      {soundEnabled ? (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
        </svg>
      ) : (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <line x1="22" y1="9" x2="16" y2="15" />
          <line x1="16" y1="9" x2="22" y2="15" />
        </svg>
      )}
    </button>
    <button
      type="button"
      onClick={onRestart}
      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#1B1C1E] hover:bg-[#E3DFD5] tactile-btn cursor-pointer"
      aria-label="Начать заново"
      title="Начать заново"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
        <path d="M3 3v5h5" />
      </svg>
    </button>
  </>
);
