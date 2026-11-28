import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

export type PixelCardVariant = 'emerald' | 'crimson' | 'brass';

const PALETTES: Record<
  PixelCardVariant,
  {
    colors: string[];
    spotlight: string;
    borderRest: string;
    borderHover: string;
    bg: string;
    corner: string;
  }
> = {
  emerald: {
    colors: ['#16442c', '#26784b', '#48c278', '#8ef0b2', '#e2b44f'],
    spotlight: 'rgba(72, 194, 120, 0.24)',
    borderRest: 'rgba(72, 194, 120, 0.34)',
    borderHover: 'rgba(142, 240, 178, 0.78)',
    bg: 'linear-gradient(160deg, rgba(11, 29, 26, 0.94) 0%, rgba(7, 17, 22, 0.97) 100%)',
    corner: '#8ef0b2',
  },
  crimson: {
    colors: ['#4a1216', '#8c1e1a', '#d94434', '#f4a261', '#f4d37e'],
    spotlight: 'rgba(232, 92, 77, 0.26)',
    borderRest: 'rgba(232, 92, 77, 0.38)',
    borderHover: 'rgba(255, 168, 152, 0.85)',
    bg: 'linear-gradient(160deg, rgba(34, 12, 20, 0.95) 0%, rgba(13, 10, 22, 0.98) 100%)',
    corner: '#ff9e8f',
  },
  brass: {
    colors: ['#263554', '#3b5280', '#a6761c', '#e2b44f', '#f6db8d'],
    spotlight: 'rgba(226, 180, 79, 0.18)',
    borderRest: 'rgba(226, 180, 79, 0.32)',
    borderHover: 'rgba(244, 211, 126, 0.72)',
    bg: 'linear-gradient(165deg, rgba(14, 25, 48, 0.92) 0%, rgba(8, 15, 30, 0.96) 100%)',
    corner: '#e2b44f',
  },
};

interface PixelCardProps {
  variant?: PixelCardVariant;
  /** Enable 3D perspective tilt on hover (adapted from React Bits TiltedCard) */
  tilt?: boolean;
  /** Enable crackling 2D canvas electric arcs along border on hover (React Bits ElectricBorder) */
  electric?: boolean;
  /** Render architectural L-brackets in the 4 corners */
  brackets?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  children: React.ReactNode;
  style?: object;
}

/**
 * Interactive 2D Pixel-Art Shimmer + 3D Tilt + Cursor Spotlight + Electric Border Card
 * (Synthesizes React Bits PixelCard, TiltedCard, SpotlightCard & ElectricBorder in zero-dep TS).
 */
export function PixelCard({
  variant = 'brass',
  tilt = true,
  electric = false,
  brackets = true,
  onPress,
  accessibilityLabel,
  children,
  style,
}: PixelCardProps) {
  const pal = PALETTES[variant];
  const cardRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hoveredRef = useRef(false);
  const [hovered, setHovered] = useState(false);
  const [spot, setSpot] = useState({ x: 50, y: 30, rx: 0, ry: 0 });

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const card = cardRef.current;
    const canvas = canvasRef.current;
    if (!card || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const gap = 8;
    type Pixel = {
      x: number;
      y: number;
      size: number;
      maxSize: number;
      speed: number;
      delay: number;
      counter: number;
      color: string;
      shimmerDir: number;
    };

    let pixels: Pixel[] = [];
    let rafId = 0;

    const initPixels = () => {
      const rect = card.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      canvas.width = w;
      canvas.height = h;
      const cx = w * 0.5;
      const cy = h * 0.45;
      pixels = [];
      for (let x = 4; x < w; x += gap) {
        for (let y = 4; y < h; y += gap) {
          const dist = Math.hypot(x - cx, y - cy);
          pixels.push({
            x,
            y,
            size: 0,
            maxSize: 1.5 + ((x * 7 + y * 13) % 24) / 10,
            speed: 0.14 + ((x + y) % 10) * 0.015,
            delay: dist * 0.14,
            counter: 0,
            color: pal.colors[(x + y) % pal.colors.length]!,
            shimmerDir: 1,
          });
        }
      }
    };

    const drawElectricPerimeter = (w: number, h: number, now: number) => {
      if (!electric || !hoveredRef.current || reduced) return;
      ctx.save();
      ctx.strokeStyle = variant === 'crimson' ? 'rgba(255, 130, 108, 0.82)' : 'rgba(244, 211, 126, 0.82)';
      ctx.lineWidth = 1.4;
      const t = now * 0.012;
      // Top & bottom crackling electric arcs
      for (const edgeY of [2, h - 2]) {
        ctx.beginPath();
        for (let x = 14; x < w - 14; x += 10) {
          const jitter = Math.sin(x * 0.19 + t) * Math.cos(x * 0.07 - t * 1.4) * 2.6;
          if (x === 14) ctx.moveTo(x, edgeY + jitter);
          else ctx.lineTo(x, edgeY + jitter);
        }
        ctx.stroke();
      }
      ctx.restore();
    };

    let last = 0;
    const animate = (now: number) => {
      if (now - last < 24) {
        rafId = window.requestAnimationFrame(animate);
        return;
      }
      last = now;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      let anyActive = false;
      const appear = hoveredRef.current;

      for (let i = 0; i < pixels.length; i++) {
        const p = pixels[i]!;
        if (appear) {
          if (p.counter < p.delay) {
            p.counter += 6;
            anyActive = true;
            continue;
          }
          if (p.size < p.maxSize) {
            p.size = Math.min(p.maxSize, p.size + p.speed * 1.8);
            anyActive = true;
          } else {
            p.size += p.shimmerDir * p.speed * 0.45;
            if (p.size >= p.maxSize + 0.5) p.shimmerDir = -1;
            if (p.size <= 0.7) p.shimmerDir = 1;
            anyActive = true;
          }
        } else {
          p.counter = 0;
          if (p.size > 0.05) {
            p.size = Math.max(0, p.size - p.speed * 2.2);
            anyActive = true;
          }
        }

        if (p.size > 0.2) {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = appear ? 0.34 : 0.22;
          const half = p.size * 0.5;
          ctx.fillRect(p.x - half, p.y - half, p.size, p.size);
        }
      }
      ctx.globalAlpha = 1;

      drawElectricPerimeter(w, h, now);

      if (anyActive || (electric && appear)) {
        rafId = window.requestAnimationFrame(animate);
      } else {
        rafId = 0;
      }
    };

    const startLoop = () => {
      if (reduced) return;
      if (!rafId) rafId = window.requestAnimationFrame(animate);
    };

    initPixels();
    const ro = new ResizeObserver(() => initPixels());
    ro.observe(card);

    const onEnter = () => {
      hoveredRef.current = true;
      setHovered(true);
      startLoop();
    };
    const onLeave = () => {
      hoveredRef.current = false;
      setHovered(false);
      setSpot((s) => ({ ...s, rx: 0, ry: 0 }));
      startLoop();
    };

    card.addEventListener('pointerenter', onEnter);
    card.addEventListener('pointerleave', onLeave);
    return () => {
      ro.disconnect();
      card.removeEventListener('pointerenter', onEnter);
      card.removeEventListener('pointerleave', onLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [electric, pal.colors, variant]);

  if (Platform.OS !== 'web') {
    return <View style={style}>{children}</View>;
  }

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    const ry = tilt ? ((px - 50) / 50) * 5.5 : 0;
    const rx = tilt ? ((50 - py) / 50) * 5.5 : 0;
    setSpot({ x: px, y: py, rx, ry });
  };

  const interactiveProps = onPress
    ? {
        role: 'button' as const,
        tabIndex: 0,
        'aria-label': accessibilityLabel,
        onClick: onPress,
        onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPress();
          }
        },
      }
    : {};

  return (
    <div
      ref={cardRef}
      onPointerMove={handleMove}
      {...interactiveProps}
      style={{
        position: 'relative',
        borderRadius: 18,
        overflow: 'hidden',
        background: pal.bg,
        border: `1.5px solid ${hovered ? pal.borderHover : pal.borderRest}`,
        boxShadow: hovered
          ? '0 22px 48px rgba(0, 0, 0, 0.56), inset 0 1px 0 rgba(255, 255, 255, 0.14)'
          : '0 12px 30px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        transform:
          tilt && hovered
            ? `perspective(900px) rotateX(${spot.rx.toFixed(2)}deg) rotateY(${spot.ry.toFixed(2)}deg) translateY(-3px)`
            : 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px)',
        transition: 'transform 220ms cubic-bezier(0.23, 1, 0.32, 1), border-color 180ms ease, box-shadow 220ms ease',
        cursor: onPress ? 'pointer' : 'default',
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        ...style,
      }}
    >
      {/* Generative 2D Pixel-Art & Electric Perimeter Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 1,
        }}
      />

      {/* Cursor-Tracking Specular Spotlight */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 2,
          opacity: hovered ? 1 : 0,
          transition: 'opacity 200ms ease',
          background: `radial-gradient(280px circle at ${spot.x.toFixed(1)}% ${spot.y.toFixed(1)}%, ${pal.spotlight}, transparent 72%)`,
        }}
      />

      {/* Architectural Engraved Corner L-Brackets */}
      {brackets && (
        <>
          <span aria-hidden="true" style={{ ...cornerBase, top: 8, left: 8, borderTop: `1.5px solid ${pal.corner}`, borderLeft: `1.5px solid ${pal.corner}` }} />
          <span aria-hidden="true" style={{ ...cornerBase, top: 8, right: 8, borderTop: `1.5px solid ${pal.corner}`, borderRight: `1.5px solid ${pal.corner}` }} />
          <span aria-hidden="true" style={{ ...cornerBase, bottom: 8, left: 8, borderBottom: `1.5px solid ${pal.corner}`, borderLeft: `1.5px solid ${pal.corner}` }} />
          <span aria-hidden="true" style={{ ...cornerBase, bottom: 8, right: 8, borderBottom: `1.5px solid ${pal.corner}`, borderRight: `1.5px solid ${pal.corner}` }} />
        </>
      )}

      {/* Card Foreground Content */}
      <div style={{ position: 'relative', zIndex: 3, display: 'flex', flexDirection: 'column', flex: 1 }}>
        {children}
      </div>
    </div>
  );
}

const cornerBase: React.CSSProperties = {
  position: 'absolute',
  width: 10,
  height: 10,
  opacity: 0.62,
  pointerEvents: 'none',
  zIndex: 4,
};
