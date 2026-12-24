/** Exact square-band arithmetic. Bounds keep all coordinates within safe integers. */
export const MAX_BAND = 999;
export type ModularPoint = {
  a: number; k: number; n: number; factors: number[]; layers: number[];
  covered: number[]; prime: boolean; square: boolean;
};
export function positiveMod(n: number, p: number) {
  return ((n % p) + p) % p;
}
export function forbiddenOffset(a: number, p: number) {
  return positiveMod(-a * a, p);
}
export function smallestFactors(limit: number): Uint32Array {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > (MAX_BAND + 1) ** 2 - 1)
    throw new RangeError("Invalid sieve limit");
  const spf = new Uint32Array(limit + 1);
  for (let p = 2; p <= limit; p++) {
    if (spf[p] !== 0) continue;
    spf[p] = p;
    if (p * p <= limit) for (let n = p * p; n <= limit; n += p) {
      if (spf[n] === 0) spf[n] = p;
    }
  }
  return spf;
}
export function factorWithSieve(n: number, spf: Uint32Array): number[] {
  if (!Number.isSafeInteger(n) || n < 1 || n >= spf.length) throw new RangeError("Number outside sieve");
  const fs: number[] = [];
  while (n > 1) {
    const p = spf[n];
    if (!p) throw new Error("Incomplete sieve");
    fs.push(p); n /= p;
  }
  return fs;
}
export function modularPoint(a: number, k: number, spf: Uint32Array, selected: ReadonlySet<number> | null): ModularPoint {
  if (!Number.isInteger(a) || a < 1 || a > MAX_BAND || !Number.isInteger(k) || k < 0 || k > 2 * a)
    throw new RangeError("Outside the square band");
  const n = a * a + k;
  const factors = factorWithSieve(n, spf);
  const layers = Array.from(new Set(factors)).filter(p => p <= a);
  const covered = selected === null ? layers : layers.filter(p => selected.has(p));
  return { a, k, n, factors, layers, covered, prime: factors.length === 1, square: k === 0 };
}
export function bandStats(a: number, spf: Uint32Array, selected: ReadonlySet<number> | null) {
  let primes = 0, uncovered = 0, intersections = 0;
  for (let k = 1; k <= 2 * a; k++) {
    const point = modularPoint(a, k, spf, selected);
    if (point.prime) primes++;
    if (!point.covered.length) uncovered++;
    if (point.covered.length > 1) intersections++;
  }
  return { positions: 2 * a, primes, uncovered, intersections };
}
