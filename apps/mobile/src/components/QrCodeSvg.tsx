import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { encodeQrMatrix } from '../qr-matrix';
import { COLORS } from '../theme';

export function QrCodeSvg({
  value,
  size = 188,
  color = COLORS.ink,
  backgroundColor = '#fffdf7',
}: {
  value: string;
  size?: number;
  color?: string;
  backgroundColor?: string;
}) {
  const matrix = useMemo(() => encodeQrMatrix(value), [value]);
  const count = matrix.length;
  const quiet = 2;
  const total = count + quiet * 2;

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 14,
        overflow: 'hidden',
        borderWidth: 2.5,
        borderColor: COLORS.ink,
        backgroundColor,
      }}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${total} ${total}`}>
        <Rect width={total} height={total} fill={backgroundColor} />
        {matrix.map((row, r) =>
          row.map((dark, c) =>
            dark ? (
              <Rect key={`${r}-${c}`} x={c + quiet} y={r + quiet} width={1.03} height={1.03} fill={color} />
            ) : null,
          ),
        )}
      </Svg>
    </View>
  );
}
