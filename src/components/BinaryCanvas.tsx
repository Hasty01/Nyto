import React, { useEffect, useRef } from 'react';
import { useNyto } from '../context/NytoContext';

interface ColumnState {
  x: number;
  y: number;
  speed: number;
  chars: string[];
  length: number;
  fontSize: number;
  stepY: number;
  opacityOffset: number;
  depth: 0 | 1;
}

/**
 * Animated falling binary (0/1) ambient background canvas.
 * - Crisp electric cyan (#22D3EE) leading digit with azure blue (#168BFF) trail
 * - Two subtle depth planes for natural motion without heavy GPU/shadowBlur cost
 * - Throttled to ~28 fps to stay cool and battery-friendly on Android
 * - Pauses automatically when the app is backgrounded or Focus Mode is active
 * - Respects reduced-motion (renders a quiet static pattern instead of animating)
 */
export const BinaryCanvas: React.FC = () => {
  const { preferences, resolvedTheme, effectiveReducedMotion, focusMode } = useNyto();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isEnabled = preferences.binaryAnimationEnabled && !focusMode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    if (!isEnabled) {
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
    const frameInterval = 34; // ~29 FPS cap for smooth yet battery-friendly motion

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

      // Spacing responds smoothly to intensity while filling wide screens cleanly
      const colSpacing = Math.max(24, Math.round(54 - intensity * 26));
      const count = Math.min(72, Math.max(10, Math.floor(width / colSpacing)));

      columns = Array.from({ length: count }, (_, idx) => {
        const depth: 0 | 1 = idx % 3 === 0 ? 1 : 0;
        const fontSize = depth === 1 ? 15 : 12;
        const stepY = fontSize + 6;
        const length = depth === 1
          ? 10 + Math.floor(Math.random() * 8)
          : 7 + Math.floor(Math.random() * 7);
        const speedBase = depth === 1 ? 58 + Math.random() * 38 : 30 + Math.random() * 26;
        return {
          x: idx * colSpacing + colSpacing * 0.5 + (Math.random() - 0.5) * 10,
          y: Math.random() * (height + length * stepY) - length * stepY * 0.5,
          speed: speedBase * (0.65 + intensity * 0.65),
          chars: makeChars(length),
          length,
          fontSize,
          stepY,
          opacityOffset: depth === 1 ? 0.78 + Math.random() * 0.22 : 0.45 + Math.random() * 0.35,
          depth,
        };
      });
    };

    initColumns();

    const trailAlpha = isDark ? 0.14 + intensity * 0.24 : 0.08 + intensity * 0.15;
    const headAlpha = isDark ? 0.32 + intensity * 0.42 : 0.2 + intensity * 0.28;

    const renderFrame = (dt: number) => {
      ctx.clearRect(0, 0, width, height);
      ctx.textAlign = 'center';

      for (const col of columns) {
        if (dt > 0) {
          col.y += col.speed * dt;
          const tailHeight = col.length * col.stepY;
          if (col.y - tailHeight > height + 24) {
            col.y = -Math.random() * 120;
            col.chars = makeChars(col.length);
          }

          if (Math.random() < 0.08) {
            const flipIdx = Math.floor(Math.random() * col.chars.length);
            col.chars[flipIdx] = col.chars[flipIdx] === '1' ? '0' : '1';
          }
        }

        ctx.font = `${col.depth === 1 ? '600' : '500'} ${col.fontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;

        for (let i = 0; i < col.length; i++) {
          const cy = col.y - i * col.stepY;
          if (cy < -24 || cy > height + 24) continue;

          const fade = Math.pow(1 - i / col.length, 1.15);
          if (i === 0) {
            const a = Math.min(0.9, headAlpha * col.opacityOffset);
            ctx.fillStyle = isDark
              ? `rgba(103, 232, 249, ${a.toFixed(3)})`
              : `rgba(8, 145, 178, ${a.toFixed(3)})`;
          } else if (i === 1) {
            const a = Math.min(0.7, trailAlpha * 1.15 * col.opacityOffset);
            ctx.fillStyle = isDark
              ? `rgba(34, 211, 238, ${a.toFixed(3)})`
              : `rgba(22, 139, 255, ${a.toFixed(3)})`;
          } else {
            const a = trailAlpha * fade * col.opacityOffset;
            ctx.fillStyle = isDark
              ? `rgba(22, 139, 255, ${a.toFixed(3)})`
              : `rgba(22, 139, 255, ${a.toFixed(3)})`;
          }
          ctx.fillText(col.chars[i], col.x, cy);
        }
      }
    };

    // Draw first frame immediately so binary code is visible at launch
    renderFrame(0);

    // If reduced motion is active, keep a clean static binary backdrop without looping
    if (effectiveReducedMotion) {
      let resizeTimer = 0;
      const onResize = () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
          initColumns();
          renderFrame(0);
        }, 150);
      };
      window.addEventListener('resize', onResize, { passive: true });
      return () => {
        window.clearTimeout(resizeTimer);
        window.removeEventListener('resize', onResize);
      };
    }

    const draw = (timestamp: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      if (timestamp - lastFrame < frameInterval) {
        rafId = window.requestAnimationFrame(draw);
        return;
      }

      const dt = lastFrame ? Math.min(0.08, (timestamp - lastFrame) / 1000) : 0.034;
      lastFrame = timestamp;

      renderFrame(dt);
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
        renderFrame(0);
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
  }, [isEnabled, preferences.binaryAnimationIntensity, resolvedTheme, effectiveReducedMotion]);

  if (!isEnabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none"
    />
  );
};
