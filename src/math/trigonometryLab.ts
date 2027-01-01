import { supportsUniversalOrigin } from "./trigOrigin";
/**
 * Centralized Trigonometric & Angular Pointer Analysis — Pure Mathematical Core
 *
 * All trigonometric functions, exact symbolic values, reference angles, signed
 * projections, geometric leg lengths, rotation matrices, and source pointer
 * extractors operate on full IEEE-754 double precision angles directly from
 * the underlying mathematical models (never reconstructed from rounded text).
 *
 * Conventions:
 * - Standard mathematical orientation: +X axis = 0°, counterclockwise positive.
 * - Accumulated angle θ_acc preserves full winding history; principal angle
 *   θ ∈ [0, 2π) is its canonical modulo-2π representative.
 * - Cardinal axis angles (0°, 90°, 180°, 270°) are snapped ONLY within ε = 1e-10
 *   so undefined functions (tan 90°, cot 0°, sec 90°, csc 0°) return null
 *   ("Indefinida" / "Undefined"), never NaN, Infinity, or ~1e16 floating residue.
 * - Degenerate triangles on axes report isDegenerate = true and triangleArea = null
 *   rather than fabricating a non-existent triangle or leg.
 */

import {
  continuousChain,
  continuousPhase,
  sampleLayers,
  syncedChain,
  syncedPhase,
  type Grid,
} from "./continuousLayers";
import { layerDials, layerVectorPath } from "./layerRotation";
import { evaluateLayerCell, getColumnSummary } from "./arithmeticLayers";
import { getCanonicalDivisorPairs } from "./arithmeticGeometry";
import {
  evaluatePerpendicularSystem,
  REFERENCE_ZERO_ANGLE_RAD,
} from "./perpendicularFrames";

export type TrigPointerSource =
  | "manual"
  | "continuous_dynamics"
  | "perpendicular_frames"
  | "discrete_dynamics"
  | "arithmetic_layers"
  | "orbital_system"
  | "vector_path"
  | "divisor_pair";

export type TrigReferenceFrame = "universal" | "global" | "local" | "previous_layer";

export interface PerpendicularPointerMeta {
  ownPhaseRad: number;
  inheritedAngleRad: number;
  initialOffsetRad: number;
  absoluteAngleRad: number;
  relativeToPrevRad: number;
  ownVelocityRad: number;
  accumulatedVelocityRad: number;
  ownTurns: number;
  accumulatedTurns: number;
  accumulatedTurnsSinceBirth: number;
  localSin: number;
  localCos: number;
  absSin: number;
  absCos: number;
  harmonicH: number;
  birthAngleRad: number;
  dotWithPrev: number;
  detWithPrev: number;
  isReferenceZero?: boolean;
}

export type TrigLabMode =
  | "unit_circle"
  | "triangle"
  | "pointers"
  | "rotations_spin";

export type TrigRadiusMode = "unit" | "original" | "custom";

export type PointerOccupancyState =
  | "occupied"
  | "held"
  | "empty"
  | "before_birth"
  | "continuous"
  | "manual";

export interface TrigPointerSnapshot {
  id: string;
  source: TrigPointerSource;
  /** Real value x (for continuous models) or integer n (for discrete models) */
  xOrN: number;
  isRealX: boolean;
  /** Layer index a (can be fractional/real in sampled continuous layers) */
  layerA: number;
  /** Unwrapped accumulated angle in radians (preserves full revolutions & sign) */
  accumulatedRad: number;
  /** Canonical normalized principal angle in [0, 2π) */
  principalRad: number;
  /** Exact quarter-turn parameter q if applicable (e.g. q = (x - a²)/a) */
  quarterTurns: number | null;
  /** Original geometric radius / length of the pointer vector */
  radius: number;
  /** Inherited source layer color */
  color: string;
  /** Display label for this pointer (e.g. "a = 1", "Par (3, 4)", "Resultante") */
  labelPt: string;
  labelEn: string;
  /** Origin mathematical model description */
  modelLabelPt: string;
  modelLabelEn: string;
  /** Explicit angular reference frame convention */
  referenceFramePt: string;
  referenceFrameEn: string;
  occupancy: PointerOccupancyState;
  /** Angular velocity ω = dθ/dx in rad per unit time, when defined */
  angularVelocityRad: number | null;
  /** Layer's own local angle (rad) when distinct from pointer angle */
  localAngleRad: number | null;
  /** Angle relative to previous layer a - 1 (rad), when defined */
  relativeToPrevRad: number | null;
  /** Accumulated angle in moving tip-to-tail vector chain (rad), when defined */
  chainStepAngleRad: number | null;
  /** Resultant vector angle (rad), or null if resultant vector is zero */
  resultantAngleRad: number | null;
  /** Magnitude of the resultant vector when applicable */
  resultantMagnitude: number | null;
  /** True when the vector itself (or resultant) has zero length -> undefined direction */
  isZeroVector: boolean;
  /** Optional auxiliary info (e.g. x/a ratio or divisor pair [a, b]) */
  ratioXOverA?: number | null;
  divisorPair?: [number, number] | null;
  /** Detailed perpendicular frame decomposition when source === "perpendicular_frames" */
  perpendicularMeta?: PerpendicularPointerMeta | null;
}

export interface ExactSpecialAngle {
  deg: number;
  radExact: string;
  radLatex: string;
  sinExact: string;
  cosExact: string;
  tanExact: string | null;
  cotExact: string | null;
  secExact: string | null;
  cscExact: string | null;
  sinLatex: string;
  cosLatex: string;
  tanLatex: string | null;
}

export interface TrigEvaluation {
  /** Input accumulated angle (rad & deg) */
  accumulatedRad: number;
  accumulatedDeg: number;
  /** Canonical principal angle in [0, 2π) and [0°, 360°) */
  principalRad: number;
  principalDeg: number;
  /** Signed principal angle in (-π, π] and (-180°, 180°] */
  signedPrincipalRad: number;
  signedPrincipalDeg: number;
  /** Fraction of one full revolution in [0, 1) */
  turnFraction: number;
  /** Signed integer count of complete 2π revolutions (towards zero) */
  fullTurns: number;
  /** Signed total revolutions = accumulatedRad / (2π) */
  totalTurns: number;
  /** Exact symbolic radian string for accumulated & principal angles when rational multiple of π/12 */
  principalRadExact: string | null;
  principalRadLatex: string | null;
  accumulatedRadExact: string | null;
  accumulatedRadLatex: string | null;
  /** Effective radius used for X = r cos θ, Y = r sin θ */
  radius: number;
  /** Clean trigonometric function values (null = Undefined, never Infinity/NaN) */
  sin: number;
  cos: number;
  tan: number | null;
  cot: number | null;
  sec: number | null;
  csc: number | null;
  /** Exact symbolic strings when special angle, else null */
  exact: ExactSpecialAngle | null;
  /** Unit circle coordinates (cos θ, sin θ) */
  unitX: number;
  unitY: number;
  /** Signed Cartesian projections X = r cos θ, Y = r sin θ */
  signedX: number;
  signedY: number;
  /** Geometric (non-negative) right-triangle side lengths */
  adjacentLength: number;
  oppositeLength: number;
  hypotenuse: number;
  /** Verification residual |X² + Y² - r²| */
  pythagoreanError: number;
  /** True when pointer lies on a coordinate axis (0°, 90°, 180°, 270°) or r === 0 */
  isDegenerate: boolean;
  /** Geometric triangle area = (|X| * |Y|) / 2, or null when degenerate */
  triangleArea: number | null;
  /** Acute reference angle to the horizontal X axis in [0°, 90°] */
  referenceAngleDeg: number;
  referenceAngleRad: number;
  /** Quadrant or exact axis classification */
  quadrantCode:
    | "zero"
    | "axis_pos_x"
    | "axis_pos_y"
    | "axis_neg_x"
    | "axis_neg_y"
    | "Q1"
    | "Q2"
    | "Q3"
    | "Q4";
  quadrantLabelPt: string;
  quadrantLabelEn: string;
  /** Arc length s = r * principalRad & chord length c = 2r * sin(principalRad / 2) */
  arcLength: number;
  accumulatedArcLength: number;
  chordLength: number;
  /** 2x2 rotation matrix R(θ) = [[cos, -sin], [sin, cos]] */
  rotationMatrix: [[number, number], [number, number]];
  /** Spin-1/2 half-angle θ/2 (mod 4π = 720°) mathematical representation */
  spinHalfAngleRad: number;
  spinHalfPhaseRe: number;
  spinHalfPhaseIm: number;
  spinHalfPeriodTurns: number;
}

const EPS = 1e-10;
const TWO_PI = 2 * Math.PI;

/** Shared canonical palette matching ContinuousLayers & LayerOrbitalPaths */
export const LAYER_PALETTE = [
  "#22d3ee",
  "#ba9eff",
  "#ffc555",
  "#51ebba",
  "#ff89bd",
  "#75adff",
];

export function getContinuousLayerColor(a: number): string {
  return Number.isInteger(a) && a >= 1
    ? LAYER_PALETTE[(a - 1) % LAYER_PALETTE.length]
    : `hsl(${Math.round((a * 137) % 360)} 78% 70%)`;
}

function gcdInt(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

/**
 * Formats an exact rational multiple of π: (num / den) * π.
 */
export function formatPiMultiple(num: number, den: number): { text: string; latex: string } {
  if (num === 0) return { text: "0", latex: "0" };
  const sign = num < 0 ? "−" : "";
  const latexSign = num < 0 ? "-" : "";
  const a = Math.abs(num);
  const g = gcdInt(a, den);
  const p = a / g;
  const q = den / g;
  if (q === 1) {
    const coeff = p === 1 ? "" : String(p);
    return { text: `${sign}${coeff}π`, latex: `${latexSign}${coeff}\\pi` };
  }
  const coeff = p === 1 ? "" : String(p);
  return {
    text: `${sign}${coeff}π/${q}`,
    latex: `${latexSign}\\frac{${coeff}\\pi}{${q}}`,
  };
}

/**
 * Exact symbolic table for principal multiples of 30° and 45° in [0°, 360°).
 */
const SPECIAL_ANGLES_DEG: Record<number, Omit<ExactSpecialAngle, "deg" | "radExact" | "radLatex">> = {
  0: {
    sinExact: "0", cosExact: "1", tanExact: "0", cotExact: null, secExact: "1", cscExact: null,
    sinLatex: "0", cosLatex: "1", tanLatex: "0",
  },
  30: {
    sinExact: "1/2", cosExact: "√3/2", tanExact: "√3/3", cotExact: "√3", secExact: "2√3/3", cscExact: "2",
    sinLatex: "\\frac{1}{2}", cosLatex: "\\frac{\\sqrt{3}}{2}", tanLatex: "\\frac{\\sqrt{3}}{3}",
  },
  45: {
    sinExact: "√2/2", cosExact: "√2/2", tanExact: "1", cotExact: "1", secExact: "√2", cscExact: "√2",
    sinLatex: "\\frac{\\sqrt{2}}{2}", cosLatex: "\\frac{\\sqrt{2}}{2}", tanLatex: "1",
  },
  60: {
    sinExact: "√3/2", cosExact: "1/2", tanExact: "√3", cotExact: "√3/3", secExact: "2", cscExact: "2√3/3",
    sinLatex: "\\frac{\\sqrt{3}}{2}", cosLatex: "\\frac{1}{2}", tanLatex: "\\sqrt{3}",
  },
  90: {
    sinExact: "1", cosExact: "0", tanExact: null, cotExact: "0", secExact: null, cscExact: "1",
    sinLatex: "1", cosLatex: "0", tanLatex: null,
  },
  120: {
    sinExact: "√3/2", cosExact: "−1/2", tanExact: "−√3", cotExact: "−√3/3", secExact: "−2", cscExact: "2√3/3",
    sinLatex: "\\frac{\\sqrt{3}}{2}", cosLatex: "-\\frac{1}{2}", tanLatex: "-\\sqrt{3}",
  },
  135: {
    sinExact: "√2/2", cosExact: "−√2/2", tanExact: "−1", cotExact: "−1", secExact: "−√2", cscExact: "√2",
    sinLatex: "\\frac{\\sqrt{2}}{2}", cosLatex: "-\\frac{\\sqrt{2}}{2}", tanLatex: "-1",
  },
  150: {
    sinExact: "1/2", cosExact: "−√3/2", tanExact: "−√3/3", cotExact: "−√3", secExact: "−2√3/3", cscExact: "2",
    sinLatex: "\\frac{1}{2}", cosLatex: "-\\frac{\\sqrt{3}}{2}", tanLatex: "-\\frac{\\sqrt{3}}{3}",
  },
  180: {
    sinExact: "0", cosExact: "−1", tanExact: "0", cotExact: null, secExact: "−1", cscExact: null,
    sinLatex: "0", cosLatex: "-1", tanLatex: "0",
  },
  210: {
    sinExact: "−1/2", cosExact: "−√3/2", tanExact: "√3/3", cotExact: "√3", secExact: "−2√3/3", cscExact: "−2",
    sinLatex: "-\\frac{1}{2}", cosLatex: "-\\frac{\\sqrt{3}}{2}", tanLatex: "\\frac{\\sqrt{3}}{3}",
  },
  225: {
    sinExact: "−√2/2", cosExact: "−√2/2", tanExact: "1", cotExact: "1", secExact: "−√2", cscExact: "−√2",
    sinLatex: "-\\frac{\\sqrt{2}}{2}", cosLatex: "-\\frac{\\sqrt{2}}{2}", tanLatex: "1",
  },
  240: {
    sinExact: "−√3/2", cosExact: "−1/2", tanExact: "√3", cotExact: "√3/3", secExact: "−2", cscExact: "−2√3/3",
    sinLatex: "-\\frac{\\sqrt{3}}{2}", cosLatex: "-\\frac{1}{2}", tanLatex: "\\sqrt{3}",
  },
  270: {
    sinExact: "−1", cosExact: "0", tanExact: null, cotExact: "0", secExact: null, cscExact: "−1",
    sinLatex: "-1", cosLatex: "0", tanLatex: null,
  },
  300: {
    sinExact: "−√3/2", cosExact: "1/2", tanExact: "−√3", cotExact: "−√3/3", secExact: "2", cscExact: "−2√3/3",
    sinLatex: "-\\frac{\\sqrt{3}}{2}", cosLatex: "\\frac{1}{2}", tanLatex: "-\\sqrt{3}",
  },
  315: {
    sinExact: "−√2/2", cosExact: "√2/2", tanExact: "−1", cotExact: "−1", secExact: "√2", cscExact: "−√2",
    sinLatex: "-\\frac{\\sqrt{2}}{2}", cosLatex: "\\frac{\\sqrt{2}}{2}", tanLatex: "-1",
  },
  330: {
    sinExact: "−1/2", cosExact: "√3/2", tanExact: "−√3/3", cotExact: "−√3", secExact: "2√3/3", cscExact: "−2",
    sinLatex: "-\\frac{1}{2}", cosLatex: "\\frac{\\sqrt{3}}{2}", tanLatex: "-\\frac{\\sqrt{3}}{3}",
  },
};

/**
 * Normalizes any real angle in radians into [0, 2π), snapping values within EPS of 0 or 2π to exact 0.
 */
export function normalizePrincipalRad(rad: number): number {
  if (!Number.isFinite(rad)) return 0;
  let mod = ((rad % TWO_PI) + TWO_PI) % TWO_PI;
  if (mod < EPS || Math.abs(mod - TWO_PI) < EPS) mod = 0;
  return mod;
}

/**
 * Detects if an angle in radians is an exact rational multiple of π/12 (15°) within EPS.
 */
export function matchExactPi12(rad: number): { num: number; text: string; latex: string } | null {
  const step = Math.PI / 12;
  const k = Math.round(rad / step);
  if (Math.abs(rad - k * step) < 1e-9) {
    const f = formatPiMultiple(k, 12);
    return { num: k, text: f.text, latex: f.latex };
  }
  return null;
}

/**
 * Evaluates full exact & numerical trigonometric metrics for any accumulated angle and radius.
 */
export function evaluateTrigonometry(
  accumulatedRad: number,
  radiusInput = 1
): TrigEvaluation {
  const radius = Math.max(0, Number.isFinite(radiusInput) ? radiusInput : 1);
  const safeAcc = Number.isFinite(accumulatedRad) ? accumulatedRad : 0;
  const principalRad = normalizePrincipalRad(safeAcc);
  const accumulatedDeg = (safeAcc * 180) / Math.PI;
  let principalDeg = (principalRad * 180) / Math.PI;
  if (Math.abs(principalDeg - 360) < 1e-9 || Math.abs(principalDeg) < 1e-9) {
    principalDeg = 0;
  }

  // Signed principal angle in (-π, π]
  let signedPrincipalRad = principalRad > Math.PI + EPS ? principalRad - TWO_PI : principalRad;
  if (Math.abs(signedPrincipalRad + Math.PI) < EPS) signedPrincipalRad = Math.PI;
  const signedPrincipalDeg = (signedPrincipalRad * 180) / Math.PI;

  // Revolutions
  const totalTurns = safeAcc / TWO_PI;
  // Snap near-integer revolution counts so e.g. 2π gives fullTurns = 1, not 0
  const nearTurns = Math.round(totalTurns);
  const cleanTurns = Math.abs(totalTurns - nearTurns) < 1e-10 ? nearTurns : totalTurns;
  const fullTurns = Math.trunc(cleanTurns);
  const turnFraction = principalRad / TWO_PI;

  // Clean sin & cos with exact cardinal-axis snapping within EPS
  let rawSin = Math.sin(principalRad);
  let rawCos = Math.cos(principalRad);
  if (Math.abs(rawSin) < EPS) rawSin = 0;
  else if (Math.abs(rawSin - 1) < EPS) rawSin = 1;
  else if (Math.abs(rawSin + 1) < EPS) rawSin = -1;

  if (Math.abs(rawCos) < EPS) rawCos = 0;
  else if (Math.abs(rawCos - 1) < EPS) rawCos = 1;
  else if (Math.abs(rawCos + 1) < EPS) rawCos = -1;

  // Avoid -0
  const sin = rawSin === 0 ? 0 : rawSin;
  const cos = rawCos === 0 ? 0 : rawCos;

  // Clean derived trig functions: null whenever denominator is zero
  const tan = cos === 0 ? null : sin === 0 ? 0 : sin / cos;
  const cot = sin === 0 ? null : cos === 0 ? 0 : cos / sin;
  const sec = cos === 0 ? null : 1 / cos;
  const csc = sin === 0 ? null : 1 / sin;

  // Exact symbolic angle matching
  const principalPi = matchExactPi12(principalRad);
  const accPi = matchExactPi12(safeAcc);
  let exact: ExactSpecialAngle | null = null;
  const nearestDeg = Math.round(principalDeg) % 360;
  if (
    Math.abs(principalDeg - nearestDeg) < 1e-8 &&
    Object.prototype.hasOwnProperty.call(SPECIAL_ANGLES_DEG, nearestDeg)
  ) {
    const info = SPECIAL_ANGLES_DEG[nearestDeg];
    const pFmt = principalPi ?? formatPiMultiple(nearestDeg, 180);
    exact = {
      deg: nearestDeg,
      radExact: pFmt.text,
      radLatex: pFmt.latex,
      ...info,
    };
  }

  // Projections (signed) vs geometric leg lengths (non-negative)
  const signedX = radius === 0 ? 0 : cos === 0 ? 0 : radius * cos;
  const signedY = radius === 0 ? 0 : sin === 0 ? 0 : radius * sin;
  const adjacentLength = Math.abs(signedX);
  const oppositeLength = Math.abs(signedY);
  const hypotenuse = radius;
  const pythagoreanError = Math.abs(
    signedX * signedX + signedY * signedY - hypotenuse * hypotenuse
  );

  // Degeneracy & quadrant/axis classification
  const onAxis = sin === 0 || cos === 0;
  const isDegenerate = radius < EPS || onAxis;
  const triangleArea = isDegenerate ? null : 0.5 * adjacentLength * oppositeLength;

  let quadrantCode: TrigEvaluation["quadrantCode"];
  let quadrantLabelPt: string;
  let quadrantLabelEn: string;
  if (radius < EPS) {
    quadrantCode = "zero";
    quadrantLabelPt = "Origem (vetor nulo)";
    quadrantLabelEn = "Origin (null vector)";
  } else if (sin === 0 && cos > 0) {
    quadrantCode = "axis_pos_x";
    quadrantLabelPt = "Eixo +X (0°)";
    quadrantLabelEn = "+X Axis (0°)";
  } else if (cos === 0 && sin > 0) {
    quadrantCode = "axis_pos_y";
    quadrantLabelPt = "Eixo +Y (90°)";
    quadrantLabelEn = "+Y Axis (90°)";
  } else if (sin === 0 && cos < 0) {
    quadrantCode = "axis_neg_x";
    quadrantLabelPt = "Eixo −X (180°)";
    quadrantLabelEn = "−X Axis (180°)";
  } else if (cos === 0 && sin < 0) {
    quadrantCode = "axis_neg_y";
    quadrantLabelPt = "Eixo −Y (270°)";
    quadrantLabelEn = "−Y Axis (270°)";
  } else if (cos > 0 && sin > 0) {
    quadrantCode = "Q1";
    quadrantLabelPt = "Quadrante I";
    quadrantLabelEn = "Quadrant I";
  } else if (cos < 0 && sin > 0) {
    quadrantCode = "Q2";
    quadrantLabelPt = "Quadrante II";
    quadrantLabelEn = "Quadrant II";
  } else if (cos < 0 && sin < 0) {
    quadrantCode = "Q3";
    quadrantLabelPt = "Quadrante III";
    quadrantLabelEn = "Quadrant III";
  } else {
    quadrantCode = "Q4";
    quadrantLabelPt = "Quadrante IV";
    quadrantLabelEn = "Quadrant IV";
  }

  // Acute reference angle to the horizontal X axis in [0°, 90°]
  let referenceAngleDeg: number;
  if (principalDeg <= 90) referenceAngleDeg = principalDeg;
  else if (principalDeg <= 180) referenceAngleDeg = 180 - principalDeg;
  else if (principalDeg <= 270) referenceAngleDeg = principalDeg - 180;
  else referenceAngleDeg = 360 - principalDeg;
  if (Math.abs(referenceAngleDeg) < 1e-9) referenceAngleDeg = 0;
  if (Math.abs(referenceAngleDeg - 90) < 1e-9) referenceAngleDeg = 90;
  const referenceAngleRad = (referenceAngleDeg * Math.PI) / 180;

  // Arc & chord lengths
  const arcLength = radius * principalRad;
  const accumulatedArcLength = radius * Math.abs(safeAcc);
  const chordLength = 2 * radius * Math.sin(principalRad / 2);

  // Rotation matrix R(θ)
  const rotationMatrix: [[number, number], [number, number]] = [
    [cos, -sin === 0 ? 0 : -sin],
    [sin, cos],
  ];

  // Mathematical Spin-1/2 (SU(2) double cover: phase = e^{-iθ/2}, period 4π = 720°)
  const spinHalfAngleRad = safeAcc / 2;
  let spinHalfPhaseRe = Math.cos(spinHalfAngleRad);
  let spinHalfPhaseIm = -Math.sin(spinHalfAngleRad);
  if (Math.abs(spinHalfPhaseRe) < EPS) spinHalfPhaseRe = 0;
  if (Math.abs(spinHalfPhaseIm) < EPS) spinHalfPhaseIm = 0;

  return {
    accumulatedRad: safeAcc,
    accumulatedDeg,
    principalRad,
    principalDeg,
    signedPrincipalRad,
    signedPrincipalDeg,
    turnFraction,
    fullTurns,
    totalTurns: cleanTurns,
    principalRadExact: principalPi?.text ?? null,
    principalRadLatex: principalPi?.latex ?? null,
    accumulatedRadExact: accPi?.text ?? null,
    accumulatedRadLatex: accPi?.latex ?? null,
    radius,
    sin,
    cos,
    tan,
    cot,
    sec,
    csc,
    exact,
    unitX: cos,
    unitY: sin,
    signedX,
    signedY,
    adjacentLength,
    oppositeLength,
    hypotenuse,
    pythagoreanError,
    isDegenerate,
    triangleArea,
    referenceAngleDeg,
    referenceAngleRad,
    quadrantCode,
    quadrantLabelPt,
    quadrantLabelEn,
    arcLength,
    accumulatedArcLength,
    chordLength,
    rotationMatrix,
    spinHalfAngleRad,
    spinHalfPhaseRe,
    spinHalfPhaseIm,
    spinHalfPeriodTurns: cleanTurns / 2,
  };
}

/**
 * Applies the 2D rotation matrix R(θ) to an arbitrary vector v = (vx, vy).
 */
export function applyRotationMatrix(
  thetaRad: number,
  vx: number,
  vy: number
): { x: number; y: number } {
  const ev = evaluateTrigonometry(thetaRad, 1);
  const [[r00, r01], [r10, r11]] = ev.rotationMatrix;
  const x = r00 * vx + r01 * vy;
  const y = r10 * vx + r11 * vy;
  return {
    x: Math.abs(x) < EPS ? 0 : x,
    y: Math.abs(y) < EPS ? 0 : y,
  };
}

// ---------------------------------------------------------------------------
// Extensible Pointer Extraction Adapters for Every Zeta Lab Source
// ---------------------------------------------------------------------------

export interface ContinuousExtractionOptions {
  x: number;
  grid: Grid;
  resolution: number;
  aligned: boolean;
  movingChain: boolean;
}

/**
 * Extracts full-precision pointers from Continuous Dynamics (Harmonic or Synced).
 */
export function extractContinuousPointers(
  opts: ContinuousExtractionOptions
): TrigPointerSnapshot[] {
  const { x, grid, resolution, aligned, movingChain } = opts;
  const layers = sampleLayers(x, grid, resolution);
  const chain = aligned
    ? syncedChain(x, movingChain)
    : continuousChain(x, layers, movingChain);
  const resMag = chain.length;
  const resAngle = resMag < EPS ? null : normalizePrincipalRad(Math.atan2(chain.im, chain.re));
  const nFloor = Math.floor(x);

  const localAngles: number[] = [];
  const rawTurns: number[] = [];
  const stepAngles: number[] = [];

  for (let i = 0; i < layers.length; i++) {
    const a = layers[i];
    const q = aligned
      ? Math.floor(nFloor / a) - a + ((nFloor + 1) % a === 0 ? x - nFloor : 0)
      : Math.max(0, (x - a * a) / a);
    const nearQ = Math.round(q);
    const cleanQ = Math.abs(q - nearQ) < 1e-10 ? nearQ : q;
    rawTurns.push(cleanQ);
    localAngles.push((cleanQ * Math.PI) / 2);

    const st = chain.steps[i];
    if (st) {
      const dx = st.to.x - st.from.x;
      const dy = st.to.y - st.from.y;
      stepAngles.push(Math.hypot(dx, dy) < EPS ? 0 : normalizePrincipalRad(Math.atan2(dy, dx)));
    } else {
      stepAngles.push(0);
    }
  }

  return layers.map((a, i) => {
    const p = aligned ? syncedPhase(a, x) : continuousPhase(a, x);
    const accRad = localAngles[i];
    const principalRad = normalizePrincipalRad(accRad);
    const color = getContinuousLayerColor(a);
    const relPrev = i > 0 ? normalizePrincipalRad(principalRad - normalizePrincipalRad(localAngles[i - 1])) : null;

    return {
      id: `continuous-${a}`,
      source: "continuous_dynamics",
      xOrN: x,
      isRealX: true,
      layerA: a,
      accumulatedRad: accRad,
      principalRad,
      quarterTurns: rawTurns[i],
      radius: 1,
      color,
      labelPt: `Camada a = ${Number.isInteger(a) ? a : +a.toFixed(4)}`,
      labelEn: `Layer a = ${Number.isInteger(a) ? a : +a.toFixed(4)}`,
      modelLabelPt: aligned
        ? "Dinâmica contínua (Sincronizada com os naturais)"
        : "Dinâmica contínua (Harmônico original)",
      modelLabelEn: aligned
        ? "Continuous dynamics (Synced to integers)"
        : "Continuous dynamics (Original harmonic)",
      referenceFramePt: "Ângulo próprio local da camada (eixo +X = 0°, anti-horário)",
      referenceFrameEn: "Layer's own local angle (+X axis = 0°, counterclockwise)",
      occupancy: p.multiple ? "occupied" : "continuous",
      angularVelocityRad: aligned ? null : Math.PI / (2 * a),
      localAngleRad: principalRad,
      relativeToPrevRad: relPrev,
      chainStepAngleRad: stepAngles[i] ?? null,
      resultantAngleRad: resAngle,
      resultantMagnitude: resMag,
      isZeroVector: false,
      ratioXOverA: x / a,
      divisorPair: null,
    };
  });
}

/**
 * Extracts full-precision pointers from Discrete Dynamics (LayerDials / LayerOrbitalPaths).
 */
export function extractDiscretePointers(
  nInput: number,
  movingChain = true,
  scope: "occupied" | "born" = "born"
): TrigPointerSnapshot[] {
  const n = Math.max(1, Math.floor(nInput));
  const { dials } = layerDials(n);
  const path = layerVectorPath(dials, "chain", scope, movingChain);
  const resMag = path.length;
  const resAngle = resMag < EPS ? null : normalizePrincipalRad(Math.atan2(path.im, path.re));

  const stepMap = new Map<number, number>();
  for (const s of path.steps) {
    const dx = s.to.x - s.from.x;
    const dy = s.to.y - s.from.y;
    stepMap.set(s.a, Math.hypot(dx, dy) < EPS ? 0 : normalizePrincipalRad(Math.atan2(dy, dx)));
  }

  return dials.map((d, i) => {
    const accRad = (d.k * Math.PI) / 2;
    const principalRad = normalizePrincipalRad(accRad);
    const prevPrincipal =
      i > 0 ? normalizePrincipalRad((dials[i - 1].k * Math.PI) / 2) : null;
    const relPrev =
      prevPrincipal !== null ? normalizePrincipalRad(principalRad - prevPrincipal) : null;

    return {
      id: `discrete-${d.a}`,
      source: "discrete_dynamics",
      xOrN: n,
      isRealX: false,
      layerA: d.a,
      accumulatedRad: accRad,
      principalRad,
      quarterTurns: d.k,
      radius: 1,
      color: getContinuousLayerColor(d.a),
      labelPt: `Camada a = ${d.a}`,
      labelEn: `Layer a = ${d.a}`,
      modelLabelPt: "Dinâmica discreta (Osciladores das camadas)",
      modelLabelEn: "Discrete dynamics (Layer oscillators)",
      referenceFramePt: "Fase discreta θ = k·π/2 (eixo +X = 0°, anti-horário)",
      referenceFrameEn: "Discrete phase θ = k·π/2 (+X axis = 0°, counterclockwise)",
      occupancy: d.active ? "occupied" : "held",
      angularVelocityRad: null,
      localAngleRad: principalRad,
      relativeToPrevRad: relPrev,
      chainStepAngleRad: stepMap.get(d.a) ?? null,
      resultantAngleRad: resAngle,
      resultantMagnitude: resMag,
      isZeroVector: false,
      ratioXOverA: n / d.a,
      divisorPair: d.active ? [d.a, n / d.a] : null,
    };
  });
}

/**
 * Extracts full-precision pointers from Arithmetic Layers (Camadas Aritméticas).
 * Uses spiral chord length r = k√2 (and unit circle available via radiusMode = "unit").
 */
export function extractArithmeticLayerPointers(nInput: number): TrigPointerSnapshot[] {
  const n = Math.max(1, Math.floor(nInput));
  const summary = getColumnSummary(n);
  const maxA = Math.max(1, summary.maxLayerA);
  const out: TrigPointerSnapshot[] = [];

  for (let a = 1; a <= maxA; a++) {
    const cell = evaluateLayerCell(n, a);
    const k = cell.state === "occupied" && cell.k !== null ? cell.k : Math.floor(n / a) - a;
    const accRad = (k * Math.PI) / 2;
    const principalRad = normalizePrincipalRad(accRad);
    const chordR = cell.state === "occupied" && cell.d !== null ? cell.d : 0;

    out.push({
      id: `layer-${a}`,
      source: "arithmetic_layers",
      xOrN: n,
      isRealX: false,
      layerA: a,
      accumulatedRad: accRad,
      principalRad,
      quarterTurns: k,
      radius: chordR > 0 ? chordR : 1,
      color: getContinuousLayerColor(a),
      labelPt: `Camada a = ${a}`,
      labelEn: `Layer a = ${a}`,
      modelLabelPt: "Camadas Aritméticas (z = k√2 · iᵏ)",
      modelLabelEn: "Arithmetic Layers (z = k√2 · iᵏ)",
      referenceFramePt: "Fase aritmética da camada (eixo +X = 0°, anti-horário)",
      referenceFrameEn: "Layer arithmetic phase (+X axis = 0°, counterclockwise)",
      occupancy:
        cell.state === "occupied"
          ? "occupied"
          : cell.state === "empty"
          ? "empty"
          : "before_birth",
      angularVelocityRad: null,
      localAngleRad: principalRad,
      relativeToPrevRad:
        out.length > 0
          ? normalizePrincipalRad(principalRad - out[out.length - 1].principalRad)
          : null,
      chainStepAngleRad: null,
      resultantAngleRad: null,
      resultantMagnitude: null,
      isZeroVector: cell.state === "occupied" && chordR === 0,
      ratioXOverA: n / a,
      divisorPair: cell.state === "occupied" && cell.b !== null ? [a, cell.b] : null,
    });
  }
  return out;
}

/**
 * Extracts Orbital System pointers (common-center concentric orbits with scaled orbital radii).
 */
export function extractOrbitalPointers(opts: ContinuousExtractionOptions): TrigPointerSnapshot[] {
  const base = extractContinuousPointers(opts);
  const rootX = Math.sqrt(Math.max(1, opts.x));
  return base.map((p) => ({
    ...p,
    id: `orbital-${p.layerA}`,
    source: "orbital_system",
    radius: Number((1 + (3 * p.layerA) / rootX).toFixed(4)),
    modelLabelPt: "Sistema orbital de centro comum",
    modelLabelEn: "Common-center orbital system",
    referenceFramePt: "Órbita concêntrica centrada na origem (raio orbital próprio)",
    referenceFrameEn: "Concentric orbit centered at origin (layer orbital radius)",
  }));
}

/**
 * Extracts Vector Path pointers (individual accumulated tip-to-tail steps + final resultant vector).
 */
export function extractVectorPathPointers(opts: ContinuousExtractionOptions): TrigPointerSnapshot[] {
  const { x, grid, resolution, aligned, movingChain } = opts;
  const layers = sampleLayers(x, grid, resolution);
  const chain = aligned
    ? syncedChain(x, movingChain)
    : continuousChain(x, layers, movingChain);
  const resMag = chain.length;
  const isResZero = resMag < EPS;
  const resAngle = isResZero ? null : normalizePrincipalRad(Math.atan2(chain.im, chain.re));

  let rateSum = 0;
  const pointers: TrigPointerSnapshot[] = chain.steps.map((st, idx) => {
    const a = st.a;
    rateSum += 1 / a;
    const dx = st.to.x - st.from.x;
    const dy = st.to.y - st.from.y;
    const stepLen = Math.hypot(dx, dy);
    const stepZero = stepLen < EPS;
    const accQ = aligned
      ? (Math.atan2(dy, dx) * 2) / Math.PI
      : Math.max(0, x - a * a) * (movingChain ? rateSum : 1 / a);
    const accRad = aligned ? normalizePrincipalRad(Math.atan2(dy, dx)) : (accQ * Math.PI) / 2;
    const principalRad = stepZero ? 0 : normalizePrincipalRad(Math.atan2(dy, dx));
    const localP = aligned ? syncedPhase(a, x) : continuousPhase(a, x);

    return {
      id: `vpath-${a}`,
      source: "vector_path",
      xOrN: x,
      isRealX: true,
      layerA: a,
      accumulatedRad: accRad,
      principalRad,
      quarterTurns: aligned ? null : accQ,
      radius: stepLen,
      color: getContinuousLayerColor(a),
      labelPt: `Seta a = ${Number.isInteger(a) ? a : +a.toFixed(3)} (cadeia)`,
      labelEn: `Arrow a = ${Number.isInteger(a) ? a : +a.toFixed(3)} (chain)`,
      modelLabelPt: movingChain
        ? "Caminho vetorial (Ponta a ponta móvel)"
        : "Caminho vetorial (Ponta a ponta fixa)",
      modelLabelEn: movingChain
        ? "Vector path (Moving tip to tail)"
        : "Vector path (Fixed tip to tail)",
      referenceFramePt: movingChain
        ? "Orientação final acumulada na cadeia móvel (distinta da fase local)"
        : "Orientação da seta na cadeia de referencial fixo",
      referenceFrameEn: movingChain
        ? "Accumulated orientation in moving chain (distinct from local layer phase)"
        : "Arrow orientation in fixed-frame vector chain",
      occupancy: idx < layers.length ? "continuous" : "before_birth",
      angularVelocityRad: aligned ? null : (Math.PI / 2) * (movingChain ? rateSum : 1 / a),
      localAngleRad: localP.angle,
      relativeToPrevRad: null,
      chainStepAngleRad: principalRad,
      resultantAngleRad: resAngle,
      resultantMagnitude: resMag,
      isZeroVector: stepZero,
      ratioXOverA: x / a,
      divisorPair: null,
    };
  });

  // Append the Resultant vector as an explicit inspectable pointer (layerA = 0)
  pointers.push({
    id: "vpath-resultant",
    source: "vector_path",
    xOrN: x,
    isRealX: true,
    layerA: 0,
    accumulatedRad: resAngle ?? 0,
    principalRad: resAngle ?? 0,
    quarterTurns: null,
    radius: resMag,
    color: "#f8fafc",
    labelPt: "Vetor resultante (Ponta)",
    labelEn: "Resultant vector (Tip)",
    modelLabelPt: "Caminho vetorial — Vetor resultante",
    modelLabelEn: "Vector path — Resultant vector",
    referenceFramePt: isResZero
      ? "Vetor resultante nulo: direção indefinida"
      : "Ângulo polar do vetor resultante da origem até a ponta",
    referenceFrameEn: isResZero
      ? "Null resultant vector: direction undefined"
      : "Polar angle of the resultant vector from origin to tip",
    occupancy: "continuous",
    angularVelocityRad: null,
    localAngleRad: null,
    relativeToPrevRad: null,
    chainStepAngleRad: resAngle,
    resultantAngleRad: resAngle,
    resultantMagnitude: resMag,
    isZeroVector: isResZero,
    ratioXOverA: null,
    divisorPair: null,
  });

  return pointers;
}

/**
 * Extracts Divisor Pair right-triangle pointers (migrated from Arithmetic Geometry > Trigonometria).
 */
export function extractDivisorPairPointers(nInput: number): TrigPointerSnapshot[] {
  const n = Math.max(1, Math.floor(nInput));
  const pairs = getCanonicalDivisorPairs(n);
  return pairs.map((p, idx) => {
    const theta = Math.atan2(p.dBar, p.d);
    const radius = Math.hypot(p.d, p.dBar);
    return {
      id: `pair-${p.d}x${p.dBar}`,
      source: "divisor_pair",
      xOrN: n,
      isRealX: false,
      layerA: p.d,
      accumulatedRad: theta,
      principalRad: normalizePrincipalRad(theta),
      quarterTurns: null,
      radius,
      color: p.color || LAYER_PALETTE[idx % LAYER_PALETTE.length],
      labelPt: `Par [${p.d}, ${p.dBar}]`,
      labelEn: `Pair [${p.d}, ${p.dBar}]`,
      modelLabelPt: "Pares divisores (Triângulo métrico a·b = n)",
      modelLabelEn: "Divisor pairs (Metric triangle a·b = n)",
      referenceFramePt: "Ângulo agudo θ = arctan(b/a) no 1º quadrante",
      referenceFrameEn: "Acute angle θ = arctan(b/a) in Quadrant I",
      occupancy: "occupied",
      angularVelocityRad: null,
      localAngleRad: theta,
      relativeToPrevRad: null,
      chainStepAngleRad: null,
      resultantAngleRad: null,
      resultantMagnitude: null,
      isZeroVector: false,
      ratioXOverA: p.dBar,
      divisorPair: [p.d, p.dBar],
    };
  });
}

/**
 * Extracts full-precision pointers from Perpendicular Reference Frames (Referenciais perpendiculares).
 * Optionally includes the auxiliary Layer 0 ("Referencial zero", Θ_0 = -90°) for inspection
 * without counting it as an arithmetic layer or altering the tip.
 */
export function extractPerpendicularPointers(
  xInput: number,
  includeReferenceZero = false
): TrigPointerSnapshot[] {
  const sys = evaluatePerpendicularSystem(xInput);
  const resMag = sys.length;
  const resAngle =
    resMag < EPS ? null : normalizePrincipalRad(Math.atan2(sys.im, sys.re));

  const pointers: TrigPointerSnapshot[] = [];

  if (includeReferenceZero) {
    const z0 = sys.referenceZero;
    pointers.push({
      id: "perp-0",
      source: "perpendicular_frames",
      xOrN: sys.x,
      isRealX: true,
      layerA: 0,
      accumulatedRad: REFERENCE_ZERO_ANGLE_RAD,
      principalRad: z0.principalRad,
      quarterTurns: -1,
      radius: 1,
      color: "#94a3b8",
      labelPt: "Referencial zero (auxiliar)",
      labelEn: "Reference zero (auxiliary)",
      modelLabelPt: "Referenciais perpendiculares — Condição de contorno (Camada 0)",
      modelLabelEn: "Perpendicular reference frames — Boundary condition (Layer 0)",
      referenceFramePt: "Orientação predecessora fixa Θ₀ = −90° (não é camada aritmética)",
      referenceFrameEn: "Fixed predecessor orientation Θ₀ = −90° (not an arithmetic layer)",
      occupancy: "manual",
      angularVelocityRad: 0,
      localAngleRad: 0,
      relativeToPrevRad: null,
      chainStepAngleRad: z0.principalRad,
      resultantAngleRad: resAngle,
      resultantMagnitude: resMag,
      isZeroVector: false,
      ratioXOverA: null,
      divisorPair: null,
      perpendicularMeta: {
        ownPhaseRad: 0,
        inheritedAngleRad: REFERENCE_ZERO_ANGLE_RAD,
        initialOffsetRad: 0,
        absoluteAngleRad: REFERENCE_ZERO_ANGLE_RAD,
        relativeToPrevRad: 0,
        ownVelocityRad: 0,
        accumulatedVelocityRad: 0,
        ownTurns: 0,
        accumulatedTurns: -0.25,
        accumulatedTurnsSinceBirth: 0,
        localSin: 0,
        localCos: 1,
        absSin: -1,
        absCos: 0,
        harmonicH: 0,
        birthAngleRad: REFERENCE_ZERO_ANGLE_RAD,
        dotWithPrev: 1,
        detWithPrev: 0,
        isReferenceZero: true,
      },
    });
  }

  for (const st of sys.steps) {
    pointers.push({
      id: `perp-${st.a}`,
      source: "perpendicular_frames",
      xOrN: sys.x,
      isRealX: true,
      layerA: st.a,
      accumulatedRad: st.absoluteAngleRad,
      principalRad: st.absolutePrincipalRad,
      quarterTurns: null,
      radius: 1,
      color: getContinuousLayerColor(st.a),
      labelPt: `Camada a = ${st.a}`,
      labelEn: `Layer a = ${st.a}`,
      modelLabelPt: "Referenciais perpendiculares (experimental)",
      modelLabelEn: "Perpendicular reference frames (experimental)",
      referenceFramePt:
        "Θₐ(x) = Θₐ₋₁(x) + π/2 + φₐ(x) · nascimento perpendicular à camada anterior",
      referenceFrameEn:
        "Θₐ(x) = Θₐ₋₁(x) + π/2 + φₐ(x) · born perpendicular to previous layer",
      occupancy: st.isMultiple ? "occupied" : "continuous",
      angularVelocityRad: st.accumulatedVelocityRad,
      localAngleRad: st.ownPhasePrincipalRad,
      relativeToPrevRad: st.relativeToPrevPrincipalRad,
      chainStepAngleRad: st.absolutePrincipalRad,
      resultantAngleRad: resAngle,
      resultantMagnitude: resMag,
      isZeroVector: false,
      ratioXOverA: sys.x / st.a,
      divisorPair: null,
      perpendicularMeta: {
        ownPhaseRad: st.ownPhaseRad,
        inheritedAngleRad: st.inheritedAngleRad,
        initialOffsetRad: st.initialOffsetRad,
        absoluteAngleRad: st.absoluteAngleRad,
        relativeToPrevRad: st.relativeToPrevRad,
        ownVelocityRad: st.ownVelocityRad,
        accumulatedVelocityRad: st.accumulatedVelocityRad,
        ownTurns: st.ownTurns,
        accumulatedTurns: st.accumulatedTurns,
        accumulatedTurnsSinceBirth: st.accumulatedTurnsSinceBirth,
        localSin: st.localSin,
        localCos: st.localCos,
        absSin: st.absSin,
        absCos: st.absCos,
        harmonicH: st.harmonicH,
        birthAngleRad: st.birthAngleRad,
        dotWithPrev: st.dotWithPrev,
        detWithPrev: st.detWithPrev,
        isReferenceZero: false,
      },
    });
  }

  return pointers;
}

/**
 * Resolves the active accumulated angle (rad) and frame caption for a pointer
 * without changing the original source measurements.
 */
export function resolvePointerAngleForFrame(
  pointer: TrigPointerSnapshot,
  frame: TrigReferenceFrame
): {
  angleRad: number;
  frameTitlePt: string;
  frameTitleEn: string;
} {
  // At birth (x = a²), the universal clock has already advanced a quarter-turns.
  // Shift the unwrapped phase to preserve fractional turns and discrete holds.
  if (frame === "universal" && supportsUniversalOrigin(pointer.source)) {
    return {
      angleRad: pointer.accumulatedRad + pointer.layerA * Math.PI / 2,
      frameTitlePt: "Origem universal · θₐ(0) = 0° (+X)",
      frameTitleEn: "Universal origin · θₐ(0) = 0° (+X)",
    };
  }
  const pm = pointer.perpendicularMeta;
  if (pm && !pm.isReferenceZero) {
    if (frame === "local") {
      return {
        angleRad: pm.ownPhaseRad,
        frameTitlePt: "Referencial local (fase própria φₐ desde o nascimento perpendicular)",
        frameTitleEn: "Local frame (own phase φₐ measured from perpendicular birth)",
      };
    }
    if (frame === "previous_layer") {
      return {
        angleRad: pm.relativeToPrevRad,
        frameTitlePt: "Referencial da camada anterior (π/2 + φₐ em relação a Θₐ₋₁)",
        frameTitleEn: "Previous layer frame (π/2 + φₐ relative to Θₐ₋₁)",
      };
    }
    return {
      angleRad: pm.absoluteAngleRad,
      frameTitlePt: "Referencial global (orientação absoluta Θₐ no plano cartesiano)",
      frameTitleEn: "Global frame (absolute orientation Θₐ in Cartesian plane)",
    };
  }

  // Generic pointer fallback across other sources
  if (frame === "local" && pointer.localAngleRad !== null) {
    return {
      angleRad: pointer.localAngleRad,
      frameTitlePt: "Referencial local (fase própria da camada)",
      frameTitleEn: "Local frame (layer's own phase)",
    };
  }
  if (frame === "previous_layer" && pointer.relativeToPrevRad !== null) {
    return {
      angleRad: pointer.relativeToPrevRad,
      frameTitlePt: "Referencial da camada anterior (diferença relativa)",
      frameTitleEn: "Previous layer frame (relative difference)",
    };
  }
  return {
    angleRad: pointer.accumulatedRad,
    frameTitlePt: pointer.referenceFramePt,
    frameTitleEn: pointer.referenceFrameEn,
  };
}

/**
 * Builds a Manual Angle pointer snapshot preserving negative angles and multi-turn winding.
 */
export function createManualPointer(
  angleDeg: number,
  radius = 1
): TrigPointerSnapshot {
  const accRad = (angleDeg * Math.PI) / 180;
  const principalRad = normalizePrincipalRad(accRad);
  return {
    id: "manual-pointer",
    source: "manual",
    xOrN: angleDeg,
    isRealX: true,
    layerA: 1,
    accumulatedRad: accRad,
    principalRad,
    quarterTurns: Math.abs((angleDeg / 90) - Math.round(angleDeg / 90)) < 1e-9 ? Math.round(angleDeg / 90) : null,
    radius: Math.max(0, radius),
    color: "#22d3ee",
    labelPt: "Ponteiro manual",
    labelEn: "Manual pointer",
    modelLabelPt: "Ângulo manual (controle livre)",
    modelLabelEn: "Manual angle (free control)",
    referenceFramePt: "Plano cartesiano padrão (eixo +X = 0°, sentido anti-horário)",
    referenceFrameEn: "Standard Cartesian plane (+X axis = 0°, counterclockwise)",
    occupancy: "manual",
    angularVelocityRad: null,
    localAngleRad: principalRad,
    relativeToPrevRad: null,
    chainStepAngleRad: null,
    resultantAngleRad: null,
    resultantMagnitude: null,
    isZeroVector: radius < EPS,
    ratioXOverA: null,
    divisorPair: null,
  };
}
