import React, { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

const GLYPHS = 'WAYWARD0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ*+:.';

/**
 * Real procedural 2D <canvas> Matrix / Cipher Art Background (inspired by React Bits LetterGlitch).
 * Renders a living nocturnal grid of typography & coordinates that subtly shifts over time and
 * illuminates in burnished gold / emerald around the cursor — zero static image assets.
 */
export function LetterCipherCanvas({ subtle = false }: { subtle?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const pointer = { x: -9999, y: -9999, active: false };
    const cellW = 28;
    const cellH = 30;
    let cols = 0;
    let rows = 0;
    let cells: Array<{ ch: string; phase: number; accent: number }> = [];
    let rafId = 0;

    const rebuild = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(w / cellW) + 1;
      rows = Math.ceil(h / cellH) + 1;
      cells = [];
      let seed = 1337;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let i = 0; i < cols * rows; i++) {
        cells.push({
          ch: GLYPHS[Math.floor(rand() * GLYPHS.length)]!,
          phase: rand() * Math.PI * 2,
          accent: rand(),
        });
      }
    };

    const drawFrame = (now: number) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      // Base nocturnal radial gradient + subtle geometric pixel crosshairs
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, '#050914');
      bgGrad.addColorStop(0.55, '#0a1326');
      bgGrad.addColorStop(1, '#101d38');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const zen = ctx.createRadialGradient(w * 0.5, h * 0.14, 10, w * 0.5, h * 0.14, Math.max(w, h) * 0.65);
      zen.addColorStop(0, 'rgba(38, 76, 142, 0.28)');
      zen.addColorStop(1, 'rgba(5, 9, 20, 0)');
      ctx.fillStyle = zen;
      ctx.fillRect(0, 0, w, h);

      ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const t = now * 0.0012;
      const baseAlpha = subtle ? 0.045 : 0.085;
      const radiusSq = 185 * 185;

      for (let r = 0; r < rows; r++) {
        const y = r * cellH + cellH * 0.5;
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          const cell = cells[idx];
          if (!cell) continue;
          const x = c * cellW + cellW * 0.5;

          // Subtle organic character flip on a tiny fraction of cells
          if (!reduced && Math.sin(t * 2.1 + cell.phase * 7) > 0.996) {
            cell.ch = GLYPHS[Math.floor((now + idx * 17) % GLYPHS.length)]!;
          }

          let prox = 0;
          if (pointer.active) {
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < radiusSq) {
              prox = 1 - Math.sqrt(d2) / 185;
            }
          }

          const wave = 0.5 + 0.5 * Math.sin(t + cell.phase + c * 0.18 + r * 0.14);
          if (prox > 0.08) {
            // Cursor-illuminated brass/emerald cipher glow
            if (cell.accent > 0.65) {
              ctx.fillStyle = `rgba(142, 240, 178, ${(0.16 + prox * 0.52).toFixed(3)})`;
            } else {
              ctx.fillStyle = `rgba(244, 211, 126, ${(0.18 + prox * 0.58).toFixed(3)})`;
            }
            ctx.fillText(cell.ch, x, y);
          } else if (wave > 0.35) {
            const a = baseAlpha * (0.4 + wave * 0.85);
            ctx.fillStyle =
              cell.accent > 0.86
                ? `rgba(226, 180, 79, ${(a * 1.45).toFixed(3)})`
                : `rgba(148, 176, 224, ${a.toFixed(3)})`;
            ctx.fillText(cell.ch, x, y);
          }
        }
      }

      // Subtle architectural astrolabe rings drawn in 2D canvas
      ctx.save();
      ctx.strokeStyle = 'rgba(226, 180, 79, 0.10)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 9]);
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.48, Math.min(w, h) * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(226, 180, 79, 0.06)';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.48, Math.min(w, h) * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };

    let lastPaint = 0;
    const loop = (now: number) => {
      // Cap at ~30fps for buttery low-CPU ambient canvas art
      if (now - lastPaint >= 33) {
        lastPaint = now;
        drawFrame(now);
      }
      rafId = window.requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };
    const onLeave = () => {
      pointer.active = false;
    };

    rebuild();
    drawFrame(0);
    if (!reduced) {
      rafId = window.requestAnimationFrame(loop);
    }

    window.addEventListener('resize', rebuild);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', rebuild);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
    };
  }, [subtle]);

  if (Platform.OS !== 'web') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        display: 'block',
      }}
    />
  );
}
