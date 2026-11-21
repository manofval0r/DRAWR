import React from 'react';
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';
import { COLORS } from '../theme';

interface IconProps {
  size?: number;
  color?: string;
}

export function BackArrowIcon({ size = 16, color = COLORS.ink }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M19 12H5M11 6l-6 6 6 6"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ForwardArrowIcon({ size = 16, color = COLORS.ink }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 12h14M13 6l6 6-6 6"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function GearIcon({ size = 18, color = COLORS.ink }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={3.2} stroke={color} strokeWidth={2} />
      <Path
        d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M18.7 5.3L17 7M7 17l-1.7 1.7"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function BackspaceIcon({ size = 16, color = COLORS.ink }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7 6-7z"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path
        d="M12 9.5l5 5M17 9.5l-5 5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function CheckMarkIcon({ size = 14, color = '#fffdf7' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 13l4.5 4.5L19 7.5"
        stroke={color}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function TrophyIcon({ size = 17, color = COLORS.ink }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 4h10v6a5 5 0 0 1-10 0V4z"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path
        d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 15v4M8.5 19h7"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function BookIcon({ size = 17, color = COLORS.ink }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v16H6.5A2.5 2.5 0 0 0 4 21V5.5z"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H19" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

export function GridCardsIcon({ size = 17, color = COLORS.ink }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={3.5} y={3.5} width={7} height={7} rx={2} stroke={color} strokeWidth={2} />
      <Rect x={13.5} y={3.5} width={7} height={7} rx={2} stroke={color} strokeWidth={2} />
      <Rect x={3.5} y={13.5} width={7} height={7} rx={2} stroke={color} strokeWidth={2} />
      <Rect x={13.5} y={13.5} width={7} height={7} rx={2} stroke={color} strokeWidth={2} />
    </Svg>
  );
}

export function ClockSmallIcon({ size = 17, color = COLORS.ink }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={8.5} stroke={color} strokeWidth={2} />
      <Path d="M12 7.5V12l3 2" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function ChevronDownIcon({ size = 14, color = COLORS.ink }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 9l6 6 6-6"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ChevronUpIcon({ size = 14, color = COLORS.ink }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 15l6-6 6 6"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function StarSealIcon({ size = 16, color = COLORS.brassDark }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polygon
        points="12,3 14.7,8.6 21,9.5 16.4,13.9 17.5,20.2 12,17.2 6.5,20.2 7.6,13.9 3,9.5 9.3,8.6"
        fill={color}
        opacity={0.2}
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function SkipIcon({ size = 16, color = COLORS.ink }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polygon
        points="4.5,6.5 13.5,12 4.5,17.5"
        fill={color}
        opacity={0.2}
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path
        d="M17.5 6.5v11"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function SayonaraIcon({ size = 16, color = COLORS.ink }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Stylized bowing-out / waving hand silhouette */}
      <Path
        d="M8.5 12V6.2a1.2 1.2 0 1 1 2.4 0V11M10.9 11V4.8a1.2 1.2 0 1 1 2.4 0V11M13.3 11V5.6a1.2 1.2 0 1 1 2.4 0V12M15.7 12V8.2a1.2 1.2 0 1 1 2.4 0V14a6 6 0 0 1-6 6h-1.2a5.5 5.5 0 0 1-4.8-2.9l-2.3-4.2a1.3 1.3 0 0 1 2.2-1.4l2.5 2.5"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M19.5 5.2c1.1 1 1.7 2.2 1.8 3.6M4.2 6.8c-.7 1-.9 2-.8 3.1"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export const SayonaraWaveIcon = SayonaraIcon;

export function MusicNoteIcon({ size = 16, color = COLORS.ink }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 17.5V6.5l10-2v11"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={6.5} cy={17.5} r={2.5} fill={color} opacity={0.25} stroke={color} strokeWidth={1.9} />
      <Circle cx={16.5} cy={15.5} r={2.5} fill={color} opacity={0.25} stroke={color} strokeWidth={1.9} />
    </Svg>
  );
}

export interface AnimalSilhouetteProps {
  iconId: string;
  size?: number;
  color?: string;
}

export function AnimalSilhouetteSvg({
  iconId,
  size = 48,
  color = COLORS.chalkText,
}: AnimalSilhouetteProps) {
  const key = iconId.toLowerCase().trim();

  if (key === 'elephant') {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Path
          d="M14 34c0-10 8-17 19-17 9 0 15 4 17 11 3 1 5 4 5 8 0 5-2 10-5 12-1.5 1-3.5.3-3.5-1.4 0-1.6 1.5-2.8 1.5-5.2 0-2.5-1.8-4.2-4-4.6V50h-6v-9h-6v9h-6v-9h-6v9h-6V34z"
          fill={color}
          opacity={0.92}
        />
        <Path
          d="M28 22c-6 0-10 5-9 11 4 1 9-1 11-5 1-2.5.4-6-2-6z"
          fill={color}
          opacity={0.45}
        />
        <Path d="M47 36c3 1 5.5 0 7-2" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      </Svg>
    );
  }

  if (key === 'cheetah') {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Path
          d="M10 38c4-2 8-4 11-7 4-4 10-6 18-5l6-5c2-1 5 0 6 2l2 3-4 4c-1 4-2 8-1 13h-5l-2-9-9 1-4 8h-5l3-9-8 1-4 8H9l5-10-4-2z"
          fill={color}
          opacity={0.92}
        />
        <Circle cx={28} cy={31} r={1.6} fill={COLORS.chalkBg} />
        <Circle cx={34} cy={30} r={1.5} fill={COLORS.chalkBg} />
        <Circle cx={39} cy={32} r={1.4} fill={COLORS.chalkBg} />
        <Circle cx={23} cy={34} r={1.4} fill={COLORS.chalkBg} />
      </Svg>
    );
  }

  if (key === 'owl') {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Path
          d="M21 15l5 5h12l5-5 1 9c4 4 6 10 5 17-1 8-6 13-17 13s-16-5-17-13c-1-7 1-13 5-17l1-9z"
          fill={color}
          opacity={0.92}
        />
        <Circle cx={26} cy={27} r={4.2} fill={COLORS.chalkBg} />
        <Circle cx={38} cy={27} r={4.2} fill={COLORS.chalkBg} />
        <Circle cx={26} cy={27} r={1.8} fill={color} />
        <Circle cx={38} cy={27} r={1.8} fill={color} />
        <Polygon points="32,30 29,34 35,34" fill={COLORS.chalkBg} />
      </Svg>
    );
  }

  if (key === 'octopus') {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Path
          d="M20 27c0-9 5.5-15 12-15s12 6 12 15c0 5-2 8-4 10H24c-2-2-4-5-4-10z"
          fill={color}
          opacity={0.92}
        />
        <Path
          d="M23 36c-5 2-9 6-9 11 0 3 2.5 4.5 4.5 3M27 37c-3 5-4 11-2 15 1.5 2 4 1.5 4.5-.5M32 37c0 6 0 12 1.5 15M37 37c3 5 4 11 2 15-1.5 2-4 1.5-4.5-.5M41 36c5 2 9 6 9 11 0 3-2.5 4.5-4.5 3"
          stroke={color}
          strokeWidth={3.4}
          strokeLinecap="round"
        />
        <Circle cx={27.5} cy={25} r={2} fill={COLORS.chalkBg} />
        <Circle cx={36.5} cy={25} r={2} fill={COLORS.chalkBg} />
      </Svg>
    );
  }

  if (key === 'penguin') {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Path
          d="M32 10c-6 0-10 4.5-10 11 0 4-5 10-6 18-.5 4 2 5 4 4 1 6 5 11 12 11s11-5 12-11c2 1 4.5 0 4-4-1-8-6-14-6-18 0-6.5-4-11-10-11z"
          fill={color}
          opacity={0.92}
        />
        <Path
          d="M26 28c0-3 2.7-5 6-5s6 2 6 5c0 8-2.5 16-6 16s-6-8-6-16z"
          fill={COLORS.chalkBg}
          opacity={0.55}
        />
        <Polygon points="32,19 37,21.5 32,23.5" fill={COLORS.brass} />
      </Svg>
    );
  }

  if (key === 'chameleon') {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Path
          d="M16 40c2-11 11-18 23-18 7 0 12 3 15 8l-5 5c-4 1-9 1-14 2l-4 7h-5l2-6-6 1-3 6h-5l2-5z"
          fill={color}
          opacity={0.92}
        />
        <Path
          d="M17 39c-5 1-8 5-7 10 1 4 5 6 9 4 3-1.5 3.5-5 1-6.5-1.8-1-3.8 0-3.8 1.6"
          stroke={color}
          strokeWidth={3.2}
          strokeLinecap="round"
        />
        <Circle cx={44} cy={27} r={2.6} fill={COLORS.chalkBg} />
        <Circle cx={44} cy={27} r={1.1} fill={color} />
      </Svg>
    );
  }

  // Clean fallback naturalist paw / crest silhouette
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Circle cx={20} cy={25} r={4.8} fill={color} opacity={0.9} />
      <Circle cx={30} cy={19} r={5} fill={color} opacity={0.9} />
      <Circle cx={41} cy={21} r={4.8} fill={color} opacity={0.9} />
      <Circle cx={48} cy={30} r={4.2} fill={color} opacity={0.9} />
      <Path
        d="M22 39c0-6 5-10 11-10s11 4 11 10c0 5-4 8-11 8s-11-3-11-8z"
        fill={color}
        opacity={0.92}
      />
    </Svg>
  );
}
