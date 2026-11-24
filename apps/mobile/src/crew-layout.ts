export interface CrewPoint {
  x: number;
  y: number;
  /** Clockwise degrees from 12 o'clock (0 = top, 90 = right, 180 = bottom, 270 = left) */
  pointerAngleDeg: number;
}

/**
 * Rotates the seat list so the viewing player is always placed at index 0
 * (bottom-middle, 6 o'clock) while preserving relative clockwise turn order.
 */
export function rotateSeatsForViewer<T extends { playerId: string }>(
  seats: readonly T[],
  viewerPlayerId?: string | null,
): T[] {
  if (!viewerPlayerId) return [...seats];
  const idx = seats.findIndex((s) => s.playerId === viewerPlayerId);
  if (idx <= 0) return [...seats];
  return [...seats.slice(idx), ...seats.slice(0, idx)];
}

/**
 * Computes full-screen perimeter "Crew" coordinates for 1 to 10 players around a
 * central clock. Seat 0 ("You") is always pinned closest to the player at 6 o'clock
 * (bottom middle, 180 deg) in both portrait and landscape, while opponents fan
 * symmetrically across the upper tabletop arc around 12 o'clock (0 deg).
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
    isWideLandscape ? 28 : 54,
    arenaHeight / 2 - (isWideLandscape ? Math.min(marginY, 32) : marginY),
  );

  // Squircle exponent (n = 2.6 pushes side seats gently toward the spacious corners)
  const exp = 2 / 2.6;
  const pointAtTheta = (theta: number): CrewPoint => {
    const rawCos = Math.cos(theta);
    const rawSin = Math.sin(theta);
    const cosT = Math.abs(rawCos) < 1e-12 ? 0 : rawCos;
    const sinT = Math.abs(rawSin) < 1e-12 ? 0 : rawSin;

    const x = cx + rx * Math.sign(cosT) * Math.pow(Math.abs(cosT), exp);
    const y = cy + ry * Math.sign(sinT) * Math.pow(Math.abs(sinT), exp);

    // Exact angle from center clock to this crew seat (0 deg = 12 o'clock)
    const angleRad = Math.atan2(y - cy, x - cx);
    const rawDeg = ((angleRad * 180) / Math.PI + 90 + 360) % 360;
    const pointerAngleDeg = rawDeg >= 359.9999 || rawDeg < 0.0001 ? 0 : rawDeg;
    return { x, y, pointerAngleDeg };
  };

  // Seat 0 ("You") always anchors bottom-middle (6 o'clock = 90 deg math = 180 deg compass)
  const points: CrewPoint[] = [pointAtTheta(Math.PI / 2)];
  const opponents = count - 1;
  if (opponents === 0) return points;

  if (opponents === 1) {
    // 2 players: opponent sits directly across at 12 o'clock, matching Solo mode
    points.push(pointAtTheta(1.5 * Math.PI));
    return points;
  }

  // Span opponents symmetrically around 12 o'clock (1.5 * PI) in clockwise left->top->right order
  const spanDeg =
    opponents === 2
      ? 120
      : opponents === 3
        ? 160
        : opponents === 4
          ? 180
          : Math.min(236, 180 + (opponents - 4) * 14);
  const halfSpanRad = ((spanDeg / 2) * Math.PI) / 180;
  const startTheta = 1.5 * Math.PI - halfSpanRad;
  const stepTheta = (2 * halfSpanRad) / (opponents - 1);

  for (let k = 0; k < opponents; k++) {
    points.push(pointAtTheta(startTheta + k * stepTheta));
  }

  return points;
}
