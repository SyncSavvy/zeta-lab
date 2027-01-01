/**
 * Normalized-Radius Pendulums & Real-Axis ζ(σ) Convergence (Issue #19 / PRL Issue #79)
 *
 * For real x >= 1, m = floor(sqrt(x)), and finite real σ > 1, over ALL integer layers
 * a = 1, ..., m (even when a does not divide x; Reference Zero is NEVER included):
 *
 *   q_a(x)     = hypot(1/a, a/x) = sqrt(a² + (x/a)²) / x = (1/a) * sqrt(1 + a⁴/x²)
 *   L_{a,σ}(x) = q_a(x)^{σ/2}
 *   E_σ(x)     = Σ_{a=1}^{m} L_{a,σ}(x)² = Σ_{a=1}^{m} q_a(x)^σ  →  ζ(σ)  as x → ∞.
 *
 * Error decomposition (PRL Issue #79):
 *   E_σ(x) - ζ(σ) = Σ_{a<=m} a^{-σ}[(1 + a⁴/x²)^{σ/2} - 1]  -  Σ_{a>m} a^{-σ}
 *                   (positive geometric excess)                 (missing tail)
 * Because these two terms can partially cancel, E_σ(x) may cross ζ(σ) and is NOT
 * assumed to approach ζ(σ) monotonically. At each square birth x = k² (k >= 2),
 * E_σ(x) jumps upward by exactly (sqrt(2)/k)^σ and decreases smoothly between births.
 *
 * IMPORTANT: The weighted pendulum tip squared distance |P_σ(x)|² = |Σ L_{a,σ} e^{iΘ_a}|²
 * includes cross-term interference and is strictly distinct from E_σ(x) = Σ L_{a,σ}².
 */

import { zetaRaw } from "./specialFunctions";
import {
  continuousPhase,
  sampleLayers,
  syncedPhase,
  maxTime,
} from "./continuousLayers";
import {
  evaluatePerpendicularSystem,
  type PerpendicularLayerStep,
} from "./perpendicularFrames";
import type { ContinuousMotionModel } from "../state/ObservatoryContext";

export type ContinuousLengthMode =
  | "unit"
  | "normalized_radius"
  | "pair_distance_radical"
  | "euclidean_radius"
  | "normalized_euclidean_radius"
  | "base"
  | "semibase"
  | "height"
  | "normalized_area";

export const DEFAULT_ZETA_SIGMA = 2;
export const ZETA_SIGMA_PRESETS = [2, 3, 4, 5, 6] as const;

/**
 * Exact Euclidean distance between symmetric points (a, x/a) and (x/a, a):
 *   L_a(x) = sqrt(2) * |x/a - a|.
 * Starts at 0 at birth x = a² and grows smoothly as x increases.
 */
export function pairDistanceRadicalLength(a: number, x: number): number {
  return Math.SQRT2 * Math.abs(x / a - a);
}

function gcdInt(u: number, v: number): number {
  let a = Math.abs(Math.round(u));
  let b = Math.abs(Math.round(v));
  while (b !== 0) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a || 1;
}

/**
 * Formats L_a(x) = √2 · |x/a − a| cleanly in exact radical form when x is an integer
 * (e.g., x=4: 3√2, 0; x=10: 9√2, 3√2, √2/3) and compact radical-scaled form for fractional x.
 */
export function formatPairDistanceRadical(a: number, x: number, en: boolean): string {
  const diff = Math.abs(x / a - a);
  if (diff < 1e-10) return "0";

  const xInt = Math.round(x);
  const aInt = Math.round(a);
  if (Math.abs(x - xInt) < 1e-9 && Math.abs(a - aInt) < 1e-9 && aInt >= 1) {
    const numRaw = Math.abs(xInt - aInt * aInt);
    if (numRaw === 0) return "0";
    const g = gcdInt(numRaw, aInt);
    const num = numRaw / g;
    const den = aInt / g;
    if (den === 1) return num === 1 ? "√2" : `${num}√2`;
    return num === 1 ? `√2/${den}` : `${num}√2/${den}`;
  }

  const coeff = String(+diff.toFixed(3));
  const loc = en ? coeff : coeff.replace(".", ",");
  return `${loc}√2`;
}

/**
 * Computes the experimental geometric arrow length for layer a at time x
 * (reused by Continuous Dynamics without duplicating path calculations).
 */
export function geometricLayerLength(
  a: number,
  x: number,
  mode: ContinuousLengthMode,
  sigma: number
): number {
  if (mode === "unit") return 1;
  if (mode === "normalized_radius") return normalizedRadiusLength(a, x, sigma);
  if (mode === "pair_distance_radical") return pairDistanceRadicalLength(a, x);
  const b = x / a;
  if (mode === "euclidean_radius") return Math.hypot(a, b);
  if (mode === "normalized_euclidean_radius") return Math.hypot(1 / a, a / x);
  if (mode === "base") return Math.max(0, b - a) * Math.SQRT2;
  if (mode === "semibase") return Math.max(0, b - a) / Math.SQRT2;
  if (mode === "height") return (a + b) / Math.SQRT2;
  // normalized_area: A / x = ((x/a)^2 - a^2) / (2x)
  return Math.max(0, (b * b - a * a) / (2 * x));
}

export function isValidZetaSigma(sigma: number): boolean {
  return typeof sigma === "number" && Number.isFinite(sigma) && sigma > 1;
}

export function isRealZetaDomainPoint(re: number, im: number, imagTol = 1e-9): boolean {
  return Number.isFinite(re) && Number.isFinite(im) && Math.abs(im) <= imagTol && re > 1;
}

/** Normalized Euclidean radius q_a(x) = hypot(1/a, a/x). */
export function normalizedRadiusQ(a: number, x: number): number {
  return Math.hypot(1 / a, a / x);
}

/** Mathematical arrow length L_{a,σ}(x) = q_a(x)^{σ/2}. */
export function normalizedRadiusLength(a: number, x: number, sigma: number): number {
  const q = normalizedRadiusQ(a, x);
  return Math.pow(q, sigma / 2);
}

export interface NormalizedLayerTerm {
  a: number;
  q: number;
  /** Mathematical arrow length L_{a,σ}(x) = q_a(x)^{σ/2} */
  length: number;
  /** Squared length L_{a,σ}(x)² = q_a(x)^σ */
  lengthSq: number;
  /** Pure Dirichlet term a^{-σ} */
  dirichletTerm: number;
  /** Geometric excess q_a(x)^σ - a^{-σ} */
  excessTerm: number;
}

export interface NormalizedEnergyEvaluation {
  x: number;
  sigma: number;
  valid: boolean;
  layerCount: number;
  layers: NormalizedLayerTerm[];
  /** E_σ(x) = Σ_{a=1}^m q_a(x)^σ */
  energyE: number;
  /** ζ(σ) evaluated via existing zetaRaw(sigma, 0) */
  zetaRef: number;
  /** Signed difference E_σ(x) - ζ(σ) */
  signedDiff: number;
  /** Absolute error |E_σ(x) - ζ(σ)| */
  absError: number;
  /** Relative error |E_σ(x) - ζ(σ)| / |ζ(σ)| */
  relError: number;
  /** Positive geometric excess Σ_{a<=m} (q_a^σ - a^{-σ}) */
  geometricExcess: number;
  /** Positive missing tail ζ(σ) - Σ_{a<=m} a^{-σ} */
  missingTail: number;
  /** Exact analytical excess for σ = 2: m(m+1)(2m+1)/(6x²) */
  exactSigma2Excess: number | null;
  /** Overflow or precision loss warnings */
  warnings: string[];
  hasOverflow: boolean;
  hasPrecisionWarning: boolean;
}

/**
 * Evaluates E_σ(x) = Σ_{a=1}^{floor(sqrt(x))} hypot(1/a, a/x)^σ and compares it
 * with the independent existing evaluator ζ(σ) = zetaRaw(σ, 0).
 */
export function evaluateNormalizedRadiusEnergy(
  xInput: number,
  sigma: number
): NormalizedEnergyEvaluation {
  if (!Number.isFinite(xInput) || xInput < 1 || !isValidZetaSigma(sigma)) {
    return {
      x: xInput,
      sigma,
      valid: false,
      layerCount: 0,
      layers: [],
      energyE: NaN,
      zetaRef: NaN,
      signedDiff: NaN,
      absError: NaN,
      relError: NaN,
      geometricExcess: NaN,
      missingTail: NaN,
      exactSigma2Excess: null,
      warnings: [
        !isValidZetaSigma(sigma)
          ? "Expoente σ inválido: exige σ real finito com σ > 1."
          : "Tempo x inválido: exige x real finito com x ≥ 1.",
      ],
      hasOverflow: false,
      hasPrecisionWarning: false,
    };
  }

  const x = xInput;
  const m = Math.floor(Math.sqrt(x));
  const warnings: string[] = [];
  let hasOverflow = false;
  let hasPrecisionWarning = false;

  if (sigma < 1.05) {
    hasPrecisionWarning = true;
    warnings.push(
      `σ = ${sigma.toFixed(4)} próximo do polo s = 1: convergência muito lenta e maior sensibilidade numérica.`
    );
  }
  if (sigma > 80) {
    hasPrecisionWarning = true;
    warnings.push(
      `σ = ${sigma} elevado: termos de camadas maiores podem sofrer underflow em Float64 (q^σ → 0) ou overflow em a=1.`
    );
  }

  const layers: NormalizedLayerTerm[] = [];
  let energyE = 0;
  let partialZeta = 0;
  let geometricExcess = 0;

  for (let a = 1; a <= m; a++) {
    const q = Math.hypot(1 / a, a / x);
    const length = Math.pow(q, sigma / 2);
    const lengthSq = Math.pow(q, sigma);
    const dirichletTerm = Math.pow(a, -sigma);
    const excessTerm = lengthSq - dirichletTerm;

    if (!Number.isFinite(length) || !Number.isFinite(lengthSq)) {
      hasOverflow = true;
    }

    energyE += lengthSq;
    partialZeta += dirichletTerm;
    geometricExcess += excessTerm;

    layers.push({
      a,
      q,
      length,
      lengthSq,
      dirichletTerm,
      excessTerm,
    });
  }

  const [zetaRe] = zetaRaw(sigma, 0);
  const zetaRef = zetaRe;

  if (!Number.isFinite(energyE) || !Number.isFinite(zetaRef)) {
    hasOverflow = true;
    warnings.push("Overflow numérico em Float64 para o expoente σ selecionado.");
  }

  const signedDiff = energyE - zetaRef;
  const absError = Math.abs(signedDiff);
  const relError =
    Number.isFinite(zetaRef) && Math.abs(zetaRef) > 0
      ? absError / Math.abs(zetaRef)
      : NaN;
  const missingTail = zetaRef - partialZeta;

  const exactSigma2Excess =
    Math.abs(sigma - 2) < 1e-12
      ? (m * (m + 1) * (2 * m + 1)) / (6 * x * x)
      : null;

  return {
    x,
    sigma,
    valid: !hasOverflow && Number.isFinite(energyE) && Number.isFinite(zetaRef),
    layerCount: m,
    layers,
    energyE,
    zetaRef,
    signedDiff,
    absError,
    relError,
    geometricExcess,
    missingTail,
    exactSigma2Excess,
    warnings,
    hasOverflow,
    hasPrecisionWarning,
  };
}

export interface WeightedPendulumStep {
  a: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
  /** Unit direction vector (cos θ, sin θ) */
  ux: number;
  uy: number;
  /** Weighted vector L_{a,σ} * (ux, uy) */
  vx: number;
  vy: number;
  /** Mathematical length L_{a,σ}(x) = q_a(x)^{σ/2} */
  mathLength: number;
  /** Normalized radius q_a(x) */
  q: number;
  /** Absolute orientation angle (rad) */
  angleRad: number;
  /** Optional underlying perpendicular step metadata */
  perpStep?: PerpendicularLayerStep;
}

export interface WeightedPendulumState {
  x: number;
  sigma: number;
  model: ContinuousMotionModel;
  lengthMode: ContinuousLengthMode;
  steps: WeightedPendulumStep[];
  /** Weighted tip P(x) = Σ L_a e^{iΘ_a} */
  re: number;
  im: number;
  /** Tip distance |P(x)| */
  tipDistance: number;
  /** Tip squared distance |P(x)|² (INCLUDES cross-term interference; distinct from E_σ!) */
  tipDistanceSq: number;
  /** Sum of mathematical lengths Σ L_a */
  totalLengthSum: number;
  /** Interference term |P_σ(x)|² - E_σ(x) = 2 Σ_{a<b} L_a L_b cos(Θ_a - Θ_b) */
  interferenceTerm: number;
  energy: NormalizedEnergyEvaluation;
}

/**
 * Reuses the existing orientation paths (perpendicular, harmonic, synced) on the
 * integer layer grid 1..floor(sqrt(x)) and weights each segment by the selected
 * mathematical length BEFORE summing. Reference Zero is NEVER included in the sum.
 */
export function evaluateWeightedPendulum(
  xInput: number,
  sigma: number,
  model: ContinuousMotionModel,
  movingChain = true,
  lengthMode: ContinuousLengthMode = "normalized_radius"
): WeightedPendulumState {
  const x = Math.max(1, xInput);
  const energy = evaluateNormalizedRadiusEnergy(x, sigma);
  const steps: WeightedPendulumStep[] = [];

  let re = 0;
  let im = 0;

  if (model === "perpendicular") {
    const sys = evaluatePerpendicularSystem(x);
    sys.steps.forEach((st, idx) => {
      const term = energy.layers[idx];
      const mathLength =
        lengthMode === "normalized_radius"
          ? term
            ? term.length
            : 1
          : geometricLayerLength(st.a, x, lengthMode, sigma);
      const q = term ? term.q : normalizedRadiusQ(st.a, x);
      const vx = st.vx * mathLength;
      const vy = st.vy * mathLength;
      const from = { x: re, y: im };
      re += vx;
      im += vy;
      steps.push({
        a: st.a,
        from,
        to: { x: re, y: im },
        ux: st.vx,
        uy: st.vy,
        vx,
        vy,
        mathLength,
        q,
        angleRad: st.absoluteAngleRad,
        perpStep: st,
      });
    });
  } else {
    const intLayers = sampleLayers(x, "integer", 1);
    let accAngle = 0;
    intLayers.forEach((a, idx) => {
      const p = model === "synced" ? syncedPhase(a, x) : continuousPhase(a, x);
      const theta = movingChain ? (accAngle += p.angle) : p.angle;
      const ux = Math.cos(theta);
      const uy = Math.sin(theta);
      const term = energy.layers[idx];
      const mathLength =
        lengthMode === "normalized_radius"
          ? term
            ? term.length
            : 1
          : geometricLayerLength(a, x, lengthMode, sigma);
      const q = term ? term.q : normalizedRadiusQ(a, x);
      const vx = ux * mathLength;
      const vy = uy * mathLength;
      const from = { x: re, y: im };
      re += vx;
      im += vy;
      steps.push({
        a,
        from,
        to: { x: re, y: im },
        ux,
        uy,
        vx,
        vy,
        mathLength,
        q,
        angleRad: theta,
      });
    });
  }

  const tipDistanceSq = re * re + im * im;
  const tipDistance = Math.sqrt(tipDistanceSq);
  const totalLengthSum = steps.reduce((acc, s) => acc + s.mathLength, 0);

  return {
    x,
    sigma,
    model,
    lengthMode,
    steps,
    re,
    im,
    tipDistance,
    tipDistanceSq,
    totalLengthSum,
    interferenceTerm: tipDistanceSq - energy.energyE,
    energy,
  };
}

export interface EnergyCurveSample {
  x: number;
  energyE: number;
  signedDiff: number;
}

export interface EnergyJumpMark {
  k: number;
  x: number;
  beforeE: number;
  afterE: number;
  /** Exact jump (sqrt(2)/k)^σ */
  jumpSize: number;
}

export interface EnergyCurveData {
  xMin: number;
  xMax: number;
  sigma: number;
  zetaRef: number;
  /** Disjoint continuous segments between square births (never bridges vertical jumps) */
  segments: EnergyCurveSample[][];
  jumps: EnergyJumpMark[];
  minE: number;
  maxE: number;
  crossesZeta: boolean;
}

/**
 * Computes E_σ(x) over [xMin, xMax] split strictly at perfect squares k²,
 * capturing exact left-limit (m = k-1) and right-limit (m = k) birth jumps
 * of size (sqrt(2)/k)^σ without assuming monotonic convergence.
 */
export function computeEnergyCurve(
  xMinInput: number,
  xMaxInput: number,
  sigma: number,
  samplesPerSegment = 18
): EnergyCurveData {
  const xMin = Math.max(1, Math.min(maxTime, xMinInput));
  const xMax = Math.max(xMin + 0.5, Math.min(maxTime, xMaxInput));
  const [zetaRef] = isValidZetaSigma(sigma) ? zetaRaw(sigma, 0) : [NaN];

  if (!isValidZetaSigma(sigma) || !Number.isFinite(zetaRef)) {
    return {
      xMin,
      xMax,
      sigma,
      zetaRef,
      segments: [],
      jumps: [],
      minE: 0,
      maxE: 1,
      crossesZeta: false,
    };
  }

  const evalWithFixedM = (xv: number, mCount: number): number => {
    let sum = 0;
    for (let a = 1; a <= mCount; a++) {
      sum += Math.pow(Math.hypot(1 / a, a / xv), sigma);
    }
    return sum;
  };

  const births: number[] = [];
  const kMin = Math.max(2, Math.ceil(Math.sqrt(xMin)));
  const kMax = Math.floor(Math.sqrt(xMax));
  for (let k = kMin; k <= kMax; k++) {
    const sq = k * k;
    if (sq > xMin + 1e-9 && sq < xMax - 1e-9) {
      births.push(sq);
    }
  }

  const cuts = [xMin, ...births, xMax];
  const segments: EnergyCurveSample[][] = [];
  const jumps: EnergyJumpMark[] = [];
  let minE = zetaRef;
  let maxE = zetaRef;
  let sawAbove = false;
  let sawBelow = false;

  for (let sIdx = 0; sIdx < cuts.length - 1; sIdx++) {
    const lo = cuts[sIdx];
    const hi = cuts[sIdx + 1];
    const mSeg = Math.max(1, Math.floor(Math.sqrt(lo + 1e-9)));
    const steps = Math.max(6, Math.min(36, Math.round(samplesPerSegment)));
    const seg: EnergyCurveSample[] = [];

    for (let i = 0; i <= steps; i++) {
      const xv = lo + ((hi - lo) * i) / steps;
      const eVal = evalWithFixedM(xv, mSeg);
      const diff = eVal - zetaRef;
      if (eVal < minE) minE = eVal;
      if (eVal > maxE) maxE = eVal;
      if (diff > 1e-12) sawAbove = true;
      if (diff < -1e-12) sawBelow = true;
      seg.push({ x: xv, energyE: eVal, signedDiff: diff });
    }
    segments.push(seg);

    if (sIdx < cuts.length - 2) {
      const birthX = hi;
      const k = Math.round(Math.sqrt(birthX));
      const beforeE = seg[seg.length - 1].energyE;
      const jumpSize = Math.pow(Math.SQRT2 / k, sigma);
      const afterE = beforeE + jumpSize;
      if (afterE > maxE) maxE = afterE;
      jumps.push({ k, x: birthX, beforeE, afterE, jumpSize });
    }
  }

  // Also include birth at exact xMin or xMax if it's a square >= 4
  for (const edgeX of [xMin, xMax]) {
    const k = Math.round(Math.sqrt(edgeX));
    if (k >= 2 && Math.abs(k * k - edgeX) < 1e-9 && !jumps.some((j) => j.k === k)) {
      const beforeE = evalWithFixedM(edgeX, k - 1);
      const jumpSize = Math.pow(Math.SQRT2 / k, sigma);
      jumps.push({ k, x: edgeX, beforeE, afterE: beforeE + jumpSize, jumpSize });
    }
  }
  jumps.sort((a, b) => a.x - b.x);

  return {
    xMin,
    xMax,
    sigma,
    zetaRef,
    segments,
    jumps,
    minE,
    maxE,
    crossesZeta: sawAbove && sawBelow,
  };
}
