// Coordinates are real exponents. Only integer exponents label lattice points.
export const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);

export function latticePoint(k: number, primes: number[]) {
  const point = primes.map((p) => {
    let power = 0;
    while (k > 1 && k % p === 0) {
      k /= p;
      power++;
    }
    return power;
  });
  return k === 1 ? point : null;
}

export function boxEdges(lo: number[], hi: number[]) {
  const corners = Array.from({ length: 8 }, (_, mask) => lo.map((x, i) => (mask & (1 << i) ? hi[i] : x)));
  const edges: [number[], number[]][] = [];
  corners.forEach((v, mask) => {
    for (const bit of [1, 2, 4]) if (!(mask & bit)) edges.push([v, corners[mask | bit]]);
  });
  return edges;
}

// Intersect W·x = level with all 12 edges. Positive weights make xy a
// one-to-one projection of each plane, even for a degenerate box.
export function section(edges: ReturnType<typeof boxEdges>, w: number[], level: number) {
  const pts: number[][] = [];
  const eps = 1e-10;
  for (const [u, v] of edges) {
    const start = dot(u, w),
      span = dot(v, w) - start;
    if (level < start - eps || level > start + span + eps) continue;
    const t = span ? Math.max(0, Math.min(1, (level - start) / span)) : 0;
    const q = u.map((x, i) => x + (v[i] - x) * t);
    if (!pts.some((p) => p.every((x, i) => Math.abs(x - q[i]) < eps))) pts.push(q);
  }
  const center = [0, 1].map((i) => pts.reduce((s, p) => s + p[i], 0) / (pts.length || 1));
  const angle = (p: number[]) => Math.atan2(p[1] - center[1], p[0] - center[0]);
  return pts.sort((a, b) => angle(a) - angle(b));
}
