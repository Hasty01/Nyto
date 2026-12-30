import React, { useEffect, useRef } from 'react';
import { useNyto } from '../context/NytoContext';

interface ColumnState {
  x: number;
  y: number;
  speed: number;
  chars: string[];
  length: number;
  opacityOffset: number;
}

/**
 * Low-CPU animated falling binary (0/1) ambient canvas.
 * - Throttled to ~22 fps to preserve battery on Android devices
 * - Pauses completely when document.hidden is true
 * - Respects OS prefers-reduced-motion and user settings
 * - Uses very subtle contrast so text readability is never compromised
 */
export const BinaryCanvas: React.FC = () => {
  const { preferences, resolvedTheme, effectiveReducedMotion, focusMode } = useNyto();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const shouldRun =
    preferences.binaryAnimationEnabled && !effectiveReducedMotion && !focusMode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    if (!shouldRun) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const intensity = Math.min(100, Math.max(10, preferences.binaryAnimationIntensity)) / 100;
    const isDark = resolvedTheme === 'dark';

    let width = 0;
    let height = 0;
    let columns: ColumnState[] = [];
    let rafId = 0;
    let lastFrame = 0;
    const frameInterval = 45; // ~22 FPS cap for low CPU/battery
    const fontSize = 13;

    const makeChars = (len: number) =>
      Array.from({ length: len }, () => (Math.random() > 0.5 ? '1' : '0'));

    const initColumns = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Wider spacing at lower intensity = fewer columns to draw
      const colSpacing = Math.max(36, Math.round(92 - intensity * 46));
      const count = Math.min(36, Math.max(6, Math.floor(width / colSpacing)));

      columns = Array.from({ length: count }, (_, idx) => {
        const length = 5 + Math.floor(Math.random() * 7);
        return {
          x: idx * colSpacing + colSpacing * 0.45 + (Math.random() - 0.5) * 14,
          y: Math.random() * height - height * 0.4,
          speed: (18 + Math.random() * 24) * (0.65 + intensity * 0.65),
          chars: makeChars(length),
          length,
          opacityOffset: 0.5 + Math.random() * 0.5,
        };
      });
    };

    initColumns();

    const baseAlpha = isDark ? 0.03 + intensity * 0.09 : 0.025 + intensity * 0.06;
    const headAlpha = isDark ? 0.06 + intensity * 0.13 : 0.05 + intensity * 0.09;

    const draw = (timestamp: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      if (timestamp - lastFrame < frameInterval) {
        rafId = window.requestAnimationFrame(draw);
        return;
      }

      const dt = lastFrame ? Math.min(0.1, (timestamp - lastFrame) / 1000) : 0.045;
      lastFrame = timestamp;

      ctx.clearRect(0, 0, width, height);
      ctx.font = `500 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
      ctx.textAlign = 'center';

      for (const col of columns) {
        col.y += col.speed * dt;
        const tailHeight = col.length * (fontSize + 5);

        if (col.y - tailHeight > height + 20) {
          col.y = -Math.random() * 140;
          col.chars = makeChars(col.length);
        }

        // Occasionally flip one digit for quiet living motion
        if (Math.random() < 0.04) {
          const flipIdx = Math.floor(Math.random() * col.chars.length);
          col.chars[flipIdx] = col.chars[flipIdx] === '1' ? '0' : '1';
        }

        for (let i = 0; i < col.length; i++) {
          const cy = col.y - i * (fontSize + 5);
          if (cy < -20 || cy > height + 20) continue;

          const fade = 1 - i / col.length;
          if (i === 0) {
            ctx.fillStyle = isDark
              ? `rgba(34, 211, 238, ${(headAlpha * col.opacityOffset).toFixed(3)})`
              : `rgba(22, 139, 255, ${(headAlpha * col.opacityOffset).toFixed(3)})`;
          } else {
            ctx.fillStyle = isDark
              ? `rgba(22, 139, 255, ${(baseAlpha * fade * col.opacityOffset).toFixed(3)})`
              : `rgba(8, 145, 178, ${(baseAlpha * fade * col.opacityOffset).toFixed(3)})`;
          }
          ctx.fillText(col.chars[i], col.x, cy);
        }
      }

      rafId = window.requestAnimationFrame(draw);
    };

    const start = () => {
      if (!rafId && !document.hidden) {
        lastFrame = 0;
        rafId = window.requestAnimationFrame(draw);
      }
    };

    const stop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) stop();
      else start();
    };

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        initColumns();
      }, 150);
    };

    start();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      stop();
      window.clearTimeout(resizeTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
    };
  }, [shouldRun, preferences.binaryAnimationIntensity, resolvedTheme]);

  if (!shouldRun) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none"
    />
  );
};
