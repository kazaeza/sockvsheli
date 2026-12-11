import type { ItemId } from '../types/game';

export type { ItemId };

export const CANVAS_LOGICAL_W = 400;
export const CANVAS_LOGICAL_H = 500;

export const BOX_METRICS = {
  left: 40,
  top: 104,
  width: 320,
  height: 364,
  right: 360,
  bottom: 468,
  spawnY: 50,
  dangerLineY: 104 + Math.round(364 * 0.15), // 159
} as const;

export const HELI_LEVEL = 5;
export const PS5_LEVEL = 6;
export const MAX_ITEM_LEVEL = 6;
export const TOP_DOUBLE_SCORE = 5000;
export const HELI_DOUBLE_SCORE = TOP_DOUBLE_SCORE;

export type ItemCollider =
  | { type: 'rect'; w: number; h: number; chamfer: number }
  | { type: 'circle'; r: number };

export interface ItemConfig {
  level: number;
  id: ItemId;
  code: string;
  name: string;
  mergeScore: number;
  dropWeight: number;
  minDrops: number;
  sprite: string;
  drawW: number;
  drawH: number;
  collider: ItemCollider;
  caption: string;
}

export const ITEMS_CONFIG: readonly ItemConfig[] = [
  {
    level: 0,
    id: 'sock',
    code: '01',
    name: 'НОСОК',
    mergeScore: 0,
    dropWeight: 54,
    minDrops: 0,
    sprite: './assets/items/sock.png',
    drawW: 66,
    drawH: 74,
    collider: { type: 'rect', w: 58, h: 66, chamfer: 24 },
    caption: 'Один потеряется при первой стирке. Второй станет базой.',
  },
  {
    level: 1,
    id: 'foam',
    code: '02',
    name: 'ПЕНА',
    mergeScore: 20,
    dropWeight: 32,
    minDrops: 0,
    sprite: './assets/items/foam.png',
    drawW: 76,
    drawH: 96,
    collider: { type: 'rect', w: 68, h: 86, chamfer: 24 },
    caption: 'Классика жанра. Работает даже на трёхдневной щетине.',
  },
  {
    level: 2,
    id: 'gel',
    code: '03',
    name: 'ГЕЛЬ',
    mergeScore: 50,
    dropWeight: 14,
    minDrops: 4,
    sprite: './assets/items/gel.png',
    drawW: 92,
    drawH: 112,
    collider: { type: 'rect', w: 82, h: 100, chamfer: 26 },
    caption: 'Шампунь, гель, моторное масло и грунтовка в одном флаконе.',
  },
  {
    level: 3,
    id: 'drill',
    code: '04',
    name: 'ДРЕЛЬ',
    mergeScore: 120,
    dropWeight: 0,
    minDrops: 999,
    sprite: './assets/items/drill.png',
    drawW: 116,
    drawH: 116,
    collider: { type: 'circle', r: 52 },
    caption: 'Соседи проснутся в 08:00 в субботу. Без вариантов.',
  },
  {
    level: 4,
    id: 'console',
    code: '05',
    name: 'КОНСОЛЬ',
    mergeScore: 300,
    dropWeight: 0,
    minDrops: 999,
    sprite: './assets/items/console.png',
    drawW: 114,
    drawH: 134,
    collider: { type: 'rect', w: 102, h: 120, chamfer: 22 },
    caption: 'Официальный повод не отвечать в рабочих чатах до понедельника.',
  },
  {
    level: 5,
    id: 'heli',
    code: '06',
    name: 'ВЕРТОЛЁТ',
    mergeScore: 1000,
    dropWeight: 0,
    minDrops: 999,
    sprite: './assets/items/heli.png',
    drawW: 154,
    drawH: 146,
    collider: { type: 'circle', r: 67 },
    caption: 'Мечта закрыта. Осталось найти место на полке и посадочную полосу.',
  },
  {
    level: 6,
    id: 'ps5',
    code: '07',
    name: 'PS5',
    mergeScore: 2500,
    dropWeight: 0,
    minDrops: 999,
    sprite: './assets/items/ps5.png',
    drawW: 152,
    drawH: 178,
    collider: { type: 'rect', w: 136, h: 160, chamfer: 28 },
    caption: 'Главный трофей закрыт. Можно официально пропадать из всех чатов на неделю.',
  },
] as const;
