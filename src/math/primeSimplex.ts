export type AxisCount = 3 | 4;
export type Position = [number, number, number];

export interface SimplexPoint {
  n: number;
  factors: number[];
  exponents: number[];
  position: Position;
}

// Orthonormal rows perpendicular to (1,…,1). Translation along that diagonal
// disappears, but distances *within* a fixed Ω layer are preserved.
function project(exponents: number[]): Position {
  const [a, b, c, d = 0] = exponents;
  return [
    (b - a) / Math.sqrt(2),
    (2 * c - a - b) / Math.sqrt(6),
    exponents.length === 4 ? (a + b + c - 3 * d) / Math.sqrt(12) : 0,
  ];
}

// The first d unit vectors are the reference frame, not a bound on the
// available primes. Keep the requested support, then fill with small primes.
export function primeSimplex(count: AxisCount, required: readonly number[] = []) {
  const base = [2, 3, 5, 7].slice(0, count);
  const axes = [...new Set([...required, ...base])].slice(0, count).sort((a, b) => a - b);
  const added = axes.filter((p) => !base.includes(p));
  const removed = base.filter((p) => !axes.includes(p));
  const point = (...factors: number[]): SimplexPoint => {
    const exponents = axes.map((p) => factors.filter((f) => f === p).length);
    return {
      n: factors.reduce((n, p) => n * p, 1),
      factors,
      exponents,
      position: project(exponents),
    };
  };
  const origin = point();
  const primes = axes.map((p) => point(p));
  const squares = axes.map((p) => point(p, p));
  const edges = axes.flatMap((p, i) =>
    axes.slice(i + 1).map((q, j) => ({ i, j: i + 1 + j, middle: point(p, q) })),
  );
  const products = [...squares, ...edges.map((e) => e.middle)].sort((u, v) => u.n - v.n);
  return {
    axes,
    added,
    removed,
    primes,
    squares,
    edges,
    products,
    points: [origin, ...primes, ...products],
  };
}

export function rotate([x, y, z]: Position, yaw: number, pitch: number): Position {
  const depth = z * Math.cos(yaw) - x * Math.sin(yaw);
  return [
    x * Math.cos(yaw) + z * Math.sin(yaw),
    y * Math.cos(pitch) - depth * Math.sin(pitch),
    y * Math.sin(pitch) + depth * Math.cos(pitch),
  ];
}
