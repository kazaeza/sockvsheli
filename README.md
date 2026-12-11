# Носок → Вертолёт (MAX Mini App)

Физическая Suika-игра к 23 февраля в эстетике Dieter Rams / Teenage Engineering для **MAX Mini App** и браузера.

**Живое демо:** https://kazaeza.github.io/sockvsheli/

## Особенности
- **7 уровней эволюции:** `01 Носок` → `02 Пена` → `03 Гель` → `04 Дрель` → `05 Консоль` → `06 Вертолёт` → `07 PS5`
- **Наклон корзины гироскопом:** плавный крен витрины и изменение вектора гравитации (на ПК работают стрелки `←` / `→` или `A` / `D`)
- **Zero-Lag 60/120 FPS:** Matter.js с fixed-timestep (`1000/60`), 2D Canvas с offscreen-кэшем, пулом частиц и без `shadowBlur` / `backdrop-filter`
- **Процедурный звук:** чистый Web Audio API (без внешних аудиофайлов)
- **MAX Bridge + браузерный fallback:** `DeviceStorage` / `localStorage`, `HapticFeedback`, генератор 9:16 карточки шеринга

## Локальный запуск
```bash
npm install
npm run dev
```

## Продакшн-сборка
```bash
npm run build
npm run preview
```
