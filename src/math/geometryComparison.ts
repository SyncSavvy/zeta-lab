import {
  continuousChain,
  sampleLayers,
  syncedChain,
  maxTime,
} from "./continuousLayers";

type Vector = { x: number; y: number };
type Link = { from: Vector; to: Vector };
const tau = 2 * Math.PI;
const squared = (v: Vector) => v.x ** 2 + v.y ** 2;
const link = (s?: Link) =>
  s ? { x: s.to.x - s.from.x, y: s.to.y - s.from.y } : { x: 0, y: 0 };
const difference = (a: Vector, b: Vector) => ({ x: a.x - b.x, y: a.y - b.y });

// Raw forward DFT. Indices are layer positions, not samples in time.
export function transform(values: Vector[], inverse = false) {
  const m = values.length;
  return values.map((_, k) => {
    let x = 0,
      y = 0;
    values.forEach((v, j) => {
      const angle = ((inverse ? 1 : -1) * tau * k * j) / m;
      x += v.x * Math.cos(angle) - v.y * Math.sin(angle);
      y += v.y * Math.cos(angle) + v.x * Math.sin(angle);
    });
    return inverse ? { x: x / m, y: y / m } : { x, y };
  });
}

export function energies(vectors: Vector[]) {
  const m = vectors.length;
  let x = 0,
    y = 0,
    individual = 0;
  for (const v of vectors) {
    x += v.x;
    y += v.y;
    individual += squared(v);
  }
  const global = squared({ x, y });
  return {
    dx: x,
    dy: y,
    individual,
    global,
    interference: global - individual,
    coherence: individual <= 1e-20 ? null : global / (m * individual),
  };
}

export function compareAt(x: number, moving: boolean) {
  if (!(x >= 1 && x <= maxTime)) throw new RangeError("Time out of range");
  const h = continuousChain(x, sampleLayers(x, "integer", 1), moving);
  const s = syncedChain(x, moving);
  // Before a square, the harmonic chain has no newborn. Pad it by a zero vector.
  const rows = s.steps.map((step, j) => {
    const harmonic = link(h.steps[j]),
      synced = link(step);
    const delta = difference(harmonic, synced);
    return { a: step.a, harmonic, synced, delta, energy: squared(delta) };
  });
  return { x, moving, rows, ...energies(rows.map((r) => r.delta)) };
}

export function spectrum(data: ReturnType<typeof compareAt>) {
  const bins = transform(data.rows.map((r) => r.delta));
  const restored = transform(bins, true);
  const powers = bins.map((v) => squared(v) / bins.length);
  return {
    bins,
    powers,
    parseval: Math.abs(powers.reduce((a, b) => a + b, 0) - data.individual),
    error: Math.max(
      ...restored.map((v, j) =>
        Math.sqrt(squared(difference(v, data.rows[j].delta))),
      ),
    ),
  };
}

// Integer scan only. A collision concerns the modulus, not equality of vectors.
export function scan(moving: boolean) {
  const samples = Array.from({ length: maxTime }, (_, j) => {
    const { x, dx, dy, global, individual, interference, coherence } =
      compareAt(j + 1, moving);
    return {
      x,
      dx,
      dy,
      global,
      individual,
      interference,
      coherence,
      d: Math.sqrt(global),
    };
  });
  const sorted = samples.slice().sort((a, b) => a.d - b.d);
  const collisions: [number, number][] = [];
  for (let j = 0; j < sorted.length; j++) {
    for (
      let k = j + 1;
      k < sorted.length && sorted[k].d - sorted[j].d <= 1e-9;
      k++
    ) {
      if (Math.abs(sorted[k].individual - sorted[j].individual) > 1e-8)
        collisions.push(
          [sorted[j].x, sorted[k].x].sort((a, b) => a - b) as [number, number],
        );
    }
  }
  collisions.sort(([a, b], [c, d]) => a - c || b - d);
  const sameVector = collisions.filter(
    ([a, b]) =>
      Math.hypot(
        samples[a - 1].dx - samples[b - 1].dx,
        samples[a - 1].dy - samples[b - 1].dy,
      ) <= 1e-9,
  );
  return {
    samples,
    collisions,
    sameVector,
    closest: sorted.find((s) => s.individual > 1e-20),
  };
}

export function modular(n: number) {
  if (!Number.isInteger(n) || n < 1 || n > maxTime)
    throw new RangeError("Integer out of range");
  const clocks = sampleLayers(n, "integer", 1)
    .slice(1)
    .map((a) => {
      const r = n % a;
      return {
        a,
        r,
        angle: (tau * r) / a,
        chord: 2 * Math.sin((Math.PI * r) / a),
        u: r === 0 ? Math.log(n / (a * a)) : null,
      };
    });
  return { clocks, product: clocks.reduce((p, c) => p * c.chord, 1) };
}

export function smoothBirth(x: number) {
  const a = Math.ceil(Math.sqrt(x));
  const u = Math.max(0, x - a * a + 1);
  return { a, u, w: u * u * (3 - 2 * u) };
}

// Experimental choice: successive local quarter turns about X,Y,Z in a cycle.
type Quaternion = [number, number, number, number];
function multiply(
  [w, x, y, z]: Quaternion,
  [a, b, c, d]: Quaternion,
): Quaternion {
  return [
    w * a - x * b - y * c - z * d,
    w * b + x * a + y * d - z * c,
    w * c - x * d + y * a + z * b,
    w * d + x * c - y * b + z * a,
  ];
}
export function rotations3d(x: number, reverse: boolean) {
  const rotations = sampleLayers(x, "integer", 1).map((a) => {
    const half = ((x - a * a) * Math.PI) / (4 * a);
    const q: Quaternion = [Math.cos(half), 0, 0, 0];
    q[1 + ((a - 1) % 3)] = Math.sin(half);
    return q;
  });
  return (reverse ? rotations.reverse() : rotations).reduce(multiply);
}
