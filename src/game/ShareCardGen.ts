import { ITEMS_CONFIG } from '../config/items';

export interface ShareCardParams {
  score: number;
  bestScore: number;
  maxLevelReached: number;
  unlockedLevels?: number[];
  hasWonHeli?: boolean;
  hasWonPs5?: boolean;
}

const CARD_W = 1080;
const CARD_H = 1920;

function formatNumber(n: number): string {
  return Math.max(0, Math.floor(n))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function generateShareCard(params: ShareCardParams): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const maxLevel = Math.min(ITEMS_CONFIG.length - 1, Math.max(0, params.maxLevelReached));
  const unlockedSet = new Set<number>(params.unlockedLevels ?? [0]);
  for (let i = 0; i <= maxLevel; i++) unlockedSet.add(i);
  const wonPs5 = Boolean(params.hasWonPs5 || maxLevel >= 6 || unlockedSet.has(6));
  const wonHeli = Boolean(params.hasWonHeli || maxLevel >= 5 || unlockedSet.has(5) || wonPs5);
  const wonAny = wonPs5 || wonHeli;
  const heroIndex = wonPs5 ? 6 : wonHeli ? 5 : maxLevel;

  // Preload all sprites in parallel
  const sprites = await Promise.all(ITEMS_CONFIG.map((item) => loadImage(item.sprite)));

  // 1. Dieter Rams warm paper background
  ctx.fillStyle = '#EDEAE2';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // 2. Subtle millimeter ruler ticks along left & right edges
  ctx.strokeStyle = 'rgba(27, 28, 30, 0.16)';
  ctx.lineWidth = 2;
  for (let y = 110; y <= CARD_H - 110; y += 16) {
    const isMajor = (y - 110) % 80 === 0;
    const len = isMajor ? 28 : 14;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(len, y);
    ctx.moveTo(CARD_W, y);
    ctx.lineTo(CARD_W - len, y);
    ctx.stroke();
  }

  // 3. Header
  const padX = 96;
  const contentW = CARD_W - padX * 2;

  ctx.fillStyle = '#6E6C66';
  ctx.font = '600 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('НОСОК → ВЕРТОЛЁТ → PS5', padX, 130);

  ctx.textAlign = 'right';
  ctx.fillText('MAX MINI APP', CARD_W - padX, 130);

  ctx.strokeStyle = 'rgba(27, 28, 30, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, 174);
  ctx.lineTo(CARD_W - padX, 174);
  ctx.stroke();

  ctx.fillStyle = '#1B1C1E';
  ctx.font = '800 62px "Golos Text", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ОПЯТЬ НОСКИ', CARD_W / 2, 248);

  // 4. Score & Best Score readout panel
  const scoreBoxY = 324;
  const scoreBoxH = 228;
  drawRoundedRect(ctx, padX, scoreBoxY, contentW, scoreBoxH, 28);
  ctx.fillStyle = '#F7F5EF';
  ctx.fill();
  ctx.strokeStyle = 'rgba(27, 28, 30, 0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Divider inside score box
  ctx.beginPath();
  ctx.moveTo(CARD_W / 2, scoreBoxY + 34);
  ctx.lineTo(CARD_W / 2, scoreBoxY + scoreBoxH - 34);
  ctx.stroke();

  // Left: Score
  ctx.fillStyle = '#6E6C66';
  ctx.font = '600 26px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('СЧЁТ', padX + contentW * 0.25, scoreBoxY + 66);

  ctx.fillStyle = '#1B1C1E';
  ctx.font = '700 76px "JetBrains Mono", monospace';
  ctx.fillText(formatNumber(params.score), padX + contentW * 0.25, scoreBoxY + 148);

  // Right: Best Score
  ctx.fillStyle = '#6E6C66';
  ctx.font = '600 26px "JetBrains Mono", monospace';
  ctx.fillText('РЕКОРД', padX + contentW * 0.75, scoreBoxY + 66);

  ctx.fillStyle = '#FF5A1F';
  ctx.font = '700 76px "JetBrains Mono", monospace';
  ctx.fillText(formatNumber(Math.max(params.score, params.bestScore)), padX + contentW * 0.75, scoreBoxY + 148);

  // 5. Hero Showcase Card
  const heroY = 604;
  const heroH = 820;
  const heroItem = ITEMS_CONFIG[heroIndex];
  const heroSprite = sprites[heroIndex];

  drawRoundedRect(ctx, padX, heroY, contentW, heroH, 36);
  ctx.fillStyle = wonAny ? '#1B1C1E' : '#F7F5EF';
  ctx.fill();
  ctx.strokeStyle = wonAny ? '#FF5A1F' : 'rgba(27, 28, 30, 0.16)';
  ctx.lineWidth = wonAny ? 5 : 2;
  ctx.stroke();

  // Corner registration marks inside hero card
  const m = 34;
  const arm = 22;
  ctx.strokeStyle = wonAny ? 'rgba(255, 255, 255, 0.28)' : 'rgba(110, 108, 102, 0.5)';
  ctx.lineWidth = 3;
  const corners = [
    [padX + m, heroY + m, 1, 1],
    [padX + contentW - m, heroY + m, -1, 1],
    [padX + m, heroY + heroH - m, 1, -1],
    [padX + contentW - m, heroY + heroH - m, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * arm);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * arm, cy);
    ctx.stroke();
  }

  // Top badge
  if (wonPs5) {
    const pillW = 520;
    const pillH = 62;
    drawRoundedRect(ctx, CARD_W / 2 - pillW / 2, heroY + 48, pillW, pillH, 31);
    ctx.fillStyle = '#FF5A1F';
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('● МЕГА-ПРИЗ · ТЫ В РОЗЫГРЫШЕ', CARD_W / 2, heroY + 80);
  } else if (wonHeli) {
    const pillW = 430;
    const pillH = 62;
    drawRoundedRect(ctx, CARD_W / 2 - pillW / 2, heroY + 48, pillW, pillH, 31);
    ctx.fillStyle = '#FF5A1F';
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('● ТЫ В РОЗЫГРЫШЕ', CARD_W / 2, heroY + 80);
  } else {
    const pillW = 360;
    const pillH = 54;
    drawRoundedRect(ctx, CARD_W / 2 - pillW / 2, heroY + 48, pillW, pillH, 27);
    ctx.fillStyle = '#EDEAE2';
    ctx.fill();

    ctx.fillStyle = '#6E6C66';
    ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`МАКС. УРОВЕНЬ · ${heroItem.code}/07`, CARD_W / 2, heroY + 76);
  }

  // Geometric aura behind hero sprite
  const spriteCenterY = heroY + 345;
  ctx.strokeStyle = wonAny ? 'rgba(255, 90, 31, 0.35)' : 'rgba(27, 28, 30, 0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(CARD_W / 2, spriteCenterY, 195, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CARD_W / 2, spriteCenterY, 148, 0, Math.PI * 2);
  ctx.stroke();

  if (heroSprite) {
    const targetBox = 330;
    const scale = Math.min(targetBox / heroSprite.width, targetBox / heroSprite.height);
    const dw = heroSprite.width * scale;
    const dh = heroSprite.height * scale;
    ctx.drawImage(heroSprite, CARD_W / 2 - dw / 2, spriteCenterY - dh / 2, dw, dh);
  } else {
    ctx.fillStyle = wonAny ? '#FF5A1F' : '#1B1C1E';
    ctx.beginPath();
    ctx.arc(CARD_W / 2, spriteCenterY, 96, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hero headline
  ctx.fillStyle = wonAny ? '#FFFFFF' : '#1B1C1E';
  ctx.font = '800 54px "Golos Text", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    wonPs5 ? 'ТЫ СОБРАЛ PS5!' : wonHeli ? 'ТЫ СОБРАЛ ВЕРТОЛЁТ!' : heroItem.name,
    CARD_W / 2,
    heroY + 610
  );

  // Caption wrapped
  ctx.fillStyle = wonAny ? 'rgba(237, 234, 226, 0.78)' : '#6E6C66';
  ctx.font = '500 30px "Golos Text", system-ui, sans-serif';
  const captionLines = wrapText(ctx, heroItem.caption, contentW - 140);
  captionLines.slice(0, 2).forEach((line, i) => {
    ctx.fillText(line, CARD_W / 2, heroY + 686 + i * 44);
  });

  // 6. 7-Item Evolution Strip
  const stripY = 1484;
  const stripH = 200;
  drawRoundedRect(ctx, padX, stripY, contentW, stripH, 28);
  ctx.fillStyle = '#F7F5EF';
  ctx.fill();
  ctx.strokeStyle = 'rgba(27, 28, 30, 0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const slotW = contentW / ITEMS_CONFIG.length;
  ITEMS_CONFIG.forEach((item, idx) => {
    const cx = padX + slotW * idx + slotW / 2;
    const cy = stripY + 86;
    const isUnlocked = unlockedSet.has(idx);

    ctx.fillStyle = isUnlocked ? '#EDEAE2' : 'rgba(27, 28, 30, 0.05)';
    ctx.beginPath();
    ctx.arc(cx, cy, 40, 0, Math.PI * 2);
    ctx.fill();

    if (idx === heroIndex) {
      ctx.strokeStyle = '#FF5A1F';
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    const sp = sprites[idx];
    if (sp && isUnlocked) {
      const s = Math.min(60 / sp.width, 60 / sp.height);
      ctx.drawImage(sp, cx - (sp.width * s) / 2, cy - (sp.height * s) / 2, sp.width * s, sp.height * s);
    } else {
      ctx.fillStyle = isUnlocked ? '#1B1C1E' : 'rgba(110, 108, 102, 0.45)';
      ctx.font = '700 24px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(isUnlocked ? item.code : '?', cx, cy + 2);
    }

    ctx.fillStyle = isUnlocked ? '#1B1C1E' : 'rgba(110, 108, 102, 0.5)';
    ctx.font = '600 17px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(item.code, cx, stripY + 162);
  });

  // 7. Footer
  ctx.strokeStyle = 'rgba(27, 28, 30, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, 1764);
  ctx.lineTo(CARD_W - padX, 1764);
  ctx.stroke();

  ctx.fillStyle = '#6E6C66';
  ctx.font = '600 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('23 ФЕВРАЛЯ · MAX MINI APP', CARD_W / 2, 1824);

  return canvas.toDataURL('image/png');
}
