import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { WEB_ATLAS } from '../../theme';

/**
 * React Bits StarBorder + SpecularButton + Magnet primary button for Web:
 * - Orbiting starlight brass comet tracing the border (GPU CSS keyframes)
 * - Diagonal specular glass sheen sweep on fine-pointer hover
 * - Subtle damped magnetic pull toward cursor (max 4px) + scale(0.97) press detent
 */
export function StarBorderButton({
  label,
  onPress,
  disabled = false,
  tone = 'brass',
  fullWidth = false,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'brass' | 'obsidian';
  fullWidth?: boolean;
  accessibilityLabel?: string;
}) {
  const [mag, setMag] = useState({ x: 0, y: 0 });

  if (Platform.OS !== 'web') {
    return (
      <Pressable onPress={onPress} disabled={disabled} accessibilityLabel={accessibilityLabel ?? label}>
        <Text>{label}</Text>
      </Pressable>
    );
  }

  const isBrass = tone === 'brass';

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={accessibilityLabel ?? label}
      onClick={onPress}
      onPointerMove={(e) => {
        if (e.pointerType === 'touch' || disabled) return;
        const r = e.currentTarget.getBoundingClientRect();
        const dx = ((e.clientX - (r.left + r.width / 2)) / (r.width / 2)) * 4;
        const dy = ((e.clientY - (r.top + r.height / 2)) / (r.height / 2)) * 3;
        setMag({ x: dx, y: dy });
      }}
      onPointerLeave={() => setMag({ x: 0, y: 0 })}
      className="ww-star-btn"
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 46,
        padding: '2px',
        width: fullWidth ? '100%' : undefined,
        borderRadius: 13,
        border: 'none',
        background: isBrass ? 'rgba(226, 180, 79, 0.35)' : 'rgba(226, 180, 79, 0.25)',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        transform: `translate3d(${mag.x.toFixed(1)}px, ${mag.y.toFixed(1)}px, 0)`,
        boxShadow: isBrass
          ? '0 10px 26px rgba(212, 160, 48, 0.28)'
          : '0 8px 22px rgba(0, 0, 0, 0.35)',
        fontFamily: WEB_ATLAS.fontUi,
      }}
    >
      {/* Orbiting Starlight Border */}
      <span aria-hidden="true" className="ww-star-orbit" />

      {/* Inner Plate */}
      <span
        style={{
          position: 'relative',
          zIndex: 2,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          minHeight: 42,
          padding: '0 22px',
          borderRadius: 11,
          overflow: 'hidden',
          background: isBrass
            ? 'linear-gradient(180deg, #f5d882 0%, #dda83b 54%, #bd861d 100%)'
            : 'linear-gradient(180deg, #162544 0%, #0b1428 100%)',
          color: isBrass ? '#0b1220' : WEB_ATLAS.inkPrimary,
          fontSize: 14,
          fontWeight: 700,
          letterSpacing: '0.02em',
          boxShadow: isBrass
            ? 'inset 0 1px 0 rgba(255, 250, 224, 0.72)'
            : 'inset 0 1px 0 rgba(255, 255, 255, 0.12)',
        }}
      >
        <span aria-hidden="true" className="ww-specular-sweep" />
        <span style={{ position: 'relative', zIndex: 2 }}>{label}</span>
      </span>
    </button>
  );
}

/**
 * React Bits DecryptedText:
 * Character-by-character cipher decode reveal on mount (and optional hover) — respects reduced motion.
 */
export function DecryptedText({
  text,
  style,
}: {
  text: string;
  style?: React.CSSProperties;
}) {
  const [display, setDisplay] = useState(text);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(text);
      return;
    }
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let step = 0;
    const totalSteps = 11;
    const timer = window.setInterval(() => {
      step += 1;
      const revealCount = Math.floor((step / totalSteps) * text.length);
      let out = '';
      for (let i = 0; i < text.length; i++) {
        const ch = text[i]!;
        if (i < revealCount || ch === ' ' || ch === '.' || ch === ',' || ch === '—') {
          out += ch;
        } else {
          out += chars[(i * 7 + step * 11) % chars.length];
        }
      }
      setDisplay(out);
      if (step >= totalSteps) {
        window.clearInterval(timer);
        setDisplay(text);
      }
    }, 24);
    return () => window.clearInterval(timer);
  }, [text]);

  if (Platform.OS !== 'web') return <Text>{text}</Text>;

  return <h1 style={{ margin: 0, ...style }}>{display}</h1>;
}

/**
 * React Bits ClickSpark:
 * Wraps any web surface and fires 8 crisp golden geometric sparks from the pointer click point.
 */
export function ClickSparkLayer({
  children,
  sparkColor = '#f4d37e',
  style,
}: {
  children: React.ReactNode;
  sparkColor?: string;
  style?: React.CSSProperties;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparksRef = useRef<Array<{ x: number; y: number; angle: number; start: number }>>([]);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  if (Platform.OS !== 'web') {
    return <View style={{ flex: 1 }}>{children}</View>;
  }

  const draw = (now: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const duration = 360;
    sparksRef.current = sparksRef.current.filter((s) => {
      const elapsed = now - s.start;
      if (elapsed >= duration) return false;
      const p = elapsed / duration;
      const eased = 1 - Math.pow(1 - p, 3);
      const dist = eased * 24;
      const len = 10 * (1 - eased);
      const x1 = s.x + dist * Math.cos(s.angle);
      const y1 = s.y + dist * Math.sin(s.angle);
      const x2 = s.x + (dist + len) * Math.cos(s.angle);
      const y2 = s.y + (dist + len) * Math.sin(s.angle);

      ctx.strokeStyle = sparkColor;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 1 - p;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      return true;
    });
    ctx.globalAlpha = 1;

    if (sparksRef.current.length > 0) {
      rafRef.current = window.requestAnimationFrame(draw);
    } else {
      rafRef.current = 0;
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const rect = host.getBoundingClientRect();
    if (canvas.width !== Math.floor(rect.width) || canvas.height !== Math.floor(rect.height)) {
      canvas.width = Math.floor(rect.width);
      canvas.height = Math.floor(rect.height);
    }
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const now = performance.now();
    for (let i = 0; i < 8; i++) {
      sparksRef.current.push({ x, y, angle: (Math.PI * 2 * i) / 8, start: now });
    }
    if (!rafRef.current) rafRef.current = window.requestAnimationFrame(draw);
  };

  return (
    <div
      ref={hostRef}
      onClick={handleClick}
      style={{ position: 'relative', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, ...style }}
    >
      {children}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 99,
        }}
      />
    </div>
  );
}
