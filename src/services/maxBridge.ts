import type { StoredProgress } from '../types/game';

export type HapticType = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error';

interface MaxDeviceStorage {
  getItem?: (
    key: string,
    callback?: (error: unknown, value?: string | null) => void,
  ) => Promise<string | null> | string | null;
  setItem?: (
    key: string,
    value: string,
    callback?: (error: unknown) => void,
  ) => Promise<void> | void;
}

interface MaxWebApp {
  ready?: () => void;
  close?: () => void;
  platform?: string;
  initData?: string;
  initDataUnsafe?: {
    user?: {
      first_name?: string;
    };
    start_param?: string;
  };
  HapticFeedback?: {
    impactOccurred?: (style: 'light' | 'medium' | 'heavy') => void;
    notificationOccurred?: (type: 'success' | 'warning' | 'error') => void;
  };
  shareMaxContent?: (payload: { text: string; link?: string }) => Promise<void> | void;
  DeviceStorage?: MaxDeviceStorage;
  downloadFile?: (url: string, filename: string) => void;
}

declare global {
  interface Window {
    WebApp?: MaxWebApp;
  }
}

const STORAGE_KEY = 'nosok_heli_state_v1';

export const DEFAULT_PROGRESS: StoredProgress = {
  bestScore: 0,
  unlockedLevels: [0],
  hasWonHeli: false,
  hasWonPs5: false,
  soundEnabled: true,
  gyroEnabled: true,
};

export interface BridgeInitInfo {
  isMaxApp: boolean;
  firstName: string | null;
  startParam: string | null;
}

function getWebApp(): MaxWebApp | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.WebApp;
}

function sanitizeProgress(raw: unknown): StoredProgress {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PROGRESS, unlockedLevels: [...DEFAULT_PROGRESS.unlockedLevels] };
  }
  const obj = raw as Partial<StoredProgress>;
  const bestScore =
    typeof obj.bestScore === 'number' && Number.isFinite(obj.bestScore) && obj.bestScore >= 0
      ? Math.floor(obj.bestScore)
      : 0;
  const rawLevels = Array.isArray(obj.unlockedLevels)
    ? obj.unlockedLevels.filter((n): n is number => typeof n === 'number' && n >= 0 && n <= 6)
    : [0];
  const unlockedSet = new Set<number>([0, ...rawLevels]);
  const unlockedLevels = Array.from(unlockedSet).sort((a, b) => a - b);
  const hasWonPs5 = Boolean(obj.hasWonPs5) || unlockedSet.has(6);
  const hasWonHeli = Boolean(obj.hasWonHeli) || unlockedSet.has(5) || hasWonPs5;
  const soundEnabled = typeof obj.soundEnabled === 'boolean' ? obj.soundEnabled : true;
  const gyroEnabled = typeof obj.gyroEnabled === 'boolean' ? obj.gyroEnabled : true;

  return {
    bestScore,
    unlockedLevels,
    hasWonHeli,
    hasWonPs5,
    soundEnabled,
    gyroEnabled,
  };
}

function readLocalStorage(): StoredProgress | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return sanitizeProgress(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeLocalStorage(progress: StoredProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

class MaxBridgeService {
  public isMaxApp = false;
  public firstName: string | null = null;
  public startParam: string | null = null;
  private initialized = false;

  public init(): BridgeInitInfo {
    if (this.initialized) {
      return {
        isMaxApp: this.isMaxApp,
        firstName: this.firstName,
        startParam: this.startParam,
      };
    }
    this.initialized = true;

    const wa = getWebApp();
    const hasInitData = typeof wa?.initData === 'string' && wa.initData.length > 0;
    const hasUser = Boolean(wa?.initDataUnsafe?.user);
    const hasKnownPlatform = Boolean(wa?.platform && wa.platform !== 'unknown');

    this.isMaxApp = Boolean(wa && (hasInitData || hasUser || hasKnownPlatform));
    this.firstName = wa?.initDataUnsafe?.user?.first_name ?? null;
    this.startParam = wa?.initDataUnsafe?.start_param ?? null;

    if (this.isMaxApp) {
      try {
        Promise.resolve(wa?.ready?.()).catch(() => {});
      } catch {
        // Ignore if MAX bridge ready() throws outside runtime
      }
    }

    return {
      isMaxApp: this.isMaxApp,
      firstName: this.firstName,
      startParam: this.startParam,
    };
  }

  public haptic(type: HapticType): void {
    const wa = getWebApp();
    try {
      if (this.isMaxApp && wa?.HapticFeedback) {
        if (type === 'success' || type === 'warning' || type === 'error') {
          Promise.resolve(wa.HapticFeedback.notificationOccurred?.(type)).catch(() => {});
        } else {
          Promise.resolve(wa.HapticFeedback.impactOccurred?.(type)).catch(() => {});
        }
        return;
      }
    } catch {
      // Fall back to navigator.vibrate
    }

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        const patternMap: Record<HapticType, number | number[]> = {
          light: 8,
          medium: 14,
          heavy: 24,
          success: [12, 30, 18],
          warning: [16, 25, 16],
          error: [25, 30, 25],
        };
        navigator.vibrate(patternMap[type]);
      }
    } catch {
      // Vibration blocked or unsupported
    }
  }

  public async shareResult(text: string, _score: number): Promise<'shared' | 'copied' | 'failed'> {
    const wa = getWebApp();
    try {
      if (this.isMaxApp && wa?.shareMaxContent) {
        await Promise.resolve(wa.shareMaxContent({ text }));
        return 'shared';
      }
    } catch {
      // Fall back to Web Share / Clipboard
    }

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ text });
        return 'shared';
      }
    } catch {
      // User dismissed or Web Share blocked; copy to clipboard instead
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return 'copied';
      }
    } catch {
      // Fall back to textarea copy
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', 'true');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok ? 'copied' : 'failed';
    } catch {
      return 'failed';
    }
  }

  public async storageGet(): Promise<StoredProgress> {
    const local = readLocalStorage();
    const wa = getWebApp();

    if (!this.isMaxApp || !wa?.DeviceStorage?.getItem) {
      return local ?? { ...DEFAULT_PROGRESS, unlockedLevels: [...DEFAULT_PROGRESS.unlockedLevels] };
    }

    try {
      const deviceRaw = await new Promise<string | null>((resolve) => {
        let settled = false;
        const timer = window.setTimeout(() => {
          if (!settled) {
            settled = true;
            resolve(null);
          }
        }, 450);

        const done = (val: string | null | undefined) => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timer);
            resolve(val ?? null);
          }
        };

        try {
          const ret = wa.DeviceStorage!.getItem!(STORAGE_KEY, (err, value) => {
            if (err) {
              done(null);
            } else {
              done(value);
            }
          });
          if (ret && typeof (ret as Promise<string | null>).then === 'function') {
            (ret as Promise<string | null>).then(done).catch(() => done(null));
          } else if (typeof ret === 'string') {
            done(ret);
          }
        } catch {
          done(null);
        }
      });

      if (deviceRaw) {
        const parsed = sanitizeProgress(JSON.parse(deviceRaw));
        writeLocalStorage(parsed);
        return parsed;
      }
    } catch {
      // Fallback to localStorage
    }

    return local ?? { ...DEFAULT_PROGRESS, unlockedLevels: [...DEFAULT_PROGRESS.unlockedLevels] };
  }

  public async storageSet(progress: StoredProgress): Promise<void> {
    const clean = sanitizeProgress(progress);
    writeLocalStorage(clean);

    const wa = getWebApp();
    if (!this.isMaxApp || !wa?.DeviceStorage?.setItem) return;

    try {
      const payload = JSON.stringify(clean);
      const ret = wa.DeviceStorage.setItem(STORAGE_KEY, payload, () => {
        // Callback noop
      });
      if (ret && typeof (ret as Promise<void>).then === 'function') {
        await (ret as Promise<void>).catch(() => undefined);
      }
    } catch {
      // Ignore MAX DeviceStorage failure
    }
  }

  public saveCardImage(dataUrl: string, filename: string): void {
    const wa = getWebApp();
    try {
      if (this.isMaxApp && wa?.downloadFile) {
        Promise.resolve(wa.downloadFile(dataUrl, filename)).catch(() => {});
        return;
      }
    } catch {
      // Fall back to anchor download
    }

    try {
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = filename;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      // Ignore download failure in restricted sandboxes
    }
  }

  public closeApp(): void {
    if (!this.isMaxApp) return;
    try {
      Promise.resolve(getWebApp()?.close?.()).catch(() => {});
    } catch {
      // Ignore
    }
  }
}

export const maxBridge = new MaxBridgeService();
