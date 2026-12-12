import {
  BOX_METRICS,
  CANVAS_LOGICAL_H,
  CANVAS_LOGICAL_W,
  ITEMS_CONFIG,
} from '../config/items';

export interface RenderBody {
  x: number;
  y: number;
  angle: number;
  level: number;
  scale: number;
  isOverflowing: boolean;
}

export interface EpicRevealRenderState {
  active: boolean;
  level: number;
  bodyIndex: number;
  x: number;
  y: number;
  progress: number;
}

export interface MagnetBeamRenderState {
  active: boolean;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  progress: number;
}

export interface RenderState {
  bodies: readonly RenderBody[];
  aimX: number;
  heldLevel: number;
  showHeld: boolean;
  heldScale: number;
  dropTimerRatio: number;
  aimRayBottomY: number;
  dangerProgress: number;
  dangerSecondsLeft: number;
  shakeOffsetX: number;
  shakeOffsetY: number;
  tiltNorm: number;
  tiltBoostActive: boolean;
  tiltBoostSecondsLeft: number;
  tiltBoostProgress: number;
  magnetBeam: MagnetBeamRenderState;
  nowMs: number;
  epicReveal: EpicRevealRenderState;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  shape: 0 | 1 | 2; // 0=circle, 1=square, 2=spark
  age: number;
  life: number;
  angle: number;
  spin: number;
}

interface StarburstEffect {
  active: boolean;
  x: number;
  y: number;
  maxRadius: number;
  age: number;
  life: number;
  isGrand: boolean;
  rotation: number;
}

interface FloatingLabel {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  isComboPill: boolean;
  age: number;
  life: number;
}

const PARTICLE_POOL_SIZE = 48;
const STARBURST_POOL_SIZE = 8;
const LABEL_POOL_SIZE = 10;

const FALLBACK_COLORS = [
  '#8B8982', // sock
  '#2E6DA4', // foam
  '#5BA36D', // gel
  '#F2B705', // drill
  '#D6D3CB', // console
  '#FF5A1F', // heli
  '#E8E6E0', // ps5
];

const PARTICLE_PALETTE = ['#FF5A1F', '#FF9F1C', '#FFD166', '#1B1C1E', '#FFF8EC'];
const PS5_PARTICLE_PALETTE = ['#FF5A1F', '#38BDF8', '#FFD166', '#FFFFFF', '#7DD3FC'];

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function getDropTimerColor(ratio: number): string {
  const r = Math.max(0, Math.min(1, ratio));
  if (r >= 0.55) {
    // Green #22C55E -> Amber #EAB308
    const t = (1 - r) / 0.45;
    return `rgb(${lerpChannel(34, 234, t)}, ${lerpChannel(197, 179, t)}, ${lerpChannel(94, 8, t)})`;
  }
  if (r >= 0.22) {
    // Amber #EAB308 -> Signal Orange #FF5A1F
    const t = (0.55 - r) / 0.33;
    return `rgb(${lerpChannel(234, 255, t)}, ${lerpChannel(179, 90, t)}, ${lerpChannel(8, 31, t)})`;
  }
  // Signal Orange #FF5A1F -> Red #EF4444
  const t = (0.22 - r) / 0.22;
  return `rgb(${lerpChannel(255, 239, t)}, ${lerpChannel(90, 68, t)}, ${lerpChannel(31, 68, t)})`;
}

export class CanvasRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private dpr = 1;

  private backCache: HTMLCanvasElement;
  private frontCache: HTMLCanvasElement;

  private readonly sprites: (HTMLImageElement | null)[] = [];
  private readonly spriteLoaded: boolean[] = [];
  private happyFaceImg: HTMLImageElement | null = null;
  private happyFaceLoaded = false;

  private readonly particles: Particle[] = [];
  private readonly starbursts: StarburstEffect[] = [];
  private readonly labels: FloatingLabel[] = [];
  private readonly happyFaceFx = {
    active: false,
    x: 0,
    y: 0,
    age: 0,
    life: 1.05,
    size: 80,
    tilt: 0,
  };
  private lastHappyFaceAt = -10000;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;

    this.backCache = document.createElement('canvas');
    this.frontCache = document.createElement('canvas');

    this.initPools();
    this.preloadSprites();
    this.resize();
  }

  private initPools(): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 4,
        color: '#FF5A1F',
        shape: 0,
        age: 0,
        life: 0.4,
        angle: 0,
        spin: 0,
      });
    }
    for (let i = 0; i < STARBURST_POOL_SIZE; i++) {
      this.starbursts.push({
        active: false,
        x: 0,
        y: 0,
        maxRadius: 60,
        age: 0,
        life: 0.5,
        isGrand: false,
        rotation: 0,
      });
    }
    for (let i = 0; i < LABEL_POOL_SIZE; i++) {
      this.labels.push({
        active: false,
        x: 0,
        y: 0,
        vy: -36,
        text: '',
        isComboPill: false,
        age: 0,
        life: 0.85,
      });
    }
  }

  private preloadSprites(): void {
    for (let i = 0; i < ITEMS_CONFIG.length; i++) {
      const img = new Image();
      this.sprites.push(img);
      this.spriteLoaded.push(false);
      const index = i;
      img.onload = () => {
        this.spriteLoaded[index] = true;
      };
      img.onerror = () => {
        this.spriteLoaded[index] = false;
      };
      img.src = ITEMS_CONFIG[i].sprite;
    }

    const happyImg = new Image();
    this.happyFaceImg = happyImg;
    happyImg.onload = () => {
      this.happyFaceLoaded = true;
    };
    happyImg.onerror = () => {
      this.happyFaceLoaded = false;
    };
    happyImg.src = './assets/faces/face_happy.png';
  }

  public resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;

    this.canvas.width = Math.round(CANVAS_LOGICAL_W * dpr);
    this.canvas.height = Math.round(CANVAS_LOGICAL_H * dpr);

    this.rebuildStaticCaches();
  }

  public clearEffects(): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) this.particles[i].active = false;
    for (let i = 0; i < STARBURST_POOL_SIZE; i++) this.starbursts[i].active = false;
    for (let i = 0; i < LABEL_POOL_SIZE; i++) this.labels[i].active = false;
    this.happyFaceFx.active = false;
  }

  public spawnHappyFace(
    x: number,
    y: number,
    level: number,
    combo: number,
    nowMs: number,
    force = false
  ): void {
    if (!force) {
      if (level < 3 && combo < 2) return;
      if (level < 5 && nowMs - this.lastHappyFaceAt < 2600) return;
    }
    this.lastHappyFaceAt = nowMs;

    const clampedX = Math.max(BOX_METRICS.left + 56, Math.min(BOX_METRICS.right - 56, x));
    const clampedY = Math.max(BOX_METRICS.top + 64, Math.min(BOX_METRICS.bottom - 56, y));

    this.happyFaceFx.active = true;
    this.happyFaceFx.x = clampedX;
    this.happyFaceFx.y = clampedY;
    this.happyFaceFx.age = 0;
    this.happyFaceFx.life = level >= 6 ? 1.75 : level === 5 ? 1.5 : 1.0;
    this.happyFaceFx.size = level >= 5 ? 112 : 78;
    this.happyFaceFx.tilt = (Math.random() - 0.5) * 0.24;
  }

  public spawnMergeFx(
    x: number,
    y: number,
    level: number,
    scoreGain: number,
    combo: number
  ): void {
    const isPs5 = level >= 6;
    const isHeli = level === 5;
    const isGrand = level >= 5 || combo >= 3;
    const count = isPs5 ? 36 : isHeli ? 26 : isGrand ? 16 : 9;
    const speed = isPs5 ? 210 : isHeli ? 175 : isGrand ? 220 : 145;
    const palette = isPs5 ? PS5_PARTICLE_PALETTE : PARTICLE_PALETTE;
    const lifeMin = isPs5 ? 1.25 : isHeli ? 1.0 : 0.36;
    const lifeSpan = isPs5 ? 0.6 : isHeli ? 0.45 : 0.32;

    this.emitParticles(x, y, count, speed, palette, lifeMin, lifeSpan);

    this.emitStarburst(
      x,
      y,
      isPs5 ? 132 : isHeli ? 108 : isGrand ? 96 : 54 + level * 8,
      isPs5 ? 1.15 : isHeli ? 0.92 : isGrand ? 0.68 : 0.44,
      isGrand
    );

    const clampedX = Math.max(BOX_METRICS.left + 48, Math.min(BOX_METRICS.right - 48, x));
    if (scoreGain > 0) {
      this.emitLabel(clampedX, y - 16, `+${scoreGain}`, false, isGrand ? 1.1 : 0.78);
    }
    if (combo >= 2) {
      const pillX = Math.max(BOX_METRICS.left + 64, Math.min(BOX_METRICS.right - 64, x + 28));
      this.emitLabel(pillX, y - 44, `COMBO ×${combo}`, true, isGrand ? 1.3 : 1.05);
    }
  }

  public spawnDoubleHeliSalute(x: number, y: number, scoreGain: number): void {
    this.emitParticles(x, y, 36, 250, PS5_PARTICLE_PALETTE, 1.1, 0.55);
    this.emitStarburst(x, y, 136, 1.05, true);
    const clampedX = Math.max(BOX_METRICS.left + 76, Math.min(BOX_METRICS.right - 76, x));
    this.emitLabel(clampedX, y - 44, `САЛЮТ +${scoreGain}`, true, 1.5);
  }

  public spawnComboPill(x: number, y: number, combo: number): void {
    const clampedX = Math.max(BOX_METRICS.left + 64, Math.min(BOX_METRICS.right - 64, x));
    this.emitLabel(clampedX, y, `COMBO ×${combo}`, true, 1.05);
  }

  private emitParticles(
    x: number,
    y: number,
    count: number,
    maxSpeed: number,
    palette: readonly string[] = PARTICLE_PALETTE,
    lifeMin = 0.36,
    lifeSpan = 0.32
  ): void {
    let spawned = 0;
    for (let i = 0; i < PARTICLE_POOL_SIZE && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      const angle = (Math.PI * 2 * spawned) / count + (Math.random() - 0.5) * 0.45;
      const speed = maxSpeed * (0.45 + Math.random() * 0.65);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 35;
      p.size = 3.5 + Math.random() * 4.5;
      p.color = palette[spawned % palette.length];
      p.shape = (spawned % 3) as 0 | 1 | 2;
      p.age = 0;
      p.life = lifeMin + Math.random() * lifeSpan;
      p.angle = Math.random() * Math.PI * 2;
      p.spin = (Math.random() - 0.5) * 10;
      spawned++;
    }
  }

  private emitStarburst(
    x: number,
    y: number,
    maxRadius: number,
    life: number,
    isGrand: boolean
  ): void {
    for (let i = 0; i < STARBURST_POOL_SIZE; i++) {
      const s = this.starbursts[i];
      if (!s.active) {
        s.active = true;
        s.x = x;
        s.y = y;
        s.maxRadius = maxRadius;
        s.age = 0;
        s.life = life;
        s.isGrand = isGrand;
        s.rotation = Math.random() * 0.6;
        return;
      }
    }
  }

  private emitLabel(
    x: number,
    y: number,
    text: string,
    isComboPill: boolean,
    life: number
  ): void {
    for (let i = 0; i < LABEL_POOL_SIZE; i++) {
      const l = this.labels[i];
      if (!l.active) {
        l.active = true;
        l.x = x;
        l.y = y;
        l.vy = isComboPill ? -28 : -44;
        l.text = text;
        l.isComboPill = isComboPill;
        l.age = 0;
        l.life = life;
        return;
      }
    }
  }

  public updateEffects(dtSec: number): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += dtSec;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      p.vy += 420 * dtSec;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.angle += p.spin * dtSec;
    }

    for (let i = 0; i < STARBURST_POOL_SIZE; i++) {
      const s = this.starbursts[i];
      if (!s.active) continue;
      s.age += dtSec;
      if (s.age >= s.life) {
        s.active = false;
      }
    }

    for (let i = 0; i < LABEL_POOL_SIZE; i++) {
      const l = this.labels[i];
      if (!l.active) continue;
      l.age += dtSec;
      if (l.age >= l.life) {
        l.active = false;
        continue;
      }
      l.y += l.vy * dtSec;
      l.vy *= 0.96;
    }

    if (this.happyFaceFx.active) {
      this.happyFaceFx.age += dtSec;
      this.happyFaceFx.y -= 26 * dtSec;
      if (this.happyFaceFx.age >= this.happyFaceFx.life) {
        this.happyFaceFx.active = false;
      }
    }
  }

  private rebuildStaticCaches(): void {
    const w = Math.round(CANVAS_LOGICAL_W * this.dpr);
    const h = Math.round(CANVAS_LOGICAL_H * this.dpr);

    this.backCache.width = w;
    this.backCache.height = h;
    this.frontCache.width = w;
    this.frontCache.height = h;

    const bctx = this.backCache.getContext('2d');
    const fctx = this.frontCache.getContext('2d');
    if (bctx) {
      bctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.drawBackLayer(bctx);
    }
    if (fctx) {
      fctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.drawFrontLayer(fctx);
    }
  }

  private drawBackLayer(ctx: CanvasRenderingContext2D): void {
    const { left, top, right, bottom, width, height } = BOX_METRICS;
    const backInsetX = 24;
    const backTopY = top - 24;
    const backLeft = left + backInsetX;
    const backRight = right - backInsetX;
    const backBottom = bottom - 10;

    ctx.clearRect(0, 0, CANVAS_LOGICAL_W, CANVAS_LOGICAL_H);

    // 1. Pre-rendered multi-step ambient ground shadow beneath box (zero blur API)
    const shadowLayers = [
      { expandX: 12, offsetY: 11, h: 12, alpha: 0.035 },
      { expandX: 7, offsetY: 8, h: 10, alpha: 0.055 },
      { expandX: 3, offsetY: 5, h: 8, alpha: 0.075 },
      { expandX: 0, offsetY: 2, h: 5, alpha: 0.09 },
    ];
    for (const s of shadowLayers) {
      ctx.fillStyle = `rgba(27, 28, 30, ${s.alpha})`;
      this.roundedRectPath(
        ctx,
        left - s.expandX,
        bottom + s.offsetY - s.h * 0.5,
        width + s.expandX * 2,
        s.h,
        s.h * 0.5
      );
      ctx.fill();
    }

    // 2. Top perspective trapezoid opening (acrylic top back rim)
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(backLeft, backTopY);
    ctx.lineTo(backRight, backTopY);
    ctx.lineTo(right, top);
    ctx.closePath();
    const topGrad = ctx.createLinearGradient(0, backTopY, 0, top);
    topGrad.addColorStop(0, 'rgba(255, 255, 255, 0.58)');
    topGrad.addColorStop(1, 'rgba(218, 214, 204, 0.34)');
    ctx.fillStyle = topGrad;
    ctx.fill();

    // 3. Recessed acrylic chamber interior
    const innerGrad = ctx.createLinearGradient(left, top, right, bottom);
    innerGrad.addColorStop(0, 'rgba(222, 218, 210, 0.52)');
    innerGrad.addColorStop(0.5, 'rgba(235, 232, 224, 0.32)');
    innerGrad.addColorStop(1, 'rgba(214, 210, 202, 0.58)');
    ctx.fillStyle = innerGrad;
    ctx.fillRect(left, top, width, height);

    // Side acrylic inner wall strips (depth illusion)
    const leftWallGrad = ctx.createLinearGradient(left, 0, backLeft, 0);
    leftWallGrad.addColorStop(0, 'rgba(180, 177, 170, 0.35)');
    leftWallGrad.addColorStop(1, 'rgba(255, 255, 255, 0.08)');
    ctx.fillStyle = leftWallGrad;
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(backLeft, backTopY);
    ctx.lineTo(backLeft, backBottom);
    ctx.lineTo(left, bottom);
    ctx.closePath();
    ctx.fill();

    const rightWallGrad = ctx.createLinearGradient(right, 0, backRight, 0);
    rightWallGrad.addColorStop(0, 'rgba(170, 167, 160, 0.38)');
    rightWallGrad.addColorStop(1, 'rgba(255, 255, 255, 0.08)');
    ctx.fillStyle = rightWallGrad;
    ctx.beginPath();
    ctx.moveTo(right, top);
    ctx.lineTo(backRight, backTopY);
    ctx.lineTo(backRight, backBottom);
    ctx.lineTo(right, bottom);
    ctx.closePath();
    ctx.fill();

    // Floor inner plane
    ctx.fillStyle = 'rgba(202, 198, 190, 0.42)';
    ctx.beginPath();
    ctx.moveTo(left, bottom);
    ctx.lineTo(backLeft, backBottom);
    ctx.lineTo(backRight, backBottom);
    ctx.lineTo(right, bottom);
    ctx.closePath();
    ctx.fill();

    // 4. Inner back-face structural lines
    ctx.strokeStyle = 'rgba(110, 108, 102, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    // Top trapezoid edges
    ctx.moveTo(left, top);
    ctx.lineTo(backLeft, backTopY);
    ctx.lineTo(backRight, backTopY);
    ctx.lineTo(right, top);
    // Back vertical corners
    ctx.moveTo(backLeft, backTopY);
    ctx.lineTo(backLeft, backBottom);
    ctx.moveTo(backRight, backTopY);
    ctx.lineTo(backRight, backBottom);
    // Back floor edge
    ctx.moveTo(backLeft, backBottom);
    ctx.lineTo(backRight, backBottom);
    ctx.stroke();

    // 5. Crisp #6E6C66 corner ┌ ┐ └ ┘ registration marks
    ctx.strokeStyle = '#6E6C66';
    ctx.lineWidth = 1.25;
    // Back top-left & top-right
    this.drawRegMark(ctx, backLeft + 6, backTopY + 6, 1, 1, 6);
    this.drawRegMark(ctx, backRight - 6, backTopY + 6, -1, 1, 6);
    // Front inner corners
    this.drawRegMark(ctx, left + 9, top + 9, 1, 1, 7);
    this.drawRegMark(ctx, right - 9, top + 9, -1, 1, 7);
    this.drawRegMark(ctx, left + 9, bottom - 9, 1, -1, 7);
    this.drawRegMark(ctx, right - 9, bottom - 9, -1, -1, 7);
  }

  private drawFrontLayer(ctx: CanvasRenderingContext2D): void {
    const { left, top, right, bottom, width, height } = BOX_METRICS;
    const wallT = 6;
    const slabH = 8;

    ctx.clearRect(0, 0, CANVAS_LOGICAL_W, CANVAS_LOGICAL_H);

    // 1. Diagonal clear acrylic specular highlights clipped to front glass pane
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, width, height);
    ctx.clip();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.moveTo(left - 20, top + 95);
    ctx.lineTo(left + 125, top - 10);
    ctx.lineTo(left + 165, top - 10);
    ctx.lineTo(left - 20, top + 135);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.beginPath();
    ctx.moveTo(right - 130, bottom + 10);
    ctx.lineTo(right + 15, bottom - 140);
    ctx.lineTo(right + 15, bottom - 108);
    ctx.lineTo(right - 98, bottom + 10);
    ctx.closePath();
    ctx.fill();

    // Subtle vertical edge reflections along left & right glass edges
    const leftEdgeGrad = ctx.createLinearGradient(left, 0, left + 14, 0);
    leftEdgeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    leftEdgeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = leftEdgeGrad;
    ctx.fillRect(left, top, 14, height);

    const rightEdgeGrad = ctx.createLinearGradient(right - 14, 0, right, 0);
    rightEdgeGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    rightEdgeGrad.addColorStop(1, 'rgba(255, 255, 255, 0.34)');
    ctx.fillStyle = rightEdgeGrad;
    ctx.fillRect(right - 14, top, 14, height);
    ctx.restore();

    // 2. Thick acrylic left & right outer wall bevels
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(left - wallT, top, wallT, height + slabH);
    ctx.fillRect(right, top, wallT, height + slabH);

    // 3. Thick bottom acrylic slab
    const slabGrad = ctx.createLinearGradient(0, bottom, 0, bottom + slabH);
    slabGrad.addColorStop(0, 'rgba(255, 255, 255, 0.62)');
    slabGrad.addColorStop(0.55, 'rgba(210, 206, 198, 0.62)');
    slabGrad.addColorStop(1, 'rgba(175, 171, 163, 0.55)');
    ctx.fillStyle = slabGrad;
    ctx.fillRect(left - wallT, bottom, width + wallT * 2, slabH);

    // 4. Crisp beveled outer rim strokes
    ctx.strokeStyle = 'rgba(110, 108, 102, 0.52)';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(left - wallT + 0.5, top + 0.5, width + wallT * 2 - 1, height + slabH - 1);

    // Inner glass chamber hairline
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1;
    ctx.strokeRect(left + 0.5, top + 0.5, width - 1, height - 1);

    // Top front lip specular highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left - wallT + 1, top + 1);
    ctx.lineTo(right + wallT - 1, top + 1);
    ctx.stroke();
  }

  private drawRegMark(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    dx: number,
    dy: number,
    len: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x, y + dy * len);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * len, y);
    ctx.stroke();
  }

  private roundedRectPath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  public render(state: RenderState): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, CANVAS_LOGICAL_W, CANVAS_LOGICAL_H);

    const boxCenterX = CANVAS_LOGICAL_W * 0.5;
    const boxCenterY = BOX_METRICS.top + BOX_METRICS.height * 0.5;
    const visualTiltRad = state.tiltNorm * ((6.2 * Math.PI) / 180);

    ctx.save();
    ctx.translate(state.shakeOffsetX, state.shakeOffsetY);
    if (visualTiltRad !== 0) {
      ctx.translate(boxCenterX, boxCenterY);
      ctx.rotate(visualTiltRad);
      ctx.translate(-boxCenterX, -boxCenterY);
    }

    // 1. Back cached canvas
    ctx.drawImage(this.backCache, 0, 0, CANVAS_LOGICAL_W, CANVAS_LOGICAL_H);

    // 2. Danger dashed line at DANGER_LINE_Y
    this.drawDangerLine(ctx, state.dangerProgress, state.nowMs);

    // 3. Vertical/tilted dashed aim guide raycasted from held item
    if (state.showHeld) {
      this.drawAimGuide(ctx, state.aimX, state.aimRayBottomY, state.tiltNorm);
    }

    // 4. Soft contact shadow ovals under items
    this.drawContactShadows(ctx, state.bodies);

    // 5. Starbursts behind/around items (drawn before top foreground pops)
    this.drawStarbursts(ctx);

    // 6. Physics bodies (skip spotlight body when epic reveal is active so it renders above vignette)
    const spotlightIdx = state.epicReveal.active ? state.epicReveal.bodyIndex : -1;
    for (let i = 0; i < state.bodies.length; i++) {
      if (i === spotlightIdx) continue;
      const b = state.bodies[i];
      this.drawItem(ctx, b.level, b.x, b.y, b.angle, b.scale);
      if (b.isOverflowing && state.dangerProgress > 0.01) {
        this.drawOverflowRing(ctx, b.level, b.x, b.y, b.scale, state.dangerProgress, state.nowMs);
      }
    }

    // 6b. Epic Spotlight Vignette, Sunburst Rays & Spotlighted Trophy Body
    if (state.epicReveal.active) {
      this.drawEpicRevealBackdrop(ctx, state.epicReveal);
      if (spotlightIdx >= 0 && spotlightIdx < state.bodies.length) {
        const sb = state.bodies[spotlightIdx];
        this.drawItem(ctx, sb.level, sb.x, sb.y, sb.angle, sb.scale);
      }
    }

    // 6c. Active Magnet Beam connecting paired items
    if (state.magnetBeam.active) {
      this.drawMagnetBeam(ctx, state.magnetBeam, state.nowMs);
    }

    // 7. Held / aiming item at (aimX, SPAWN_Y) + 3.0s Green->Red drop countdown ring
    if (state.showHeld) {
      this.drawItem(ctx, state.heldLevel, state.aimX, BOX_METRICS.spawnY, 0, state.heldScale);
      if (!state.epicReveal.active) {
        this.drawHeldDropTimerRing(
          ctx,
          state.aimX,
          BOX_METRICS.spawnY,
          state.heldLevel,
          state.dropTimerRatio,
          state.nowMs
        );
      }
    }

    // 8. Pooled particles, optional ghost happy face reaction, & floating COMBO / +score labels
    this.drawParticles(ctx);
    this.drawHappyFace(ctx);
    this.drawLabels(ctx);

    // 9. Front cached acrylic glass overlay
    ctx.drawImage(this.frontCache, 0, 0, CANVAS_LOGICAL_W, CANVAS_LOGICAL_H);

    // 9a. Active Tilt orange edge accent along basket side rails
    if (state.tiltBoostActive) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 90, 31, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(BOX_METRICS.left + 1, BOX_METRICS.top + 4);
      ctx.lineTo(BOX_METRICS.left + 1, BOX_METRICS.bottom - 4);
      ctx.moveTo(BOX_METRICS.right - 1, BOX_METRICS.top + 4);
      ctx.lineTo(BOX_METRICS.right - 1, BOX_METRICS.bottom - 4);
      ctx.stroke();
      ctx.restore();
    }

    // 9b. Pulsing acrylic chamber danger frame & topmost unobstructed danger countdown pill
    if (state.dangerProgress > 0.01) {
      const pulse = 0.5 + 0.5 * Math.sin(state.nowMs * 0.018);
      const frameAlpha = 0.35 + 0.55 * state.dangerProgress * pulse;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 90, 31, ${frameAlpha.toFixed(3)})`;
      ctx.lineWidth = 2 + state.dangerProgress * 2;
      ctx.strokeRect(
        BOX_METRICS.left + 1,
        BOX_METRICS.top + 1,
        BOX_METRICS.width - 2,
        BOX_METRICS.height - 2
      );
      ctx.restore();

      this.drawDangerPill(ctx, state.dangerProgress, state.dangerSecondsLeft, state.nowMs);
    }

    // 9c. Epic Milestone Title Plaque on top of front glass
    if (state.epicReveal.active) {
      this.drawEpicRevealBanner(ctx, state.epicReveal);
    }

    ctx.restore();

    // 10. Active-Only Dieter Rams Tilt Instrument Pill below bottom slab
    if (state.tiltBoostActive || Math.abs(state.tiltNorm) >= 0.02) {
      ctx.save();
      ctx.translate(state.shakeOffsetX, state.shakeOffsetY);
      this.drawInclinometer(
        ctx,
        state.tiltNorm,
        state.tiltBoostSecondsLeft,
        state.tiltBoostProgress
      );
      ctx.restore();
    }
  }

  private drawDangerLine(
    ctx: CanvasRenderingContext2D,
    dangerProgress: number,
    nowMs: number
  ): void {
    const y = BOX_METRICS.dangerLineY;
    const isDanger = dangerProgress > 0.01;
    const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.016);

    ctx.save();

    if (isDanger) {
      // Top hazard zone wash + 45-degree diagonal hazard stripes
      const hazardH = y - BOX_METRICS.top;
      ctx.save();
      ctx.beginPath();
      ctx.rect(BOX_METRICS.left, BOX_METRICS.top, BOX_METRICS.width, hazardH);
      ctx.clip();

      const washAlpha = 0.07 + 0.16 * dangerProgress * (0.4 + 0.6 * pulse);
      ctx.fillStyle = `rgba(255, 90, 31, ${washAlpha.toFixed(3)})`;
      ctx.fillRect(BOX_METRICS.left, BOX_METRICS.top, BOX_METRICS.width, hazardH);

      ctx.strokeStyle = `rgba(255, 90, 31, ${(0.14 * dangerProgress + 0.05).toFixed(3)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let sx = BOX_METRICS.left - hazardH; sx <= BOX_METRICS.right + hazardH; sx += 16) {
        ctx.moveTo(sx, BOX_METRICS.top);
        ctx.lineTo(sx + hazardH, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Dashed overflow limit line
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = isDanger ? 2.4 : 1.15;

    if (isDanger) {
      ctx.strokeStyle = `rgba(255, 90, 31, ${(0.72 + 0.28 * pulse).toFixed(3)})`;
    } else {
      ctx.strokeStyle = 'rgba(110, 108, 102, 0.55)';
    }

    ctx.beginPath();
    ctx.moveTo(BOX_METRICS.left + 4, y);
    ctx.lineTo(BOX_METRICS.right - 4, y);
    ctx.stroke();
    ctx.setLineDash([]);

    if (!isDanger) {
      ctx.fillStyle = 'rgba(110, 108, 102, 0.55)';
      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('МАКС', BOX_METRICS.right - 8, y - 3);
    }
    ctx.restore();
  }

  private drawDangerPill(
    ctx: CanvasRenderingContext2D,
    dangerProgress: number,
    secondsLeft: number,
    nowMs: number
  ): void {
    const y = BOX_METRICS.dangerLineY;
    const cx = CANVAS_LOGICAL_W * 0.5;
    const pillW = 196;
    const pillH = 28;
    const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.016);
    const urgencyScale = secondsLeft < 1.2 ? 1 + 0.04 * pulse : 1;

    ctx.save();
    ctx.translate(cx, y);
    ctx.scale(urgencyScale, urgencyScale);

    this.roundedRectPath(ctx, -pillW * 0.5, -pillH * 0.5, pillW, pillH, 14);
    ctx.fillStyle = '#1B1C1E';
    ctx.fill();
    ctx.strokeStyle = '#FF5A1F';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Clip draining progress bar inside bottom of pill
    ctx.save();
    this.roundedRectPath(ctx, -pillW * 0.5 + 1, -pillH * 0.5 + 1, pillW - 2, pillH - 2, 13);
    ctx.clip();
    const remainRatio = Math.max(0, Math.min(1, 1 - dangerProgress));
    const barPad = 14;
    const barW = (pillW - barPad * 2) * remainRatio;
    ctx.fillStyle = '#FF5A1F';
    ctx.fillRect(-pillW * 0.5 + barPad, pillH * 0.5 - 4, barW, 3);
    ctx.restore();

    // Pulsing status dot
    ctx.fillStyle = `rgba(255, 90, 31, ${(0.55 + 0.45 * pulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(-pillW * 0.5 + 16, -1, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Bold monospace countdown label
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`ПЕРЕПОЛНЕНИЕ · ${Math.max(0, secondsLeft).toFixed(1)}с`, 6, -1);

    ctx.restore();
  }

  private drawOverflowRing(
    ctx: CanvasRenderingContext2D,
    level: number,
    x: number,
    y: number,
    scale: number,
    dangerProgress: number,
    nowMs: number
  ): void {
    const cfg = ITEMS_CONFIG[level];
    if (!cfg) return;
    const pulse = 0.55 + 0.45 * Math.sin(nowMs * 0.02);
    const radius = Math.max(cfg.drawW, cfg.drawH) * 0.52 * scale + 5;

    ctx.save();
    ctx.strokeStyle = `rgba(255, 90, 31, ${(0.45 + 0.55 * dangerProgress * pulse).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawEpicRevealBackdrop(
    ctx: CanvasRenderingContext2D,
    reveal: EpicRevealRenderState
  ): void {
    const t = Math.max(0, Math.min(1, reveal.progress));
    const isPs5 = reveal.level >= 6;
    const peakVignette = isPs5 ? 0.54 : 0.42;

    let env = 1;
    if (t < 0.14) {
      env = t / 0.14;
    } else if (t > 0.68) {
      env = Math.max(0, 1 - (t - 0.68) / 0.32);
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(BOX_METRICS.left, BOX_METRICS.top, BOX_METRICS.width, BOX_METRICS.height);
    ctx.clip();

    // 1. Box-clipped dramatic dark vignette
    ctx.fillStyle = `rgba(27, 28, 30, ${(peakVignette * env).toFixed(3)})`;
    ctx.fillRect(BOX_METRICS.left, BOX_METRICS.top, BOX_METRICS.width, BOX_METRICS.height);

    // 2. Rotating sunburst rays + concentric technical reticle centered on trophy
    ctx.save();
    ctx.translate(reveal.x, reveal.y);
    ctx.globalAlpha = env;

    const rayCount = isPs5 ? 16 : 12;
    const maxRayLen = isPs5 ? 255 : 210;
    const rot = t * (isPs5 ? 1.15 : 0.85);
    const raySpread = isPs5 ? 0.085 : 0.095;

    ctx.save();
    ctx.rotate(rot);
    for (let i = 0; i < rayCount; i++) {
      const a = (i * Math.PI * 2) / rayCount;
      let color = i % 2 === 0 ? 'rgba(255, 90, 31, 0.30)' : 'rgba(255, 209, 102, 0.22)';
      if (isPs5) {
        if (i % 3 === 0) color = 'rgba(56, 189, 248, 0.30)';
        else if (i % 3 === 1) color = 'rgba(255, 90, 31, 0.28)';
        else color = 'rgba(255, 209, 102, 0.22)';
      }
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - raySpread) * maxRayLen, Math.sin(a - raySpread) * maxRayLen);
      ctx.lineTo(Math.cos(a + raySpread) * maxRayLen, Math.sin(a + raySpread) * maxRayLen);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 3. Staggered expanding crisp geometric rings
    const ringColors = isPs5
      ? ['#38BDF8', '#FF5A1F', '#FFD166', '#FFFFFF']
      : ['#FF5A1F', '#FFD166', '#FFFFFF'];
    const baseExpand = isPs5 ? 185 : 152;
    for (let r = 0; r < ringColors.length; r++) {
      const localT = Math.max(0, Math.min(1, (t - r * 0.1) / 0.78));
      if (localT <= 0) continue;
      const easeOut = 1 - Math.pow(1 - localT, 3);
      const radius = 28 + easeOut * baseExpand;
      const ringAlpha = (1 - localT) * 0.85;
      ctx.strokeStyle = ringColors[r];
      ctx.globalAlpha = env * ringAlpha;
      ctx.lineWidth = r === 0 ? 2.6 : 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Precision reticle crosshair / double diamond + trophy halo
    ctx.globalAlpha = env * 0.85;
    const haloRadius = isPs5 ? 88 : 78;
    ctx.strokeStyle = isPs5 ? '#38BDF8' : '#FF5A1F';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, haloRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.25;
    if (isPs5) {
      // Rotating double diamond geometric reticle
      for (let d = 0; d < 2; d++) {
        ctx.save();
        ctx.rotate(rot * (d === 0 ? 1.4 : -1.1) + (d * Math.PI) / 4);
        const side = haloRadius * (d === 0 ? 1.38 : 1.18);
        ctx.strokeRect(-side * 0.5, -side * 0.5, side, side);
        ctx.restore();
      }
    } else {
      // Precision reticle ticks around Heli
      ctx.save();
      ctx.rotate(-rot * 0.9);
      const rIn = haloRadius + 6;
      const rOut = haloRadius + 16;
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
        ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }

  private drawEpicRevealBanner(
    ctx: CanvasRenderingContext2D,
    reveal: EpicRevealRenderState
  ): void {
    const t = Math.max(0, Math.min(1, reveal.progress));
    const isPs5 = reveal.level >= 6;

    let alpha = 1;
    let scale = 1;
    if (t < 0.14) {
      const p = t / 0.14;
      alpha = p;
      scale = 0.88 + 0.12 * (1 - (1 - p) * (1 - p));
    } else if (t > 0.75) {
      alpha = Math.max(0, 1 - (t - 0.75) / 0.25);
    }
    if (alpha <= 0.01) return;

    const cx = CANVAS_LOGICAL_W * 0.5;
    const cy = BOX_METRICS.top + 48;
    const w = isPs5 ? 256 : 236;
    const h = 54;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    this.roundedRectPath(ctx, -w * 0.5, -h * 0.5, w, h, 14);
    ctx.fillStyle = '#1B1C1E';
    ctx.fill();
    ctx.strokeStyle = isPs5 ? '#38BDF8' : '#FF5A1F';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (isPs5) {
      this.roundedRectPath(ctx, -w * 0.5 + 3, -h * 0.5 + 3, w - 6, h - 6, 11);
      ctx.strokeStyle = 'rgba(255, 90, 31, 0.72)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Main milestone headline
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isPs5 ? '07 · PLAYSTATION 5' : '06 · ВЕРТОЛЁТ', 0, -10);

    // Vivid sub-pill
    const subW = isPs5 ? 164 : 154;
    const subH = 19;
    this.roundedRectPath(ctx, -subW * 0.5, 3, subW, subH, 9.5);
    ctx.fillStyle = '#FF5A1F';
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.fillText(isPs5 ? 'МЕГА-ПРИЗ ОТКРЫТ!' : 'ТЫ В РОЗЫГРЫШЕ!', 0, 13);

    ctx.restore();
  }

  private drawHappyFace(ctx: CanvasRenderingContext2D): void {
    const fx = this.happyFaceFx;
    if (!fx.active || !this.happyFaceLoaded || !this.happyFaceImg || this.happyFaceImg.naturalWidth <= 0) {
      return;
    }

    const t = Math.min(1, fx.age / fx.life);
    let alpha = 0.72;
    if (t < 0.14) {
      alpha = 0.72 * (t / 0.14);
    } else if (t > 0.32) {
      const fadeT = (t - 0.32) / 0.68;
      alpha = 0.72 * (1 - fadeT) * (1 - fadeT * 0.35);
    }
    if (alpha <= 0.01) return;

    let popScale = 1;
    if (t < 0.2) {
      const p = t / 0.2;
      popScale = p < 0.65 ? 0.55 + (p / 0.65) * 0.49 : 1.04 - ((p - 0.65) / 0.35) * 0.04;
    }

    const drawSize = fx.size * popScale;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(fx.x, fx.y);
    ctx.rotate(fx.tilt);
    ctx.drawImage(this.happyFaceImg, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
    ctx.restore();
  }

  private drawAimGuide(
    ctx: CanvasRenderingContext2D,
    aimX: number,
    rayBottomY: number,
    tiltNorm: number
  ): void {
    const startY = BOX_METRICS.spawnY + 18;
    const dy = Math.max(20, rayBottomY - startY);
    const gravSlope = Math.tan(tiltNorm * ((28 * Math.PI) / 180));
    const minWallX = BOX_METRICS.left + 8;
    const maxWallX = BOX_METRICS.right - 8;

    let endX = aimX + dy * gravSlope;
    let endY = rayBottomY;
    if (endX < minWallX && gravSlope < -0.001) {
      const ratio = (minWallX - aimX) / (endX - aimX);
      endX = minWallX;
      endY = startY + dy * Math.max(0.15, ratio);
    } else if (endX > maxWallX && gravSlope > 0.001) {
      const ratio = (maxWallX - aimX) / (endX - aimX);
      endX = maxWallX;
      endY = startY + dy * Math.max(0.15, ratio);
    }

    ctx.save();
    ctx.strokeStyle = 'rgba(110, 108, 102, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(aimX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small target crosshair dot at impact point
    ctx.fillStyle = 'rgba(255, 90, 31, 0.7)';
    ctx.beginPath();
    ctx.arc(endX, endY, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawHeldDropTimerRing(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    heldLevel: number,
    ratio: number,
    nowMs: number
  ): void {
    const cfg = ITEMS_CONFIG[heldLevel];
    if (!cfg) return;
    const clampedRatio = Math.max(0, Math.min(1, ratio));
    const baseR = Math.min(33, Math.max(24, Math.min(cfg.drawW, cfg.drawH) * 0.41));
    const pulse = clampedRatio < 0.34 ? 1 + 0.06 * Math.sin(nowMs * 0.028) : 1;
    const radius = baseR * pulse;
    const color = getDropTimerColor(clampedRatio);

    ctx.save();

    // 1. Soft translucent dark track ring
    ctx.strokeStyle = 'rgba(27, 28, 30, 0.42)';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();

    // 2. Crisp white outer hairline ring
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, y, radius + 3.2, 0, Math.PI * 2);
    ctx.stroke();

    // 3. Active countdown arc winding clockwise from top
    if (clampedRatio > 0.008) {
      const startAngle = -Math.PI * 0.5;
      const endAngle = startAngle + Math.PI * 2 * clampedRatio;

      ctx.strokeStyle = color;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y, radius, startAngle, endAngle);
      ctx.stroke();

      // 4. Crisp leading tip dot
      const tipX = x + Math.cos(endAngle) * radius;
      const tipY = y + Math.sin(endAngle) * radius;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(tipX, tipY, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawMagnetBeam(
    ctx: CanvasRenderingContext2D,
    beam: MagnetBeamRenderState,
    nowMs: number
  ): void {
    const midX = (beam.ax + beam.bx) * 0.5;
    const midY = (beam.ay + beam.by) * 0.5;
    const lockR = 28 + 4 * Math.sin(nowMs * 0.02);

    ctx.save();

    // 1. Wide translucent outer cyan beam
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.26)';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(beam.ax, beam.ay);
    ctx.lineTo(beam.bx, beam.by);
    ctx.stroke();

    // 2. Crisp animated dashed core converging toward midpoint
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -(nowMs * 0.08);
    ctx.beginPath();
    ctx.moveTo(beam.ax, beam.ay);
    ctx.lineTo(midX, midY);
    ctx.moveTo(beam.bx, beam.by);
    ctx.lineTo(midX, midY);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. Target lock rings around A and B
    const targets: [number, number][] = [
      [beam.ax, beam.ay],
      [beam.bx, beam.by],
    ];
    for (let i = 0; i < targets.length; i++) {
      const [tx, ty] = targets[i];
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(tx, ty, lockR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FF5A1F';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = nowMs * 0.04;
      ctx.beginPath();
      ctx.arc(tx, ty, lockR - 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 4. Midpoint signal-orange spark dot
    ctx.fillStyle = '#FF5A1F';
    ctx.beginPath();
    ctx.arc(midX, midY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(midX, midY, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawInclinometer(
    ctx: CanvasRenderingContext2D,
    tiltNorm: number,
    secondsLeft: number,
    progress: number
  ): void {
    const cx = CANVAS_LOGICAL_W * 0.5;
    const y = BOX_METRICS.bottom + 18;
    const pillW = 224;
    const pillH = 22;

    ctx.save();
    ctx.translate(cx, y);

    this.roundedRectPath(ctx, -pillW * 0.5, -pillH * 0.5, pillW, pillH, 11);
    ctx.fillStyle = '#1B1C1E';
    ctx.fill();
    ctx.strokeStyle = '#FF5A1F';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Clipped draining orange progress bar at bottom of pill
    ctx.save();
    this.roundedRectPath(ctx, -pillW * 0.5 + 1, -pillH * 0.5 + 1, pillW - 2, pillH - 2, 10);
    ctx.clip();
    const remainRatio = Math.max(0, Math.min(1, progress));
    const barPad = 12;
    const barW = (pillW - barPad * 2) * remainRatio;
    ctx.fillStyle = '#FF5A1F';
    ctx.fillRect(-pillW * 0.5 + barPad, pillH * 0.5 - 3, barW, 2.5);
    ctx.restore();

    // Left mini track with zero tick and moving orange bubble
    const trackCenterX = -pillW * 0.5 + 48;
    const trackHalf = 30;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(trackCenterX - trackHalf, -1);
    ctx.lineTo(trackCenterX + trackHalf, -1);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(trackCenterX, -4.5);
    ctx.lineTo(trackCenterX, 2.5);
    ctx.stroke();

    const clampedTilt = Math.max(-1, Math.min(1, tiltNorm));
    const bubbleX = trackCenterX + clampedTilt * (trackHalf - 6);
    this.roundedRectPath(ctx, bubbleX - 5, -3.5, 10, 5, 2.5);
    ctx.fillStyle = '#FF5A1F';
    ctx.fill();

    // Right monospace timer text
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`КРЕН · ${Math.max(0, secondsLeft).toFixed(1)}с`, 38, -1);

    ctx.restore();
  }

  private drawContactShadows(
    ctx: CanvasRenderingContext2D,
    bodies: readonly RenderBody[]
  ): void {
    ctx.fillStyle = 'rgba(27, 28, 30, 0.10)';
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      const cfg = ITEMS_CONFIG[b.level];
      const rx = cfg.drawW * 0.34 * b.scale;
      const ry = Math.max(4, cfg.drawH * 0.09 * b.scale);
      const sy = Math.min(BOX_METRICS.bottom - 2, b.y + cfg.drawH * 0.44 * b.scale);
      ctx.beginPath();
      ctx.ellipse(b.x, sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawItem(
    ctx: CanvasRenderingContext2D,
    level: number,
    x: number,
    y: number,
    angle: number,
    scale: number
  ): void {
    const cfg = ITEMS_CONFIG[level];
    if (!cfg) return;

    const w = cfg.drawW * scale;
    const h = cfg.drawH * scale;
    const img = this.sprites[level];

    ctx.save();
    ctx.translate(x, y);
    if (angle !== 0) {
      ctx.rotate(angle);
    }

    if (img && this.spriteLoaded[level] && img.naturalWidth > 0) {
      ctx.drawImage(img, -w * 0.5, -h * 0.5, w, h);
    } else {
      // Clean geometric fallback while sprite is loading
      ctx.fillStyle = FALLBACK_COLORS[level] ?? '#8B8982';
      if (cfg.collider.type === 'circle') {
        const r = cfg.collider.r * scale;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(27, 28, 30, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        const rw = cfg.collider.w * scale;
        const rh = cfg.collider.h * scale;
        this.roundedRectPath(ctx, -rw * 0.5, -rh * 0.5, rw, rh, cfg.collider.chamfer * 0.65 * scale);
        ctx.fill();
        ctx.strokeStyle = 'rgba(27, 28, 30, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cfg.code, 0, 0);
    }
    ctx.restore();
  }

  private drawStarbursts(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < STARBURST_POOL_SIZE; i++) {
      const s = this.starbursts[i];
      if (!s.active) continue;

      const t = s.age / s.life;
      const easeOut = 1 - (1 - t) * (1 - t);
      const alpha = t < 0.2 ? t / 0.2 : Math.max(0, 1 - (t - 0.2) / 0.8);
      const rOuter = s.maxRadius * (0.45 + 0.65 * easeOut);
      const rInner = rOuter * 0.44;
      const spikes = s.isGrand ? 11 : 8;

      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.globalAlpha = alpha;

      // Concentric Teenage-Engineering rings
      ctx.strokeStyle = '#FF5A1F';
      ctx.lineWidth = s.isGrand ? 1.6 : 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, rOuter * 0.86, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 159, 28, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, rOuter * 1.08, 0, Math.PI * 2);
      ctx.stroke();

      // Jagged orange/amber starburst polygon
      ctx.rotate(s.rotation + t * 0.15);
      ctx.beginPath();
      for (let k = 0; k < spikes * 2; k++) {
        const a = (k * Math.PI) / spikes;
        const rad = k % 2 === 0 ? rOuter : rInner;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      const grad = ctx.createRadialGradient(0, 0, rInner * 0.15, 0, 0, rOuter);
      grad.addColorStop(0, '#FFF6DA');
      grad.addColorStop(0.55, '#FF9F1C');
      grad.addColorStop(1, '#FF5A1F');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const t = p.age / p.life;
      const alpha = Math.max(0, 1 - t);
      const sz = p.size * (1 - t * 0.4);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;

      if (p.shape === 0) {
        ctx.beginPath();
        ctx.arc(0, 0, sz * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 1) {
        ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
      } else {
        ctx.fillRect(-sz, -1.2, sz * 2, 2.4);
      }
      ctx.restore();
    }
  }

  private drawLabels(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < LABEL_POOL_SIZE; i++) {
      const l = this.labels[i];
      if (!l.active) continue;
      const t = l.age / l.life;
      const alpha = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / 0.85);
      const scale = t < 0.14 ? 0.8 + (t / 0.14) * 0.25 : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(l.x, l.y);
      ctx.scale(scale, scale);

      if (l.isComboPill) {
        ctx.font = '700 13px "JetBrains Mono", monospace';
        const tw = ctx.measureText(l.text).width;
        const pw = tw + 22;
        const ph = 26;
        this.roundedRectPath(ctx, -pw * 0.5, -ph * 0.5, pw, ph, 13);
        ctx.fillStyle = '#FF5A1F';
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(l.text, 0, 0.5);
      } else {
        ctx.font = '700 15px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#1B1C1E';
        ctx.fillText(l.text, 0, 0);
      }
      ctx.restore();
    }
  }
}
