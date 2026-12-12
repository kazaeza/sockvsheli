import React, { useEffect, useRef } from 'react';

interface StartScreenProps {
  onStart: () => void;
}

interface SockParticle {
  x: number;
  y: number;
  size: number;
  speedY: number;
  angle: number;
  spin: number;
  swayPhase: number;
  swaySpeed: number;
  swayAmp: number;
  alpha: number;
}

function createSockLayer(
  count: number,
  width: number,
  height: number,
  isFront: boolean
): SockParticle[] {
  const arr: SockParticle[] = [];
  for (let i = 0; i < count; i++) {
    const size = isFront ? 56 + Math.random() * 34 : 28 + Math.random() * 16;
    const bandY = ((i + 0.15 + Math.random() * 0.7) / count) * (height + size * 2) - size;
    arr.push({
      x: 24 + Math.random() * Math.max(40, width - 48),
      y: bandY,
      size,
      speedY: isFront ? 92 + Math.random() * 58 : 42 + Math.random() * 30,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * (isFront ? 1.8 : 1.0),
      swayPhase: Math.random() * Math.PI * 2,
      swaySpeed: 1.1 + Math.random() * 1.1,
      swayAmp: isFront ? 14 + Math.random() * 12 : 6 + Math.random() * 6,
      alpha: isFront ? 0.9 + Math.random() * 0.1 : 0.42 + Math.random() * 0.22,
    });
  }
  return arr;
}

export const StartScreen: React.FC<StartScreenProps> = ({ onStart }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const backCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const backCanvas = backCanvasRef.current;
    const frontCanvas = frontCanvasRef.current;
    if (!container || !backCanvas || !frontCanvas) return;

    const backCtx = backCanvas.getContext('2d', { alpha: true });
    const frontCtx = frontCanvas.getContext('2d', { alpha: true });
    if (!backCtx || !frontCtx) return;

    let width = Math.max(320, container.clientWidth);
    let height = Math.max(480, container.clientHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const backSocks = createSockLayer(11, width, height, false);
    const frontSocks = createSockLayer(8, width, height, true);

    const sockImg = new Image();
    let sockLoaded = false;
    sockImg.onload = () => {
      sockLoaded = true;
    };
    sockImg.src = './assets/items/sock.png';

    const syncSize = () => {
      const nextW = Math.max(240, container.clientWidth);
      const nextH = Math.max(320, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = nextW;
      height = nextH;

      backCanvas.width = Math.round(width * dpr);
      backCanvas.height = Math.round(height * dpr);
      frontCanvas.width = Math.round(width * dpr);
      frontCanvas.height = Math.round(height * dpr);
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);

    const drawLayer = (
      ctx: CanvasRenderingContext2D,
      socks: SockParticle[],
      dtSec: number
    ) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < socks.length; i++) {
        const s = socks[i];
        s.y += s.speedY * dtSec;
        s.angle += s.spin * dtSec;
        s.swayPhase += s.swaySpeed * dtSec;

        if (s.y > height + s.size) {
          s.y = -s.size;
          s.x = 24 + Math.random() * Math.max(40, width - 48);
        }

        const drawX = s.x + Math.sin(s.swayPhase) * s.swayAmp;

        ctx.save();
        ctx.globalAlpha = s.alpha;
        ctx.translate(drawX, s.y);
        ctx.rotate(s.angle);

        if (sockLoaded && sockImg.naturalWidth > 0) {
          ctx.drawImage(sockImg, -s.size * 0.5, -s.size * 0.5, s.size, s.size);
        } else {
          ctx.fillStyle = '#8B8982';
          ctx.beginPath();
          ctx.roundRect(-s.size * 0.25, -s.size * 0.35, s.size * 0.5, s.size * 0.7, s.size * 0.2);
          ctx.fill();
        }
        ctx.restore();
      }
    };

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dtSec = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      drawLayer(backCtx, backSocks, dtSec);
      drawLayer(frontCtx, frontSocks, dtSec);
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative flex-1 min-h-0 w-full h-full overflow-hidden select-none"
      style={{ containerType: 'size' }}
      data-testid="start-screen"
    >
      {/* Layer 1: Background Distant Sock-Fall */}
      <canvas
        ref={backCanvasRef}
        className="absolute inset-0 z-10 w-full h-full pointer-events-none"
      />

      {/* Layer 2: Towering Full-Screen Poster Typography */}
      <div
        className="absolute inset-0 z-20 flex flex-col items-center justify-center pointer-events-none px-4"
        aria-label="Опять носки"
      >
        <div
          className="font-display-tall font-black uppercase text-[#1B1C1E] tracking-[-0.02em] text-center flex flex-col items-center justify-center"
          style={{
            fontSize: 'min(39cqw, 23cqh)',
            lineHeight: 0.82,
            rowGap: '0.08em',
            transform: 'scaleY(2.15)',
            transformOrigin: 'center center',
          }}
        >
          <span>ОПЯТЬ</span>
          <span>НОСКИ</span>
        </div>
      </div>

      {/* Layer 3: Foreground Crisp Tumbling Sock-Fall */}
      <canvas
        ref={frontCanvasRef}
        className="absolute inset-0 z-30 w-full h-full pointer-events-none"
      />

      {/* Layer 4: Dead-Center Tactile Keycap Play Button */}
      <div className="absolute inset-0 z-40 flex items-center justify-center pointer-events-none">
        <button
          type="button"
          onClick={onStart}
          className="pointer-events-auto px-11 h-[64px] sm:h-[70px] rounded-2xl bg-[#FF5A1F] text-white border-[2.5px] border-[#1B1C1E] shadow-[0_6px_0_#1B1C1E] active:translate-y-[4px] active:shadow-[0_2px_0_#1B1C1E] transition-transform duration-75 flex items-center gap-3 cursor-pointer"
          data-testid="start-play-button"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M6 4.5v15a1 1 0 0 0 1.52.85l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 6 4.5z" />
          </svg>
          <span className="font-extrabold text-[20px] sm:text-[22px] tracking-[0.08em] uppercase leading-none">
            ИГРАТЬ
          </span>
        </button>
      </div>
    </div>
  );
};
