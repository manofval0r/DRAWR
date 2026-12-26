import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Polygon } from 'react-native-svg';
import type { VisualClue } from '@deepcut/shared';
import { C, F } from './tokens';
import { T } from './ui';

function AnimalSilhouetteSvg({ iconId, size = 26 }: { iconId: string; size?: number }) {
  switch (iconId) {
    case 'big_cat':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path
            d="M8 14L6 7l6 3.5c2-1 10-1 12 0L30 7l-2 7c2.5 3 2.5 8 0 11.5-2.5 3-6.5 4.5-10 4.5s-7.5-1.5-10-4.5C5.5 22 5.5 17 8 14z"
            fill="#f4e6b4"
          />
          <Circle cx={14} cy={18} r={1.8} fill="#1d3227" />
          <Circle cx={22} cy={18} r={1.8} fill="#1d3227" />
          <Polygon points="18,21 15.5,24 20.5,24" fill="#1d3227" />
        </Svg>
      );
    case 'safari_mammal':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path
            d="M7 27v-7c0-4 3-7 7-7h7l4-5 3 1-2 6c2 1.5 3 4 3 7v5h-3v-5h-3v5h-3v-5h-7v5H7z"
            fill="#f4e6b4"
          />
          <Path d="M25 8l3-3M27 9l4-1" stroke="#f4e6b4" strokeWidth={1.8} strokeLinecap="round" />
        </Svg>
      );
    case 'raptor_wing':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path
            d="M4 16c5-6 11-6 14-1 3-5 9-5 14 1-4 1-7 4-9 8-2.5-2.5-3.5-3-5-3s-2.5.5-5 3c-2-4-5-7-9-8z"
            fill="#f4e6b4"
          />
          <Polygon points="18,19 16,25 20,25" fill="#d5a342" />
        </Svg>
      );
    case 'ocean_fin':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path d="M6 25c4-7 10-13 18-16-2 6-1 11 4 16H6z" fill="#f4e6b4" />
          <Path d="M4 28c4-2 8 2 12 0s8 2 16 0" stroke="#9ad6c0" strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );
    case 'reptile_crest':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path d="M7 23c3-6 8-9 15-8l3-4 2 4 3-2-1 5c-2 4-6 7-13 7H7z" fill="#f4e6b4" />
          <Circle cx={24} cy={18} r={1.6} fill="#1d3227" />
        </Svg>
      );
    case 'dog_hound':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path
            d="M8 15l-2-5 6 2h10l6-2-2 5c2 2.5 2 7.5 0 11-2 3-5 4-8 4s-6-1-8-4c-2-3.5-2-8.5 0-11z"
            fill="#f4e6b4"
          />
          <Circle cx={14} cy={18} r={1.8} fill="#1d3227" />
          <Circle cx={22} cy={18} r={1.8} fill="#1d3227" />
          <Ellipse cx={18} cy={22.5} rx={2.8} ry={2} fill="#1d3227" />
        </Svg>
      );
    case 'insect_butterfly':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path
            d="M17 18C12 10 5 9 5 16c0 5 6 7 12 4zm2 0c5-8 12-9 12-2 0 5-6 7-12 4zm-2 2c-5 2-9 6-7 10 2 3 6 0 7-6zm2 0c5 2 9 6 7 10-2 3-6 0-7-6z"
            fill="#f4e6b4"
          />
          <Path d="M18 11v15" stroke="#1d3227" strokeWidth={2.2} strokeLinecap="round" />
        </Svg>
      );
    case 'primate_gorilla':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path
            d="M11 13c0-4 3-7 7-7s7 3 7 7c2 1 3 3.5 2 6-1 5-4 10-9 10s-8-5-9-10c-1-2.5 0-5 2-6z"
            fill="#f4e6b4"
          />
          <Circle cx={14.5} cy={16} r={1.8} fill="#1d3227" />
          <Circle cx={21.5} cy={16} r={1.8} fill="#1d3227" />
          <Path d="M14.5 22.5h7" stroke="#1d3227" strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );
    case 'nocturnal_owl':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path
            d="M10 12l-2-5 6 3h8l6-3-2 5c2.5 3.5 2 10-1.5 14-2 2.5-4.5 3.5-6.5 3.5s-4.5-1-6.5-3.5C8 22 7.5 15.5 10 12z"
            fill="#f4e6b4"
          />
          <Circle cx={14.5} cy={17.5} r={2.6} fill="#1d3227" />
          <Circle cx={21.5} cy={17.5} r={2.6} fill="#1d3227" />
          <Polygon points="18,19.5 16.3,22.5 19.7,22.5" fill="#d5a342" />
        </Svg>
      );
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Ellipse cx={18} cy={22} rx={7} ry={6} fill="#f4e6b4" />
          <Circle cx={11} cy={13} r={2.8} fill="#f4e6b4" />
          <Circle cx={16} cy={10} r={2.8} fill="#f4e6b4" />
          <Circle cx={21} cy={10} r={2.8} fill="#f4e6b4" />
          <Circle cx={26} cy={13} r={2.8} fill="#f4e6b4" />
        </Svg>
      );
  }
}

export const clueH = (slim: boolean) => (slim ? 34 : 58);
export function Clue({ clue, slim }: { clue: VisualClue; slim: boolean }) {
  return (
    <View accessible accessibilityLabel={`Picture clue: ${clue.hint}`} style={{ height: clueH(slim) - 6, marginBottom: 6, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.ink, borderRadius: 18, paddingHorizontal: 14, maxWidth: '100%' }}>
      <AnimalSilhouetteSvg iconId={clue.iconId} size={slim ? 24 : 40} />
      <T s={slim ? 14 : 15} lh={slim ? 14 : 18} f={slim ? F.thin : F.bold} c={C.paper} numberOfLines={2} style={{ flexShrink: 1 }}>{clue.hint}</T>
    </View>
  );
}
