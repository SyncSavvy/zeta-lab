/**
 * Arithmetic Geometry Core — Divisors, Circles x² + y² = R, Gaussian Integers ℤ[i],
 * and Shared-Circle Bridges (incorporating ia.md and docs/matemática/INVESTIGACAO_MATEMATICA.md).
 *
 * Conventions:
 * - D(n) = { d ∈ ℕ⁺ : d | n }
 * - d̄ = n / d  (complementary divisor; involution T_n(d) = n/d)
 * - P(n) = { (d, d̄) : d ∈ D(n), d ≤ √n }  (canonical divisor pairs)
 * - R = d² + d̄²  (squared radius = Gaussian norm N(d + i d̄))
 * - r = √R  (geometric radius / diagonal of rectangle with area n)
 */

import { formatSqrt, gcd, getDivisores, getParesDivisores, getPrimeFactorCounts } from "./divisor";
import {
  computePairTransformations,
  type PairTransformationMetrics,
} from "./arithmeticTransformations";
import type { Complex } from "../types/math";

/**
 * Stable visual color palette shared across 2D plot, 3D orbital model, triangles,
 * solutions table, complex plane projection, and mathematical inspector.
 */
export const PAIR_COLORS: readonly string[] = [
  "#b6db00", // chartreuse / lime (matches reference outer ring)
  "#38bdf8", // cyan / sky (matches reference inner/selected ring)
  "#a78bfa", // violet
  "#fb7185", // rose
  "#fbbf24", // amber
  "#34d399", // emerald
  "#60a5fa", // blue
  "#f472b6", // pink
];

export function getPairColor(index: number): string {
  return PAIR_COLORS[index % PAIR_COLORS.length];
}

export interface CanonicalDivisorPair {
  index: number;
  d: number;
  dBar: number;
  n: number;
  /** Squared radius R = d² + d̄² = N(d + i d̄). */
  R: number;
  /** Geometric radius r = √R. */
  r: number;
  rExactStr: string;
  /** Algebraic sum s = d + d̄; satisfies R = s² − 2n. */
  sum: number;
  /** Imbalance δ = d̄ − d ≥ 0; satisfies R − 2n = δ². */
  diff: number;
  /** Gaussian integer z = d + i d̄. */
  gaussian: Complex;
  /** Normalized point on unit circle u = z / |z|. */
  unitVector: Complex;
  /** Polar angle θ = atan2(d̄, d) in radians. */
  thetaRad: number;
  thetaDeg: number;
  /** Trigonometric tangent tan(θ) = d̄ / d (equals ray slope). */
  tanTheta: number;
  /** Slope of tangent line to circle x² + y² = R at (d, d̄): -d / d̄. */
  circleTangentSlope: number;
  rectangleArea: number;
  triangleArea: number;
  color: string;
  /** True iff R = d² + d̄² = c² for an integer c (Pythagorean triple (d, d̄, c)). */
  isPythagorean: boolean;
  /** Exact integer hypotenuse c when isPythagorean is true, else null. */
  pythagoreanC: number | null;
  /** True iff (d, d̄, c) is a primitive Pythagorean triple (gcd(d, d̄) = 1). */
  isPrimitivePythagorean: boolean;
  /** Common factor k = gcd(d, d̄) when isPythagorean is true (1 for primitive). */
  pythagoreanScale: number | null;
  /** Unified trigonometric, Gaussian double-angle, equilibrium & hyperbolic invariants. */
  transformations: PairTransformationMetrics;
}

export function getCanonicalDivisorPairs(n: number): CanonicalDivisorPair[] {
  const pairs = getParesDivisores(n);
  return pairs.map(([d, dBar], index) => {
    const R = d * d + dBar * dBar;
    const r = Math.sqrt(R);
    const roundedC = Math.round(r);
    const isPythagorean = roundedC * roundedC === R;
    const scale = isPythagorean ? gcd(d, dBar) : null;
    const thetaRad = Math.atan2(dBar, d);
    const transformations = computePairTransformations(d, dBar);
    return {
      index,
      d,
      dBar,
      n,
      R,
      r,
      rExactStr: formatSqrt(R),
      sum: d + dBar,
      diff: dBar - d,
      gaussian: { re: d, im: dBar },
      unitVector: { re: d / r, im: dBar / r },
      thetaRad,
      thetaDeg: (thetaRad * 180) / Math.PI,
      tanTheta: dBar / d,
      circleTangentSlope: -d / dBar,
      rectangleArea: n,
      triangleArea: n / 2,
      color: getPairColor(index),
      isPythagorean,
      pythagoreanC: isPythagorean ? roundedC : null,
      isPrimitivePythagorean: isPythagorean && scale === 1,
      pythagoreanScale: scale,
      transformations,
    };
  });
}

/** Fast check for all Pythagorean triples (d, d̄, c) formed by divisor pairs of n. */
export function getPythagoreanDivisorTriples(n: number): {
  a: number;
  b: number;
  c: number;
  primitive: boolean;
  scale: number;
}[] {
  const out: { a: number; b: number; c: number; primitive: boolean; scale: number }[] = [];
  for (let d = 1; d * d <= n; d++) {
    if (n % d !== 0) continue;
    const dBar = n / d;
    const R = d * d + dBar * dBar;
    const c = Math.round(Math.sqrt(R));
    if (c * c === R) {
      const k = gcd(d, dBar);
      out.push({ a: d, b: dBar, c, primitive: k === 1, scale: k });
    }
  }
  return out;
}

/**
 * Strictly positive unordered representations a² + b² = R with 1 ≤ a ≤ b.
 * Excludes axis points (a = 0 or b = 0) which do not form positive-area divisor pairs.
 */
export interface PositiveSumOfSquaresRep {
  a: number;
  b: number;
  /** Associated natural number / rectangular area n = a · b. */
  n: number;
  sum: number;
  diff: number;
  R: number;
}

export interface CircleRepresentationAnalysis {
  R: number;
  r: number;
  rExactStr: string;
  /** Strictly positive unordered pairs (a, b) with 1 ≤ a ≤ b and a² + b² = R. */
  positivePairs: PositiveSumOfSquaresRep[];
  /** Axis representations (0, k) if R = k² is a perfect square. */
  axisRepresentations: [number, number][];
  /** Jacobi's exact count r₂(R) of signed ordered integer solutions (x, y) ∈ ℤ². */
  r2SignedOrdered: number;
  /** Exact formula k(R) = |A(R)| = (r₂(R) − 4 I_□(R) + 4 I_{2□}(R)) / 8. */
  kFormula: number;
  isSquareR: boolean;
  isDoubleSquareR: boolean;
  factors: { prime: number; power: number }[];
  hasValidSumOfSquares: boolean;
}

export function analyzeCircleR(R: number): CircleRepresentationAnalysis {
  if (!Number.isInteger(R) || R < 1) {
    return {
      R,
      r: 0,
      rExactStr: "0",
      positivePairs: [],
      axisRepresentations: [],
      r2SignedOrdered: 0,
      kFormula: 0,
      isSquareR: false,
      isDoubleSquareR: false,
      factors: [],
      hasValidSumOfSquares: false,
    };
  }

  const factors = getPrimeFactorCounts(R);
  let valid = true;
  let prod1Mod4 = 1;
  for (const { prime, power } of factors) {
    if (prime % 4 === 3 && power % 2 === 1) {
      valid = false;
    } else if (prime % 4 === 1) {
      prod1Mod4 *= power + 1;
    }
  }

  const r2SignedOrdered = valid ? 4 * prod1Mod4 : 0;
  const sRoot = Math.round(Math.sqrt(R));
  const isSquareR = sRoot * sRoot === R;
  const halfRoot = R % 2 === 0 ? Math.round(Math.sqrt(R / 2)) : -1;
  const isDoubleSquareR = R % 2 === 0 && 2 * halfRoot * halfRoot === R;

  const kFormula = valid
    ? (r2SignedOrdered - (isSquareR ? 4 : 0) + (isDoubleSquareR ? 4 : 0)) / 8
    : 0;

  const positivePairs: PositiveSumOfSquaresRep[] = [];
  const axisRepresentations: [number, number][] = [];

  if (valid) {
    if (isSquareR) {
      axisRepresentations.push([0, sRoot]);
    }
    const maxA = Math.floor(Math.sqrt(R / 2));
    for (let a = 1; a <= maxA; a++) {
      const b2 = R - a * a;
      const b = Math.round(Math.sqrt(b2));
      if (b >= a && b * b === b2) {
        positivePairs.push({
          a,
          b,
          n: a * b,
          sum: a + b,
          diff: b - a,
          R,
        });
      }
    }
  }

  return {
    R,
    r: Math.sqrt(R),
    rExactStr: formatSqrt(R),
    positivePairs,
    axisRepresentations,
    r2SignedOrdered,
    kFormula,
    isSquareR,
    isDoubleSquareR,
    factors,
    hasValidSumOfSquares: valid,
  };
}

/**
 * Find all shared circles R ≤ maxR that bridge at least `minAreas` distinct natural numbers.
 */
export function findSharedCircles(
  maxR = 500,
  minAreas = 2
): CircleRepresentationAnalysis[] {
  const results: CircleRepresentationAnalysis[] = [];
  for (let R = 2; R <= maxR; R++) {
    const info = analyzeCircleR(R);
    if (info.positivePairs.length >= minAreas) {
      results.push(info);
    }
  }
  return results;
}

/**
 * Brahmagupta–Fibonacci composition of two sums of squares:
 * (a² + b²)(c² + d²) = (ac − bd)² + (ad + bc)² = (ac + bd)² + (ad − bc)²
 */
export function brahmaguptaCompose(
  a: number,
  b: number,
  c: number,
  d: number
): {
  R1: number;
  R2: number;
  productR: number;
  rep1: { x: number; y: number; area: number };
  rep2: { x: number; y: number; area: number };
  areDistinctPositive: boolean;
} {
  const R1 = a * a + b * b;
  const R2 = c * c + d * d;
  const x1 = Math.abs(a * c - b * d);
  const y1 = Math.abs(a * d + b * c);
  const [p1, q1] = x1 <= y1 ? [x1, y1] : [y1, x1];

  const x2 = Math.abs(a * c + b * d);
  const y2 = Math.abs(a * d - b * c);
  const [p2, q2] = x2 <= y2 ? [x2, y2] : [y2, x2];

  const areDistinctPositive = p1 > 0 && p2 > 0 && (p1 !== p2 || q1 !== q2);

  return {
    R1,
    R2,
    productR: R1 * R2,
    rep1: { x: p1, y: q1, area: p1 * q1 },
    rep2: { x: p2, y: q2, area: p2 * q2 },
    areDistinctPositive,
  };
}

// ---------------------------------------------------------------------------
// Exact BigInt Bidirectional Bridge Solvers (INVESTIGACAO_MATEMATICA.md §5 & §11)
// ---------------------------------------------------------------------------

/** Exact integer square root floor(√n) for BigInt n >= 0. */
export function bigintIsqrt(n: bigint): bigint {
  if (n < 0n) throw new RangeError("Square root of negative BigInt");
  if (n < 2n) return n;
  let x = n;
  let y = (x + 1n) >> 1n;
  while (y < x) {
    x = y;
    y = (x + n / x) >> 1n;
  }
  return x;
}

export interface BridgeWitnessBigInt {
  R: bigint;
  n: bigint;
  m: bigint;
  pairN: [bigint, bigint];
  pairM: [bigint, bigint];
  sumN: bigint;
  sumM: bigint;
}

/**
 * Algorithm 1 (Spectral intersection): enumerates divisors of n and m using BigInt
 * and intersects R(n) ∩ R(m).
 */
export function findBridgesByDivisorsBigInt(
  nInput: bigint,
  mInput: bigint
): BridgeWitnessBigInt[] {
  if (nInput < 1n || mInput < 1n || nInput === mInput) return [];
  const mapN = new Map<bigint, [bigint, bigint]>();
  const limN = bigintIsqrt(nInput);
  for (let d = 1n; d <= limN; d++) {
    if (nInput % d === 0n) {
      const dBar = nInput / d;
      mapN.set(d * d + dBar * dBar, [d, dBar]);
    }
  }

  const out: BridgeWitnessBigInt[] = [];
  const limM = bigintIsqrt(mInput);
  for (let c = 1n; c <= limM; c++) {
    if (mInput % c === 0n) {
      const cBar = mInput / c;
      const R = c * c + cBar * cBar;
      const pairN = mapN.get(R);
      if (pairN) {
        out.push({
          R,
          n: nInput,
          m: mInput,
          pairN,
          pairM: [c, cBar],
          sumN: pairN[0] + pairN[1],
          sumM: c + cBar,
        });
      }
    }
  }

  return out.sort((a, b) => (a.R < b.R ? -1 : a.R > b.R ? 1 : 0));
}

/**
 * Algorithm 2 (Difference-Factorization Theorem — INVESTIGACAO_MATEMATICA.md §11):
 * Finds ALL shared circles R between distinct n and m without enumerating D(n) or D(m),
 * by factoring h = |n - m| / 2 = u · v.
 */
export function findBridgesByDifferenceBigInt(
  nInput: bigint,
  mInput: bigint,
  maxTrialDivisor = 2_000_000n
): BridgeWitnessBigInt[] {
  if (nInput < 1n || mInput < 1n || nInput === mInput) return [];
  // Parity theorem: n ~ m implies n ≡ m (mod 2)
  if ((nInput & 1n) !== (mInput & 1n)) return [];

  const swapped = nInput < mInput;
  const hi = swapped ? mInput : nInput;
  const lo = swapped ? nInput : mInput;
  const h = (hi - lo) >> 1n; // h = (hi - lo) / 2 > 0

  const seenR = new Set<bigint>();
  const out: BridgeWitnessBigInt[] = [];
  const limH = bigintIsqrt(h);
  const loopLimit = limH < maxTrialDivisor ? limH : maxTrialDivisor;

  for (let u = 1n; u <= loopLimit; u++) {
    if (h % u !== 0n) continue;
    const v = h / u;
    if (v <= u) continue; // Need t = v - u > 0

    const s = u + v;
    const t = v - u;

    const deltaHi = s * s - 4n * hi;
    const deltaLo = t * t - 4n * lo;
    if (deltaHi < 0n || deltaLo < 0n) continue;

    const rootHi = bigintIsqrt(deltaHi);
    const rootLo = bigintIsqrt(deltaLo);
    if (rootHi * rootHi !== deltaHi || rootLo * rootLo !== deltaLo) continue;

    // Parity check: s ≡ rootHi (mod 2) and t ≡ rootLo (mod 2)
    if ((s & 1n) !== (rootHi & 1n) || (t & 1n) !== (rootLo & 1n)) continue;

    const a = (s - rootHi) >> 1n;
    const b = (s + rootHi) >> 1n;
    const c = (t - rootLo) >> 1n;
    const d = (t + rootLo) >> 1n;

    if (a < 1n || c < 1n) continue;
    const R = s * s - 2n * hi;
    if (seenR.has(R)) continue;
    seenR.add(R);

    out.push({
      R,
      n: nInput,
      m: mInput,
      pairN: swapped ? [c, d] : [a, b],
      pairM: swapped ? [a, b] : [c, d],
      sumN: swapped ? t : s,
      sumM: swapped ? s : t,
    });
  }

  return out.sort((a, b) => (a.R < b.R ? -1 : a.R > b.R ? 1 : 0));
}

/**
 * Returns all integers m ≠ n that share at least one circle R ∈ R(n) with n.
 */
export function findCircleNeighborsOfN(n: number): {
  R: number;
  pairOfN: [number, number];
  partners: { m: number; pairOfM: [number, number] }[];
}[] {
  const pairs = getParesDivisores(n);
  const res: {
    R: number;
    pairOfN: [number, number];
    partners: { m: number; pairOfM: [number, number] }[];
  }[] = [];

  for (const [d, dBar] of pairs) {
    const R = d * d + dBar * dBar;
    const analysis = analyzeCircleR(R);
    const partners = analysis.positivePairs
      .filter((p) => p.n !== n)
      .map((p) => ({ m: p.n, pairOfM: [p.a, p.b] as [number, number] }));
    res.push({ R, pairOfN: [d, dBar], partners });
  }
  return res;
}

/** Exact circle count theorem check: |R(n)| = ceil(τ(n) / 2). */
export function getExpectedCircleCount(n: number): number {
  const tau = getDivisores(n).length;
  return Math.ceil(tau / 2);
}
