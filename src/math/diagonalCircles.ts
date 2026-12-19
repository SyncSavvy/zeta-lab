import type { CanonicalDivisorPair } from "./arithmeticGeometry";

export interface DiagonalCircle {
  a: CanonicalDivisorPair;
  b: CanonicalDivisorPair;
  /** Centre (h,h), squared radius and Euclidean radius. */
  h: number;
  r2: number;
  r: number;
}

/**
 * Input: the canonical pairs of one n. On xy=n, the circle equation
 * becomes (x+y-a.sum)(x+y-b.sum)=0. Equating coefficients gives
 * h=(a.sum+b.sum)/2 and r²=(a.R+b.R)/2.
 * Keep half-integers exact. Rounding is only for display.
 */
export function diagonalCircles(pairs: readonly CanonicalDivisorPair[]): DiagonalCircle[] {
  const circles: DiagonalCircle[] = [];
  for (let i = 0; i < pairs.length; i++) {
    for (let j = i + 1; j < pairs.length; j++) {
      const a = pairs[i], b = pairs[j];
      const h = (a.sum + b.sum) / 2;
      const r2 = (a.R + b.R) / 2;
      circles.push({ a, b, h, r2, r: Math.sqrt(r2) });
    }
  }
  return circles.sort((u, v) => u.r2 - v.r2 || u.a.index - v.a.index || u.b.index - v.b.index);
}

/** The lower edge h-r can be negative, even for positive divisors. */
export function circleBounds(circles: readonly DiagonalCircle[]) {
  let lo = Infinity, hi = -Infinity;
  for (const { h, r } of circles) {
    lo = Math.min(lo, h - r);
    hi = Math.max(hi, h + r);
  }
  return circles.length ? { lo, hi } : { lo: 0, hi: 1 };
}
