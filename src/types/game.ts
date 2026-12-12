export type ItemId = 'sock' | 'foam' | 'gel' | 'drill' | 'console' | 'heli' | 'ps5';

export type BoostType = 'shake' | 'tilt' | 'magnet';

export interface BoostUiState {
  shakeCharges: number;
  tiltCharges: number;
  magnetCharges: number;
  tiltActive: boolean;
  magnetActive: boolean;
}

export interface StoredProgress {
  bestScore: number;
  unlockedLevels: number[];
  hasWonHeli: boolean;
  hasWonPs5: boolean;
  soundEnabled: boolean;
}

export interface GameOverPayload {
  score: number;
  bestScore: number;
  maxLevelReached: number;
  isNewRecord: boolean;
}

export interface GameCallbacks {
  onScore: (score: number, bestScore: number) => void;
  onNextItem: (nextLevel: number) => void;
  onDiscoverItem: (level: number, unlockedLevels: number[], isFirstEver: boolean) => void;
  onCombo: (combo: number, bonusScore: number) => void;
  onBoostState: (state: BoostUiState) => void;
  onBoostEarned?: (boost: BoostType, reason: string) => void;
  onDropTimerVisual?: (ratio: number, secondsLeft: number, visible: boolean) => void;
  onDangerProgress: (progress: number, secondsLeft: number) => void;
  onGameOver: (payload: GameOverPayload) => void;
}
