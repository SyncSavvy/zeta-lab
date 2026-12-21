/**
 * Arithmetic Geometry Transformations — Pure Mathematical Core
 *
 * Establishes exact algebraic, trigonometric, Gaussian, hyperbolic, and logarithmic
 * connections for divisor pairs (a, b) with a * b = n and R = a² + b², r = √R.
 *
 * Exact integer arithmetic uses BigInt where appropriate, converting to IEEE-754
 * floats only for continuous coordinates and rendering.
 */

import { isPrime } from "./engine";
import { getParesDivisores } from "./divisor";

export type ArithmeticRepresentation =
  | "euclidean"
  | "orthogonal_family"
  | "hyperbolic"
  | "multiplicative"
  | "matrices"
  | "interference"
  | "trigonometric"
  | "gaussian";

export interface ExactFractionBigInt {
  num: bigint;
  den: bigint;
}

/** Exact non-negative BigInt GCD. */
export function bigintGcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

/** Reduces a BigInt fraction num / den to lowest terms with den > 0. */
export function reduceFractionBigInt(num: bigint, den: bigint): ExactFractionBigInt {
  if (den === 0n) throw new RangeError("Division by zero in BigInt fraction");
  const sign = den < 0n ? -1n : 1n;
  const n = num * sign;
  const d = den * sign;
  if (n === 0n) return { num: 0n, den: 1n };
  const g = bigintGcd(n, d);
  return { num: n / g, den: d / g };
}

export function formatFractionBigInt(f: ExactFractionBigInt): string {
  return f.den === 1n ? f.num.toString() : `${f.num.toString()}/${f.den.toString()}`;
}

export function formatFractionLatex(f: ExactFractionBigInt): string {
  if (f.den === 1n) return f.num.toString();
  if (f.num < 0n) return `-\\frac{${(-f.num).toString()}}{${f.den.toString()}}`;
  return `\\frac{${f.num.toString()}}{${f.den.toString()}}`;
}

// ---------------------------------------------------------------------------
// Unified Pair Transformation Metrics (BigInt Exact + Continuous Float)
// ---------------------------------------------------------------------------

export interface PairTransformationMetrics {
  a: number;
  b: number;
  n: number;
  R: number;
  r: number;

  // 1. Trigonometric unit circle: u = (a + bi)/√R = e^{iθ}
  thetaRad: number;
  thetaDeg: number;
  cosTheta: number;
  sinTheta: number;
  tanTheta: number;
  /** Exact check value: R * sin(2θ) === 2n */
  sin2Theta: number;
  cos2Theta: number;

  // 2. Gaussian squaring z² = (a² - b²) + 2ni & rational unit circle w = z²/|z|² = e^{2iθ}
  z2ReBig: bigint;
  z2ImBig: bigint;
  RBig: bigint;
  z2Re: number;
  z2Im: number;
  wRe: number;
  wIm: number;
  /** Exact reduced rational coordinates of w = (cos 2θ, sin 2θ) */
  wReFraction: ExactFractionBigInt;
  wImFraction: ExactFractionBigInt;
  /** Induced Pythagorean identity: (a² - b²)² + (2n)² = R² */
  gaussianTriple: {
    legA: bigint; // |a² - b²|
    legB: bigint; // 2n
    hypC: bigint; // R
    gcdFactor: bigint;
    primitiveLegA: bigint;
    primitiveLegB: bigint;
    primitiveHypC: bigint;
    isDegenerate: boolean; // true when a === b (legA === 0)
  };

  // 3. Multiplicative equilibrium E(a, b) = 2ab / (a² + b²) = sin(2θ) = 1 / cosh(t)
  equilibrium: number;
  equilibriumFraction: ExactFractionBigInt;

  // 4. Hyperbolic & logarithmic coordinates: t = ln(b / a)
  t: number;
  coshT: number;
  sinhT: number;
  tanhT: number;
  lnA: number;
  lnB: number;
  lnN: number;
  lnCenter: number; // ln(n) / 2
}

/**
 * Computes all unified Euclidean, trigonometric, Gaussian, equilibrium,
 * and hyperbolic/logarithmic invariants for a positive pair (a, b).
 */
export function computePairTransformations(a: number, b: number): PairTransformationMetrics {
  const aBig = BigInt(Math.round(a));
  const bBig = BigInt(Math.round(b));
  const nBig = aBig * bBig;
  const RBig = aBig * aBig + bBig * bBig;
  const z2ReBig = aBig * aBig - bBig * bBig;
  const z2ImBig = 2n * nBig;

  const absLegA = z2ReBig < 0n ? -z2ReBig : z2ReBig;
  const tripleGcd = bigintGcd(bigintGcd(absLegA, z2ImBig), RBig);

  const wReFraction = reduceFractionBigInt(z2ReBig, RBig);
  const wImFraction = reduceFractionBigInt(z2ImBig, RBig);

  const n = a * b;
  const R = a * a + b * b;
  const r = Math.sqrt(R);
  const thetaRad = Math.atan2(b, a);
  const thetaDeg = (thetaRad * 180) / Math.PI;
  const cosTheta = a / r;
  const sinTheta = b / r;
  const tanTheta = b / a;
  const cos2Theta = Number(z2ReBig) / Number(RBig);
  const sin2Theta = Number(z2ImBig) / Number(RBig);

  const t = Math.log(b / a);
  const coshT = Math.cosh(t);
  const sinhT = Math.sinh(t);
  const tanhT = Math.tanh(t);
  const lnA = Math.log(a);
  const lnB = Math.log(b);
  const lnN = Math.log(n);

  return {
    a,
    b,
    n,
    R,
    r,
    thetaRad,
    thetaDeg,
    cosTheta,
    sinTheta,
    tanTheta,
    sin2Theta,
    cos2Theta,
    z2ReBig,
    z2ImBig,
    RBig,
    z2Re: Number(z2ReBig),
    z2Im: Number(z2ImBig),
    wRe: cos2Theta,
    wIm: sin2Theta,
    wReFraction,
    wImFraction,
    gaussianTriple: {
      legA: absLegA,
      legB: z2ImBig,
      hypC: RBig,
      gcdFactor: tripleGcd,
      primitiveLegA: absLegA / tripleGcd,
      primitiveLegB: z2ImBig / tripleGcd,
      primitiveHypC: RBig / tripleGcd,
      isDegenerate: absLegA === 0n,
    },
    equilibrium: sin2Theta,
    equilibriumFraction: wImFraction,
    t,
    coshT,
    sinhT,
    tanhT,
    lnA,
    lnB,
    lnN,
    lnCenter: lnN / 2,
  };
}

// ---------------------------------------------------------------------------
// Trigonometric Arc -> Hyperbola Reconstruction: r = √(2n / sin(2θ))
// ---------------------------------------------------------------------------

export interface AngleHyperbolaReconstruction {
  thetaRad: number;
  thetaDeg: number;
  cosTheta: number;
  sinTheta: number;
  sin2Theta: number;
  /** Reconstructed radius r(θ) = √(2n / sin(2θ)) */
  r: number;
  /** Reconstructed R(θ) = 2n / sin(2θ) */
  R: number;
  /** Point on hyperbola xy = n: x = r cos θ, y = r sin θ */
  x: number;
  y: number;
  /** Disproportion coordinate t = ln(tan θ) */
  t: number;
  /** True iff (x, y) matches an integer divisor pair of n within tolerance */
  isIntegerDivisorPair: boolean;
  matchedIntegerPair: [number, number] | null;
}

/**
 * Reconstructs the point (x, y) on the hyperbola x * y = n from any angle θ ∈ (0, π/2)
 * on the positive unit-circle arc using R sin(2θ) = 2n.
 */
export function reconstructHyperbolaFromAngle(
  n: number,
  thetaRad: number,
  integerTol = 1e-3
): AngleHyperbolaReconstruction {
  const clamped = Math.max(1e-4, Math.min(Math.PI / 2 - 1e-4, thetaRad));
  const sin2Theta = Math.sin(2 * clamped);
  const R = (2 * n) / sin2Theta;
  const r = Math.sqrt(R);
  const cosTheta = Math.cos(clamped);
  const sinTheta = Math.sin(clamped);
  const x = r * cosTheta;
  const y = r * sinTheta;
  const t = Math.log(sinTheta / cosTheta);

  const rx = Math.round(x);
  const ry = Math.round(y);
  const isIntegerDivisorPair =
    rx >= 1 &&
    ry >= 1 &&
    rx * ry === n &&
    Math.abs(x - rx) < integerTol &&
    Math.abs(y - ry) < integerTol;

  return {
    thetaRad: clamped,
    thetaDeg: (clamped * 180) / Math.PI,
    cosTheta,
    sinTheta,
    sin2Theta,
    r,
    R,
    x,
    y,
    t,
    isIntegerDivisorPair,
    matchedIntegerPair: isIntegerDivisorPair ? [rx, ry] : null,
  };
}

// ---------------------------------------------------------------------------
// Multiplicative Equilibrium E(n) = max_{ab = n} 2ab / (a² + b²)
// ---------------------------------------------------------------------------

export type EquilibriumClass = "unit" | "prime" | "square" | "composite";

export interface MultiplicativeEquilibriumInfo {
  n: number;
  /** Optimal canonical pair (d*, d̄*) closest to √n maximizing E(a, b) */
  optimalA: number;
  optimalB: number;
  optimalR: number;
  /** E(n) = 2n / (d*² + d̄*²) */
  equilibrium: number;
  equilibriumFraction: ExactFractionBigInt;
  /** Lower bound 2n / (1 + n²) attained for n > 1 iff n is prime */
  primeEnvelope: number;
  primeEnvelopeFraction: ExactFractionBigInt;
  isPerfectSquare: boolean;
  /** Structural equivalence check for n > 1: E(n) === 2n / (1 + n²) <=> n ∈ ℙ */
  matchesPrimeCharacterization: boolean;
  classification: EquilibriumClass;
  optimalT: number;
}

/**
 * Computes E(n) = max_{ab=n} 2ab/(a²+b²) in O(√n) worst-case without enumerating all divisors,
 * by searching downward from floor(√n) for the largest divisor d* ≤ √n.
 */
export function computeMultiplicativeEquilibrium(n: number): MultiplicativeEquilibriumInfo {
  const safeN = Math.max(1, Math.floor(n));
  let dStar = Math.floor(Math.sqrt(safeN));
  while (dStar > 1 && safeN % dStar !== 0) {
    dStar--;
  }
  const dBar = safeN / dStar;

  const nBig = BigInt(safeN);
  const aBig = BigInt(dStar);
  const bBig = BigInt(dBar);
  const RBig = aBig * aBig + bBig * bBig;
  const primeRBig = 1n + nBig * nBig;

  const eqFrac = reduceFractionBigInt(2n * nBig, RBig);
  const envFrac = reduceFractionBigInt(2n * nBig, primeRBig);

  const isPerfectSquare = dStar === dBar;
  const matchesPrimeCharacterization = safeN > 1 && RBig === primeRBig;

  let classification: EquilibriumClass = "composite";
  if (safeN === 1) classification = "unit";
  else if (isPerfectSquare) classification = "square";
  else if (matchesPrimeCharacterization) classification = "prime";

  return {
    n: safeN,
    optimalA: dStar,
    optimalB: dBar,
    optimalR: Number(RBig),
    equilibrium: (2 * safeN) / (dStar * dStar + dBar * dBar),
    equilibriumFraction: eqFrac,
    primeEnvelope: (2 * safeN) / (1 + safeN * safeN),
    primeEnvelopeFraction: envFrac,
    isPerfectSquare,
    matchesPrimeCharacterization,
    classification,
    optimalT: Math.log(dBar / dStar),
  };
}

/**
 * Computes E(k) over an integer interval [start, end] for distribution analysis.
 */
export function computeEquilibriumInterval(
  start: number,
  end: number
): {
  items: MultiplicativeEquilibriumInfo[];
  meanEquilibrium: number;
  primeCount: number;
  squareCount: number;
  compositeCount: number;
} {
  const a = Math.max(1, Math.floor(start));
  const b = Math.max(a, Math.floor(end));
  const items: MultiplicativeEquilibriumInfo[] = [];
  let sum = 0;
  let primeCount = 0;
  let squareCount = 0;
  let compositeCount = 0;

  for (let k = a; k <= b; k++) {
    const info = computeMultiplicativeEquilibrium(k);
    items.push(info);
    sum += info.equilibrium;
    if (info.classification === "prime") primeCount++;
    else if (info.classification === "square") squareCount++;
    else if (info.classification === "composite") compositeCount++;
  }

  return {
    items,
    meanEquilibrium: items.length > 0 ? sum / items.length : 0,
    primeCount,
    squareCount,
    compositeCount,
  };
}

/**
 * Verifies the structural prime characterization E(n) = 2n / (1 + n²) <=> n ∈ ℙ
 * across an integer range [2, maxN]. (Analytical equivalence, NOT a faster primality test.)
 */
export function verifyPrimeEquilibriumEquivalence(maxN: number): boolean {
  for (let k = 2; k <= maxN; k++) {
    const info = computeMultiplicativeEquilibrium(k);
    if (info.matchesPrimeCharacterization !== isPrime(k)) {
      return false;
    }
  }
  return true;
}

/**
 * Computes all PairTransformationMetrics for all canonical divisor pairs of n
 * without enumerating non-divisor circle lattice points.
 */
export function getAllPairTransformations(n: number): PairTransformationMetrics[] {
  return getParesDivisores(n).map(([d, dBar]) => computePairTransformations(d, dBar));
}
