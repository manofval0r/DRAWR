import React, { useState } from 'react';
import { Platform, Pressable, Text } from 'react-native';
import { WEB_ATLAS } from '../../theme';

/**
 * React Bits StarBorder + Specular Sheen + subtle Magnet CTA button for Web.
 * Reserved strictly for the primary action on a screen (Host a Circle, Start Circle/Duel).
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
      <span aria-hidden="true" className="ww-star-orbit" />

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
