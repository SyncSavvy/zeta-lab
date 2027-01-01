/**
 * Multiplicative Kinematics & Cycloidal Trails — Pure Mathematical Core
 *
 * Models rolling circles along the horizontal line y = 0 whose rotation angles
 * match the arithmetic layer clocks of Zeta Lab:
 *
 *   Multiplicative law (common origin at t = 0):
 *     q_a = a,   R_a = 2a / π,   C_a = 2π R_a = 4a,   θ_a(t) = π t / (2a)
 *     For integer n:  θ_a(n) ∈ (π/2)ℤ  ⟺  a | n
 *
 *   2-adic law (common origin at t = 0):
 *     q_a = 2^(a-1),   R_a = 2^a / π,   C_a = 2^(a+1),   θ_a(t) = π t / 2^a
 *     For integer n:  θ_a(n) ∈ (π/2)ℤ  ⟺  2^(a-1) | n
 *
 *   Table birth-referenced law (reproduces arithmetic table phase j = n/a - a):
 *     q_a = a,   R_a = 2a / π,   C_a = 4a,   θ_a(t) = π (t - a²) / (2a)
 *     Still uniform no-slip rolling (dθ_a/dt = 1/R_a), with θ_a(a²) = 0.
 *
 * Trajectories:
 *   1. Classical cycloid:
 *        X_a(t) = t - R_a sin(θ_a(t))
 *        Y_a(t) = R_a (1 - cos(θ_a(t)))
 *      Properties per arch:
 *        cusps: t = t_0 + 4 k q_a,   max height H_a = 2 R_a = 4 q_a / π,
 *        arc length S_a = 8 R_a = 16 q_a / π,   arch area A_a = 3 π R_a² = 12 q_a² / π.
 *
 *   2. Generalized variable-length multiplicative pendulum (NOT a classical cycloid):
 *        L_a(t) = √2 · | |t| / a - a |
 *        X_a(t) = t - L_a(t) sin(θ_a(t))
 *        Y_a(t) = R_a - L_a(t) cos(θ_a(t))
 *      Collapses radially to wheel center (t, R_a) iff L_a(t) = 0 ⟺ t = ±a².
 *      Distinct from classical cusps (which touch y = 0).
 *
 * Angular convention note:
 *   Rolling right along y = 0 turns the bottom pointer CLOCKWISE starting from ↓ (270°):
 *     quarter-turn class r ∈ {0,1,2,3} → physical rolling: ↓, ←, ↑, →
 *     original arithmetic table (CCW from →): →, ↑, ←, ↓
 *   Both directions are computed via exact modular arithmetic for integers (never relying
 *   solely on trigonometric tolerances to decide divisibility).
 */

import { phase as tablePhase } from "./layerRotation";

export type CycloidLaw = "multiplicative" | "dyadic" | "table_birth";
export type TrajectoryType = "cycloid" | "variable" | "compare";
export type CycloidViewMode =
  | "circles"
  | "pointers"
  | "trails"
  | "circles_pointers"
  | "circles_trails"
  | "pointers_trails"
  | "full";
export type TrailWindowMode = "full" | "traveled" | "traveled_future";
export type AdmissibilityState = "origin" | "collapse" | "admissible" | "prebirth";
export type ArithmeticNumberKind = "zero" | "unit" | "prime" | "composite" | "non_integer";

/** Safe cap for 2-adic exponent a so q = 2^(a-1) stays well inside exact integer range. */
export const MAX_DYADIC_LAYER = 24;
export const MAX_MULTIPLICATIVE_LAYER = 64;

export interface RollingPointResult {
  a: number;
  q: number;
  r: number;
  circumference: number;
  length: number;
  phase: number;
  x: number;
  y: number;
  centerX: number;
  centerY: number;
}

export interface CycloidArchMetrics {
  radius: number;
  circumference: number;
  maxHeight: number;
  arcLength: number;
  archArea: number;
  cuspPeriod: number;
  cuspOffset: number;
}

export interface LayerKinematicsRow {
  a: number;
  q: number;
  radius: number;
  pendulumLength: number;
  activeLength: number;
  accumulatedPhaseRad: number;
  accumulatedPhaseDeg: number;
  reducedPhaseDeg: number;
  turns: number;
  isIntegerTime: boolean;
  /** Exact modular divisibility alignment (true iff t is an integer and q | t). */
  aligned: boolean;
  /** Exact quarter-turn class in {0, 1, 2, 3} when aligned, else null. */
  quarterClass: number | null;
  /** Physical rightward-rolling cardinal direction (↓, ←, ↑, →) or "—" if misaligned. */
  rollingCardinal: string;
  /** Original arithmetic table CCW direction (→, ↑, ←, ↓) or "—" if misaligned. */
  tableCardinal: string;
  /** Admissibility status under natural n >= a² and symmetric |n| >= a². */
  admissibility: AdmissibilityState;
  admissible: boolean;
  isRadialCollapse: boolean;
  /** Classical cycloid tip */
  cycloidX: number;
  cycloidY: number;
  /** Variable pendulum tip */
  variableX: number;
  variableY: number;
  /** Active displayed tip (cycloid or variable) */
  tipX: number;
  tipY: number;
  /** Height above ground line y = 0 */
  height: number;
  /** Distance in parameter t (forward) to next cardinal alignment (0 if currently aligned). */
  distanceToNextAlignment: number;
  /** Strict forward distance in parameter t to the next alignment > t. */
  strictDistanceToNextAlignment: number;
  /** Angular distance (rad) to nearest cardinal multiple of π/2, in [0, π/4]. */
  angularDistanceToAlignmentRad: number;
  /** Forward distance in parameter t to next classical cusp (0 if currently at cusp). */
  distanceToNextCusp: number;
  birthN: number;
  archMetrics: CycloidArchMetrics;
}

export interface ArithmeticClassification {
  t: number;
  isInteger: boolean;
  absN: number | null;
  kind: ArithmeticNumberKind;
  /** Exact M(|n|) = sum_{a=2}^{floor(sqrt(|n|))} 1_{a | |n|} for |n| >= 2, else null. */
  rigidityM: number | null;
  isPrime: boolean;
  isComposite: boolean;
  isPerfectSquare: boolean;
  sqrtFloor: number;
  /** All proper divisors a in [2, floor(sqrt(|n|))] dividing |n|, regardless of rendered cap. */
  divisorsUpToSqrt: number[];
  smallestProperDivisor: number | null;
}

export interface TrailInterval {
  start: number;
  end: number;
}

export interface TrailWindowIntervals {
  past: TrailInterval | null;
  future: TrailInterval | null;
}

export interface SpatialIntersection {
  x: number;
  y: number;
  layerA: number;
  layerB: number;
  tA: number;
  tB: number;
  isSimultaneous: boolean;
}

export interface NonRollingLawNote {
  id: string;
  pt: string;
  en: string;
  reasonPt: string;
  reasonEn: string;
}

export const NON_ROLLING_LAWS_NOTES: readonly NonRollingLawNote[] = [
  {
    id: "synced",
    pt: "Sincronizado discreto (saltos por múltiplo)",
    en: "Synced discrete (bursts before multiples)",
    reasonPt:
      "Velocidade angular não uniforme (nula fora da unidade anterior ao múltiplo): não admite rolamento uniforme sem deslizamento sobre reta horizontal.",
    reasonEn:
      "Non-uniform angular velocity (zero outside the final unit before a multiple): does not admit uniform no-slip rolling on a horizontal line.",
  },
  {
    id: "perpendicular",
    pt: "Referenciais perpendiculares (Ωₐ = (π/2)Hₐ)",
    en: "Perpendicular reference frames (Ωₐ = (π/2)Hₐ)",
    reasonPt:
      "Velocidade acumulada proporcional ao número harmônico Hₐ com nascimento descontínuo em a²: raio equivalente 2/(πHₐ) gera períodos não inteiros 4/Hₐ e não preserva alinhamento cardinal em a | n.",
    reasonEn:
      "Accumulated speed proportional to harmonic number Hₐ with discontinuous birth at a²: equivalent radius 2/(πHₐ) yields non-integer periods 4/Hₐ and breaks cardinal alignment at a | n.",
  },
  {
    id: "logarithmic",
    pt: "Fase logarítmica (−t ln a)",
    en: "Logarithmic phase (−t ln a)",
    reasonPt:
      "Para a = 1 a velocidade é nula (R₁ = ∞) e para a ≥ 2 o raio 1/ln a gera períodos transcendentes 2π/ln a sem equivalência modular com divisibilidade inteira.",
    reasonEn:
      "For a = 1 the angular speed is zero (R₁ = ∞) and for a ≥ 2 the radius 1/ln a produces transcendental periods 2π/ln a with no modular divisibility equivalence.",
  },
];

export const ROLLING_CARDINAL_ARROWS = ["↓", "←", "↑", "→"] as const;

export function gcdInt(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function lcmInt(a: number, b: number): number {
  const x = Math.abs(Math.trunc(a));
  const y = Math.abs(Math.trunc(b));
  if (x === 0 || y === 0) return 0;
  return (x / gcdInt(x, y)) * y;
}

export function positiveMod(value: number, mod: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(mod) || mod <= 0) return 0;
  const r = value % mod;
  return r < 0 ? r + mod : r || 0;
}

/**
 * Layer period factor q_a with overflow protection for the 2-adic law.
 *   multiplicative / table_birth: q_a = a
 *   dyadic: q_a = 2^(a-1), safely capped at a <= MAX_DYADIC_LAYER
 */
export function layerQuarterPeriod(a: number, law: CycloidLaw): number {
  const safeA = Math.max(1, Math.floor(Number.isFinite(a) ? a : 1));
  if (law === "dyadic") {
    const capped = Math.min(safeA, MAX_DYADIC_LAYER);
    return Math.pow(2, capped - 1);
  }
  return safeA;
}

/**
 * Classical cycloid geometry constants for layer a under the selected law.
 */
export function getCycloidArchMetrics(a: number, law: CycloidLaw): CycloidArchMetrics {
  const safeA = Math.max(1, Math.floor(Number.isFinite(a) ? a : 1));
  const q = layerQuarterPeriod(safeA, law);
  const radius = (2 * q) / Math.PI;
  const circumference = 4 * q;
  return {
    radius,
    circumference,
    maxHeight: (4 * q) / Math.PI, // 2 R_a
    arcLength: (16 * q) / Math.PI, // 8 R_a
    archArea: (12 * q * q) / Math.PI, // 3 π R_a²
    cuspPeriod: circumference,
    cuspOffset: law === "table_birth" ? safeA * safeA : 0,
  };
}

/**
 * Variable-length multiplicative pendulum length:
 *   L_a(t) = √2 · | |t|/a − a |
 * Collapses to 0 iff t = ±a².
 */
export function variablePendulumLength(t: number, a: number): number {
  if (!Number.isFinite(t) || !Number.isFinite(a) || a < 1) return 0;
  const safeA = Math.max(1, Math.floor(a));
  const absT = Math.abs(t);
  if (absT === safeA * safeA) return 0;
  return Math.SQRT2 * Math.abs(absT / safeA - safeA);
}

/**
 * Evaluates a point on either the classical cycloid or the generalized variable-length
 * multiplicative pendulum trajectory for layer a at parameter t.
 */
export function evaluateRollingPoint(
  t: number,
  a: number,
  law: CycloidLaw = "multiplicative",
  variable = false
): RollingPointResult {
  const safeT = Number.isFinite(t) ? t : 0;
  const safeA = Math.max(1, Math.floor(Number.isFinite(a) ? a : 1));
  const q = layerQuarterPeriod(safeA, law);
  const r = (2 * q) / Math.PI;
  const shift = law === "table_birth" ? safeA * safeA : 0;
  const phase = (Math.PI * (safeT - shift)) / (2 * q);
  const length = variable ? variablePendulumLength(safeT, safeA) : r;
  const sinP = Math.sin(phase);
  const cosP = Math.cos(phase);
  const x = safeT - length * sinP;
  const y = r - length * cosP;
  return {
    a: safeA,
    q,
    r,
    circumference: 4 * q,
    length,
    phase,
    x: Object.is(x, -0) ? 0 : x,
    y: Object.is(y, -0) ? 0 : y,
    centerX: safeT,
    centerY: r,
  };
}

/**
 * Backward-compatible helper preserved from PR #40.
 */
export function rollingPoint(t: number, a: number, dyadic = false, variable = false) {
  const p = evaluateRollingPoint(t, a, dyadic ? "dyadic" : "multiplicative", variable);
  return { r: p.r, length: p.length, phase: p.phase, x: p.x, y: p.y, q: p.q };
}

/**
 * Exact modular check for cardinal alignment at parameter t.
 * For integers, uses strictly exact modulo (n % q === 0) — NEVER trig tolerance.
 * Non-integers are not treated as exact integer cardinal alignments.
 */
export function exactCardinalAlignment(
  t: number,
  a: number,
  law: CycloidLaw
): {
  isIntegerTime: boolean;
  aligned: boolean;
  quarterClass: number | null;
  rollingCardinal: string;
  tableCardinal: string;
} {
  if (!Number.isSafeInteger(t)) {
    return {
      isIntegerTime: false,
      aligned: false,
      quarterClass: null,
      rollingCardinal: "—",
      tableCardinal: "—",
    };
  }
  const safeA = Math.max(1, Math.floor(a));
  const q = layerQuarterPeriod(safeA, law);
  if (t % q !== 0) {
    return {
      isIntegerTime: true,
      aligned: false,
      quarterClass: null,
      rollingCardinal: "—",
      tableCardinal: "—",
    };
  }
  const rawSteps = law === "table_birth" ? t / q - safeA : t / q;
  const quarterClass = ((rawSteps % 4) + 4) % 4;
  return {
    isIntegerTime: true,
    aligned: true,
    quarterClass,
    rollingCardinal: ROLLING_CARDINAL_ARROWS[quarterClass],
    tableCardinal: tablePhase(quarterClass).rotation,
  };
}

/**
 * Computes full kinematic & arithmetic table row for layer a at parameter t.
 */
export function evaluateLayerRow(
  t: number,
  a: number,
  law: CycloidLaw,
  variable: boolean
): LayerKinematicsRow {
  const safeT = Number.isFinite(t) ? t : 0;
  const safeA = Math.max(1, Math.floor(a));
  const cyc = evaluateRollingPoint(safeT, safeA, law, false);
  const vari = evaluateRollingPoint(safeT, safeA, law, true);
  const active = variable ? vari : cyc;
  const archMetrics = getCycloidArchMetrics(safeA, law);
  const q = cyc.q;
  const birthN = safeA * safeA;
  const absT = Math.abs(safeT);

  const alignment = exactCardinalAlignment(safeT, safeA, law);

  const isOrigin = safeT === 0;
  const isRadialCollapse = Number.isSafeInteger(safeT)
    ? Math.abs(safeT) === birthN
    : Math.abs(absT - birthN) < 1e-9;
  const admissible = absT >= birthN;

  let admissibility: AdmissibilityState;
  if (isOrigin) admissibility = "origin";
  else if (isRadialCollapse) admissibility = "collapse";
  else if (admissible) admissibility = "admissible";
  else admissibility = "prebirth";

  // Exact phase in degrees and turns
  const accumulatedPhaseRad = cyc.phase;
  const accumulatedPhaseDeg = (accumulatedPhaseRad * 180) / Math.PI;
  const reducedPhaseDeg = positiveMod(accumulatedPhaseDeg, 360);
  const turns = accumulatedPhaseRad / (2 * Math.PI);

  // Distance to next alignment (in +t direction)
  let distanceToNextAlignment: number;
  let strictDistanceToNextAlignment: number;
  if (alignment.aligned) {
    distanceToNextAlignment = 0;
    strictDistanceToNextAlignment = q;
  } else {
    const rem = positiveMod(safeT, q);
    distanceToNextAlignment = rem === 0 ? 0 : q - rem;
    strictDistanceToNextAlignment = rem === 0 ? q : q - rem;
  }

  // Angular distance to nearest multiple of π/2 (in [0, π/4])
  const halfPi = Math.PI / 2;
  const modHalfPi = positiveMod(accumulatedPhaseRad, halfPi);
  const angularDistanceToAlignmentRad = alignment.aligned
    ? 0
    : Math.min(modHalfPi, halfPi - modHalfPi);

  // Distance to next classical cusp (in +t direction)
  const cuspRem = positiveMod(safeT - archMetrics.cuspOffset, archMetrics.cuspPeriod);
  const atCusp = Number.isSafeInteger(safeT)
    ? (safeT - archMetrics.cuspOffset) % archMetrics.cuspPeriod === 0
    : Math.min(cuspRem, archMetrics.cuspPeriod - cuspRem) < 1e-9;
  const distanceToNextCusp = atCusp ? 0 : archMetrics.cuspPeriod - cuspRem;

  return {
    a: safeA,
    q,
    radius: cyc.r,
    pendulumLength: vari.length,
    activeLength: active.length,
    accumulatedPhaseRad,
    accumulatedPhaseDeg,
    reducedPhaseDeg,
    turns,
    isIntegerTime: alignment.isIntegerTime,
    aligned: alignment.aligned,
    quarterClass: alignment.quarterClass,
    rollingCardinal: alignment.rollingCardinal,
    tableCardinal: alignment.tableCardinal,
    admissibility,
    admissible,
    isRadialCollapse,
    cycloidX: cyc.x,
    cycloidY: cyc.y,
    variableX: vari.x,
    variableY: vari.y,
    tipX: active.x,
    tipY: active.y,
    height: active.y,
    distanceToNextAlignment,
    strictDistanceToNextAlignment,
    angularDistanceToAlignmentRad,
    distanceToNextCusp,
    birthN,
    archMetrics,
  };
}

/**
 * Exact Prime Rigidity & Arithmetic Classification over ℤ.
 * Computes M(|n|) = Σ_{a=2}^{⌊√|n|⌋} 1_{a | |n|} completely independently of
 * how many layers are rendered in the UI.
 *
 * Strictly preserves:
 *   - 0 has its own classification ("zero"), never prime or composite.
 *   - ±1 has its own classification ("unit"), never prime or composite.
 *   - |n| >= 2 is prime iff M(|n|) === 0.
 */
export function classifyArithmeticNumber(t: number): ArithmeticClassification {
  if (!Number.isSafeInteger(t)) {
    return {
      t,
      isInteger: false,
      absN: null,
      kind: "non_integer",
      rigidityM: null,
      isPrime: false,
      isComposite: false,
      isPerfectSquare: false,
      sqrtFloor: 0,
      divisorsUpToSqrt: [],
      smallestProperDivisor: null,
    };
  }
  if (t === 0) {
    return {
      t: 0,
      isInteger: true,
      absN: 0,
      kind: "zero",
      rigidityM: null,
      isPrime: false,
      isComposite: false,
      isPerfectSquare: true,
      sqrtFloor: 0,
      divisorsUpToSqrt: [],
      smallestProperDivisor: null,
    };
  }
  const absN = Math.abs(t);
  const sqrtFloor = Math.floor(Math.sqrt(absN));
  const isPerfectSquare = sqrtFloor * sqrtFloor === absN;
  if (absN === 1) {
    return {
      t,
      isInteger: true,
      absN: 1,
      kind: "unit",
      rigidityM: null,
      isPrime: false,
      isComposite: false,
      isPerfectSquare: true,
      sqrtFloor: 1,
      divisorsUpToSqrt: [],
      smallestProperDivisor: null,
    };
  }
  const divisorsUpToSqrt: number[] = [];
  for (let a = 2; a <= sqrtFloor; a++) {
    if (absN % a === 0) divisorsUpToSqrt.push(a);
  }
  const rigidityM = divisorsUpToSqrt.length;
  const isPrime = rigidityM === 0;
  return {
    t,
    isInteger: true,
    absN,
    kind: isPrime ? "prime" : "composite",
    rigidityM,
    isPrime,
    isComposite: !isPrime,
    isPerfectSquare,
    sqrtFloor,
    divisorsUpToSqrt,
    smallestProperDivisor: divisorsUpToSqrt[0] ?? null,
  };
}

/**
 * Exact synchronization periods between two layers a and b:
 *   - Simultaneous cardinal alignment period: lcm(q_a, q_b)
 *   - Simultaneous full return to initial downward direction: 4 · lcm(q_a, q_b)
 */
export function layerSynchronizationPeriods(
  a: number,
  b: number,
  law: CycloidLaw
): { cardinalPeriod: number; fullReturnPeriod: number } {
  const qa = layerQuarterPeriod(a, law);
  const qb = layerQuarterPeriod(b, law);
  const cardinalPeriod = lcmInt(qa, qb);
  return {
    cardinalPeriod,
    fullReturnPeriod: 4 * cardinalPeriod,
  };
}

/**
 * Computes well-ordered past (traveled) and future intervals for any playback
 * direction (+1 or -1) and any sign of t, avoiding inversions or jumps at t = 0.
 */
export function computeTrailIntervals(
  t: number,
  boundMin: number,
  boundMax: number,
  trailMode: TrailWindowMode,
  direction: 1 | -1,
  trailLength: number
): TrailWindowIntervals {
  const lo = Math.min(boundMin, boundMax);
  const hi = Math.max(boundMin, boundMax);
  const clampedT = Math.min(hi, Math.max(lo, Number.isFinite(t) ? t : 0));
  const len = Math.max(0.5, Number.isFinite(trailLength) ? trailLength : hi - lo);

  if (trailMode === "full") {
    return {
      past: { start: lo, end: hi },
      future: null,
    };
  }

  if (direction === 1) {
    const pastStart = Math.max(lo, clampedT - len);
    const past = clampedT > pastStart + 1e-9 ? { start: pastStart, end: clampedT } : null;
    const futureEnd = Math.min(hi, clampedT + len);
    const future =
      trailMode === "traveled_future" && futureEnd > clampedT + 1e-9
        ? { start: clampedT, end: futureEnd }
        : null;
    return { past, future };
  }

  // Negative playback direction (-1): moving from right to left
  const pastEnd = Math.min(hi, clampedT + len);
  const past = pastEnd > clampedT + 1e-9 ? { start: clampedT, end: pastEnd } : null;
  const futureStart = Math.max(lo, clampedT - len);
  const future =
    trailMode === "traveled_future" && clampedT > futureStart + 1e-9
      ? { start: futureStart, end: clampedT }
      : null;
  return { past, future };
}

/**
 * Enumerates classical cusps, maximum-height peaks, and radial collapses inside [tMin, tMax].
 */
export function collectLayerEvents(
  a: number,
  tMin: number,
  tMax: number,
  law: CycloidLaw,
  maxEvents = 200
): {
  cusps: number[];
  maxHeights: number[];
  radialCollapses: number[];
} {
  const lo = Math.min(tMin, tMax);
  const hi = Math.max(tMin, tMax);
  const m = getCycloidArchMetrics(a, law);
  const cusps: number[] = [];
  const maxHeights: number[] = [];

  const kStart = Math.ceil((lo - m.cuspOffset) / m.cuspPeriod);
  const kEnd = Math.floor((hi - m.cuspOffset) / m.cuspPeriod);
  if (kEnd - kStart <= maxEvents) {
    for (let k = kStart; k <= kEnd; k++) {
      cusps.push(m.cuspOffset + k * m.cuspPeriod);
    }
  }

  const halfPeriod = m.cuspPeriod / 2;
  const mStart = Math.ceil((lo - (m.cuspOffset + halfPeriod)) / m.cuspPeriod);
  const mEnd = Math.floor((hi - (m.cuspOffset + halfPeriod)) / m.cuspPeriod);
  if (mEnd - mStart <= maxEvents) {
    for (let k = mStart; k <= mEnd; k++) {
      maxHeights.push(m.cuspOffset + halfPeriod + k * m.cuspPeriod);
    }
  }

  const radialCollapses: number[] = [];
  const sq = a * a;
  if (-sq >= lo && -sq <= hi) radialCollapses.push(-sq);
  if (sq >= lo && sq <= hi) radialCollapses.push(sq);

  return { cusps, maxHeights, radialCollapses };
}

/**
 * Detects spatial intersections between two layer trajectories over [tMin, tMax]
 * and explicitly distinguishes simultaneous temporal coincidences (tA ≈ tB)
 * from pure spatial crossings (tA ≠ tB).
 */
export function findSpatialIntersections(
  layerA: number,
  layerB: number,
  tMin: number,
  tMax: number,
  law: CycloidLaw,
  variable: boolean,
  maxSamples = 320,
  maxResults = 40
): SpatialIntersection[] {
  if (layerA === layerB) return [];
  const lo = Math.min(tMin, tMax);
  const hi = Math.max(tMin, tMax);
  if (hi - lo <= 1e-6) return [];

  const steps = Math.max(24, Math.min(maxSamples, Math.ceil((hi - lo) * 8)));
  const dt = (hi - lo) / steps;
  const ptsA: { t: number; x: number; y: number }[] = [];
  const ptsB: { t: number; x: number; y: number }[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = lo + i * dt;
    const pA = evaluateRollingPoint(t, layerA, law, variable);
    const pB = evaluateRollingPoint(t, layerB, law, variable);
    ptsA.push({ t, x: pA.x, y: pA.y });
    ptsB.push({ t, x: pB.x, y: pB.y });
  }

  const out: SpatialIntersection[] = [];
  const eps = 1e-9;

  for (let i = 0; i < steps && out.length < maxResults; i++) {
    const a1 = ptsA[i];
    const a2 = ptsA[i + 1];
    const minAx = Math.min(a1.x, a2.x) - eps;
    const maxAx = Math.max(a1.x, a2.x) + eps;
    const minAy = Math.min(a1.y, a2.y) - eps;
    const maxAy = Math.max(a1.y, a2.y) + eps;

    for (let j = 0; j < steps && out.length < maxResults; j++) {
      const b1 = ptsB[j];
      const b2 = ptsB[j + 1];
      if (
        Math.max(b1.x, b2.x) < minAx ||
        Math.min(b1.x, b2.x) > maxAx ||
        Math.max(b1.y, b2.y) < minAy ||
        Math.min(b1.y, b2.y) > maxAy
      ) {
        continue;
      }

      const dAx = a2.x - a1.x;
      const dAy = a2.y - a1.y;
      const dBx = b2.x - b1.x;
      const dBy = b2.y - b1.y;
      const denom = dAx * dBy - dAy * dBx;
      if (Math.abs(denom) < 1e-12) continue;

      const u = ((b1.x - a1.x) * dBy - (b1.y - a1.y) * dBx) / denom;
      const v = ((b1.x - a1.x) * dAy - (b1.y - a1.y) * dAx) / denom;
      if (u < -1e-6 || u > 1 + 1e-6 || v < -1e-6 || v > 1 + 1e-6) continue;

      const uc = Math.max(0, Math.min(1, u));
      const vc = Math.max(0, Math.min(1, v));
      const ix = a1.x + uc * dAx;
      const iy = a1.y + uc * dAy;
      const tA = a1.t + uc * (a2.t - a1.t);
      const tB = b1.t + vc * (b2.t - b1.t);

      // Deduplicate nearby vertices
      const duplicate = out.some(
        (prev) => Math.hypot(prev.x - ix, prev.y - iy) < 0.08
      );
      if (duplicate) continue;

      out.push({
        x: ix,
        y: iy,
        layerA,
        layerB,
        tA,
        tB,
        isSimultaneous: Math.abs(tA - tB) < Math.max(0.02, dt * 0.6),
      });
    }
  }
  return out;
}

/**
 * Computes pairwise geometric investigation metrics between two layers at time t.
 */
export function compareLayerPair(
  t: number,
  layerA: number,
  layerB: number,
  law: CycloidLaw,
  variable: boolean
) {
  const rowA = evaluateLayerRow(t, layerA, law, variable);
  const rowB = evaluateLayerRow(t, layerB, law, variable);
  const tipDistance = Math.hypot(rowA.tipX - rowB.tipX, rowA.tipY - rowB.tipY);
  const cycloidTipDistance = Math.hypot(
    rowA.cycloidX - rowB.cycloidX,
    rowA.cycloidY - rowB.cycloidY
  );
  const rawPhaseDiffDeg = rowA.accumulatedPhaseDeg - rowB.accumulatedPhaseDeg;
  const reducedPhaseDiffDeg = positiveMod(rawPhaseDiffDeg, 360);
  const sync = layerSynchronizationPeriods(layerA, layerB, law);
  return {
    rowA,
    rowB,
    tipDistance,
    cycloidTipDistance,
    rawPhaseDiffDeg,
    reducedPhaseDiffDeg,
    cardinalSyncPeriod: sync.cardinalPeriod,
    fullReturnSyncPeriod: sync.fullReturnPeriod,
  };
}
