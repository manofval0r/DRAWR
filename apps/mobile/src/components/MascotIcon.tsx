import React from 'react';
import Svg, { Circle, Ellipse, Path, Polygon, Rect } from 'react-native-svg';
import type { MascotId } from '@deepcut/shared';

interface MascotIconProps {
  mascot: MascotId;
  size?: number;
}

export function MascotIcon({ mascot, size = 22 }: MascotIconProps) {
  switch (mascot) {
    case 'plane':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M3 11.5L21 4l-4.5 16-5-4.5L7.5 19v-5.5L3 11.5z"
            fill="#f7f2e7"
            stroke="#22303e"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <Path d="M21 4L11.5 15.5" stroke="#c53a27" strokeWidth={1.4} />
        </Svg>
      );
    case 'owl':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x={5} y={5} width={14} height={15} rx={6} fill="#c99e6b" stroke="#22303e" strokeWidth={1.6} />
          <Circle cx={9.5} cy={11} r={2.6} fill="#fffdf8" stroke="#22303e" strokeWidth={1.3} />
          <Circle cx={14.5} cy={11} r={2.6} fill="#fffdf8" stroke="#22303e" strokeWidth={1.3} />
          <Circle cx={9.5} cy={11} r={1} fill="#22303e" />
          <Circle cx={14.5} cy={11} r={1} fill="#22303e" />
          <Polygon points="12,13 10.5,15.5 13.5,15.5" fill="#e5a934" stroke="#22303e" strokeWidth={1} />
        </Svg>
      );
    case 'eraser':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x={4} y={6} width={16} height={12} rx={3} fill="#f2a6a6" stroke="#22303e" strokeWidth={1.6} />
          <Rect x={4} y={13} width={16} height={5} rx={1.5} fill="#7da7d9" stroke="#22303e" strokeWidth={1.4} />
          <Path d="M8.5 9.5h2M13.5 9.5h2" stroke="#22303e" strokeWidth={1.5} strokeLinecap="round" />
        </Svg>
      );
    case 'mug':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x={5} y={8} width={11} height={11} rx={2.5} fill="#f7f1e3" stroke="#22303e" strokeWidth={1.6} />
          <Path d="M16 10h2.5a2 2 0 0 1 0 4H16" stroke="#22303e" strokeWidth={1.6} />
          <Path d="M8.5 5c0-1 1-1.5 1-2.5M12 5c0-1 1-1.5 1-2.5" stroke="#8e6419" strokeWidth={1.4} strokeLinecap="round" />
        </Svg>
      );
    case 'cassette':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x={3} y={6} width={18} height={12} rx={2.5} fill="#e57356" stroke="#22303e" strokeWidth={1.6} />
          <Rect x={6} y={9} width={12} height={5} rx={1} fill="#fbf6ec" stroke="#22303e" strokeWidth={1.1} />
          <Circle cx={9.5} cy={11.5} r={1.4} fill="#22303e" />
          <Circle cx={14.5} cy={11.5} r={1.4} fill="#22303e" />
        </Svg>
      );
    case 'mask':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M3 10c4-3 14-3 18 0l-2 6c-3 1.5-5 0-7-2-2 2-4 3.5-7 2l-2-6z" fill="#3a6ea5" stroke="#22303e" strokeWidth={1.6} />
          <Ellipse cx={8.5} cy={12} rx={2.2} ry={1.3} fill="#fffdf8" />
          <Ellipse cx={15.5} cy={12} rx={2.2} ry={1.3} fill="#fffdf8" />
        </Svg>
      );
  }
}
