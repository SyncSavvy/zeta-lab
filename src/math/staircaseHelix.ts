/**
 * 90° Arithmetic Staircase, Diagonal Chord Transport, Intermediate Cells,
 * Auxiliary Spatial Helix, and Diagonal Circle Radius Bridge (Issue #38 / #87)
 *
 * Conventions (exact rational / BigInt arithmetic):
 * - For integer n >= 1, outer staircase vertices r = 0, 1, ..., 2(n - 1):
 *     V(r) = (1 + floor(r / 2), n - ceil(r / 2))
 *   starting at V(0) = (1, n), stepping DOWN first to V(1) = (1, n - 1),
 *   then RIGHT to V(2) = (2, n - 1), ..., ending at V(2(n - 1)) = (n, 1).
 *   For n = 1, V(0) = (1, 1).
 * - For real/rational r in [0, 2(n - 1)], V(r) linearly interpolates along
 *   the unit cathetus between V(floor(r)) and V(floor(r) + 1), preserving
 *   x - y = r - (n - 1) and reflection symmetry V(2(n - 1) - r) = (y, x).
 * - For integer layer a with 1 <= a <= floor(sqrt(n)):
 *   - Exact divisibility is decided strictly by n % a === 0.
 *   - Exact rational b = n / a, k = b - a >= 0, rMinus = n - 1 - k, rPlus = n - 1 + k.
 *   - Transported endpoints PMinus = V(rMinus) = (u, v), PPlus = V(rPlus) = (v, u),
 *     with unique diagonal shift s = u - a = v - b >= 0 (for divisors, exact integer
 *     s = floor((a - 1)(b - 1) / 2); lower row x + y = n iff a and b are both even).
 * - Auxiliary spatial helix with t = r / 2, radius rH = 2√2 / π, height z = t / 4:
 *     H(t) = (rH cos(π t / 2), rH sin(π t / 2), t / 4).
 *   Between tMinus = (n - 1 - k) / 2 and tPlus = (n - 1 + k) / 2:
 *   - Δz = k / 4, accumulated phase Δθ = 90° · k (distinct from diagonal circle central angle),
 *   - projected circular arc = k√2, staircase polygonal length = 2k, helix 3D length = k√(2 + 1/16).
 */

import { getCanonicalDivisorPairs } from "./arithmeticGeometry";
import { getLayerColor } from "./arithmeticLayers";
import { diagonalCircles, type DiagonalCircle } from "./diagonalCircles";
import { getSymmetricChords, type SymmetricChord } from "./symmetricChords";

export interface ExactFrac {
  num: bigint;
  den: bigint;
}

function absBig(x: bigint): bigint {
  return x < 0n ? -x : x;
}

export function gcdBig(a: bigint, b: bigint): bigint {
  let x = absBig(a);
  let y = absBig(b);
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

export function lcmBig(a: bigint, b: bigint): bigint {
  if (a === 0n || b === 0n) return 0n;
  return absBig((a / gcdBig(a, b)) * b);
}

export function frac(num: bigint | number, den: bigint | number = 1n): ExactFrac {
  let n = typeof num === "bigint" ? num : BigInt(Math.round(num));
  let d = typeof den === "bigint" ? den : BigInt(Math.round(den));
  if (d === 0n) throw new RangeError("Zero denominator in ExactFrac");
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const g = gcdBig(n, d);
  return { num: n / g, den: d / g };
}

export function addFrac(a: ExactFrac, b: ExactFrac): ExactFrac {
  return frac(a.num * b.den + b.num * a.den, a.den * b.den);
}

export function subFrac(a: ExactFrac, b: ExactFrac): ExactFrac {
  return frac(a.num * b.den - b.num * a.den, a.den * b.den);
}

export function mulFrac(a: ExactFrac, b: ExactFrac): ExactFrac {
  return frac(a.num * b.num, a.den * b.den);
}

export function divFrac(a: ExactFrac, b: ExactFrac): ExactFrac {
  return frac(a.num * b.den, a.den * b.num);
}

export function eqFrac(a: ExactFrac, b: ExactFrac): boolean {
  return a.num === b.num && a.den === b.den;
}

export function fracToNumber(f: ExactFrac): number {
  return Number(f.num) / Number(f.den);
}

export function floorFrac(f: ExactFrac): bigint {
  if (f.num >= 0n) return f.num / f.den;
  const q = f.num / f.den;
  return f.num % f.den === 0n ? q : q - 1n;
}

export function formatFrac(f: ExactFrac): string {
  return f.den === 1n ? f.num.toString() : `${f.num.toString()}/${f.den.toString()}`;
}

export function formatFracRoot2(f: ExactFrac): string {
  if (f.num === 0n) return "0";
  if (f.den === 1n) return f.num === 1n ? "√2" : `${f.num.toString()}√2`;
  const numPart = f.num === 1n ? "√2" : `${f.num.toString()}√2`;
  return `${numPart}/${f.den.toString()}`;
}

export const HELIX_RADIUS = (2 * Math.SQRT2) / Math.PI;
export const HELIX_ARC_FACTOR = Math.sqrt(2 + 1 / 16); // √33 / 4

export interface HelixPoint3D {
  t: number;
  x: number;
  y: number;
  z: number;
  angleRad: number;
  angleDeg: number;
}

export function evaluateHelixPoint(t: number): HelixPoint3D {
  const angleRad = (Math.PI * t) / 2;
  return {
    t,
    x: HELIX_RADIUS * Math.cos(angleRad),
    y: HELIX_RADIUS * Math.sin(angleRad),
    z: t / 4,
    angleRad,
    angleDeg: t * 90,
  };
}

/** Exact integer staircase vertex V(r) = (1 + floor(r/2), n - ceil(r/2)). */
export function staircaseVertexInt(n: number, r: number): [number, number] {
  const safeN = Math.max(1, Math.floor(n));
  const maxR = 2 * (safeN - 1);
  const safeR = Math.max(0, Math.min(maxR, Math.floor(r)));
  return [1 + Math.floor(safeR / 2), safeN - Math.ceil(safeR / 2)];
}

/** Exact rational staircase point V(r) for rational r in [0, 2(n - 1)]. */
export function staircasePointExact(n: number, r: ExactFrac): [ExactFrac, ExactFrac] {
  const safeN = BigInt(Math.max(1, Math.floor(n)));
  const maxR = 2n * (safeN - 1n);
  if (r.num <= 0n) return [frac(1n), frac(safeN)];
  if (r.num >= maxR * r.den) return [frac(safeN), frac(1n)];

  const j = floorFrac(r);
  const tau = subFrac(r, frac(j));
  const jOdd = (j & 1n) === 1n;
  const xBase = 1n + j / 2n;
  const yBase = safeN - (j + 1n) / 2n;
  const x = jOdd ? addFrac(frac(xBase), tau) : frac(xBase);
  const y = jOdd ? frac(yBase) : subFrac(frac(yBase), tau);
  return [x, y];
}

/** Numeric linear interpolation along the staircase for any real r in [0, 2(n - 1)]. */
export function staircasePointNumeric(n: number, r: number): [number, number] {
  const maxR = 2 * (n - 1);
  if (maxR <= 0 || r <= 0) return [1, n];
  if (r >= maxR) return [n, 1];
  const j = Math.floor(r);
  const tau = r - j;
  const jOdd = (j & 1) === 1;
  const xBase = 1 + Math.floor(j / 2);
  const yBase = n - Math.floor((j + 1) / 2);
  return jOdd ? [xBase + tau, yBase] : [xBase, yBase - tau];
}

/**
 * Generates visible or sampled outer staircase vertices from V(0)=(1,n) to V(2(n-1))=(n,1).
 * Avoids rendering millions of tiny SVG segments for large n.
 */
export function buildOuterStaircasePolyline(
  n: number,
  bounds?: { xMin: number; xMax: number; yMin: number; yMax: number },
  maxSteps = 400
): { points: [number, number][]; indices: number[]; sampled: boolean; totalSteps: number } {
  const safeN = Math.max(1, Math.floor(n));
  const totalSteps = safeN - 1;
  const maxR = 2 * totalSteps;
  if (safeN === 1) {
    return { points: [[1, 1]], indices: [0], sampled: false, totalSteps: 0 };
  }

  let rStart = 0;
  let rEnd = maxR;
  if (bounds) {
    // On the staircase, x ≈ 1 + r/2 and y ≈ n - r/2
    const fromX = Math.floor(2 * (bounds.xMin - 1)) - 2;
    const toX = Math.ceil(2 * (bounds.xMax - 1)) + 2;
    const fromY = Math.floor(2 * (safeN - bounds.yMax)) - 2;
    const toY = Math.ceil(2 * (safeN - bounds.yMin)) + 2;
    rStart = Math.max(0, Math.max(fromX, fromY));
    rEnd = Math.min(maxR, Math.min(toX, toY));
    if (rEnd < rStart) {
      rStart = 0;
      rEnd = Math.min(maxR, 2 * maxSteps);
    }
  }

  const visibleRCount = rEnd - rStart;
  const maxVertices = maxSteps * 2;
  if (visibleRCount <= maxVertices) {
    const points: [number, number][] = [];
    const indices: number[] = [];
    for (let r = rStart; r <= rEnd; r++) {
      points.push(staircaseVertexInt(safeN, r));
      indices.push(r);
    }
    return { points, indices, sampled: false, totalSteps };
  }

  // Sample preserving even parity so staircase corners remain crisp
  const stride = Math.max(2, Math.ceil(visibleRCount / maxVertices / 2) * 2);
  const points: [number, number][] = [];
  const indices: number[] = [];
  for (let r = rStart; r <= rEnd; r += stride) {
    points.push(staircaseVertexInt(safeN, r));
    indices.push(r);
  }
  if (indices[indices.length - 1] !== rEnd) {
    points.push(staircaseVertexInt(safeN, rEnd));
    indices.push(rEnd);
  }
  return { points, indices, sampled: true, totalSteps };
}

/**
 * Builds the inner 90° staircase connecting (a, b) to (b, a) in k = b - a unit steps
 * (down 1, right 1), optionally shifted diagonally by (shift, shift).
 */
export function buildInnerStaircasePolyline(
  a: number,
  b: number,
  shift = 0,
  maxSteps = 220
): { points: [number, number][]; sampled: boolean; steps: number } {
  const k = Math.max(0, Math.round(b - a));
  if (k === 0) {
    return { points: [[a + shift, b + shift]], sampled: false, steps: 0 };
  }
  if (k <= maxSteps) {
    const pts: [number, number][] = [[a + shift, b + shift]];
    let x = a;
    let y = b;
    for (let step = 0; step < k; step++) {
      y -= 1;
      pts.push([x + shift, y + shift]);
      x += 1;
      pts.push([x + shift, y + shift]);
    }
    return { points: pts, sampled: false, steps: k };
  }
  const stride = Math.max(1, Math.ceil(k / maxSteps));
  const pts: [number, number][] = [[a + shift, b + shift]];
  for (let step = stride; step < k; step += stride) {
    pts.push([a + step - 1 + shift, b - step + shift]);
    pts.push([a + step + shift, b - step + shift]);
  }
  pts.push([b + shift, a + shift]);
  return { points: pts, sampled: true, steps: k };
}

export type StaircaseRowKind = "upper" | "lower" | "edge";

export interface StaircaseLayerItem {
  n: number;
  a: number;
  /** True iff n % a === 0 (strict integer divisibility) */
  isDivisor: boolean;
  /** Pair index in canonical divisor pairs when isDivisor, else null */
  pairIndex: number | null;
  /** Exact rational complementary coordinate b = n / a */
  bFrac: ExactFrac;
  b: number;
  /** Exact rational coefficient k = b - a >= 0 */
  kFrac: ExactFrac;
  k: number;
  /** Exact chord endpoints on xy = n */
  A: [number, number];
  B: [number, number];
  /** Chord midpoint M = (c, c) with c = (a + b) / 2 */
  cFrac: ExactFrac;
  c: number;
  /** Staircase indices rMinus = n - 1 - k, rPlus = n - 1 + k */
  rMinusFrac: ExactFrac;
  rPlusFrac: ExactFrac;
  rMinus: number;
  rPlus: number;
  /** Transported endpoints on the outer staircase V(rMinus) = (u, v), V(rPlus) = (v, u) */
  uFrac: ExactFrac;
  vFrac: ExactFrac;
  transportedA: [number, number];
  transportedB: [number, number];
  /** Exact diagonal translation shift s = u - a = v - b >= 0 */
  shiftFrac: ExactFrac;
  shift: number;
  /** Row on the staircase: upper (x+y=n+1), lower (x+y=n, both factors even), or edge (non-divisor) */
  rowKind: StaircaseRowKind;
  /** True iff a === b (perfect square birth, k = 0) */
  isDegenerate: boolean;
  /** Chord length d = k√2, polygonal path 2k, 3D helix length k√(2+1/16) */
  chordLength: number;
  exactLengthLabel: string;
  polygonalLength: number;
  helixArcLength: number;
  /** Birth reference phase 90°·k (accumulated & mod 360°) */
  birthPhaseDeg: number;
  birthPhaseMod360: number;
  /** Universal zero reference phase 90°·b = 90°·(n/a) (accumulated & mod 360°) */
  universalPhaseDeg: number;
  universalPhaseMod360: number;
  /** Cardinal pendulum arrow (for divisors) or null for intermediate */
  cardinalArrow: "→" | "↑" | "←" | "↓" | null;
  /** Helix endpoints and height difference Δz = k / 4 */
  helixStart: HelixPoint3D;
  helixEnd: HelixPoint3D;
  helixDeltaZ: number;
  color: string;
}

export function mod360(deg: number): number {
  const m = ((deg % 360) + 360) % 360;
  return Math.abs(m - 360) < 1e-9 || Math.abs(m) < 1e-9 ? 0 : m;
}

/**
 * Evaluates a single integer layer a (1 <= a <= floor(sqrt(n))) for natural n >= 1.
 * Works uniformly for both integer divisor cells (n % a === 0) and empty/intermediate cells.
 */
export function evaluateStaircaseLayer(
  n: number,
  a: number,
  pairIndex: number | null = null
): StaircaseLayerItem {
  const safeN = Math.max(1, Math.floor(n));
  const safeA = Math.max(1, Math.floor(a));
  const isDivisor = safeN % safeA === 0;
  const nBig = BigInt(safeN);
  const aBig = BigInt(safeA);

  const bFrac = frac(nBig, aBig);
  const kFrac = subFrac(bFrac, frac(aBig));
  const cFrac = divFrac(addFrac(frac(aBig), bFrac), frac(2n));

  const nMinus1 = frac(nBig - 1n);
  const rMinusFrac = subFrac(nMinus1, kFrac);
  const rPlusFrac = addFrac(nMinus1, kFrac);
  const [uFrac, vFrac] = staircasePointExact(safeN, rMinusFrac);
  const shiftFrac = subFrac(uFrac, frac(aBig));

  const b = fracToNumber(bFrac);
  const k = fracToNumber(kFrac);
  const c = fracToNumber(cFrac);
  const rMinus = fracToNumber(rMinusFrac);
  const rPlus = fracToNumber(rPlusFrac);
  const u = fracToNumber(uFrac);
  const v = fracToNumber(vFrac);
  const shift = fracToNumber(shiftFrac);

  let rowKind: StaircaseRowKind = "edge";
  if (isDivisor) {
    const bInt = safeN / safeA;
    rowKind = safeA % 2 === 0 && bInt % 2 === 0 ? "lower" : "upper";
  }

  const birthPhaseDeg = 90 * k;
  const universalPhaseDeg = 90 * b;
  const cardinalArrows = ["→", "↑", "←", "↓"] as const;
  const cardinalArrow = isDivisor ? cardinalArrows[((Math.round(k) % 4) + 4) % 4] : null;

  const tStart = rMinus / 2;
  const tEnd = rPlus / 2;

  return {
    n: safeN,
    a: safeA,
    isDivisor,
    pairIndex,
    bFrac,
    b,
    kFrac,
    k,
    A: [safeA, b],
    B: [b, safeA],
    cFrac,
    c,
    rMinusFrac,
    rPlusFrac,
    rMinus,
    rPlus,
    uFrac,
    vFrac,
    transportedA: [u, v],
    transportedB: [v, u],
    shiftFrac,
    shift,
    rowKind,
    isDegenerate: kFrac.num === 0n,
    chordLength: k * Math.SQRT2,
    exactLengthLabel: formatFracRoot2(kFrac),
    polygonalLength: 2 * k,
    helixArcLength: k * HELIX_ARC_FACTOR,
    birthPhaseDeg,
    birthPhaseMod360: mod360(birthPhaseDeg),
    universalPhaseDeg,
    universalPhaseMod360: mod360(universalPhaseDeg),
    cardinalArrow,
    helixStart: evaluateHelixPoint(tStart),
    helixEnd: evaluateHelixPoint(tEnd),
    helixDeltaZ: k / 4,
    color: getLayerColor(safeA),
  };
}

export interface StaircaseCircleInfo {
  a1: number;
  a2: number;
  isRealDivisorCircle: boolean;
  /** Exact center h = (a1 + n/a1 + a2 + n/a2) / 2 */
  hFrac: ExactFrac;
  h: number;
  /** Exact squared radius R² = 2n + (k1² + k2²) / 2 */
  r2Frac: ExactFrac;
  r2: number;
  r: number;
  /** Exact 2R² = 4n + k1² + k2² */
  twoR2Frac: ExactFrac;
  identityVerified: boolean;
  /** Underlying diagonalCircles.ts circle when both layers are integer divisors */
  canonicalCircle: DiagonalCircle | null;
}

/**
 * Computes exact diagonal circle for ANY two distinct born layers 1 <= a1 < a2 <= floor(sqrt(n)),
 * explicitly marking whether both come from integer divisors or involve interpolated cells.
 */
export function computeLayerPairCircle(
  n: number,
  a1: number,
  a2: number,
  canonicalCircles?: readonly DiagonalCircle[]
): StaircaseCircleInfo {
  const safeN = Math.max(1, Math.floor(n));
  const lo = Math.min(a1, a2);
  const hi = Math.max(a1, a2);
  const isReal = safeN % lo === 0 && safeN % hi === 0;

  const b1 = frac(BigInt(safeN), BigInt(lo));
  const b2 = frac(BigInt(safeN), BigInt(hi));
  const k1 = subFrac(b1, frac(BigInt(lo)));
  const k2 = subFrac(b2, frac(BigInt(hi)));

  const sum1 = addFrac(frac(BigInt(lo)), b1);
  const sum2 = addFrac(frac(BigInt(hi)), b2);
  const hFrac = divFrac(addFrac(sum1, sum2), frac(2n));

  // Direct Cartesian squared distance from (lo, b1) to (h, h)
  const dx = subFrac(frac(BigInt(lo)), hFrac);
  const dy = subFrac(b1, hFrac);
  const r2Direct = addFrac(mulFrac(dx, dx), mulFrac(dy, dy));

  // Identity 2R² = 4n + k1² + k2²
  const twoR2Formula = addFrac(
    addFrac(frac(BigInt(4 * safeN)), mulFrac(k1, k1)),
    mulFrac(k2, k2)
  );
  const r2Formula = divFrac(twoR2Formula, frac(2n));
  const identityVerified = eqFrac(r2Direct, r2Formula);

  const canonicalCircle =
    isReal && canonicalCircles
      ? canonicalCircles.find(
          (c) => (c.a.d === lo && c.b.d === hi) || (c.a.d === hi && c.b.d === lo)
        ) ?? null
      : null;

  const r2 = fracToNumber(r2Direct);
  return {
    a1: lo,
    a2: hi,
    isRealDivisorCircle: isReal,
    hFrac,
    h: fracToNumber(hFrac),
    r2Frac: r2Direct,
    r2,
    r: Math.sqrt(Math.max(0, r2)),
    twoR2Frac: twoR2Formula,
    identityVerified,
    canonicalCircle,
  };
}

export interface StaircaseSnapshot {
  n: number;
  maxLayerA: number;
  /** Real divisor layers only (preserved count = ceil(τ(n)/2)) */
  divisorLayers: StaircaseLayerItem[];
  /** All born layers 1..floor(sqrt(n)), including intermediate non-divisors */
  allBornLayers: StaircaseLayerItem[];
  /** Reused canonical symmetric chords & diagonal circles */
  chords: SymmetricChord[];
  realCircles: DiagonalCircle[];
  /** Exact circle records for all real divisor pairs */
  realCircleInfos: StaircaseCircleInfo[];
}

export function getStaircaseSnapshot(n: number): StaircaseSnapshot {
  const safeN = Math.max(1, Math.floor(n));
  const maxLayerA = Math.floor(Math.sqrt(safeN));
  const pairs = getCanonicalDivisorPairs(safeN);
  const chords = getSymmetricChords(safeN, pairs);
  const realCircles = diagonalCircles(pairs);

  const pairIndexByA = new Map<number, number>();
  for (const p of pairs) pairIndexByA.set(p.d, p.index);

  const allBornLayers: StaircaseLayerItem[] = [];
  const divisorLayers: StaircaseLayerItem[] = [];
  for (let a = 1; a <= maxLayerA; a++) {
    const item = evaluateStaircaseLayer(safeN, a, pairIndexByA.get(a) ?? null);
    allBornLayers.push(item);
    if (item.isDivisor) divisorLayers.push(item);
  }

  const realCircleInfos = realCircles.map((c) =>
    computeLayerPairCircle(safeN, c.a.d, c.b.d, realCircles)
  );

  return {
    n: safeN,
    maxLayerA,
    divisorLayers,
    allBornLayers,
    chords,
    realCircles,
    realCircleInfos,
  };
}

export interface ContinuousLayerState {
  x: number;
  a: number;
  b: number;
  k: number;
  A: [number, number];
  B: [number, number];
  transportedA: [number, number];
  transportedB: [number, number];
  shift: number;
  rMinus: number;
  rPlus: number;
  chordLength: number;
  birthPhaseDeg: number;
  birthPhaseMod360: number;
  universalPhaseDeg: number;
  universalPhaseMod360: number;
  helixStart: HelixPoint3D;
  helixEnd: HelixPoint3D;
  helixDeltaZ: number;
  /** True when x is at (or within epsilon of) an integer multiple of a */
  isAligned: boolean;
  /** Distance to nearest integer multiple of a */
  alignmentResidual: number;
  /** True if x is strictly integer and a divides x */
  isExactIntegerDivisor: boolean;
  color: string;
}

/**
 * Evaluates continuous evolution of all born layers a <= floor(sqrt(x)) for any real x >= 1
 * (e.g. smooth transition n -> n + 1 such as 20 -> 21), highlighting exact alignment instants!
 */
export function evaluateContinuousStaircase(x: number): {
  x: number;
  maxLayerA: number;
  layers: ContinuousLayerState[];
  alignedLayers: number[];
  isNearSquareBirth: boolean;
} {
  const safeX = Math.max(1, x);
  const maxLayerA = Math.floor(Math.sqrt(safeX + 1e-9));
  const nearInt = Math.round(safeX);
  const isIntX = Math.abs(safeX - nearInt) < 1e-6;
  const nForStair = isIntX ? nearInt : safeX;
  const layers: ContinuousLayerState[] = [];
  const alignedLayers: number[] = [];

  for (let a = 1; a <= maxLayerA; a++) {
    const b = safeX / a;
    const k = Math.max(0, b - a);
    const rMinus = Math.max(0, nForStair - 1 - k);
    const rPlus = Math.min(2 * (nForStair - 1), nForStair - 1 + k);

    // For real x between n and n+1, interpolate transported endpoints on the continuous strip
    const nFloor = Math.floor(safeX);
    const alpha = safeX - nFloor;
    let transportedA: [number, number];
    let transportedB: [number, number];
    if (alpha < 1e-7) {
      const kFloor = Math.max(0, nFloor / a - a);
      transportedA = staircasePointNumeric(nFloor, nFloor - 1 - kFloor);
      transportedB = staircasePointNumeric(nFloor, nFloor - 1 + kFloor);
    } else if (1 - alpha < 1e-7) {
      const nCeil = nFloor + 1;
      const kCeil = Math.max(0, nCeil / a - a);
      transportedA = staircasePointNumeric(nCeil, nCeil - 1 - kCeil);
      transportedB = staircasePointNumeric(nCeil, nCeil - 1 + kCeil);
    } else {
      const k0 = Math.max(0, nFloor / a - a);
      const n1 = nFloor + 1;
      const k1 = Math.max(0, n1 / a - a);
      const p0 = staircasePointNumeric(nFloor, nFloor - 1 - k0);
      const p1 = staircasePointNumeric(n1, n1 - 1 - k1);
      // Enforce exact difference v - u = k while smoothly tracking the strip between n and n+1
      const sumInterp = (1 - alpha) * (p0[0] + p0[1]) + alpha * (p1[0] + p1[1]);
      const u = (sumInterp - k) / 2;
      const v = (sumInterp + k) / 2;
      transportedA = [u, v];
      transportedB = [v, u];
    }

    const fracB = b - Math.round(b);
    const alignmentResidual = Math.abs(fracB) * a;
    const isExactIntegerDivisor = isIntX && nearInt >= a * a && nearInt % a === 0;
    const isAligned = isExactIntegerDivisor || Math.abs(fracB) < 0.025;
    if (isAligned) alignedLayers.push(a);

    const birthPhaseDeg = 90 * k;
    const universalPhaseDeg = 90 * b;

    layers.push({
      x: safeX,
      a,
      b,
      k,
      A: [a, b],
      B: [b, a],
      transportedA,
      transportedB,
      shift: transportedA[0] - a,
      rMinus,
      rPlus,
      chordLength: k * Math.SQRT2,
      birthPhaseDeg,
      birthPhaseMod360: mod360(birthPhaseDeg),
      universalPhaseDeg,
      universalPhaseMod360: mod360(universalPhaseDeg),
      helixStart: evaluateHelixPoint(rMinus / 2),
      helixEnd: evaluateHelixPoint(rPlus / 2),
      helixDeltaZ: k / 4,
      isAligned,
      alignmentResidual,
      isExactIntegerDivisor,
      color: getLayerColor(a),
    });
  }

  const nextSq = (Math.floor(Math.sqrt(safeX)) + 1) ** 2;
  const curSq = Math.floor(Math.sqrt(safeX)) ** 2;
  const isNearSquareBirth =
    Math.abs(safeX - curSq) < 0.04 || Math.abs(safeX - nextSq) < 0.04;

  return { x: safeX, maxLayerA, layers, alignedLayers, isNearSquareBirth };
}

export interface ConsecutiveLayerDiff {
  a: number;
  atN: StaircaseLayerItem | null;
  atNext: StaircaseLayerItem;
  isNewBirth: boolean;
  /** True if non-divisor at n becomes exact divisor at n + 1 */
  locksInAtNext: boolean;
  /** True if exact divisor at n leaves vertex at n + 1 */
  leavesAtNext: boolean;
  deltaLength: number;
  deltaBirthPhaseDeg: number;
  deltaHelixZ: number;
}

export function compareConsecutiveStaircases(n: number): {
  n: number;
  next: number;
  snapN: StaircaseSnapshot;
  snapNext: StaircaseSnapshot;
  rows: ConsecutiveLayerDiff[];
} {
  const safeN = Math.max(1, Math.floor(n));
  const next = safeN + 1;
  const snapN = getStaircaseSnapshot(safeN);
  const snapNext = getStaircaseSnapshot(next);

  const byAN = new Map<number, StaircaseLayerItem>();
  for (const item of snapN.allBornLayers) byAN.set(item.a, item);

  const rows: ConsecutiveLayerDiff[] = snapNext.allBornLayers.map((atNext) => {
    const atN = byAN.get(atNext.a) ?? null;
    const isNewBirth = atN === null;
    const locksInAtNext = !isNewBirth && !atN.isDivisor && atNext.isDivisor;
    const leavesAtNext = !isNewBirth && atN.isDivisor && !atNext.isDivisor;
    return {
      a: atNext.a,
      atN,
      atNext,
      isNewBirth,
      locksInAtNext,
      leavesAtNext,
      deltaLength: atN ? atNext.chordLength - atN.chordLength : 0,
      deltaBirthPhaseDeg: atN ? atNext.birthPhaseDeg - atN.birthPhaseDeg : 0,
      deltaHelixZ: atN ? atNext.helixDeltaZ - atN.helixDeltaZ : 0,
    };
  });

  return { n: safeN, next, snapN, snapNext, rows };
}
