import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { encodeQrMatrix } from '../qr-matrix';
import { C } from '../far/tokens';

export function QrCodeSvg({
  value,
  size = 188,
  color = C.ink,
  backgroundColor = C.paper,
}: {
  value: string;
  size?: number;
  color?: string;
  backgroundColor?: string;
}) {
  const matrix = useMemo(() => encodeQrMatrix(value), [value]);
  const count = matrix.length;
  const quiet = 4; // scanners need four clear modules round the edge
  const total = count + quiet * 2;

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 14,
        overflow: 'hidden',
        borderWidth: 2.5,
        borderColor: C.ink,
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
