/**
 * Unified Euclidean, Hyperbolic & Multiplicative Arithmetic Geometry Core
 *
 * Pure mathematical functions with exact BigInt integer arithmetic where applicable,
 * explicitly distinguishing exact algebraic identities from IEEE-754 Float64 approximations.
 *
 * Covers:
 * 1. Orthogonal circle family (x - c)^2 + y^2 = r^2 with c = (a+b)/2, r = (b-a)/2, c^2 - r^2 = n,
 *    orthogonal to the reference circle x^2 + y^2 = n at (n/c, ±n*r/c).
 * 2. Synchronized hyperbolic geometry: factor hyperbola xy = n vs center-radius hyperbola c^2 - r^2 = n,
 *    parameter t = ln(b/a)/2 = ln(n)/2 - ln(a), vertex (√n, 0), foci (±√(2n), 0), asymptotes r = ±c,
 *    and rigorous comparison against existing centers (diagonal circles h = c1+c2, lnCenter = ln(n)/2).
 * 3. Canonical multiplicative representation Φ(n) = (v_2(n), v_3(n), v_5(n), ...), divisibility box,
 *    exact BigInt geometric operations (+, -, scalar *, min=gcd, max=lcm, partial order |).
 * 4. Arithmetic exponent matrices M[n, p] = v_p(n) and difference matrices ΔM[n, p] = M[n+1, p] - M[n, p].
 * 5. Verifiable bridge identity:
 *      t_d = ln(n)/2 - ln(d) = Σ_p (α_p/2 - β_p) ln(p)
 *      Σ_{d|n} exp(z * t_d) = n^(-z/2) * σ_z(n)
 */

import type { Complex } from "../types/math";
import { getCanonicalDivisorPairs, type CanonicalDivisorPair } from "./arithmeticGeometry";
import { diagonalCircles } from "./diagonalCircles";
import { getDivisores } from "./divisor";
import { checkPrimalityBigInt, getPrimesUpTo } from "./numberTheory";
import { getNumberTraits, type NumberTraits } from "./numberTraits";

// ---------------------------------------------------------------------------
// 1. Orthogonal Circle Family: (x - c)^2 + y^2 = r^2, c^2 - r^2 = n
// ---------------------------------------------------------------------------

export interface OrthogonalCircleItem {
  pairIndex: number;
  a: number;
  b: number;
  n: number;
  /** Exact numerator of c = twoC / 2 */
  twoC: bigint;
  /** Exact numerator of r = twoR / 2 */
  twoR: bigint;
  /** Center x-coordinate c = (a + b) / 2 */
  c: number;
  /** Radius r = (b - a) / 2 */
  r: number;
  /** Exact BigInt verification: (2c)^2 - (2r)^2 === 4n */
  exactIdentityHolds: boolean;
  /** True iff a === b (r = 0, point circle at (√n, 0)) */
  isDegenerate: boolean;
  /** Exact intersection points with reference circle x^2 + y^2 = n (empty when degenerate: tangent point only) */
  intersections: [number, number][];
  /** Harmonic mean x_int = n / c = 2ab / (a + b) */
  intersectionX: number;
  /** Positive y-coordinate of intersection y_int = n * r / c */
  intersectionY: number;
  /** Dot product of radial vectors at intersection (analytically 0 for non-degenerate circles) */
  orthogonalityDot: number;
  /** Hyperbolic parameter t = ln(b/a) / 2 >= 0 */
  t: number;
  /** √n * cosh(t) (equals c) */
  cFromCosh: number;
  /** √n * sinh(t) (equals r) */
  rFromSinh: number;
  color: string;
  isPythagorean: boolean;
}

export interface OrthogonalCircleFamily {
  n: number;
  referenceRadius: number;
  circles: OrthogonalCircleItem[];
  hasDegenerate: boolean;
}

/**
 * Computes the family of circles (x - c)^2 + y^2 = r^2 for all canonical divisor pairs (a, b)
 * of n with a * b = n and 1 <= a <= b, together with their orthogonal intersections with x^2 + y^2 = n.
 */
export function getOrthogonalCircleFamily(
  n: number,
  pairsInput?: readonly CanonicalDivisorPair[]
): OrthogonalCircleFamily {
  const safeN = Math.max(1, Math.floor(n));
  const pairs = pairsInput ?? getCanonicalDivisorPairs(safeN);
  const sqrtN = Math.sqrt(safeN);
  const nBig = BigInt(safeN);

  const circles: OrthogonalCircleItem[] = pairs.map((p) => {
    const a = p.d;
    const b = p.dBar;
    const twoC = BigInt(a) + BigInt(b);
    const twoR = BigInt(b) - BigInt(a);
    const exactIdentityHolds = twoC * twoC - twoR * twoR === 4n * nBig;

    const c = (a + b) / 2;
    const r = (b - a) / 2;
    const isDegenerate = a === b;
    const intersectionX = safeN / c;
    const intersectionY = isDegenerate ? 0 : (sqrtN * r) / c;
    const intersections: [number, number][] = isDegenerate
      ? [[sqrtN, 0]]
      : [
          [intersectionX, intersectionY],
          [intersectionX, -intersectionY],
        ];
    // Radial dot product at intersection: (x, y) · (x - c, y) = x^2 + y^2 - c*x
    const orthogonalityDot =
      intersectionX * (intersectionX - c) + intersectionY * intersectionY;

    const t = 0.5 * Math.log(b / a);
    const cFromCosh = sqrtN * Math.cosh(t);
    const rFromSinh = sqrtN * Math.sinh(t);

    return {
      pairIndex: p.index,
      a,
      b,
      n: safeN,
      twoC,
      twoR,
      c,
      r,
      exactIdentityHolds,
      isDegenerate,
      intersections,
      intersectionX,
      intersectionY,
      orthogonalityDot,
      t,
      cFromCosh,
      rFromSinh,
      color: p.color,
      isPythagorean: p.isPythagorean,
    };
  });

  return {
    n: safeN,
    referenceRadius: sqrtN,
    circles,
    hasDegenerate: circles.some((item) => item.isDegenerate),
  };
}

/**
 * Geometric inversion of point (x, y) in the reference circle x^2 + y^2 = n:
 *   I_n(x, y) = n / (x^2 + y^2) * (x, y)
 * On the real axis, I_n(a, 0) = (n/a, 0) = (b, 0), preserving each circle (x - c)^2 + y^2 = r^2.
 */
export function invertPointInReferenceCircle(
  x: number,
  y: number,
  n: number
): { x: number; y: number } | null {
  const norm2 = x * x + y * y;
  if (norm2 < 1e-18) return null;
  const factor = n / norm2;
  return { x: x * factor, y: y * factor };
}

// ---------------------------------------------------------------------------
// 2. Hyperbolic Geometry & Rigorous Center Comparison
// ---------------------------------------------------------------------------

export interface CenterComparisonReport {
  n: number;
  /** Vertex of c^2 - r^2 = n: (√n, 0) */
  vertexSqrtN: number;
  /** Positive focus of c^2 - r^2 = n: (+√(2n), 0) */
  focusSqrt2N: number;
  /** Arithmetic mean of all circle centers c = (a+b)/2 across canonical pairs */
  meanCenterC: number;
  /** Logarithmic equilibrium center ln(n)/2 on ln(a)+ln(b)=ln(n) (maps via exp to √n) */
  lnCenter: number;
  /** Existing diagonal-circle centers h = (a+b+c_2+d_2)/2 = c_1 + c_2 from diagonalCircles.ts */
  diagonalCenterMinH: number | null;
  diagonalCenterMaxH: number | null;
  diagonalCenterCount: number;
  /** True iff n is a perfect square, so a canonical pair achieves c = √n */
  vertexAttainedByIntegerPair: boolean;
  /** Always false for integer pairs since cosh(t) = √2 => b/a = 3 + 2√2 is irrational */
  focusAttainedByIntegerPair: boolean;
}

export interface HyperbolicGeometryAnalysis {
  n: number;
  vertex: [number, number];
  foci: [[number, number], [number, number]];
  asymptoteSlopes: [1, -1];
  family: OrthogonalCircleFamily;
  centerComparison: CenterComparisonReport;
}

export function getHyperbolicGeometryAnalysis(
  n: number,
  pairsInput?: readonly CanonicalDivisorPair[]
): HyperbolicGeometryAnalysis {
  const safeN = Math.max(1, Math.floor(n));
  const pairs = pairsInput ?? getCanonicalDivisorPairs(safeN);
  const family = getOrthogonalCircleFamily(safeN, pairs);
  const sqrtN = Math.sqrt(safeN);
  const focus = Math.sqrt(2 * safeN);

  const meanCenterC =
    family.circles.length > 0
      ? family.circles.reduce((acc, item) => acc + item.c, 0) / family.circles.length
      : sqrtN;

  const diag = diagonalCircles(pairs);
  const diagonalCenterMinH = diag.length > 0 ? Math.min(...diag.map((d) => d.h)) : null;
  const diagonalCenterMaxH = diag.length > 0 ? Math.max(...diag.map((d) => d.h)) : null;

  return {
    n: safeN,
    vertex: [sqrtN, 0],
    foci: [
      [-focus, 0],
      [focus, 0],
    ],
    asymptoteSlopes: [1, -1],
    family,
    centerComparison: {
      n: safeN,
      vertexSqrtN: sqrtN,
      focusSqrt2N: focus,
      meanCenterC,
      lnCenter: 0.5 * Math.log(safeN),
      diagonalCenterMinH,
      diagonalCenterMaxH,
      diagonalCenterCount: diag.length,
      vertexAttainedByIntegerPair: family.hasDegenerate,
      focusAttainedByIntegerPair: false,
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Canonical Multiplicative Representation Φ(n) & Divisibility Box
// ---------------------------------------------------------------------------

export interface PrimeExponentEntry {
  prime: number;
  exponent: number;
}

export interface CanonicalFactorizationBigInt {
  n: bigint;
  factors: PrimeExponentEntry[];
  /** Map prime -> v_p(n) for fast coordinate lookup */
  valuationMap: Map<number, number>;
  /** Total prime factors with multiplicity Ω(n) */
  bigOmega: number;
  /** Distinct prime factors ω(n) */
  smallOmega: number;
  /** Divisor count τ(n) = Π (e_i + 1) in exact BigInt */
  tau: bigint;
  isUnit: boolean;
  isPrime: boolean;
  isSemiprime: boolean;
  isPerfectSquare: boolean;
  /** Formatted string such as "2² · 3" or "1" */
  label: string;
}

const SUPERSCRIPTS: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
};

export function toSuperscript(exp: number): string {
  return String(exp)
    .split("")
    .map((ch) => SUPERSCRIPTS[ch] ?? ch)
    .join("");
}

export function formatFactorizationEntries(factors: readonly PrimeExponentEntry[]): string {
  if (factors.length === 0) return "1";
  return factors
    .map(({ prime, exponent }) => (exponent === 1 ? `${prime}` : `${prime}${toSuperscript(exponent)}`))
    .join(" · ");
}

/**
 * Exact BigInt canonical prime factorization Φ(n) for positive integers.
 * Uses trial division up to safe interactive limits with Miller-Rabin primality fast-exit.
 */
export function factorizeCanonicalBigInt(nInput: bigint): CanonicalFactorizationBigInt {
  const n = nInput < 1n ? 1n : nInput;
  const factors: PrimeExponentEntry[] = [];
  const valuationMap = new Map<number, number>();

  if (n > 1n) {
    let rem = n;
    let count2 = 0;
    while ((rem & 1n) === 0n) {
      rem >>= 1n;
      count2++;
    }
    if (count2 > 0) {
      factors.push({ prime: 2, exponent: count2 });
      valuationMap.set(2, count2);
    }

    let d = 3n;
    const trialLimit = 1_000_000n;
    while (d * d <= rem && d <= trialLimit) {
      if (rem % d === 0n) {
        let cnt = 0;
        while (rem % d === 0n) {
          rem /= d;
          cnt++;
        }
        const pNum = Number(d);
        factors.push({ prime: pNum, exponent: cnt });
        valuationMap.set(pNum, cnt);
      }
      d += 2n;
    }

    if (rem > 1n) {
      const pNum = Number(rem);
      factors.push({ prime: pNum, exponent: 1 });
      valuationMap.set(pNum, 1);
    }
  }

  let bigOmega = 0;
  let tau = 1n;
  let isPerfectSquare = true;
  for (const f of factors) {
    bigOmega += f.exponent;
    tau *= BigInt(f.exponent + 1);
    if (f.exponent % 2 !== 0) isPerfectSquare = false;
  }

  const isUnit = n === 1n;
  const isPrimeVal =
    !isUnit &&
    ((factors.length === 1 && factors[0].exponent === 1 && n <= 1_000_000_000_000n) ||
      checkPrimalityBigInt(n).isPrime);

  return {
    n,
    factors,
    valuationMap,
    bigOmega,
    smallOmega: factors.length,
    tau,
    isUnit,
    isPrime: isPrimeVal,
    isSemiprime: bigOmega === 2,
    isPerfectSquare,
    label: formatFactorizationEntries(factors),
  };
}

/** Reconstructs exact BigInt n = Π p_i^{e_i} from prime exponents. */
export function reconstructFromExponentsBigInt(
  exponents: ReadonlyArray<{ prime: number; exponent: number }>
): bigint {
  let prod = 1n;
  for (const { prime, exponent } of exponents) {
    if (prime < 2 || exponent <= 0) continue;
    prod *= BigInt(prime) ** BigInt(Math.floor(exponent));
  }
  return prod;
}

/** Exact p-adic valuation v_p(n) for positive integer n and prime p >= 2. */
export function primeValuation(n: number, p: number): number {
  if (n < 1 || p < 2) return 0;
  let v = 0;
  let rem = Math.floor(n);
  while (rem % p === 0) {
    rem = Math.floor(rem / p);
    v++;
  }
  return v;
}

/** Returns Φ(n) projected onto the given ordered list of primes, plus any omitted factors. */
export function projectPhiVector(
  n: number,
  axisPrimes: readonly number[]
): {
  coords: number[];
  omittedFactors: PrimeExponentEntry[];
  isComplete: boolean;
  full: CanonicalFactorizationBigInt;
} {
  const full = factorizeCanonicalBigInt(BigInt(Math.max(1, Math.floor(n))));
  const axisSet = new Set(axisPrimes);
  const coords = axisPrimes.map((p) => full.valuationMap.get(p) ?? 0);
  const omittedFactors = full.factors.filter((f) => !axisSet.has(f.prime));
  return {
    coords,
    omittedFactors,
    isComplete: omittedFactors.length === 0,
    full,
  };
}

export interface DivisibilityBoxPoint {
  d: number;
  dBar: number;
  /** Canonical pair index in getCanonicalDivisorPairs(n) (synchronized with circles & hyperbolas) */
  canonicalPairIndex: number;
  /** Coordinates along the selected axisPrimes */
  coords: number[];
  /** Full canonical factorization of d */
  factorizationLabel: string;
  /** Hyperbolic parameter t_d = ln(n)/2 - ln(d) = Σ_p (α_p/2 - β_p) ln(p) */
  tFromLog: number;
  tFromExponents: number;
  /** Number of distinct divisors colliding onto the same projected coordinates (when factors are omitted) */
  projectionMultiplicity: number;
}

export interface DivisibilityBoxEdge {
  fromD: number;
  toD: number;
  prime: number;
  axisIndex: number;
}

export interface DivisibilityBoxData {
  n: number;
  axisPrimes: number[];
  maxCoords: number[];
  points: DivisibilityBoxPoint[];
  edges: DivisibilityBoxEdge[];
  omittedFactors: PrimeExponentEntry[];
  isCompleteProjection: boolean;
  /** If 4th axis is selected, its prime and max exponent for discrete slice / parameter scrubbing */
  fourthAxisPrime: number | null;
  fourthAxisMaxExp: number;
}

/**
 * Builds the divisibility box [0, v_{p1}(n)] x ... x [0, v_{pk}(n)] of all divisors d | n,
 * synchronized with canonical divisor pairs and hyperbolic parameters t_d.
 */
export function buildDivisibilityBox(
  n: number,
  axisPrimes: readonly number[],
  fourthAxisPrime: number | null = null
): DivisibilityBoxData {
  const safeN = Math.max(1, Math.floor(n));
  const fullN = factorizeCanonicalBigInt(BigInt(safeN));
  const pairs = getCanonicalDivisorPairs(safeN);
  const divisors = getDivisores(safeN);

  const pairLookup = new Map<number, number>();
  for (const p of pairs) {
    pairLookup.set(p.d, p.index);
    pairLookup.set(p.dBar, p.index);
  }

  const allShownPrimes = new Set(axisPrimes);
  if (fourthAxisPrime !== null) allShownPrimes.add(fourthAxisPrime);
  const omittedFactors = fullN.factors.filter((f) => !allShownPrimes.has(f.prime));

  const maxCoords = axisPrimes.map((p) => fullN.valuationMap.get(p) ?? 0);
  const fourthAxisMaxExp =
    fourthAxisPrime !== null ? (fullN.valuationMap.get(fourthAxisPrime) ?? 0) : 0;

  const lnNHalf = 0.5 * Math.log(safeN);

  // Count projection collisions when factors are omitted
  const coordCounts = new Map<string, number>();
  const rawPoints = divisors.map((d) => {
    const fullD = factorizeCanonicalBigInt(BigInt(d));
    const coords = axisPrimes.map((p) => fullD.valuationMap.get(p) ?? 0);
    const key = coords.join(",");
    coordCounts.set(key, (coordCounts.get(key) ?? 0) + 1);

    // Exact exponent-form hyperbolic parameter: t_d = Σ_p (α_p / 2 - β_p) ln(p)
    let tFromExponents = 0;
    for (const { prime, exponent: alphaP } of fullN.factors) {
      const betaP = fullD.valuationMap.get(prime) ?? 0;
      tFromExponents += (alphaP / 2 - betaP) * Math.log(prime);
    }

    return {
      d,
      dBar: safeN / d,
      canonicalPairIndex: pairLookup.get(d) ?? 0,
      coords,
      key,
      factorizationLabel: fullD.label,
      tFromLog: lnNHalf - Math.log(d),
      tFromExponents,
    };
  });

  const points: DivisibilityBoxPoint[] = rawPoints.map((pt) => ({
    d: pt.d,
    dBar: pt.dBar,
    canonicalPairIndex: pt.canonicalPairIndex,
    coords: pt.coords,
    factorizationLabel: pt.factorizationLabel,
    tFromLog: pt.tFromLog,
    tFromExponents: pt.tFromExponents,
    projectionMultiplicity: coordCounts.get(pt.key) ?? 1,
  }));

  const divSet = new Set(divisors);
  const edges: DivisibilityBoxEdge[] = [];
  for (const d of divisors) {
    axisPrimes.forEach((p, axisIndex) => {
      const next = d * p;
      if (next <= safeN && divSet.has(next)) {
        edges.push({ fromD: d, toD: next, prime: p, axisIndex });
      }
    });
  }

  return {
    n: safeN,
    axisPrimes: [...axisPrimes],
    maxCoords,
    points,
    edges,
    omittedFactors,
    isCompleteProjection: omittedFactors.length === 0,
    fourthAxisPrime,
    fourthAxisMaxExp,
  };
}

// ---------------------------------------------------------------------------
// 4. Geometric Operations on Φ(n) (Exact BigInt)
// ---------------------------------------------------------------------------

export interface MultiplicativeOperationsResult {
  a: CanonicalFactorizationBigInt;
  b: CanonicalFactorizationBigInt;
  powerK: number;
  supportPrimes: number[];
  /** Product A * B <=> Φ(A) + Φ(B) */
  product: CanonicalFactorizationBigInt;
  /** Exact quotient A / B iff B | A <=> Φ(A) - Φ(B) */
  bDividesA: boolean;
  aDividesB: boolean;
  exactQuotientAB: CanonicalFactorizationBigInt | null;
  /** Power A^k <=> k * Φ(A) */
  powerAK: CanonicalFactorizationBigInt;
  /** gcd(A, B) <=> min(Φ(A), Φ(B)) */
  gcd: CanonicalFactorizationBigInt;
  /** lcm(A, B) <=> max(Φ(A), Φ(B)) */
  lcm: CanonicalFactorizationBigInt;
  /** Per-prime coordinate comparison table */
  perPrime: {
    prime: number;
    vA: number;
    vB: number;
    vProd: number;
    vQuot: number | null;
    vPow: number;
    vGcd: number;
    vLcm: number;
  }[];
}

export function computeMultiplicativeOperationsBigInt(
  aInput: bigint,
  bInput: bigint,
  powerKInput = 2
): MultiplicativeOperationsResult {
  const aBig = aInput < 1n ? 1n : aInput;
  const bBig = bInput < 1n ? 1n : bInput;
  const powerK = Math.max(0, Math.min(12, Math.floor(powerKInput)));

  const a = factorizeCanonicalBigInt(aBig);
  const b = factorizeCanonicalBigInt(bBig);

  const primeSet = new Set<number>();
  for (const f of a.factors) primeSet.add(f.prime);
  for (const f of b.factors) primeSet.add(f.prime);
  const supportPrimes = Array.from(primeSet).sort((x, y) => x - y);

  const bDividesA = aBig % bBig === 0n;
  const aDividesB = bBig % aBig === 0n;

  const product = factorizeCanonicalBigInt(aBig * bBig);
  const exactQuotientAB = bDividesA ? factorizeCanonicalBigInt(aBig / bBig) : null;
  const powerAK = factorizeCanonicalBigInt(aBig ** BigInt(powerK));

  const gcdEntries: PrimeExponentEntry[] = [];
  const lcmEntries: PrimeExponentEntry[] = [];
  const perPrime = supportPrimes.map((prime) => {
    const vA = a.valuationMap.get(prime) ?? 0;
    const vB = b.valuationMap.get(prime) ?? 0;
    const vGcd = Math.min(vA, vB);
    const vLcm = Math.max(vA, vB);
    if (vGcd > 0) gcdEntries.push({ prime, exponent: vGcd });
    if (vLcm > 0) lcmEntries.push({ prime, exponent: vLcm });
    return {
      prime,
      vA,
      vB,
      vProd: vA + vB,
      vQuot: bDividesA ? vA - vB : null,
      vPow: vA * powerK,
      vGcd,
      vLcm,
    };
  });

  const gcd = factorizeCanonicalBigInt(reconstructFromExponentsBigInt(gcdEntries));
  const lcm = factorizeCanonicalBigInt(reconstructFromExponentsBigInt(lcmEntries));

  return {
    a,
    b,
    powerK,
    supportPrimes,
    product,
    bDividesA,
    aDividesB,
    exactQuotientAB,
    powerAK,
    gcd,
    lcm,
    perPrime,
  };
}

// ---------------------------------------------------------------------------
// 5. Arithmetic Matrices M[n, p] = v_p(n) & ΔM[n, p] = M[n+1, p] - M[n, p]
// ---------------------------------------------------------------------------

export type MatrixRowFilter =
  | "all"
  | "primes"
  | "composites"
  | "squares"
  | "cubes"
  | "pythagorean";

export interface ArithmeticMatrixRow {
  n: number;
  valuations: number[];
  /** Difference ΔM[n, p] = v_p(n + 1) - v_p(n) */
  deltas: number[];
  /** Primes dividing n that are NOT present in the active matrix columns */
  omittedPrimes: PrimeExponentEntry[];
  isComplete: boolean;
  traits: NumberTraits;
  bigOmega: number;
  smallOmega: number;
  tau: number;
}

export function getDefaultMatrixPrimes(count = 10): number[] {
  const safeCount = Math.max(2, Math.min(30, Math.floor(count)));
  const pool = getPrimesUpTo(150);
  return pool.slice(0, safeCount);
}

export function buildArithmeticMatrixRows(
  start: number,
  end: number,
  primes: readonly number[],
  filter: MatrixRowFilter = "all"
): ArithmeticMatrixRow[] {
  const lo = Math.max(1, Math.floor(start));
  const hi = Math.max(lo, Math.min(lo + 2500, Math.floor(end)));
  const primeSet = new Set(primes);
  const rows: ArithmeticMatrixRow[] = [];

  for (let k = lo; k <= hi; k++) {
    const traits = getNumberTraits(k);
    if (filter === "primes" && !traits.flags.prime) continue;
    if (filter === "composites" && !traits.flags.composite) continue;
    if (filter === "squares" && !traits.flags.square) continue;
    if (filter === "cubes" && !traits.flags.cubic) continue;
    if (filter === "pythagorean" && !traits.flags.pythagorean) continue;

    const full = factorizeCanonicalBigInt(BigInt(k));
    const valuations = primes.map((p) => full.valuationMap.get(p) ?? 0);
    const deltas = primes.map((p, idx) => primeValuation(k + 1, p) - valuations[idx]);
    const omittedPrimes = full.factors.filter((f) => !primeSet.has(f.prime));

    rows.push({
      n: k,
      valuations,
      deltas,
      omittedPrimes,
      isComplete: omittedPrimes.length === 0,
      traits,
      bigOmega: full.bigOmega,
      smallOmega: full.smallOmega,
      tau: Number(full.tau),
    });
  }

  return rows;
}

export function exportMatrixCSV(
  rows: readonly ArithmeticMatrixRow[],
  primes: readonly number[],
  mode: "values" | "delta"
): string {
  const header = [
    mode === "delta" ? "n_to_n+1" : "n",
    ...primes.map((p) => (mode === "delta" ? `d_v${p}` : `v${p}`)),
    "complete_projection",
    "omitted_factors",
  ];
  const lines = [header.join(",")];
  for (const row of rows) {
    const vals = mode === "delta" ? row.deltas : row.valuations;
    const omittedStr = row.omittedPrimes.length > 0
      ? `"${formatFactorizationEntries(row.omittedPrimes)}"`
      : "";
    lines.push([row.n, ...vals, row.isComplete ? "true" : "false", omittedStr].join(","));
  }
  return lines.join("\n");
}

export function exportMatrixJSON(
  rows: readonly ArithmeticMatrixRow[],
  primes: readonly number[],
  mode: "values" | "delta"
): string {
  return JSON.stringify(
    {
      schema: "zeta-lab/arithmetic-matrix-v1",
      mode,
      primes,
      note: "Projection over selected prime columns. Check isComplete and omittedFactors before interpreting a row as a complete factorization.",
      rows: rows.map((r) => ({
        n: r.n,
        values: mode === "delta" ? r.deltas : r.valuations,
        isComplete: r.isComplete,
        omittedFactors: r.omittedPrimes,
        bigOmega: r.bigOmega,
        smallOmega: r.smallOmega,
        tau: r.tau,
      })),
    },
    null,
    2
  );
}

// ---------------------------------------------------------------------------
// 6. Scientific Bridge Identity: Σ_{d|n} exp(z * t_d) = n^(-z/2) * σ_z(n)
// ---------------------------------------------------------------------------

export interface DivisorBridgeTerm {
  d: number;
  tFromLog: number;
  tFromExponents: number;
  tResidual: number;
  expZtd: Complex;
}

export interface DivisorSigmaBridgeResult {
  n: number;
  z: Complex;
  terms: DivisorBridgeTerm[];
  /** LHS = Σ_{d|n} exp(z * t_d) */
  lhsSumExp: Complex;
  /** σ_z(n) = Σ_{d|n} d^z */
  sigmaZ: Complex;
  /** RHS = n^(-z/2) * σ_z(n) */
  rhsScaledSigmaZ: Complex;
  /** |LHS - RHS| in Float64 */
  residualAbs: number;
  /** max_d |t_d(log) - t_d(exponents)| */
  maxTResidual: number;
}

function cExp(re: number, im: number): Complex {
  const m = Math.exp(re);
  return { re: m * Math.cos(im), im: m * Math.sin(im) };
}

function cMul(a: Complex, b: Complex): Complex {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

/**
 * Verifies both bridge identities for a positive integer n and complex exponent z:
 *   1. t_d = ln(n)/2 - ln(d) = Σ_p (α_p/2 - β_p) ln(p)
 *   2. Σ_{d|n} exp(z * t_d) = n^(-z/2) * σ_z(n)
 * Note: since t_d = ln(n)/2 - ln(d), substituting u = n/d gives
 *   exp(z * t_d) = n^(z/2) * d^(-z) = n^(-z/2) * (n/d)^z = n^(-z/2) * u^z,
 * and summing over all d | n recovers n^(-z/2) * σ_z(n) identically.
 */
export function verifyDivisorHyperbolicBridge(
  n: number,
  z: Complex
): DivisorSigmaBridgeResult {
  const safeN = Math.max(1, Math.floor(n));
  const fullN = factorizeCanonicalBigInt(BigInt(safeN));
  const divisors = getDivisores(safeN);
  const lnN = Math.log(safeN);
  const lnNHalf = 0.5 * lnN;

  let lhsRe = 0;
  let lhsIm = 0;
  let sigRe = 0;
  let sigIm = 0;
  let maxTResidual = 0;

  const terms: DivisorBridgeTerm[] = divisors.map((d) => {
    const fullD = factorizeCanonicalBigInt(BigInt(d));
    const lnD = Math.log(d);
    const tFromLog = lnNHalf - lnD;
    let tFromExponents = 0;
    for (const { prime, exponent: alphaP } of fullN.factors) {
      const betaP = fullD.valuationMap.get(prime) ?? 0;
      tFromExponents += (alphaP / 2 - betaP) * Math.log(prime);
    }
    const tResidual = Math.abs(tFromLog - tFromExponents);
    if (tResidual > maxTResidual) maxTResidual = tResidual;

    const expZtd = cExp(z.re * tFromLog, z.im * tFromLog);
    lhsRe += expZtd.re;
    lhsIm += expZtd.im;

    // d^z = exp(z * ln(d))
    const dz = cExp(z.re * lnD, z.im * lnD);
    sigRe += dz.re;
    sigIm += dz.im;

    return { d, tFromLog, tFromExponents, tResidual, expZtd };
  });

  const lhsSumExp: Complex = { re: lhsRe, im: lhsIm };
  const sigmaZ: Complex = { re: sigRe, im: sigIm };
  const nPowNegHalfZ = cExp(-z.re * lnNHalf, -z.im * lnNHalf);
  const rhsScaledSigmaZ = cMul(nPowNegHalfZ, sigmaZ);
  const residualAbs = Math.hypot(
    lhsSumExp.re - rhsScaledSigmaZ.re,
    lhsSumExp.im - rhsScaledSigmaZ.im
  );

  return {
    n: safeN,
    z,
    terms,
    lhsSumExp,
    sigmaZ,
    rhsScaledSigmaZ,
    residualAbs,
    maxTResidual,
  };
}
