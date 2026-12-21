/**
 * Symmetric Factor Chords, √2 Representation of Natural Numbers,
 * and Exploratory Chord Interference Superposition — Pure Math Core
 *
 * Conventions:
 * - For each unordered canonical factor pair (a, b) of n with a * b = n and 1 <= a <= b:
 *   - Endpoints: A = (a, b), B = (b, a)
 *   - Integer difference coefficient: k = b - a = |b - a| >= 0
 *   - Chord length: d = √((b-a)² + (a-b)²) = k√2,  d² = 2k² (exact integer)
 *   - Midpoint: M = (c, c) with c = (a + b) / 2
 *   - Fundamental identity: n = c² - d²/8  <=>  8n = 2(a + b)² - d² (verified in BigInt)
 *   - NOTE: Midpoint M = (c, c) of ONE chord is strictly distinct from the center
 *     C = (h, h) of a diagonal circle passing through TWO distinct pairs, where h = c₁ + c₂.
 */

import { getCanonicalDivisorPairs, type CanonicalDivisorPair } from "./arithmeticGeometry";
import { gcd } from "./divisor";

export interface SymmetricChord {
  pairIndex: number;
  n: number;
  a: number;
  b: number;
  /** Endpoints A = (a, b) and B = (b, a) */
  A: [number, number];
  B: [number, number];
  /** Integer coefficient k = b - a >= 0 */
  k: number;
  /** Exact squared length d² = 2k² (BigInt & number) */
  dSquaredBig: bigint;
  dSquared: number;
  /** Decimal length d = k * √2 */
  length: number;
  /** Exact text label: "0", "√2", or "${k}√2" */
  exactLabel: string;
  /** Exact LaTeX label: "0", "\\sqrt{2}", or "${k}\\sqrt{2}" */
  latexLabel: string;
  /** Midpoint coordinate c = (a + b) / 2 so M = (c, c) */
  c: number;
  /** Exact numerator 2c = a + b in BigInt */
  twoCBig: bigint;
  midpoint: [number, number];
  /** c² and d²/8 values for dynamic numeric substitution n = c² - d²/8 */
  cSquared: number;
  dSquaredOver8: number;
  /** Exact BigInt verification of 8n === 2(a+b)² - d² */
  identityExactBigInt: boolean;
  /** True iff a === b (k = 0, degenerate point (a, a) with d = 0) */
  isDegenerate: boolean;
  /** Pythagorean right-angle corner P_low = (a, a) and mirrored P_high = (b, b) */
  pythagorasLow: [number, number];
  pythagorasHigh: [number, number];
  color: string;
  isPythagorean: boolean;
}

export function formatKRoot2(k: number): string {
  if (k === 0) return "0";
  if (k === 1) return "√2";
  return `${k}√2`;
}

export function formatKRoot2Latex(k: number): string {
  if (k === 0) return "0";
  if (k === 1) return "\\sqrt{2}";
  return `${k}\\sqrt{2}`;
}

/**
 * Returns one unique symmetric chord per canonical divisor pair (a, b) of n (a <= b),
 * ordered from outermost (largest k = n - 1) to innermost (smallest k).
 */
export function getSymmetricChords(
  n: number,
  pairsInput?: readonly CanonicalDivisorPair[]
): SymmetricChord[] {
  const safeN = Math.max(1, Math.floor(n));
  const pairs = pairsInput ?? getCanonicalDivisorPairs(safeN);
  const nBig = BigInt(safeN);

  return pairs.map((p) => {
    const a = p.d;
    const b = p.dBar;
    const k = b - a;
    const aBig = BigInt(a);
    const bBig = BigInt(b);
    const kBig = bBig - aBig;
    const twoCBig = aBig + bBig;
    const dSquaredBig = 2n * kBig * kBig;
    // Exact identity check: 8n === 2(a + b)² - d²
    const identityExactBigInt = 8n * nBig === 2n * twoCBig * twoCBig - dSquaredBig;

    const c = (a + b) / 2;
    const dSquared = 2 * k * k;
    const length = k * Math.SQRT2;

    return {
      pairIndex: p.index,
      n: safeN,
      a,
      b,
      A: [a, b],
      B: [b, a],
      k,
      dSquaredBig,
      dSquared,
      length,
      exactLabel: formatKRoot2(k),
      latexLabel: formatKRoot2Latex(k),
      c,
      twoCBig,
      midpoint: [c, c],
      cSquared: c * c,
      dSquaredOver8: dSquared / 8,
      identityExactBigInt,
      isDegenerate: k === 0,
      pythagorasLow: [a, a],
      pythagorasHigh: [b, b],
      color: p.color,
      isPythagorean: p.isPythagorean,
    };
  });
}

/** Computes square 1:1 coordinate bounds enclosing all symmetric chords (works cleanly for primes and n = 1). */
export function chordBounds(chords: readonly SymmetricChord[]): { lo: number; hi: number } {
  if (chords.length === 0) return { lo: 0, hi: 2 };
  const n = chords[0].n;
  if (n === 1) return { lo: 0, hi: 2.2 };
  let lo = 0;
  let hi = n;
  for (const ch of chords) {
    lo = Math.min(lo, ch.a, ch.b);
    hi = Math.max(hi, ch.a, ch.b);
  }
  const pad = Math.max(0.6, (hi - lo) * 0.12);
  return { lo: Math.max(-0.5, lo - pad), hi: hi + pad };
}

// ---------------------------------------------------------------------------
// Naturals in Units of √2: D(n) = (n - 1)√2, D(n+1) = D(n) + √2, n = a(a + k)
// ---------------------------------------------------------------------------

export interface Sqrt2NaturalInfo {
  n: number;
  kMax: number;
  /** D(n) = (n - 1)√2 */
  Dn: number;
  DnExact: string;
  DnLatex: string;
  /** D(n + 1) - D(n) = √2 */
  stepDiff: number;
  /** Reconstructed n = 1 + D(n) / √2 */
  reconstructedN: number;
}

export function getSqrt2Representation(n: number): Sqrt2NaturalInfo {
  const safeN = Math.max(1, Math.floor(n));
  const kMax = safeN - 1;
  const Dn = kMax * Math.SQRT2;
  const DnNext = safeN * Math.SQRT2;
  return {
    n: safeN,
    kMax,
    Dn,
    DnExact: formatKRoot2(kMax),
    DnLatex: formatKRoot2Latex(kMax),
    stepDiff: DnNext - Dn,
    reconstructedN: 1 + Dn / Math.SQRT2,
  };
}

export interface ConstantKFamilyMember {
  a: number;
  b: number;
  n: number;
  k: number;
  c: number;
  exactLength: string;
}

/**
 * Generates the constant-chord-length family for integer k = |b - a| >= 0:
 *   n = a(a + k),  a = 1, 2, ..., count
 * Examples:
 *   k = 0 -> 1, 4, 9, 16, 25, ... (perfect squares)
 *   k = 1 -> 2, 6, 12, 20, 30, 42, ...
 *   k = 2 -> 3, 8, 15, 24, 35, 48, ...
 *   k = 3 -> 4, 10, 18, 28, 40, 54, ...
 */
export function getConstantKFamily(k: number, count = 10): ConstantKFamilyMember[] {
  const safeK = Math.max(0, Math.floor(k));
  const safeCount = Math.max(1, Math.min(30, Math.floor(count)));
  const exactLength = formatKRoot2(safeK);
  const out: ConstantKFamilyMember[] = [];
  for (let a = 1; a <= safeCount; a++) {
    const b = a + safeK;
    out.push({
      a,
      b,
      n: a * b,
      k: safeK,
      c: (a + b) / 2,
      exactLength,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Experimental Exploratory Model: Chord Interference Ψ_n(t) = Σ exp(i k √2 t)
// ---------------------------------------------------------------------------

export interface InterferenceTermState {
  pairIndex: number;
  a: number;
  b: number;
  k: number;
  /** Angular frequency ω = k√2 */
  omega: number;
  /** True iff k === 0 (static vector (1, 0)) */
  isStatic: boolean;
  /** Phase angle φ = k√2 t = k θ */
  phase: number;
  /** Unit phasor (cos φ, sin φ) (scaled by 1/M if normalized) */
  vx: number;
  vy: number;
  /** Tip-to-tail cumulative start & end coordinates */
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
}

export interface InterferenceSnapshot {
  n: number;
  t: number;
  /** Normalized angular variable θ = √2 t */
  theta: number;
  activeCount: number;
  normalized: boolean;
  terms: InterferenceTermState[];
  re: number;
  im: number;
  modulus: number;
  intensity: number;
  /** Common period in t: T_common = 2π / √2 = π√2 */
  commonPeriodT: number;
  /** GCD of active non-zero k coefficients (0 if all active terms are static k = 0) */
  nonZeroGcd: number;
  /** Fundamental period in t: T_fund = 2π / (gcd * √2), or null if constant signal */
  fundamentalPeriodT: number | null;
  /** Fundamental period in θ = √2 t: 2π / gcd, or null if constant signal */
  fundamentalPeriodTheta: number | null;
}

export interface InterferenceWaveSample {
  t: number;
  theta: number;
  re: number;
  im: number;
  modulus: number;
  intensity: number;
}

export interface InterferenceCycleAnalysis {
  samples: InterferenceWaveSample[];
  minModulus: number;
  maxModulus: number;
  minIntensity: number;
  maxIntensity: number;
  minModulusT: number;
  maxModulusT: number;
}

export const COMMON_PERIOD_T = (2 * Math.PI) / Math.SQRT2; // π√2

export function evaluateChordInterference(
  chords: readonly SymmetricChord[],
  t: number,
  disabledPairIndices?: ReadonlySet<number>,
  normalize = false
): InterferenceSnapshot {
  const active = chords.filter((ch) => !disabledPairIndices?.has(ch.pairIndex));
  const activeCount = active.length;
  const scale = normalize && activeCount > 0 ? 1 / activeCount : 1;
  const theta = Math.SQRT2 * t;

  let nonZeroGcd = 0;
  for (const ch of active) {
    if (ch.k > 0) {
      nonZeroGcd = nonZeroGcd === 0 ? ch.k : gcd(nonZeroGcd, ch.k);
    }
  }

  let cx = 0;
  let cy = 0;
  const terms: InterferenceTermState[] = active.map((ch) => {
    const omega = ch.k * Math.SQRT2;
    const phase = ch.k === 0 ? 0 : omega * t;
    const vx = Math.cos(phase) * scale;
    const vy = Math.sin(phase) * scale;
    const fromX = cx;
    const fromY = cy;
    cx += vx;
    cy += vy;
    return {
      pairIndex: ch.pairIndex,
      a: ch.a,
      b: ch.b,
      k: ch.k,
      omega,
      isStatic: ch.k === 0,
      phase,
      vx,
      vy,
      fromX,
      fromY,
      toX: cx,
      toY: cy,
      color: ch.color,
    };
  });

  const modulus = Math.hypot(cx, cy);
  const intensity = cx * cx + cy * cy;

  return {
    n: chords[0]?.n ?? 1,
    t,
    theta,
    activeCount,
    normalized: normalize,
    terms,
    re: cx,
    im: cy,
    modulus,
    intensity,
    commonPeriodT: COMMON_PERIOD_T,
    nonZeroGcd,
    fundamentalPeriodT: nonZeroGcd > 0 ? COMMON_PERIOD_T / nonZeroGcd : null,
    fundamentalPeriodTheta: nonZeroGcd > 0 ? (2 * Math.PI) / nonZeroGcd : null,
  };
}

export function sampleInterferenceCycles(
  chords: readonly SymmetricChord[],
  cycles = 1,
  sampleCount = 240,
  disabledPairIndices?: ReadonlySet<number>,
  normalize = false
): InterferenceCycleAnalysis {
  const totalT = Math.max(0.25, cycles) * COMMON_PERIOD_T;
  const steps = Math.max(32, Math.floor(sampleCount));
  const samples: InterferenceWaveSample[] = [];

  let minModulus = Infinity;
  let maxModulus = -Infinity;
  let minIntensity = Infinity;
  let maxIntensity = -Infinity;
  let minModulusT = 0;
  let maxModulusT = 0;

  for (let i = 0; i <= steps; i++) {
    const tVal = (totalT * i) / steps;
    const snap = evaluateChordInterference(chords, tVal, disabledPairIndices, normalize);
    samples.push({
      t: tVal,
      theta: snap.theta,
      re: snap.re,
      im: snap.im,
      modulus: snap.modulus,
      intensity: snap.intensity,
    });
    if (snap.modulus < minModulus) {
      minModulus = snap.modulus;
      minModulusT = tVal;
    }
    if (snap.modulus > maxModulus) {
      maxModulus = snap.modulus;
      maxModulusT = tVal;
    }
    if (snap.intensity < minIntensity) minIntensity = snap.intensity;
    if (snap.intensity > maxIntensity) maxIntensity = snap.intensity;
  }

  return {
    samples,
    minModulus: Number.isFinite(minModulus) ? minModulus : 0,
    maxModulus: Number.isFinite(maxModulus) ? maxModulus : 0,
    minIntensity: Number.isFinite(minIntensity) ? minIntensity : 0,
    maxIntensity: Number.isFinite(maxIntensity) ? maxIntensity : 0,
    minModulusT,
    maxModulusT,
  };
}
