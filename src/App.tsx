import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BottomControls } from './components/BottomControls';
import { CollectionView } from './components/CollectionView';
import { GameOverModal } from './components/GameOverModal';
import { HeaderBar } from './components/HeaderBar';
import { StartScreen } from './components/StartScreen';
import { type DropTimerHandle, TopHud } from './components/TopHud';
import { CANVAS_LOGICAL_H, CANVAS_LOGICAL_W, ITEMS_CONFIG } from './config/items';
import { GameEngine } from './game/GameEngine';
import { generateShareCard } from './game/ShareCardGen';
import { DEFAULT_PROGRESS, maxBridge } from './services/maxBridge';
import type {
  BoostType,
  BoostUiState,
  GameCallbacks,
  GameOverPayload,
  StoredProgress,
} from './types/game';

export const App: React.FC = () => {
  const [bridgeInfo] = useState(() => maxBridge.init());
  const [progressReady, setProgressReady] = useState(false);

  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [nextLevel, setNextLevel] = useState(0);
  const [unlockedLevels, setUnlockedLevels] = useState<number[]>(DEFAULT_PROGRESS.unlockedLevels);
  const [hasWonHeli, setHasWonHeli] = useState(false);
  const [hasWonPs5, setHasWonPs5] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [boosts, setBoosts] = useState<BoostUiState>({
    shakeCharges: 2,
    tiltCharges: 2,
    magnetCharges: 1,
    tiltActive: false,
    magnetActive: false,
  });

  const [showStartScreen, setShowStartScreen] = useState(true);
  const [isCollectionOpen, setIsCollectionOpen] = useState(false);
  const [hasCollectionBadge, setHasCollectionBadge] = useState(false);
  const [highlightedLevel, setHighlightedLevel] = useState<number | null>(null);
  const [toastLevel, setToastLevel] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [gameOverPayload, setGameOverPayload] = useState<GameOverPayload | null>(null);

  const canvasWrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const dropTimerRef = useRef<DropTimerHandle | null>(null);

  const progressRef = useRef<StoredProgress>({
    bestScore: 0,
    unlockedLevels: [...DEFAULT_PROGRESS.unlockedLevels],
    hasWonHeli: false,
    hasWonPs5: false,
    soundEnabled: true,
  });

  const toastTimerRef = useRef<number | null>(null);
  const statusTimerRef = useRef<number | null>(null);
  const lastDangerHapticRef = useRef<number>(0);
  const isPausedRef = useRef<boolean>(false);

  const showStatusMessage = useCallback((msg: string) => {
    setStatusMessage(msg);
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = window.setTimeout(() => {
      setStatusMessage(null);
    }, 2400);
  }, []);

  const showLevelToast = useCallback((level: number) => {
    setToastLevel(level);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastLevel(null);
    }, 2500);
  }, []);

  const persistProgress = useCallback((patch: Partial<StoredProgress>) => {
    const mergedLevels = Array.from(
      new Set([0, ...(patch.unlockedLevels ?? progressRef.current.unlockedLevels)]),
    ).sort((a, b) => a - b);

    const wonPs5 = Boolean(patch.hasWonPs5 ?? progressRef.current.hasWonPs5) || mergedLevels.includes(6);
    const wonHeli =
      Boolean(patch.hasWonHeli ?? progressRef.current.hasWonHeli) ||
      mergedLevels.includes(5) ||
      wonPs5;

    const nextProgress: StoredProgress = {
      bestScore: Math.max(progressRef.current.bestScore, patch.bestScore ?? 0),
      unlockedLevels: mergedLevels,
      hasWonHeli: wonHeli,
      hasWonPs5: wonPs5,
      soundEnabled: patch.soundEnabled ?? progressRef.current.soundEnabled,
    };

    progressRef.current = nextProgress;
    void maxBridge.storageSet(nextProgress);
  }, []);

  // Load persisted progress once on mount
  useEffect(() => {
    let cancelled = false;
    void maxBridge.storageGet().then((stored) => {
      if (cancelled) return;
      progressRef.current = stored;
      setBestScore(stored.bestScore);
      setUnlockedLevels(stored.unlockedLevels);
      setHasWonHeli(stored.hasWonHeli);
      setHasWonPs5(stored.hasWonPs5);
      setSoundEnabled(stored.soundEnabled);
      setProgressReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Fit canvas cleanly into flex-1 min-h-0 wrapper keeping exact 400:540 aspect ratio
  useEffect(() => {
    const wrapper = canvasWrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    const updateCanvasBox = () => {
      const rect = wrapper.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const availW = Math.max(120, rect.width - 16);
      const availH = Math.max(160, rect.height - 4);
      const scale = Math.min(availW / CANVAS_LOGICAL_W, availH / CANVAS_LOGICAL_H);
      const w = Math.floor(CANVAS_LOGICAL_W * scale);
      const h = Math.floor(CANVAS_LOGICAL_H * scale);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };

    updateCanvasBox();
    const ro = new ResizeObserver(updateCanvasBox);
    ro.observe(wrapper);
    return () => ro.disconnect();
  }, [progressReady]);

  // Mount GameEngine ONCE after initial progress loads
  useEffect(() => {
    if (!progressReady) return;
    const canvas = canvasRef.current;
    if (!canvas || engineRef.current) return;

    const callbacks: GameCallbacks = {
      onScore: (nextScore, nextBest) => {
        setScore(nextScore);
        setBestScore((prev) => {
          const updated = Math.max(prev, nextBest);
          if (updated > progressRef.current.bestScore) {
            persistProgress({ bestScore: updated });
          }
          return updated;
        });
      },
      onNextItem: (level) => {
        setNextLevel(level);
      },
      onDiscoverItem: (level, allUnlocked, isFirstEver) => {
        const sorted = Array.from(new Set([0, ...allUnlocked])).sort((a, b) => a - b);
        const wonPs5 = sorted.includes(6);
        const wonNow = sorted.includes(5) || wonPs5;
        setUnlockedLevels(sorted);
        if (wonNow) setHasWonHeli(true);
        if (wonPs5) setHasWonPs5(true);
        setHighlightedLevel(level);

        if (isFirstEver || level === 5 || level === 6) {
          showLevelToast(level);
          setHasCollectionBadge(true);
          maxBridge.haptic(level >= 5 ? 'success' : 'medium');
        } else {
          maxBridge.haptic('light');
        }

        persistProgress({
          unlockedLevels: sorted,
          hasWonHeli: wonNow,
          hasWonPs5: wonPs5,
        });
      },
      onCombo: (combo) => {
        maxBridge.haptic(combo >= 3 ? 'heavy' : 'light');
      },
      onBoostState: (nextBoosts) => {
        setBoosts(nextBoosts);
      },
      onBoostEarned: (boost, reason) => {
        const names: Record<BoostType, string> = {
          shake: 'ТРЯСКА',
          tilt: 'КРЕН',
          magnet: 'МАГНИТ',
        };
        maxBridge.haptic('success');
        showStatusMessage(`+1 ${names[boost]} за ${reason}!`);
      },
      onDropTimerVisual: (ratio, secondsLeft, visible) => {
        dropTimerRef.current?.update(ratio, secondsLeft, visible);
      },
      onDangerProgress: (progress) => {
        // Zero React state updates here (CanvasRenderer draws the countdown directly)
        if (progress > 0.25) {
          const now = performance.now();
          if (now - lastDangerHapticRef.current > 1200) {
            lastDangerHapticRef.current = now;
            maxBridge.haptic('warning');
          }
        }
      },
      onGameOver: (payload) => {
        setGameOverPayload(payload);
        maxBridge.haptic('error');
        persistProgress({
          bestScore: Math.max(progressRef.current.bestScore, payload.bestScore),
        });
      },
    };

    const initial = progressRef.current;
    const engine = new GameEngine(
      canvas,
      callbacks,
      initial.bestScore,
      initial.unlockedLevels,
      initial.soundEnabled,
    );
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [progressReady, persistProgress, showLevelToast, showStatusMessage]);

  // Pause engine when StartScreen, CollectionView or GameOverModal is open, or tab is hidden
  useEffect(() => {
    const shouldPause = showStartScreen || isCollectionOpen || gameOverPayload !== null;
    isPausedRef.current = shouldPause;
    if (shouldPause) {
      engineRef.current?.setManualTilt(0);
    }
    engineRef.current?.setPaused(shouldPause);
  }, [showStartScreen, isCollectionOpen, gameOverPayload]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        engineRef.current?.setPaused(true);
      } else {
        engineRef.current?.setPaused(isPausedRef.current);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
    };
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      engineRef.current?.setSoundEnabled(next);
      if (next) {
        engineRef.current?.playUiClick();
      }
      persistProgress({ soundEnabled: next });
      return next;
    });
  }, [persistProgress]);

  const handleStartGame = useCallback(() => {
    engineRef.current?.playUiClick();
    maxBridge.haptic('medium');
    setShowStartScreen(false);
  }, []);

  const handleRestart = useCallback(() => {
    engineRef.current?.playUiClick();
    maxBridge.haptic('light');
    setShowStartScreen(false);
    setGameOverPayload(null);
    setHighlightedLevel(null);
    setToastLevel(null);
    engineRef.current?.restart();
  }, []);

  const handleBack = useCallback(() => {
    engineRef.current?.playUiClick();
    if (isCollectionOpen) {
      setIsCollectionOpen(false);
    } else if (!showStartScreen && !bridgeInfo.isMaxApp) {
      setShowStartScreen(true);
    } else if (bridgeInfo.isMaxApp) {
      maxBridge.closeApp();
    } else {
      handleRestart();
    }
  }, [isCollectionOpen, showStartScreen, bridgeInfo.isMaxApp, handleRestart]);

  const handleShake = useCallback(() => {
    engineRef.current?.playUiClick();
    const ok = engineRef.current?.triggerShake();
    if (ok) {
      maxBridge.haptic('heavy');
    }
  }, []);

  const handleInviteForBoost = useCallback(
    async (boost: BoostType) => {
      engineRef.current?.playUiClick();
      const labels: Record<BoostType, string> = {
        shake: 'ТРЯСКА',
        tilt: 'КРЕН',
        magnet: 'МАГНИТ',
      };
      const text = `Собираю «Опять носки → Вертолёт» к 23 февраля! Мой рекорд: ${bestScore}. Попробуй дойти до вертолёта!`;
      await maxBridge.shareResult(text, score);
      engineRef.current?.addBoostCharge(boost, 1);
      maxBridge.haptic('success');
      showStatusMessage(`+1 ${labels[boost]} за друга!`);
    },
    [bestScore, score, showStatusMessage],
  );

  const handleTilt = useCallback(() => {
    engineRef.current?.playUiClick();
    const ok = engineRef.current?.triggerTiltBoost();
    if (ok) {
      maxBridge.haptic('medium');
      showStatusMessage('Крен на 6с: наклоняйте телефон или жмите ◀ / ▶');
    }
  }, [showStatusMessage]);

  const handleMagnet = useCallback(() => {
    const outcome = engineRef.current?.triggerMagnet();
    if (outcome === 'activated') {
      maxBridge.haptic('heavy');
    } else if (outcome === 'no_pair') {
      maxBridge.haptic('warning');
      showStatusMessage('Нет двух одинаковых подарков в корзине');
    } else if (outcome === 'no_charges') {
      void handleInviteForBoost('magnet');
    }
  }, [handleInviteForBoost, showStatusMessage]);

  const handleManualTilt = useCallback((dir: -1 | 0 | 1) => {
    engineRef.current?.setManualTilt(dir);
  }, []);

  const handleOpenPrizes = useCallback(() => {
    engineRef.current?.playUiClick();
    maxBridge.haptic('light');
    setHasCollectionBadge(false);
    setIsCollectionOpen(true);
  }, []);

  const handleShareCard = useCallback(
    async (overrideScore?: number, overrideBest?: number, overrideMaxLevel?: number) => {
      engineRef.current?.playUiClick();
      maxBridge.haptic('light');

      const snap = engineRef.current?.getSnapshot();
      const cardScore = overrideScore ?? snap?.score ?? score;
      const cardBest = Math.max(overrideBest ?? snap?.bestScore ?? bestScore, cardScore);
      const highestUnlocked = unlockedLevels.length > 0 ? Math.max(...unlockedLevels) : 0;
      const maxLevel = overrideMaxLevel ?? Math.max(snap?.maxLevelReached ?? 0, highestUnlocked);

      const dataUrl = await generateShareCard({
        score: cardScore,
        bestScore: cardBest,
        maxLevelReached: maxLevel,
        unlockedLevels,
        hasWonHeli,
        hasWonPs5,
      });

      if (dataUrl) {
        maxBridge.saveCardImage(dataUrl, 'nosok-to-heli.png');
      }

      const itemName = ITEMS_CONFIG[hasWonPs5 ? 6 : hasWonHeli ? 5 : maxLevel]?.name ?? 'НОСОК';
      const text = hasWonPs5
        ? `Я собрал PS5 в игре «Носок → Вертолёт»! Счёт: ${cardScore}, рекорд: ${cardBest}.`
        : hasWonHeli
          ? `Я собрал ВЕРТОЛЁТ в игре «Носок → Вертолёт» и попал в розыгрыш! Счёт: ${cardScore}, рекорд: ${cardBest}.`
          : `Мой уровень в «Носок → Вертолёт» — ${itemName}! Счёт: ${cardScore}, рекорд: ${cardBest}.`;

      const shareOutcome = await maxBridge.shareResult(text, cardScore);
      if (shareOutcome === 'shared') {
        showStatusMessage('Карточка сохранена, открыт шеринг MAX');
      } else if (shareOutcome === 'copied') {
        showStatusMessage('Карточка сохранена, текст скопирован');
      } else {
        showStatusMessage('Карточка сохранена');
      }
    },
    [score, bestScore, unlockedLevels, hasWonHeli, hasWonPs5, showStatusMessage],
  );

  return (
    <div className="app-backdrop">
      <main
        className="workshop-shell"
        data-max={bridgeInfo.isMaxApp ? 'true' : 'false'}
        data-intro={showStartScreen && !isCollectionOpen ? 'true' : 'false'}
      >
        {!(showStartScreen && !isCollectionOpen) ? (
          <HeaderBar
            isMaxApp={bridgeInfo.isMaxApp}
            isCollectionOpen={isCollectionOpen}
            soundEnabled={soundEnabled}
            onBack={handleBack}
            onToggleSound={handleToggleSound}
            onRestart={handleRestart}
          />
        ) : null}

        {/* Floating status feedback pill (zero layout shift) */}
        {statusMessage ? (
          <div
            className="absolute left-4 right-4 bottom-24 z-50 pointer-events-none flex justify-center animate-toast-in"
            role="status"
            aria-live="polite"
          >
            <div className="px-4 py-2 rounded-full bg-[#1B1C1E] border border-[#FF5A1F] text-white text-[12px] font-semibold shadow-[0_8px_20px_rgba(27,28,30,0.22)]">
              {statusMessage}
            </div>
          </div>
        ) : null}

        {isCollectionOpen ? (
          <CollectionView
            unlockedLevels={unlockedLevels}
            hasWonHeli={hasWonHeli}
            hasWonPs5={hasWonPs5}
            onShare={() => void handleShareCard()}
            onItemTap={() => {
              engineRef.current?.playUiClick();
              maxBridge.haptic('light');
            }}
          />
        ) : showStartScreen ? (
          <StartScreen onStart={handleStartGame} />
        ) : null}

        {/* Keep GamePlay & Canvas mounted when StartScreen or CollectionView is open so GameEngine never unmounts */}
        <div
          className={
            isCollectionOpen || showStartScreen
              ? 'hidden'
              : 'flex-1 min-h-0 flex flex-col overflow-hidden'
          }
        >
          <TopHud
            score={score}
            bestScore={bestScore}
            nextLevel={nextLevel}
            unlockedLevels={unlockedLevels}
            highlightedLevel={highlightedLevel}
            toastLevel={toastLevel}
            timerRef={dropTimerRef}
          />

          <div
            ref={canvasWrapperRef}
            className="flex-1 min-h-0 w-full px-3 flex items-center justify-center overflow-hidden"
          >
            <canvas
              ref={canvasRef}
              width={CANVAS_LOGICAL_W}
              height={CANVAS_LOGICAL_H}
              className="block touch-none"
              style={{
                aspectRatio: `${CANVAS_LOGICAL_W} / ${CANVAS_LOGICAL_H}`,
                maxWidth: '100%',
                maxHeight: '100%',
              }}
              data-testid="game-canvas"
            />
          </div>

          <BottomControls
            boosts={boosts}
            hasCollectionBadge={hasCollectionBadge}
            onShake={handleShake}
            onTilt={handleTilt}
            onMagnet={handleMagnet}
            onInviteForBoost={(boost) => void handleInviteForBoost(boost)}
            onManualTilt={handleManualTilt}
            onOpenPrizes={handleOpenPrizes}
          />
        </div>

        {gameOverPayload ? (
          <GameOverModal
            payload={gameOverPayload}
            onRestart={handleRestart}
            onShare={() =>
              void handleShareCard(
                gameOverPayload.score,
                gameOverPayload.bestScore,
                gameOverPayload.maxLevelReached,
              )
            }
          />
        ) : null}
      </main>
    </div>
  );
};

export default App;
