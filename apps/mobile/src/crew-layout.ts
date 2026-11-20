export interface CrewPoint {
  x: number;
  y: number;
  /** Clockwise degrees from 12 o'clock (0 = top, 90 = right, 180 = bottom, 270 = left) */
  pointerAngleDeg: number;
}

/**
 * Computes full-screen perimeter "Crew" coordinates for 2 to 10 players around a
 * central clock using a superellipse (squircle) path that fills the phone/tablet
 * viewport corners cleanly without clipping names.
 */
export function computeCrewPositions(
  count: number,
  arenaWidth: number,
  arenaHeight: number,
  marginX = 46,
  marginY = 44,
): CrewPoint[] {
  if (count <= 0) return [];
  const cx = arenaWidth / 2;
  const cy = arenaHeight / 2;
  const isWideLandscape = arenaWidth > arenaHeight * 1.45;
  const rx = Math.max(54, arenaWidth / 2 - (isWideLandscape ? Math.max(marginX, 62) : marginX));
  const ry = Math.max(
    isWideLandscape ? 32 : 54,
    arenaHeight / 2 - (isWideLandscape ? Math.min(marginY, 34) : marginY),
  );

  // Squircle exponent (n = 2.6 pushes seats gently toward the spacious corners!)
  const exp = 2 / 2.6;
  const points: CrewPoint[] = [];

  // Portrait: start at 6 o'clock (bottom) so "You" sit right above the keyboard.
  // Wide Landscape: start at 9 o'clock (left) so 2-player & crew layouts use wide horizontal sides instead of crowding the clock vertically!
  const startAngle = isWideLandscape ? Math.PI : Math.PI / 2;

  for (let i = 0; i < count; i++) {
    const theta = (i * (2 * Math.PI)) / count + startAngle;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    const x = cx + rx * Math.sign(cosT) * Math.pow(Math.abs(cosT), exp);
    const y = cy + ry * Math.sign(sinT) * Math.pow(Math.abs(sinT), exp);

    // Exact angle from center clock to this crew seat (0 deg = 12 o'clock)
    const angleRad = Math.atan2(y - cy, x - cx);
    const pointerAngleDeg = ((angleRad * 180) / Math.PI + 90 + 360) % 360;

    points.push({ x, y, pointerAngleDeg });
  }

  return points;
}
