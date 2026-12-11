export type ItemId = 'sock' | 'foam' | 'gel' | 'drill' | 'console' | 'heli' | 'ps5';

export interface StoredProgress {
  bestScore: number;
  unlockedLevels: number[];
  hasWonHeli: boolean;
  hasWonPs5: boolean;
  soundEnabled: boolean;
  gyroEnabled: boolean;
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
  onShakeCount: (charges: number) => void;
  onDangerProgress: (progress: number, secondsLeft: number) => void;
  onGameOver: (payload: GameOverPayload) => void;
}
