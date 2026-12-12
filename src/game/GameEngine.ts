import Matter from 'matter-js';
import {
  BOX_METRICS,
  CANVAS_LOGICAL_W,
  HELI_LEVEL,
  ITEMS_CONFIG,
  MAX_ITEM_LEVEL,
  PS5_LEVEL,
  TOP_DOUBLE_SCORE,
} from '../config/items';
import type { BoostType, GameCallbacks, GameOverPayload } from '../types/game';
import { CanvasRenderer, type RenderBody } from './CanvasRenderer';
import { SoundEngine } from './SoundEngine';

interface ItemPluginData {
  isItem: true;
  level: number;
  merged: boolean;
  createdAt: number;
  graceMs: number;
  spawnAgeMs: number;
  fromMerge: boolean;
}

interface PendingMergePair {
  a: Matter.Body;
  b: Matter.Body;
}

export interface GameSnapshot {
  score: number;
  bestScore: number;
  maxLevelReached: number;
  shakeCharges: number;
  tiltCharges: number;
  magnetCharges: number;
  bodyCount: number;
}

export interface GameDebugHook {
  spawnAt: (level: number, x: number, y: number) => void;
  triggerComboDemo: () => void;
  triggerHeliUnlock: () => void;
  triggerPs5Unlock: () => void;
  triggerHappyFaceDemo: () => void;
  triggerDangerDemo: () => void;
  setTilt: (norm: number | null) => void;
  setDropTimerRatio: (ratio: number | null) => void;
  triggerTiltBoost: () => boolean;
  setManualTilt: (dir: -1 | 0 | 1) => void;
  triggerMagnetBoost: () => string;
  getDropTimerMs: () => number;
  getFpsStats: () => {
    fps: number;
    avgFrameMs: number;
    maxFrameMs: number;
    sampleCount: number;
  };
  getBodyCount: () => number;
}

declare global {
  interface Window {
    __GAME_DEBUG__?: GameDebugHook;
  }
}

const FIXED_STEP_MS = 1000 / 60;
const MAX_FRAME_DELTA_MS = 50;
const MAX_BODY_SPEED = 24;
const DROP_COOLDOWN_MS = 420;
const COMBO_WINDOW_MS = 900;
const DANGER_LIMIT_MS = 3000;
const DROP_GRACE_MS = 1200;
const MERGE_GRACE_MS = 450;
const MOTION_SHAKE_THRESHOLD = 19;
const MOTION_SHAKE_COOLDOWN_MS = 2000;
const DROP_TIMER_MS = 3000;
const TILT_BOOST_DURATION_MS = 6000;
const MAGNET_PULL_DURATION_MS = 1150;
const MAX_BOOST_CHARGES = 3;
const BASE_GRAVITY = 1.65;
const MAX_GRAVITY_TILT_RAD = (28 * Math.PI) / 180;
const GYRO_DEADZONE_DEG = 4;
const GYRO_MAX_DEG = 34;

function getComboMultiplier(combo: number): number {
  if (combo <= 1) return 1;
  if (combo === 2) return 1.5;
  if (combo === 3) return 2;
  return 3;
}

function getHalfExtents(level: number): { halfW: number; halfH: number } {
  const cfg = ITEMS_CONFIG[level];
  if (cfg.collider.type === 'circle') {
    return { halfW: cfg.collider.r, halfH: cfg.collider.r };
  }
  return { halfW: cfg.collider.w * 0.5, halfH: cfg.collider.h * 0.5 };
}

export class GameEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: GameCallbacks;
  private readonly renderer: CanvasRenderer;
  private readonly sound: SoundEngine;
  private readonly engine: Matter.Engine;
  private readonly walls: Matter.Body[] = [];

  private rafId: number | null = null;
  private running = false;
  private paused = false;
  private isGameOver = false;

  private lastFrameTime = 0;
  private accumulator = 0;

  private score = 0;
  private bestScore = 0;
  private maxLevelReached = 0;
  private readonly unlockedSet: Set<number>;

  private dropCount = 0;
  private heldLevel = 0;
  private nextLevel = 0;
  private aimX: number = CANVAS_LOGICAL_W * 0.5;
  private lastDropAt = -1000;
  private heldScaleAgeMs = 200;
  private isDragging = false;
  private activePointerId: number | null = null;

  private comboCount = 0;
  private lastMergeAt = -10000;

  private shakeCharges = 2;
  private tiltCharges = 2;
  private magnetCharges = 1;
  private shakeAmp = 0;
  private shakePhase = 0;
  private lastMotionShakeAt = 0;

  private tiltBoostRemainingMs = 0;
  private gyroTiltNorm = 0;
  private manualTiltDir: -1 | 0 | 1 = 0;
  private tiltNorm = 0;
  private keyLeftHeld = false;
  private keyRightHeld = false;
  private debugTiltOverride: number | null = null;

  private magnetPull = {
    active: false,
    bodyAId: -1,
    bodyBId: -1,
    elapsedMs: 0,
    durationMs: MAGNET_PULL_DURATION_MS,
  };
  private readonly runMilestoneBoosts = new Set<number>();

  private dropTimerMs = DROP_TIMER_MS;
  private lastDropTickSec = 4;
  private debugDropTimerFrozen = false;

  private dangerMs = 0;
  private lastReportedDanger = -1;
  private lastDangerBeepSec = 4;

  private epicReveal = {
    active: false,
    level: 5,
    bodyId: -1,
    x: CANVAS_LOGICAL_W * 0.5,
    y: BOX_METRICS.top + BOX_METRICS.height * 0.5,
    elapsedMs: 0,
    durationMs: 1550,
  };

  private readonly pendingMerges: PendingMergePair[] = [];
  private readonly renderBodiesBuf: RenderBody[] = [];

  // FPS tracking ring buffer
  private readonly frameTimes: number[] = [];
  private frameCursor = 0;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: GameCallbacks,
    initialBestScore: number,
    initialUnlocked: number[],
    soundEnabled: boolean
  ) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.bestScore = Math.max(0, initialBestScore || 0);
    this.unlockedSet = new Set<number>(
      initialUnlocked && initialUnlocked.length > 0 ? initialUnlocked : [0]
    );
    this.unlockedSet.add(0);

    this.sound = new SoundEngine(soundEnabled);
    this.renderer = new CanvasRenderer(canvas);

    this.engine = Matter.Engine.create({
      enableSleeping: false,
      positionIterations: 8,
      velocityIterations: 6,
    });
    this.engine.gravity.x = 0;
    this.engine.gravity.y = BASE_GRAVITY;

    this.createWalls();
    this.bindPhysicsEvents();
    this.bindInputEvents();

    this.heldLevel = this.rollNextDropLevel();
    this.nextLevel = this.rollNextDropLevel();

    this.exposeDebugHook();
  }

  private createWalls(): void {
    const wallT = 80;
    const { left, right, top, bottom, width, height } = BOX_METRICS;
    const wallOpts: Matter.IChamferableBodyDefinition = {
      isStatic: true,
      friction: 0.4,
      restitution: 0.15,
      label: 'wall',
    };

    const leftWall = Matter.Bodies.rectangle(
      left - wallT * 0.5,
      top + height * 0.5 - 60,
      wallT,
      height + 260,
      wallOpts
    );
    const rightWall = Matter.Bodies.rectangle(
      right + wallT * 0.5,
      top + height * 0.5 - 60,
      wallT,
      height + 260,
      wallOpts
    );
    const bottomWall = Matter.Bodies.rectangle(
      left + width * 0.5,
      bottom + wallT * 0.5,
      width + wallT * 2,
      wallT,
      wallOpts
    );

    this.walls.push(leftWall, rightWall, bottomWall);
    Matter.Composite.add(this.engine.world, this.walls);
  }

  private bindPhysicsEvents(): void {
    Matter.Events.on(this.engine, 'collisionStart', this.handleCollisionStart);
    Matter.Events.on(this.engine, 'collisionActive', this.handleCollisionActive);
  }

  private readonly handleCollisionStart = (
    event: Matter.IEventCollision<Matter.Engine>
  ): void => {
    const pairs = event.pairs;
    for (let i = 0; i < pairs.length; i++) {
      const { bodyA, bodyB } = pairs[i];
      const pA = bodyA.plugin as ItemPluginData | undefined;
      const pB = bodyB.plugin as ItemPluginData | undefined;

      if (pA?.isItem && pB?.isItem) {
        if (!pA.merged && !pB.merged && pA.level === pB.level) {
          this.pendingMerges.push({ a: bodyA, b: bodyB });
        } else {
          const dvx = bodyA.velocity.x - bodyB.velocity.x;
          const dvy = bodyA.velocity.y - bodyB.velocity.y;
          const relSpeed = Math.hypot(dvx, dvy);
          if (relSpeed > 1.8) {
            this.sound.playCollide(
              Math.min(1, (relSpeed - 1.8) / 12),
              Math.max(pA.level, pB.level)
            );
          }
        }
      } else if (pA?.isItem || pB?.isItem) {
        const itemBody = pA?.isItem ? bodyA : bodyB;
        const pItem = (pA?.isItem ? pA : pB)!;
        const speed = Math.hypot(itemBody.velocity.x, itemBody.velocity.y);
        if (speed > 2.2) {
          this.sound.playCollide(Math.min(1, (speed - 2.2) / 14), pItem.level);
        }
      }
    }
  };

  private readonly handleCollisionActive = (
    event: Matter.IEventCollision<Matter.Engine>
  ): void => {
    const pairs = event.pairs;
    for (let i = 0; i < pairs.length; i++) {
      const { bodyA, bodyB } = pairs[i];
      const pA = bodyA.plugin as ItemPluginData | undefined;
      const pB = bodyB.plugin as ItemPluginData | undefined;
      if (pA?.isItem && pB?.isItem && !pA.merged && !pB.merged && pA.level === pB.level) {
        this.pendingMerges.push({ a: bodyA, b: bodyB });
      }
    }
  };

  private bindInputEvents(): void {
    this.canvas.style.touchAction = 'none';
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerCancel);
    window.addEventListener('resize', this.onWindowResize);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('devicemotion', this.onDeviceMotion);
    window.addEventListener('deviceorientation', this.onDeviceOrientation);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  private unbindInputEvents(): void {
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerCancel);
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('devicemotion', this.onDeviceMotion);
    window.removeEventListener('deviceorientation', this.onDeviceOrientation);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }

  private readonly onWindowResize = (): void => {
    this.renderer.resize();
  };

  private readonly onWindowBlur = (): void => {
    this.keyLeftHeld = false;
    this.keyRightHeld = false;
    this.manualTiltDir = 0;
    this.isDragging = false;
    this.activePointerId = null;
  };

  private readonly onDeviceOrientation = (event: DeviceOrientationEvent): void => {
    if (this.tiltBoostRemainingMs <= 0 || this.paused || this.isGameOver) return;
    const screenAngle =
      window.screen?.orientation?.angle ??
      (window as unknown as { orientation?: number }).orientation ??
      0;

    let rollDeg: number | null = null;
    if (screenAngle === 90) {
      rollDeg = event.beta;
    } else if (screenAngle === 270 || screenAngle === -90) {
      rollDeg = event.beta !== null ? -event.beta : null;
    } else {
      rollDeg = event.gamma;
    }

    if (rollDeg === null || !Number.isFinite(rollDeg)) return;
    const absDeg = Math.abs(rollDeg);
    if (absDeg <= GYRO_DEADZONE_DEG) {
      this.gyroTiltNorm = 0;
      return;
    }
    const norm = Math.min(1, (absDeg - GYRO_DEADZONE_DEG) / (GYRO_MAX_DEG - GYRO_DEADZONE_DEG));
    this.gyroTiltNorm = rollDeg < 0 ? -norm : norm;
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
      this.keyLeftHeld = true;
    } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
      this.keyRightHeld = true;
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
      this.keyLeftHeld = false;
    } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
      this.keyRightHeld = false;
    }
  };

  private readonly onDeviceMotion = (event: DeviceMotionEvent): void => {
    if (this.paused || this.isGameOver || this.shakeCharges <= 0) return;
    const acc = event.accelerationIncludingGravity || event.acceleration;
    if (!acc) return;
    const ax = acc.x ?? 0;
    const ay = acc.y ?? 0;
    const az = acc.z ?? 0;
    const mag = Math.hypot(ax, ay, az);
    const now = performance.now();
    if (mag > MOTION_SHAKE_THRESHOLD && now - this.lastMotionShakeAt > MOTION_SHAKE_COOLDOWN_MS) {
      this.lastMotionShakeAt = now;
      this.triggerShake();
    }
  };

  private clientToLogicalX(clientX: number): number {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return CANVAS_LOGICAL_W * 0.5;
    const rawX = ((clientX - rect.left) / rect.width) * CANVAS_LOGICAL_W;
    return this.clampAimX(rawX, this.heldLevel);
  }

  private clampAimX(x: number, level: number): number {
    const { halfW } = getHalfExtents(level);
    const minX = BOX_METRICS.left + halfW + 4;
    const maxX = BOX_METRICS.right - halfW - 4;
    return Math.max(minX, Math.min(maxX, x));
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (this.paused || this.isGameOver) return;
    this.sound.unlock();
    this.isDragging = true;
    this.activePointerId = e.pointerId;
    if (typeof this.canvas.setPointerCapture === 'function') {
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failures on synthetic events
      }
    }
    this.aimX = this.clientToLogicalX(e.clientX);
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (this.paused || this.isGameOver) return;
    if (this.isDragging && (this.activePointerId === null || e.pointerId === this.activePointerId)) {
      this.aimX = this.clientToLogicalX(e.clientX);
    } else if (e.pointerType === 'mouse' && !this.isDragging) {
      this.aimX = this.clientToLogicalX(e.clientX);
    }
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (!this.isDragging) return;
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    this.isDragging = false;
    this.activePointerId = null;
    if (this.paused || this.isGameOver) return;

    this.aimX = this.clientToLogicalX(e.clientX);
    this.tryDropHeldItem();
  };

  private readonly onPointerCancel = (): void => {
    this.isDragging = false;
    this.activePointerId = null;
  };

  private rollNextDropLevel(): number {
    let totalWeight = 0;
    for (let i = 0; i < ITEMS_CONFIG.length; i++) {
      const cfg = ITEMS_CONFIG[i];
      if (cfg.dropWeight > 0 && this.dropCount >= cfg.minDrops) {
        totalWeight += cfg.dropWeight;
      }
    }
    if (totalWeight <= 0) return 0;

    let r = Math.random() * totalWeight;
    for (let i = 0; i < ITEMS_CONFIG.length; i++) {
      const cfg = ITEMS_CONFIG[i];
      if (cfg.dropWeight > 0 && this.dropCount >= cfg.minDrops) {
        r -= cfg.dropWeight;
        if (r <= 0) return cfg.level;
      }
    }
    return 0;
  }

  private createItemBody(
    level: number,
    x: number,
    y: number,
    graceMs: number,
    fromMerge: boolean
  ): Matter.Body {
    const cfg = ITEMS_CONFIG[level];
    const commonOpts: Matter.IChamferableBodyDefinition = {
      restitution: 0.22,
      friction: 0.35,
      frictionAir: 0.012,
      density: 0.002 + level * 0.0004,
      label: `item-${cfg.id}`,
    };

    const body =
      cfg.collider.type === 'circle'
        ? Matter.Bodies.circle(x, y, cfg.collider.r, commonOpts)
        : Matter.Bodies.rectangle(x, y, cfg.collider.w, cfg.collider.h, {
            ...commonOpts,
            chamfer: { radius: cfg.collider.chamfer },
          });

    const pluginData: ItemPluginData = {
      isItem: true,
      level,
      merged: false,
      createdAt: performance.now(),
      graceMs,
      spawnAgeMs: 0,
      fromMerge,
    };
    body.plugin = pluginData;

    Matter.Composite.add(this.engine.world, body);
    return body;
  }

  private tryDropHeldItem(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastDropAt < DROP_COOLDOWN_MS) return;

    const dropLevel = this.heldLevel;
    const dropX = this.clampAimX(this.aimX, dropLevel);
    this.createItemBody(dropLevel, dropX, BOX_METRICS.spawnY, DROP_GRACE_MS, false);
    this.sound.playDrop();

    this.lastDropAt = now;
    this.dropCount++;

    if (dropLevel > this.maxLevelReached) {
      this.maxLevelReached = dropLevel;
    }

    this.heldLevel = this.nextLevel;
    this.nextLevel = this.rollNextDropLevel();
    this.heldScaleAgeMs = 0;
    this.dropTimerMs = DROP_TIMER_MS;
    this.lastDropTickSec = 4;
    this.aimX = this.clampAimX(this.aimX, this.heldLevel);

    this.callbacks.onNextItem(this.nextLevel);
  }

  private emitBoostState(): void {
    this.callbacks.onBoostState({
      shakeCharges: this.shakeCharges,
      tiltCharges: this.tiltCharges,
      magnetCharges: this.magnetCharges,
      tiltActive: this.tiltBoostRemainingMs > 0,
      magnetActive: this.magnetPull.active,
    });
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastFrameTime = performance.now();
    this.callbacks.onScore(this.score, this.bestScore);
    this.callbacks.onNextItem(this.nextLevel);
    this.emitBoostState();
    this.callbacks.onDangerProgress(0, DANGER_LIMIT_MS / 1000);
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.unbindInputEvents();
    Matter.Events.off(this.engine, 'collisionStart', this.handleCollisionStart);
    Matter.Events.off(this.engine, 'collisionActive', this.handleCollisionActive);
    Matter.Composite.clear(this.engine.world, false);
    Matter.Engine.clear(this.engine);
    this.sound.destroy();
    if (typeof window !== 'undefined' && window.__GAME_DEBUG__) {
      delete window.__GAME_DEBUG__;
    }
  }

  public restart(): void {
    const bodies = Matter.Composite.allBodies(this.engine.world);
    for (let i = bodies.length - 1; i >= 0; i--) {
      if (!bodies[i].isStatic) {
        Matter.Composite.remove(this.engine.world, bodies[i]);
      }
    }

    this.pendingMerges.length = 0;
    this.renderer.clearEffects();

    this.score = 0;
    this.maxLevelReached = 0;
    this.dropCount = 0;
    this.comboCount = 0;
    this.lastMergeAt = -10000;
    this.shakeCharges = 2;
    this.tiltCharges = 2;
    this.magnetCharges = 1;
    this.shakeAmp = 0;
    this.tiltBoostRemainingMs = 0;
    this.gyroTiltNorm = 0;
    this.manualTiltDir = 0;
    this.tiltNorm = 0;
    this.keyLeftHeld = false;
    this.keyRightHeld = false;
    this.debugTiltOverride = null;
    this.magnetPull.active = false;
    this.magnetPull.bodyAId = -1;
    this.magnetPull.bodyBId = -1;
    this.magnetPull.elapsedMs = 0;
    this.runMilestoneBoosts.clear();
    this.dropTimerMs = DROP_TIMER_MS;
    this.lastDropTickSec = 4;
    this.debugDropTimerFrozen = false;
    this.engine.gravity.x = 0;
    this.engine.gravity.y = BASE_GRAVITY;
    this.dangerMs = 0;
    this.lastReportedDanger = -1;
    this.lastDangerBeepSec = 4;
    this.epicReveal.active = false;
    this.epicReveal.bodyId = -1;
    this.epicReveal.elapsedMs = 0;
    this.isGameOver = false;
    this.paused = false;
    this.isDragging = false;
    this.activePointerId = null;
    this.lastDropAt = -1000;
    this.accumulator = 0;

    this.heldLevel = this.rollNextDropLevel();
    this.nextLevel = this.rollNextDropLevel();
    this.aimX = CANVAS_LOGICAL_W * 0.5;
    this.heldScaleAgeMs = 200;

    this.callbacks.onScore(this.score, this.bestScore);
    this.callbacks.onNextItem(this.nextLevel);
    this.emitBoostState();
    this.callbacks.onDangerProgress(0, DANGER_LIMIT_MS / 1000);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.keyLeftHeld = false;
      this.keyRightHeld = false;
      this.manualTiltDir = 0;
      this.isDragging = false;
      this.activePointerId = null;
    } else {
      this.lastFrameTime = performance.now();
      if (!this.isGameOver) {
        if (this.dropCount === 0) {
          this.dropTimerMs = DROP_TIMER_MS;
          this.lastDropTickSec = 4;
        } else {
          this.dropTimerMs = Math.max(this.dropTimerMs, 1200);
        }
      }
    }
  }

  public setSoundEnabled(enabled: boolean): void {
    this.sound.setEnabled(enabled);
  }

  public async requestGyroPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
    if (typeof window === 'undefined' || typeof DeviceOrientationEvent === 'undefined') {
      return 'unsupported';
    }
    const doe = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof doe.requestPermission === 'function') {
      try {
        const res = await doe.requestPermission();
        return res === 'granted' ? 'granted' : 'denied';
      } catch {
        return 'denied';
      }
    }
    return 'granted';
  }

  public setManualTilt(dir: -1 | 0 | 1): void {
    this.manualTiltDir = dir;
  }

  public triggerTiltBoost(): boolean {
    if (this.paused || this.isGameOver || this.tiltCharges <= 0 || this.tiltBoostRemainingMs > 0) {
      return false;
    }
    this.sound.unlock();
    this.tiltCharges--;
    this.tiltBoostRemainingMs = TILT_BOOST_DURATION_MS;
    this.gyroTiltNorm = 0;
    this.manualTiltDir = 0;
    this.sound.playTiltActivate();
    this.emitBoostState();
    void this.requestGyroPermission();
    return true;
  }

  public triggerMagnet(): 'activated' | 'no_pair' | 'no_charges' | 'busy' {
    if (this.paused || this.isGameOver || this.magnetPull.active) return 'busy';
    if (this.magnetCharges <= 0) return 'no_charges';

    const bodies = Matter.Composite.allBodies(this.engine.world);
    const items: Matter.Body[] = [];
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.isStatic) continue;
      const p = b.plugin as ItemPluginData | undefined;
      if (!p?.isItem || p.merged) continue;
      items.push(b);
    }

    let bestA: Matter.Body | null = null;
    let bestB: Matter.Body | null = null;
    let bestDist = Infinity;
    let bestLevel = -1;

    for (let i = 0; i < items.length; i++) {
      const a = items[i];
      const lvlA = (a.plugin as ItemPluginData).level;
      for (let j = i + 1; j < items.length; j++) {
        const b = items[j];
        const lvlB = (b.plugin as ItemPluginData).level;
        if (lvlA !== lvlB) continue;

        const dist = Math.hypot(b.position.x - a.position.x, b.position.y - a.position.y);
        if (
          dist < bestDist - 4 ||
          (Math.abs(dist - bestDist) <= 4 && lvlA > bestLevel)
        ) {
          bestA = a;
          bestB = b;
          bestDist = dist;
          bestLevel = lvlA;
        }
      }
    }

    if (!bestA || !bestB) {
      this.sound.unlock();
      this.sound.playUiClick();
      return 'no_pair';
    }

    this.sound.unlock();
    this.magnetCharges--;
    this.magnetPull = {
      active: true,
      bodyAId: bestA.id,
      bodyBId: bestB.id,
      elapsedMs: 0,
      durationMs: MAGNET_PULL_DURATION_MS,
    };
    this.sound.playMagnet();
    this.emitBoostState();
    return 'activated';
  }

  private stepMagnetPull(): void {
    const bodies = Matter.Composite.allBodies(this.engine.world);
    let bodyA: Matter.Body | null = null;
    let bodyB: Matter.Body | null = null;

    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.id === this.magnetPull.bodyAId) bodyA = b;
      else if (b.id === this.magnetPull.bodyBId) bodyB = b;
    }

    const pA = bodyA?.plugin as ItemPluginData | undefined;
    const pB = bodyB?.plugin as ItemPluginData | undefined;
    if (!bodyA || !bodyB || !pA?.isItem || !pB?.isItem || pA.merged || pB.merged) {
      this.magnetPull.active = false;
      this.emitBoostState();
      return;
    }

    const dx = bodyB.position.x - bodyA.position.x;
    const dy = bodyB.position.y - bodyA.position.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 1) {
      const nx = dx / dist;
      const ny = dy / dist;
      const u = Math.min(1, this.magnetPull.elapsedMs / this.magnetPull.durationMs);
      const pullSpeed = 7.0 + 9.0 * u;
      const liftY = -0.55 - 0.85 * u;

      const targetVxA = nx * pullSpeed;
      const targetVyA = ny * pullSpeed + liftY;
      const targetVxB = -nx * pullSpeed;
      const targetVyB = -ny * pullSpeed + liftY;

      Matter.Body.setVelocity(bodyA, {
        x: bodyA.velocity.x + (targetVxA - bodyA.velocity.x) * 0.38,
        y: bodyA.velocity.y + (targetVyA - bodyA.velocity.y) * 0.38,
      });
      Matter.Body.setVelocity(bodyB, {
        x: bodyB.velocity.x + (targetVxB - bodyB.velocity.x) * 0.38,
        y: bodyB.velocity.y + (targetVyB - bodyB.velocity.y) * 0.38,
      });

      const segLenSq = dist * dist;
      const perpX = -ny;
      const perpY = nx;
      for (let i = 0; i < bodies.length; i++) {
        const c = bodies[i];
        if (c.isStatic || c.id === bodyA.id || c.id === bodyB.id) continue;
        const pc = c.plugin as ItemPluginData | undefined;
        if (!pc?.isItem || pc.merged) continue;
        const rx = c.position.x - bodyA.position.x;
        const ry = c.position.y - bodyA.position.y;
        const t = (rx * dx + ry * dy) / segLenSq;
        if (t > 0.12 && t < 0.88) {
          const projX = bodyA.position.x + t * dx;
          const projY = bodyA.position.y + t * dy;
          const perpDist = Math.hypot(c.position.x - projX, c.position.y - projY);
          if (perpDist < 38) {
            const side = rx * perpX + ry * perpY >= 0 ? 1 : -1;
            Matter.Body.setVelocity(c, {
              x: c.velocity.x + perpX * side * 1.4,
              y: c.velocity.y + perpY * side * 1.4 - 0.4,
            });
          }
        }
      }
    }

    this.magnetPull.elapsedMs += FIXED_STEP_MS;
    if (this.magnetPull.elapsedMs >= this.magnetPull.durationMs) {
      this.magnetPull.active = false;
      this.emitBoostState();
    }
  }

  public playUiClick(): void {
    this.sound.unlock();
    this.sound.playUiClick();
  }

  public triggerShake(): boolean {
    if (this.paused || this.isGameOver || this.shakeCharges <= 0) return false;
    this.sound.unlock();

    this.shakeCharges--;
    this.emitBoostState();

    const bodies = Matter.Composite.allBodies(this.engine.world);
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.isStatic) continue;
      Matter.Body.setVelocity(b, {
        x: b.velocity.x + (Math.random() - 0.5) * 9.5,
        y: b.velocity.y - (6.5 + Math.random() * 4.5),
      });
      Matter.Body.setAngularVelocity(
        b,
        b.angularVelocity + (Math.random() - 0.5) * 0.28
      );
    }

    this.shakeAmp = 10;
    this.shakePhase = 0;
    this.sound.playShake();
    return true;
  }

  public addBoostCharge(type: BoostType, delta = 1): void {
    if (type === 'shake') {
      this.shakeCharges = Math.max(0, Math.min(MAX_BOOST_CHARGES, this.shakeCharges + delta));
    } else if (type === 'tilt') {
      this.tiltCharges = Math.max(0, Math.min(MAX_BOOST_CHARGES, this.tiltCharges + delta));
    } else {
      this.magnetCharges = Math.max(0, Math.min(MAX_BOOST_CHARGES, this.magnetCharges + delta));
    }
    this.emitBoostState();
  }

  private grantRewardBoost(reason: string): void {
    const order: BoostType[] =
      this.magnetCharges < 2 ? ['magnet', 'tilt', 'shake'] : ['tilt', 'shake', 'magnet'];
    let picked: BoostType | null = null;
    let lowestCount = MAX_BOOST_CHARGES;

    for (let i = 0; i < order.length; i++) {
      const t = order[i];
      const count =
        t === 'shake' ? this.shakeCharges : t === 'tilt' ? this.tiltCharges : this.magnetCharges;
      if (count < MAX_BOOST_CHARGES && count < lowestCount) {
        lowestCount = count;
        picked = t;
      }
    }

    if (!picked) return;
    if (picked === 'shake') this.shakeCharges++;
    else if (picked === 'tilt') this.tiltCharges++;
    else this.magnetCharges++;

    this.emitBoostState();
    this.callbacks.onBoostEarned?.(picked, reason);
  }

  public getSnapshot(): GameSnapshot {
    return {
      score: this.score,
      bestScore: this.bestScore,
      maxLevelReached: this.maxLevelReached,
      shakeCharges: this.shakeCharges,
      tiltCharges: this.tiltCharges,
      magnetCharges: this.magnetCharges,
      bodyCount: this.getItemBodyCount(),
    };
  }

  private getItemBodyCount(): number {
    const bodies = Matter.Composite.allBodies(this.engine.world);
    let count = 0;
    for (let i = 0; i < bodies.length; i++) {
      if (!bodies[i].isStatic) count++;
    }
    return count;
  }

  private readonly loop = (now: number): void => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDelta = now - this.lastFrameTime;
    this.lastFrameTime = now;

    if (rawDelta > 0 && rawDelta < 500) {
      if (this.frameTimes.length < 60) {
        this.frameTimes.push(rawDelta);
      } else {
        this.frameTimes[this.frameCursor] = rawDelta;
        this.frameCursor = (this.frameCursor + 1) % 60;
      }
    }

    const dtMs = Math.min(Math.max(rawDelta, 0), MAX_FRAME_DELTA_MS);

    if (!this.paused && !this.isGameOver) {
      let timeScale = 1;
      if (this.epicReveal.active) {
        this.epicReveal.elapsedMs += dtMs;
        const revealT = Math.min(1, this.epicReveal.elapsedMs / this.epicReveal.durationMs);
        if (revealT >= 1) {
          this.epicReveal.active = false;
        } else if (revealT < 0.45) {
          timeScale = 0.22;
        } else {
          const u = (revealT - 0.45) / 0.55;
          timeScale = 0.22 + 0.78 * u * u;
        }
      }

      if (this.tiltBoostRemainingMs > 0 && !this.epicReveal.active) {
        this.tiltBoostRemainingMs = Math.max(0, this.tiltBoostRemainingMs - dtMs);
        if (this.tiltBoostRemainingMs === 0) {
          this.gyroTiltNorm = 0;
          this.manualTiltDir = 0;
          this.keyLeftHeld = false;
          this.keyRightHeld = false;
          this.emitBoostState();
        }
      }

      const tiltActive = this.tiltBoostRemainingMs > 0;
      const keyboardDir = (this.keyRightHeld ? 1 : 0) - (this.keyLeftHeld ? 1 : 0);
      const steerDir = this.manualTiltDir !== 0 ? this.manualTiltDir : keyboardDir;
      let desiredTilt = 0;
      if (this.debugTiltOverride !== null) {
        desiredTilt = this.debugTiltOverride;
      } else if (tiltActive) {
        desiredTilt = steerDir !== 0 ? steerDir * 0.92 : this.gyroTiltNorm;
      }

      const alpha = Math.min(1, dtMs * 0.014);
      this.tiltNorm += (desiredTilt - this.tiltNorm) * alpha;
      if (Math.abs(this.tiltNorm) < 0.002 && desiredTilt === 0) {
        this.tiltNorm = 0;
      }

      const gravAngle = this.tiltNorm * MAX_GRAVITY_TILT_RAD;
      this.engine.gravity.x = BASE_GRAVITY * Math.sin(gravAngle);
      this.engine.gravity.y = BASE_GRAVITY * Math.cos(gravAngle);

      this.accumulator += dtMs * timeScale;
      while (this.accumulator >= FIXED_STEP_MS) {
        if (this.magnetPull.active) {
          this.stepMagnetPull();
        }
        Matter.Engine.update(this.engine, FIXED_STEP_MS);
        this.accumulator -= FIXED_STEP_MS;
        this.clampBodies();
        this.processMergeQueue(now);
      }

      if (
        !this.epicReveal.active &&
        !this.debugDropTimerFrozen &&
        now - this.lastDropAt >= DROP_COOLDOWN_MS
      ) {
        this.dropTimerMs = Math.max(0, this.dropTimerMs - dtMs);
        if (this.dropTimerMs <= 1000 && this.dropTimerMs > 0 && this.lastDropTickSec > 1) {
          this.lastDropTickSec = 1;
          this.sound.playDropTimerTick();
        }
        if (this.dropTimerMs <= 0) {
          this.isDragging = false;
          this.activePointerId = null;
          this.tryDropHeldItem(true);
        }
      }

      this.updateSpawnAnimations(dtMs * (0.45 + 0.55 * timeScale));
      this.updateDangerState(now, dtMs);
      this.renderer.updateEffects((dtMs / 1000) * (0.45 + 0.55 * timeScale));
    } else if (!this.paused && this.isGameOver) {
      this.renderer.updateEffects(dtMs / 1000);
    }

    // Update elastic box shake decay
    if (this.shakeAmp > 0.05) {
      this.shakePhase += dtMs * 0.045;
      this.shakeAmp *= Math.pow(0.86, dtMs / 16.667);
    } else {
      this.shakeAmp = 0;
    }

    this.renderFrame(now);
  };

  private clampBodies(): void {
    const bodies = Matter.Composite.allBodies(this.engine.world);
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.isStatic) continue;
      const plugin = b.plugin as ItemPluginData | undefined;
      if (!plugin?.isItem) continue;

      // Velocity clamping
      const speed = Math.hypot(b.velocity.x, b.velocity.y);
      if (speed > MAX_BODY_SPEED) {
        const ratio = MAX_BODY_SPEED / speed;
        Matter.Body.setVelocity(b, {
          x: b.velocity.x * ratio,
          y: b.velocity.y * ratio,
        });
      }

      // Bounds clamping so items never tunnel out of the acrylic box
      const { halfW, halfH } = getHalfExtents(plugin.level);
      const minX = BOX_METRICS.left + halfW * 0.85;
      const maxX = BOX_METRICS.right - halfW * 0.85;
      const maxY = BOX_METRICS.bottom - halfH * 0.85;

      let nx = b.position.x;
      let ny = b.position.y;
      let clamped = false;

      if (nx < minX) {
        nx = minX;
        clamped = true;
      } else if (nx > maxX) {
        nx = maxX;
        clamped = true;
      }
      if (ny > maxY) {
        ny = maxY;
        clamped = true;
      }

      if (clamped) {
        Matter.Body.setPosition(b, { x: nx, y: ny });
      }
    }
  }

  private processMergeQueue(now: number): void {
    if (this.pendingMerges.length === 0) return;

    const processedIds = new Set<number>();
    const queue = this.pendingMerges.splice(0, this.pendingMerges.length);

    for (let i = 0; i < queue.length; i++) {
      const { a, b } = queue[i];
      if (processedIds.has(a.id) || processedIds.has(b.id)) continue;

      const pA = a.plugin as ItemPluginData | undefined;
      const pB = b.plugin as ItemPluginData | undefined;
      if (!pA?.isItem || !pB?.isItem) continue;
      if (pA.merged || pB.merged) continue;
      if (pA.level !== pB.level) continue;

      processedIds.add(a.id);
      processedIds.add(b.id);
      pA.merged = true;
      pB.merged = true;

      if (
        this.magnetPull.active &&
        (a.id === this.magnetPull.bodyAId ||
          b.id === this.magnetPull.bodyAId ||
          a.id === this.magnetPull.bodyBId ||
          b.id === this.magnetPull.bodyBId)
      ) {
        this.magnetPull.active = false;
        this.emitBoostState();
      }

      const level = pA.level;
      const mx = (a.position.x + b.position.x) * 0.5;
      const my = (a.position.y + b.position.y) * 0.5;

      Matter.Composite.remove(this.engine.world, a);
      Matter.Composite.remove(this.engine.world, b);

      // Update combo chain
      if (now - this.lastMergeAt <= COMBO_WINDOW_MS) {
        this.comboCount++;
      } else {
        this.comboCount = 1;
      }
      this.lastMergeAt = now;
      const comboMult = getComboMultiplier(this.comboCount);

      // Two-PS5 rule (level === MAX_ITEM_LEVEL)
      if (level >= MAX_ITEM_LEVEL) {
        const totalPoints = Math.round(TOP_DOUBLE_SCORE * comboMult);
        const bonusScore = totalPoints - TOP_DOUBLE_SCORE;
        this.addScore(totalPoints);
        if (this.comboCount >= 2) {
          this.callbacks.onCombo(this.comboCount, bonusScore);
        }
        this.sound.playDoubleHeliSalute();
        this.renderer.spawnDoubleHeliSalute(mx, my, totalPoints);
        this.renderer.spawnHappyFace(mx, my - 24, PS5_LEVEL, this.comboCount, now, true);
        continue;
      }

      const nextLevel = level + 1;
      const { halfW, halfH } = getHalfExtents(nextLevel);
      const safeX = Math.max(
        BOX_METRICS.left + halfW + 2,
        Math.min(BOX_METRICS.right - halfW - 2, mx)
      );
      const safeY = Math.min(BOX_METRICS.bottom - halfH - 2, my);

      const mergedBody = this.createItemBody(nextLevel, safeX, safeY, MERGE_GRACE_MS, true);
      Matter.Body.setVelocity(mergedBody, { x: 0, y: -2.0 });

      const baseScore = ITEMS_CONFIG[nextLevel].mergeScore;
      const totalPoints = Math.round(baseScore * comboMult);
      const bonusScore = totalPoints - baseScore;

      this.addScore(totalPoints);
      if (this.comboCount >= 2) {
        this.callbacks.onCombo(this.comboCount, bonusScore);
      }

      if (nextLevel > this.maxLevelReached) {
        this.maxLevelReached = nextLevel;
      }

      const isFirstEver = !this.unlockedSet.has(nextLevel);
      if (isFirstEver) {
        this.unlockedSet.add(nextLevel);
        this.callbacks.onDiscoverItem(
          nextLevel,
          Array.from(this.unlockedSet).sort((x, y) => x - y),
          true
        );
      } else if (nextLevel === HELI_LEVEL || nextLevel === PS5_LEVEL) {
        this.callbacks.onDiscoverItem(
          nextLevel,
          Array.from(this.unlockedSet).sort((x, y) => x - y),
          false
        );
      }

      if (nextLevel === PS5_LEVEL) {
        this.sound.playPs5Unlock();
      } else if (nextLevel === HELI_LEVEL) {
        this.sound.playHelicopterUnlock();
      } else {
        this.sound.playMerge(nextLevel, this.comboCount);
      }

      this.renderer.spawnMergeFx(safeX, safeY, nextLevel, totalPoints, this.comboCount);
      if (nextLevel === HELI_LEVEL || nextLevel === PS5_LEVEL) {
        this.startEpicReveal(nextLevel, mergedBody, now);
      } else {
        this.renderer.spawnHappyFace(safeX, safeY - 22, nextLevel, this.comboCount, now, false);
      }

      if (
        (nextLevel === 3 || nextLevel === 4 || nextLevel === 5) &&
        !this.runMilestoneBoosts.has(nextLevel)
      ) {
        this.runMilestoneBoosts.add(nextLevel);
        this.grantRewardBoost(ITEMS_CONFIG[nextLevel].name);
      } else if (this.comboCount === 3) {
        this.grantRewardBoost('COMBO ×3');
      }
    }
  }

  private startEpicReveal(level: number, trophyBody: Matter.Body, now: number): void {
    this.epicReveal.active = true;
    this.epicReveal.level = level;
    this.epicReveal.bodyId = trophyBody.id;
    this.epicReveal.x = trophyBody.position.x;
    this.epicReveal.y = trophyBody.position.y;
    this.epicReveal.elapsedMs = 0;
    this.epicReveal.durationMs = level >= PS5_LEVEL ? 2100 : 1550;

    // Gentle radial shockwave push so nearby items drift apart in slow-mo
    const cx = trophyBody.position.x;
    const cy = trophyBody.position.y;
    const radius = 180;
    const bodies = Matter.Composite.allBodies(this.engine.world);
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.isStatic || b.id === trophyBody.id) continue;
      const dx = b.position.x - cx;
      const dy = b.position.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > 1 && dist < radius) {
        const strength = (1 - dist / radius) * (level >= PS5_LEVEL ? 5.5 : 4.2);
        const speed = 1.6 + strength;
        Matter.Body.setVelocity(b, {
          x: b.velocity.x + (dx / dist) * speed,
          y: b.velocity.y + (dy / dist) * speed - 1.2,
        });
      }
    }

    this.shakeAmp = level >= PS5_LEVEL ? 8 : 5.5;
    this.shakePhase = 0;

    // Offset happy face above-right of the spotlight trophy so both shine cleanly
    this.renderer.spawnHappyFace(cx + 56, cy - 68, level, this.comboCount, now, true);
  }

  private addScore(points: number): void {
    this.score += points;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }
    this.callbacks.onScore(this.score, this.bestScore);
  }

  private updateSpawnAnimations(dtMs: number): void {
    this.heldScaleAgeMs = Math.min(300, this.heldScaleAgeMs + dtMs);
    const bodies = Matter.Composite.allBodies(this.engine.world);
    for (let i = 0; i < bodies.length; i++) {
      const p = bodies[i].plugin as ItemPluginData | undefined;
      if (p?.isItem && p.spawnAgeMs < 1200) {
        p.spawnAgeMs = Math.min(1200, p.spawnAgeMs + dtMs);
      }
    }
  }

  private updateDangerState(now: number, dtMs: number): void {
    if (this.epicReveal.active) return;
    const bodies = Matter.Composite.allBodies(this.engine.world);
    let anyOverflow = false;

    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.isStatic) continue;
      const p = b.plugin as ItemPluginData | undefined;
      if (!p?.isItem || p.merged) continue;
      if (now - p.createdAt < p.graceMs) continue;

      if (b.bounds.min.y < BOX_METRICS.dangerLineY) {
        anyOverflow = true;
        break;
      }
    }

    if (anyOverflow) {
      this.dangerMs = Math.min(DANGER_LIMIT_MS, this.dangerMs + dtMs);
    } else {
      this.dangerMs = Math.max(0, this.dangerMs - dtMs * 1.6);
    }

    const progress = this.dangerMs / DANGER_LIMIT_MS;
    const secondsLeft = Math.max(0, (DANGER_LIMIT_MS - this.dangerMs) / 1000);

    if (anyOverflow && this.dangerMs > 120) {
      const secBucket = Math.ceil(secondsLeft);
      if (secBucket < this.lastDangerBeepSec && secBucket >= 1 && secBucket <= 3) {
        this.lastDangerBeepSec = secBucket;
        this.sound.playDangerTick(3 - secBucket);
      }
    } else if (this.dangerMs <= 0) {
      this.lastDangerBeepSec = 4;
    }

    if (Math.abs(progress - this.lastReportedDanger) > 0.005 || (progress === 0 && this.lastReportedDanger !== 0)) {
      this.lastReportedDanger = progress;
      this.callbacks.onDangerProgress(progress, secondsLeft);
    }

    if (this.dangerMs >= DANGER_LIMIT_MS && !this.isGameOver) {
      this.isGameOver = true;
      const payload: GameOverPayload = {
        score: this.score,
        bestScore: this.bestScore,
        maxLevelReached: this.maxLevelReached,
        isNewRecord: this.score > 0 && this.score >= this.bestScore,
      };
      this.callbacks.onGameOver(payload);
    }
  }

  private computeAimRayBottomY(aimX: number): number {
    let minY: number = BOX_METRICS.bottom;
    const startY = BOX_METRICS.spawnY + 18;
    const gravSlope = Math.tan(this.tiltNorm * MAX_GRAVITY_TILT_RAD);
    const bodies = Matter.Composite.allBodies(this.engine.world);
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.isStatic) continue;
      if (b.bounds.min.y > BOX_METRICS.spawnY + 14 && b.bounds.min.y < minY) {
        const rayX = aimX + (b.bounds.min.y - startY) * gravSlope;
        if (rayX >= b.bounds.min.x - 4 && rayX <= b.bounds.max.x + 4) {
          minY = b.bounds.min.y;
        }
      }
    }
    return minY;
  }

  private computePopScale(ageMs: number, fromMerge: boolean, level: number): number {
    if (!fromMerge) return 1;
    if (level >= PS5_LEVEL) {
      if (ageMs >= 1050) return 1;
      const t = ageMs / 1050;
      const decay = Math.exp(-4.2 * t);
      return 1 + decay * (-0.9 * Math.cos(t * Math.PI * 2.2) + 0.35 * Math.sin(t * Math.PI * 2.2));
    }
    if (level === HELI_LEVEL) {
      if (ageMs >= 780) return 1;
      const t = ageMs / 780;
      const decay = Math.exp(-4.6 * t);
      return 1 + decay * (-0.85 * Math.cos(t * Math.PI * 2.3) + 0.28 * Math.sin(t * Math.PI * 2.3));
    }
    if (ageMs >= 260) return 1;
    const t = ageMs / 260;
    // Elastic overshoot spring: starts at 0.55 -> overshoots to ~1.16 -> settles at 1.0
    const decay = Math.exp(-5.5 * t);
    return 1 + decay * (-0.45 * Math.cos(t * Math.PI * 2.5) + 0.12 * Math.sin(t * Math.PI * 2.5));
  }

  private renderFrame(now: number): void {
    const bodies = Matter.Composite.allBodies(this.engine.world);
    let count = 0;
    let spotlightIndex = -1;
    let magnetAx = 0;
    let magnetAy = 0;
    let magnetBx = 0;
    let magnetBy = 0;
    let foundMagnetA = false;
    let foundMagnetB = false;

    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.isStatic) continue;
      const p = b.plugin as ItemPluginData | undefined;
      if (!p?.isItem) continue;

      if (this.epicReveal.active && b.id === this.epicReveal.bodyId) {
        spotlightIndex = count;
        this.epicReveal.x = b.position.x;
        this.epicReveal.y = b.position.y;
      }

      if (this.magnetPull.active) {
        if (b.id === this.magnetPull.bodyAId) {
          magnetAx = b.position.x;
          magnetAy = b.position.y;
          foundMagnetA = true;
        } else if (b.id === this.magnetPull.bodyBId) {
          magnetBx = b.position.x;
          magnetBy = b.position.y;
          foundMagnetB = true;
        }
      }

      const scale = this.computePopScale(p.spawnAgeMs, p.fromMerge, p.level);
      const isOverflowing =
        !p.merged && now - p.createdAt >= p.graceMs && b.bounds.min.y < BOX_METRICS.dangerLineY;
      if (count < this.renderBodiesBuf.length) {
        const rb = this.renderBodiesBuf[count];
        rb.x = b.position.x;
        rb.y = b.position.y;
        rb.angle = b.angle;
        rb.level = p.level;
        rb.scale = scale;
        rb.isOverflowing = isOverflowing;
      } else {
        this.renderBodiesBuf.push({
          x: b.position.x,
          y: b.position.y,
          angle: b.angle,
          level: p.level,
          scale,
          isOverflowing,
        });
      }
      count++;
    }
    this.renderBodiesBuf.length = count;

    const showHeld = !this.isGameOver && now - this.lastDropAt >= DROP_COOLDOWN_MS * 0.72;
    const heldT = Math.min(1, this.heldScaleAgeMs / 180);
    const heldScale = 0.72 + 0.28 * (1 - (1 - heldT) * (1 - heldT));
    const timerVisible = !this.isGameOver && !this.epicReveal.active;
    const inCooldown = now - this.lastDropAt < DROP_COOLDOWN_MS;
    const dropTimerRatio = inCooldown
      ? 1
      : Math.max(0, Math.min(1, this.dropTimerMs / DROP_TIMER_MS));
    const dropTimerSecondsLeft = inCooldown
      ? DROP_TIMER_MS / 1000
      : Math.max(0, this.dropTimerMs / 1000);
    this.callbacks.onDropTimerVisual?.(dropTimerRatio, dropTimerSecondsLeft, timerVisible);

    const dangerProgress = this.dangerMs / DANGER_LIMIT_MS;
    let shakeOffsetX = this.shakeAmp > 0 ? Math.sin(this.shakePhase * 2.4) * this.shakeAmp : 0;
    let shakeOffsetY =
      this.shakeAmp > 0 ? Math.cos(this.shakePhase * 3.1) * this.shakeAmp * 0.55 : 0;

    if (dangerProgress > 0.65 && !this.isGameOver) {
      const anxiety = ((dangerProgress - 0.65) / 0.35) * 1.8;
      shakeOffsetX += Math.sin(now * 0.055) * anxiety;
      shakeOffsetY += Math.cos(now * 0.072) * anxiety * 0.6;
    }

    const tiltBoostActive = this.tiltBoostRemainingMs > 0;
    const magnetBeamActive = this.magnetPull.active && foundMagnetA && foundMagnetB;

    this.renderer.render({
      bodies: this.renderBodiesBuf,
      aimX: this.aimX,
      heldLevel: this.heldLevel,
      showHeld,
      heldScale,
      aimRayBottomY: this.computeAimRayBottomY(this.aimX),
      dangerProgress,
      dangerSecondsLeft: Math.max(0, (DANGER_LIMIT_MS - this.dangerMs) / 1000),
      shakeOffsetX,
      shakeOffsetY,
      tiltNorm: this.tiltNorm,
      tiltBoostActive,
      tiltBoostSecondsLeft: this.tiltBoostRemainingMs / 1000,
      tiltBoostProgress: tiltBoostActive
        ? Math.max(0, Math.min(1, this.tiltBoostRemainingMs / TILT_BOOST_DURATION_MS))
        : 0,
      magnetBeam: {
        active: magnetBeamActive,
        ax: magnetAx,
        ay: magnetAy,
        bx: magnetBx,
        by: magnetBy,
        progress: magnetBeamActive
          ? Math.min(1, this.magnetPull.elapsedMs / this.magnetPull.durationMs)
          : 0,
      },
      nowMs: now,
      epicReveal: {
        active: this.epicReveal.active,
        level: this.epicReveal.level,
        bodyIndex: spotlightIndex,
        x: this.epicReveal.x,
        y: this.epicReveal.y,
        progress: this.epicReveal.active
          ? Math.min(1, this.epicReveal.elapsedMs / this.epicReveal.durationMs)
          : 0,
      },
    });
  }

  private exposeDebugHook(): void {
    if (typeof window === 'undefined') return;
    window.__GAME_DEBUG__ = {
      spawnAt: (level: number, x: number, y: number) => {
        const safeLevel = Math.max(0, Math.min(ITEMS_CONFIG.length - 1, Math.floor(level)));
        const { halfW, halfH } = getHalfExtents(safeLevel);
        const safeX = Math.max(
          BOX_METRICS.left + halfW + 2,
          Math.min(BOX_METRICS.right - halfW - 2, x)
        );
        const safeY = Math.max(
          BOX_METRICS.spawnY,
          Math.min(BOX_METRICS.bottom - halfH - 2, y)
        );
        this.createItemBody(safeLevel, safeX, safeY, 200, false);
        if (safeLevel > this.maxLevelReached) {
          this.maxLevelReached = safeLevel;
        }
      },
      triggerComboDemo: () => {
        const cx = CANVAS_LOGICAL_W * 0.5;
        const cy = BOX_METRICS.top + BOX_METRICS.height * 0.55;
        this.comboCount = 3;
        this.lastMergeAt = performance.now();
        const points = ITEMS_CONFIG[3].mergeScore * 2;
        this.addScore(points);
        this.callbacks.onCombo(3, ITEMS_CONFIG[3].mergeScore);
        this.renderer.spawnMergeFx(cx, cy, 3, points, 3);
        this.sound.playMerge(3, 3);
      },
      triggerHeliUnlock: () => {
        const cx = CANVAS_LOGICAL_W * 0.5;
        const cy = BOX_METRICS.top + BOX_METRICS.height * 0.52;
        const body = this.createItemBody(HELI_LEVEL, cx, cy, MERGE_GRACE_MS, true);
        if (this.maxLevelReached < HELI_LEVEL) this.maxLevelReached = HELI_LEVEL;
        const isFirstEver = !this.unlockedSet.has(HELI_LEVEL);
        this.unlockedSet.add(HELI_LEVEL);
        this.addScore(ITEMS_CONFIG[HELI_LEVEL].mergeScore);
        this.callbacks.onDiscoverItem(
          HELI_LEVEL,
          Array.from(this.unlockedSet).sort((a, b) => a - b),
          isFirstEver
        );
        this.renderer.spawnMergeFx(cx, cy, HELI_LEVEL, ITEMS_CONFIG[HELI_LEVEL].mergeScore, 3);
        this.sound.playHelicopterUnlock();
        this.startEpicReveal(HELI_LEVEL, body, performance.now());
      },
      triggerPs5Unlock: () => {
        const cx = CANVAS_LOGICAL_W * 0.5;
        const cy = BOX_METRICS.top + BOX_METRICS.height * 0.54;
        const body = this.createItemBody(PS5_LEVEL, cx, cy, MERGE_GRACE_MS, true);
        this.maxLevelReached = PS5_LEVEL;
        const isFirstEver = !this.unlockedSet.has(PS5_LEVEL);
        this.unlockedSet.add(PS5_LEVEL);
        this.unlockedSet.add(HELI_LEVEL);
        this.addScore(ITEMS_CONFIG[PS5_LEVEL].mergeScore);
        this.callbacks.onDiscoverItem(
          PS5_LEVEL,
          Array.from(this.unlockedSet).sort((a, b) => a - b),
          isFirstEver
        );
        this.renderer.spawnMergeFx(cx, cy, PS5_LEVEL, ITEMS_CONFIG[PS5_LEVEL].mergeScore, 3);
        this.sound.playPs5Unlock();
        this.startEpicReveal(PS5_LEVEL, body, performance.now());
      },
      setTilt: (norm: number | null) => {
        if (norm === null) {
          this.debugTiltOverride = null;
        } else {
          const clamped = Math.max(-1, Math.min(1, norm));
          this.debugTiltOverride = clamped;
          this.tiltNorm = clamped;
          const gravAngle = clamped * MAX_GRAVITY_TILT_RAD;
          this.engine.gravity.x = BASE_GRAVITY * Math.sin(gravAngle);
          this.engine.gravity.y = BASE_GRAVITY * Math.cos(gravAngle);
        }
      },
      setDropTimerRatio: (ratio: number | null) => {
        if (ratio === null) {
          this.debugDropTimerFrozen = false;
        } else {
          this.debugDropTimerFrozen = true;
          const clamped = Math.max(0, Math.min(1, ratio));
          this.dropTimerMs = clamped * DROP_TIMER_MS;
        }
      },
      triggerTiltBoost: () => this.triggerTiltBoost(),
      setManualTilt: (dir: -1 | 0 | 1) => this.setManualTilt(dir),
      triggerMagnetBoost: () => this.triggerMagnet(),
      getDropTimerMs: () => this.dropTimerMs,
      triggerHappyFaceDemo: () => {
        const cx = CANVAS_LOGICAL_W * 0.5;
        const cy = BOX_METRICS.top + BOX_METRICS.height * 0.45;
        this.renderer.spawnHappyFace(cx, cy, 5, 2, performance.now(), true);
      },
      triggerDangerDemo: () => {
        const cx = CANVAS_LOGICAL_W * 0.5;
        const body = this.createItemBody(2, cx, BOX_METRICS.dangerLineY - 12, 0, false);
        (body.plugin as ItemPluginData).createdAt = performance.now() - 5000;
        this.dangerMs = 1300;
        const progress = this.dangerMs / DANGER_LIMIT_MS;
        const secondsLeft = (DANGER_LIMIT_MS - this.dangerMs) / 1000;
        this.lastReportedDanger = progress;
        this.callbacks.onDangerProgress(progress, secondsLeft);
      },
      getFpsStats: () => {
        const n = this.frameTimes.length;
        if (n === 0) {
          return { fps: 60, avgFrameMs: 16.67, maxFrameMs: 16.67, sampleCount: 0 };
        }
        let sum = 0;
        let max = 0;
        for (let i = 0; i < n; i++) {
          const v = this.frameTimes[i];
          sum += v;
          if (v > max) max = v;
        }
        const avg = sum / n;
        return {
          fps: Math.round(1000 / Math.max(1, avg)),
          avgFrameMs: Number(avg.toFixed(2)),
          maxFrameMs: Number(max.toFixed(2)),
          sampleCount: n,
        };
      },
      getBodyCount: () => this.getItemBodyCount(),
    };
  }
}
