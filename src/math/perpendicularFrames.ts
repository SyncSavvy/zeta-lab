/**
 * Perpendicular Reference Frames (Referenciais perpendiculares) — Experimental Geometric Model
 *
 * Geometric hypothesis:
 *   The angular zero of each new integer layer a >= 1 is a quarter-turn (+π/2)
 *   ahead of the reference frame of the preceding layer (a - 1).
 *
 * Exact recursive formulation (counterclockwise positive, +X = 0°):
 *   - Auxiliary predecessor orientation (Layer 0 boundary condition):
 *       Θ_0(x) = -π/2  (-90°, ↓)
 *   - For each born integer layer a >= 1 (b_a = a² <= x):
 *       Own phase:                  φ_a(x) = (π / (2a)) * (x - a²)
 *       Own angular velocity:       ω_a    = π / (2a),  ω_a / ω_1 = 1 / a
 *       Absolute orientation:       Θ_a(x) = Θ_{a-1}(x) + π/2 + φ_a(x)
 *       Accumulated velocity:       Ω_a    = dΘ_a/dx = (π / 2) * H_a,
 *                                   where H_a = 1 + 1/2 + ... + 1/a
 *   - At exact birth x = a²:
 *       φ_a(a²) = 0  =>  Θ_a(a²) - Θ_{a-1}(a²) = π/2
 *       v_a · v_{a-1} = 0  and  det(v_{a-1}, v_a) = +1
 *
 * Vector path:
 *   v_a = (cos Θ_a, sin Θ_a),  P_0 = (0, 0),  P_a = P_{a-1} + v_a.
 *
 * Auxiliary Layer 0 ("Referencial zero") is strictly an experimental geometric
 * boundary condition: it NEVER counts as an arithmetic layer, NEVER alters the
 * tip position P_m, NEVER enters divisibility calculations, and NEVER alters
 * existing models.
 */

import { continuousChain, maxTime, sampleLayers } from "./continuousLayers";

const EPS = 1e-11;
const TWO_PI = 2 * Math.PI;

export const REFERENCE_ZERO_ANGLE_RAD = -Math.PI / 2;

export interface Point2D {
  x: number;
  y: number;
}

export interface ReferenceZeroState {
  /** Θ_0 = -π/2 (-90°, pointing down) */
  angleRad: number;
  principalRad: number;
  vx: number;
  vy: number;
  from: Point2D;
  to: Point2D;
}

export interface PerpendicularLayerStep {
  /** Integer layer index a >= 1 */
  a: number;
  /** Birth position b_a = a² */
  birthN: number;
  /** Elapsed real time since birth: x - a² >= 0 */
  ageSinceBirth: number;
  /** Own phase φ_a(x) = (π / (2a)) * (x - a²) */
  ownPhaseRad: number;
  ownPhasePrincipalRad: number;
  /** Signed complete revolutions of own phase: φ_a(x) / (2π) */
  ownTurns: number;
  /** Own angular velocity ω_a = π / (2a) */
  ownVelocityRad: number;
  /** Ratio ω_a / ω_1 = 1 / a */
  velocityRatio: number;
  /** Inherited orientation Θ_{a-1}(x) from previous layer (or Θ_0 = -π/2 for a=1) */
  inheritedAngleRad: number;
  inheritedPrincipalRad: number;
  /** Initial perpendicular birth offset (+π/2, applied once per layer) */
  initialOffsetRad: number;
  /** Relative orientation to previous layer: Θ_a(x) - Θ_{a-1}(x) = π/2 + φ_a(x) */
  relativeToPrevRad: number;
  relativeToPrevPrincipalRad: number;
  /** Absolute orientation Θ_a(x) = Θ_{a-1}(x) + π/2 + φ_a(x) */
  absoluteAngleRad: number;
  absolutePrincipalRad: number;
  /** Exact orientation Θ_a(a²) at the birth instant of layer a */
  birthAngleRad: number;
  /** a-th harmonic number H_a = 1 + 1/2 + ... + 1/a */
  harmonicH: number;
  /** Accumulated angular velocity Ω_a = (π / 2) * H_a */
  accumulatedVelocityRad: number;
  /** Accumulated revolutions Θ_a(x) / (2π) */
  accumulatedTurns: number;
  /** Revolutions accumulated since this layer's own birth: (Θ_a(x) - Θ_a(a²)) / (2π) */
  accumulatedTurnsSinceBirth: number;
  /** Local sin(φ_a) & cos(φ_a) */
  localSin: number;
  localCos: number;
  /** Absolute sin(Θ_a) & cos(Θ_a) */
  absSin: number;
  absCos: number;
  /** Unit vector v_a = (cos Θ_a, sin Θ_a) */
  vx: number;
  vy: number;
  /** Vector chain endpoints P_{a-1} -> P_a */
  from: Point2D;
  to: Point2D;
  /** Orthogonality check v_a · v_{a-1} (equals 0 at birth x = a²) */
  dotWithPrev: number;
  /** Orientation check det(v_{a-1}, v_a) (equals +1 at birth x = a²) */
  detWithPrev: number;
  /** True when x is right at or immediately after a² for temporary birth highlight */
  isNearBirth: boolean;
  /** True when x / a is an integer within EPS */
  isMultiple: boolean;
  /** Distance elapsed since last quarter-turn multiple (for halo pulse) */
  turnAge: number;
}

export interface PerpendicularSystemState {
  x: number;
  referenceZero: ReferenceZeroState;
  steps: PerpendicularLayerStep[];
  /** Resultant tip P_m (strictly excluding Reference Zero) */
  re: number;
  im: number;
  length: number;
  /** Harmonic number H_m of the highest born layer */
  maxHarmonicH: number;
}

export interface LayerAngleComparison {
  a: number;
  perpAngleRad: number;
  origAngleRad: number;
  /** Signed shortest angular difference wrapped to (-π, π] */
  diffRad: number;
  diffDeg: number;
  /** Exact unwrapped difference Θ_a(x) - θ_orig,a(x) */
  unwrappedDiffRad: number;
}

export interface PerpendicularComparison {
  x: number;
  perp: PerpendicularSystemState;
  orig: {
    steps: { a: number; from: Point2D; to: Point2D }[];
    re: number;
    im: number;
    length: number;
  };
  tipDelta: {
    x: number;
    y: number;
    length: number;
    degrees: number | null;
  };
  layerDiffs: LayerAngleComparison[];
  /** Samples of |P_perp(t) - P_orig(t)| over [floor(x), floor(x)+1] */
  trajectoryDiffCurve: number[];
  intervalStart: number;
  /** Birth events inside [floor(x), floor(x)+1] (e.g. square boundary) */
  birthEventsInInterval: { a: number; atX: number }[];
}

function snapTrig(v: number): number {
  if (Math.abs(v) < EPS) return 0;
  if (Math.abs(v - 1) < EPS) return 1;
  if (Math.abs(v + 1) < EPS) return -1;
  return v;
}

function normPrincipal(rad: number): number {
  let m = ((rad % TWO_PI) + TWO_PI) % TWO_PI;
  if (m < EPS || Math.abs(m - TWO_PI) < EPS) m = 0;
  return m;
}

function wrapSignedPi(rad: number): number {
  const m = normPrincipal(rad);
  if (m > Math.PI + EPS) return m - TWO_PI;
  if (Math.abs(m - Math.PI) < EPS) return Math.PI;
  return m;
}

/**
 * Computes the a-th harmonic number H_a = 1 + 1/2 + ... + 1/a.
 */
export function harmonicNumber(a: number): number {
  const cap = Math.max(0, Math.floor(a));
  let h = 0;
  for (let j = 1; j <= cap; j++) h += 1 / j;
  return h;
}

/**
 * Computes exact birth orientation Θ_a(a²) recursively for integer a >= 1.
 */
export function perpendicularBirthAngle(a: number): number {
  const target = Math.max(1, Math.floor(a));
  const birthX = target * target;
  let theta = REFERENCE_ZERO_ANGLE_RAD;
  for (let j = 1; j <= target; j++) {
    const phi = (Math.PI / (2 * j)) * (birthX - j * j);
    theta = theta + Math.PI / 2 + phi;
  }
  return theta;
}

/**
 * Evaluates the Perpendicular Reference Frames system at real x >= 1
 * for all born integer layers 1 <= a <= floor(sqrt(x)).
 */
export function evaluatePerpendicularSystem(xInput: number): PerpendicularSystemState {
  const x = Math.max(1, Math.min(maxTime, Number.isFinite(xInput) ? xInput : 1));
  const maxLayer = Math.floor(Math.sqrt(x) + 1e-12);

  const referenceZero: ReferenceZeroState = {
    angleRad: REFERENCE_ZERO_ANGLE_RAD,
    principalRad: normPrincipal(REFERENCE_ZERO_ANGLE_RAD),
    vx: 0,
    vy: -1,
    from: { x: 0, y: 0 },
    to: { x: 0, y: -1 },
  };

  let prevTheta = REFERENCE_ZERO_ANGLE_RAD;
  let prevVx = referenceZero.vx;
  let prevVy = referenceZero.vy;
  let px = 0;
  let py = 0;
  let hSum = 0;

  const steps: PerpendicularLayerStep[] = [];

  for (let a = 1; a <= maxLayer; a++) {
    const birthN = a * a;
    const ageSinceBirth = Math.max(0, x - birthN);
    const ownQuarterTurns = ageSinceBirth / a;
    const nearQ = Math.round(ownQuarterTurns);
    const cleanQ = Math.abs(ownQuarterTurns - nearQ) < 1e-10 ? nearQ : ownQuarterTurns;

    const ownPhaseRad = (cleanQ * Math.PI) / 2;
    const ownVelocityRad = Math.PI / (2 * a);
    const inheritedAngleRad = prevTheta;
    const initialOffsetRad = Math.PI / 2;
    const relativeToPrevRad = initialOffsetRad + ownPhaseRad;
    const absoluteAngleRad = inheritedAngleRad + relativeToPrevRad;

    hSum += 1 / a;
    const accumulatedVelocityRad = (Math.PI / 2) * hSum;
    const birthAngleRad = perpendicularBirthAngle(a);

    const localCos = snapTrig(Math.cos(ownPhaseRad));
    const localSin = snapTrig(Math.sin(ownPhaseRad));
    const absCos = snapTrig(Math.cos(absoluteAngleRad));
    const absSin = snapTrig(Math.sin(absoluteAngleRad));

    const vx = absCos;
    const vy = absSin;
    const from = { x: px, y: py };
    px += vx;
    py += vy;
    const to = { x: px, y: py };

    const dotWithPrev = vx * prevVx + vy * prevVy;
    const detWithPrev = prevVx * vy - prevVy * vx;
    const isMultiple = Math.abs(x / a - Math.round(x / a)) < 1e-10;
    const turnAge = cleanQ < 1 ? (ageSinceBirth < 0.25 ? ageSinceBirth : Infinity) : (cleanQ - Math.floor(cleanQ)) * a;

    steps.push({
      a,
      birthN,
      ageSinceBirth,
      ownPhaseRad,
      ownPhasePrincipalRad: normPrincipal(ownPhaseRad),
      ownTurns: ownPhaseRad / TWO_PI,
      ownVelocityRad,
      velocityRatio: 1 / a,
      inheritedAngleRad,
      inheritedPrincipalRad: normPrincipal(inheritedAngleRad),
      initialOffsetRad,
      relativeToPrevRad,
      relativeToPrevPrincipalRad: normPrincipal(relativeToPrevRad),
      absoluteAngleRad,
      absolutePrincipalRad: normPrincipal(absoluteAngleRad),
      birthAngleRad,
      harmonicH: hSum,
      accumulatedVelocityRad,
      accumulatedTurns: absoluteAngleRad / TWO_PI,
      accumulatedTurnsSinceBirth: (absoluteAngleRad - birthAngleRad) / TWO_PI,
      localSin,
      localCos,
      absSin,
      absCos,
      vx,
      vy,
      from,
      to,
      dotWithPrev: Math.abs(dotWithPrev) < EPS ? 0 : dotWithPrev,
      detWithPrev: Math.abs(detWithPrev - 1) < EPS ? 1 : Math.abs(detWithPrev + 1) < EPS ? -1 : detWithPrev,
      isNearBirth: ageSinceBirth >= 0 && ageSinceBirth < 0.35,
      isMultiple,
      turnAge,
    });

    prevTheta = absoluteAngleRad;
    prevVx = vx;
    prevVy = vy;
  }

  const re = Math.abs(px) < EPS ? 0 : px;
  const im = Math.abs(py) < EPS ? 0 : py;

  return {
    x,
    referenceZero,
    steps,
    re,
    im,
    length: Math.hypot(re, im),
    maxHarmonicH: hSum,
  };
}

/**
 * Compares the Perpendicular Reference Frames model against the original
 * Harmonic Continuous Chain (with moving frame = true by default) at real x.
 */
export function comparePerpendicularWithOriginal(
  xInput: number,
  moving = true
): PerpendicularComparison {
  const x = Math.max(1, Math.min(maxTime, Number.isFinite(xInput) ? xInput : 1));
  const perp = evaluatePerpendicularSystem(x);
  const integerLayers = sampleLayers(x, "integer", 1);
  const orig = continuousChain(x, integerLayers, moving);

  const dx = perp.re - orig.re;
  const dy = perp.im - orig.im;
  const dist = Math.hypot(dx, dy);
  const tipDelta =
    dist < EPS
      ? { x: 0, y: 0, length: 0, degrees: null }
      : {
          x: dx,
          y: dy,
          length: dist,
          degrees: ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360,
        };

  let rateSum = 0;
  const layerDiffs: LayerAngleComparison[] = perp.steps.map((st) => {
    rateSum += 1 / st.a;
    const origAngleRad = Math.max(0, x - st.a * st.a) * (moving ? rateSum : 1 / st.a) * (Math.PI / 2);
    const unwrapped = st.absoluteAngleRad - origAngleRad;
    const diffRad = wrapSignedPi(unwrapped);
    return {
      a: st.a,
      perpAngleRad: st.absoluteAngleRad,
      origAngleRad,
      diffRad,
      diffDeg: (diffRad * 180) / Math.PI,
      unwrappedDiffRad: unwrapped,
    };
  });

  const intervalStart = Math.min(Math.floor(x), maxTime - 1);
  const fixedLayers = sampleLayers(intervalStart, "integer", 1);
  const trajectoryDiffCurve = Array.from({ length: 65 }, (_, i) => {
    const t = intervalStart + i / 64;
    const pAt = evaluatePerpendicularSystem(t);
    const oAt = continuousChain(t, i === 64 ? sampleLayers(t, "integer", 1) : fixedLayers, moving);
    return Math.hypot(pAt.re - oAt.re, pAt.im - oAt.im);
  });

  const birthEventsInInterval: { a: number; atX: number }[] = [];
  const nextInt = intervalStart + 1;
  const rootStart = Math.round(Math.sqrt(intervalStart));
  if (rootStart * rootStart === intervalStart) {
    birthEventsInInterval.push({ a: rootStart, atX: intervalStart });
  }
  const rootNext = Math.round(Math.sqrt(nextInt));
  if (rootNext * rootNext === nextInt) {
    birthEventsInInterval.push({ a: rootNext, atX: nextInt });
  }

  return {
    x,
    perp,
    orig,
    tipDelta,
    layerDiffs,
    trajectoryDiffCurve,
    intervalStart,
    birthEventsInInterval,
  };
}
