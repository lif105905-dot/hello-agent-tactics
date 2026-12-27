import { HexCoord } from '../types/game';

export const BOARD_ROWS = 4;
export const BOARD_COLS = 6;
export const PLAYER_MIN_ROW = 2; // rows 2-3 are player side; 0-1 are enemy side

export function isValidHex(row: number, col: number): boolean {
  return row >= 0 && row < BOARD_ROWS && col >= 0 && col < BOARD_COLS;
}

export function hexKey(row: number, col: number): string {
  return `${row},${col}`;
}

/**
 * Odd-r offset coordinates to cube coordinates for exact hex distance.
 */
function offsetToCube(row: number, col: number): { x: number; y: number; z: number } {
  const x = col - Math.floor((row - (row & 1)) / 2);
  const z = row;
  const y = -x - z;
  return { x, y, z };
}

export function hexDistance(a: HexCoord, b: HexCoord): number {
  const ca = offsetToCube(a.row, a.col);
  const cb = offsetToCube(b.row, b.col);
  return Math.max(Math.abs(ca.x - cb.x), Math.abs(ca.y - cb.y), Math.abs(ca.z - cb.z));
}

export function getHexNeighbors(row: number, col: number): HexCoord[] {
  const isOdd = (row & 1) === 1;
  const deltas = isOdd
    ? [
        [-1, 0],
        [-1, 1],
        [0, -1],
        [0, 1],
        [1, 0],
        [1, 1],
      ]
    : [
        [-1, -1],
        [-1, 0],
        [0, -1],
        [0, 1],
        [1, -1],
        [1, 0],
      ];

  const result: HexCoord[] = [];
  for (const [dr, dc] of deltas) {
    const nr = row + dr;
    const nc = col + dc;
    if (isValidHex(nr, nc)) {
      result.push({ row: nr, col: nc });
    }
  }
  return result;
}

export function areHexesAdjacent(a: HexCoord, b: HexCoord): boolean {
  return hexDistance(a, b) === 1;
}

/**
 * Finds the next unoccupied neighbor hex stepping toward `goal`, avoiding `occupied`.
 * Uses BFS on the compact 24-hex grid for optimal obstacle avoidance.
 */
export function findNextStep(
  start: HexCoord,
  goal: HexCoord,
  occupied: Set<string>,
): HexCoord | null {
  if (hexDistance(start, goal) <= 1) return null;

  const queue: { pos: HexCoord; firstStep: HexCoord | null }[] = [{ pos: start, firstStep: null }];
  const visited = new Set<string>([hexKey(start.row, start.col)]);

  let bestFallback: { step: HexCoord; dist: number } | null = null;

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const neighbors = getHexNeighbors(curr.pos.row, curr.pos.col);

    // Sort neighbors by distance to goal for natural deterministic pathing
    neighbors.sort((n1, n2) => hexDistance(n1, goal) - hexDistance(n2, goal));

    for (const next of neighbors) {
      const k = hexKey(next.row, next.col);
      if (next.row === goal.row && next.col === goal.col) {
        return curr.firstStep;
      }
      if (visited.has(k) || occupied.has(k)) continue;
      visited.add(k);

      const firstStep = curr.firstStep ?? next;
      const d = hexDistance(next, goal);
      if (!bestFallback || d < bestFallback.dist) {
        bestFallback = { step: firstStep, dist: d };
      }
      queue.push({ pos: next, firstStep });
    }
  }

  return bestFallback ? bestFallback.step : null;
}

/**
 * Pointy-top odd-r hex center in canvas coordinates.
 */
export function hexToPixel(
  row: number,
  col: number,
  radius: number,
  originX: number,
  originY: number,
): { x: number; y: number } {
  const hexWidth = Math.sqrt(3) * radius;
  const hexHeight = 2 * radius;
  const x = originX + col * hexWidth + ((row & 1) === 1 ? hexWidth / 2 : 0);
  const y = originY + row * (hexHeight * 0.75);
  return { x, y };
}

/**
 * Continuous fractional (row, col) to pixel for smooth 60fps unit movement lerp.
 */
export function continuousHexToPixel(
  row: number,
  col: number,
  radius: number,
  originX: number,
  originY: number,
): { x: number; y: number } {
  const r0 = Math.floor(row);
  const r1 = Math.ceil(row);
  const fracR = row - r0;
  const p0 = hexToPixel(r0, col, radius, originX, originY);
  if (r0 === r1) return p0;
  const p1 = hexToPixel(r1, col, radius, originX, originY);
  return {
    x: p0.x + (p1.x - p0.x) * fracR,
    y: p0.y + (p1.y - p0.y) * fracR,
  };
}

export function getHexPolygonPoints(cx: number, cy: number, radius: number): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    pts.push({
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    });
  }
  return pts;
}
