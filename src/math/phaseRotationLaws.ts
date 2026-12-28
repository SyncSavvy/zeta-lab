/**
 * Arithmetic Phases — Alternative Geometric Rotation Laws & Initial Conditions
 *
 * Strictly distinguishes the classical Dirichlet / Zeta logarithmic law
 *   θ_a(t) = -t ln(a)
 * from exploratory geometric rotation laws:
 *   - harmonic_individual: θ_a(t) = (π / (2a)) * t
 *   - harmonic_accumulated: θ_a(t) = (π / 2) * H_a * t
 *   - perpendicular: recursive perpendicular frames (perpendicularFrames.ts)
 *   - mirror_continuous: direct mirror of Continuous Dynamics (continuousLayers.ts /
 *     perpendicularFrames.ts) reproducing exact orientations, lengths, births, and
 *     tip-to-tail path for identical parameters.
 *
 * Supports three initial conditions:
 *   - model_original: natural birth/initial convention of each model
 *   - aligned_zero: ALL N layers present from t = 0 aligned horizontally at 0°
 *                   (guarantees P(0) = (N, 0) with unit vector lengths!)
 *   - perpendicular_birth: each layer offset by +90° relative to the previous layer
 *
 * IMPORTANT: Alternative laws are geometric experiments. Their sums are NEVER
 * presented as values of ζ(s) and NEVER reuse Dirichlet/Euler-Maclaurin error bounds.
 */

import type { Complex } from "../types/math";
import {
  type ArithmeticKind,
  type OscillatorTerm,
  type PrimeFactorExp,
  type WalkVertex,
  wrapAngle,
} from "./arithmeticPhase";
import {
  continuousChain,
  sampleLayers,
  syncedChain,
  type Grid,
} from "./continuousLayers";
import {
  evaluatePerpendicularSystem,
  harmonicNumber,
  REFERENCE_ZERO_ANGLE_RAD,
} from "./perpendicularFrames";
import { isPrime } from "./engine";
import type { ContinuousMotionModel } from "../state/ObservatoryContext";

export type PhaseRotationLaw =
  | "logarithmic"
  | "harmonic_individual"
  | "harmonic_accumulated"
  | "perpendicular"
  | "mirror_continuous";

export type PhaseInitialCondition =
  | "model_original"
  | "aligned_zero"
  | "perpendicular_birth";

export type PhaseLengthMode = "unit" | "dirichlet_weight";
export type PhaseFrameMode = "fixed" | "accumulated";

export interface RotationLawParams {
  law: PhaseRotationLaw;
  initialCondition: PhaseInitialCondition;
  lengthMode: PhaseLengthMode;
  frameMode: PhaseFrameMode;
  /** Number of vectors N (used in aligned_zero / fixed-count laws) */
  countN: number;
  /** Real time t (used as x when mirroring Continuous Dynamics) */
  t: number;
  /** Sigma exponent when lengthMode === "dirichlet_weight" (amplitude = a^{-σ}) */
  sigma: number;
  /** Mirror settings from Continuous Dynamics when law === "mirror_continuous" */
  mirror?: {
    continuousModel: ContinuousMotionModel;
    grid: Grid;
    resolution: number;
    movingChain: boolean;
  };
}

export interface RotationLawResult {
  law: PhaseRotationLaw;
  initialCondition: PhaseInitialCondition;
  oscillators: OscillatorTerm[];
  /** Includes synthetic origin vertex at index 0 to match PhaseWalkCanvas contract */
  vertices: WalkVertex[];
  resultant: Complex;
  magnitude: number;
  activeCount: number;
  formulaLatex: string;
  notePt: string;
  noteEn: string;
}

const TWO_PI = 2 * Math.PI;

function normalize0To2Pi(rad: number): number {
  const m = ((rad % TWO_PI) + TWO_PI) % TWO_PI;
  return Math.abs(m) < 1e-11 || Math.abs(m - TWO_PI) < 1e-11 ? 0 : m;
}

function snap(v: number): number {
  return Math.abs(v) < 1e-12 ? 0 : v;
}

function factorInfo(a: number): {
  kind: ArithmeticKind;
  omegaBig: number;
  smallestPrimeFactor: number;
  factors: PrimeFactorExp[];
} {
  if (!Number.isInteger(a) || a < 1) {
    return { kind: "higher", omegaBig: 0, smallestPrimeFactor: Infinity, factors: [] };
  }
  if (a === 1) {
    return { kind: "unit", omegaBig: 0, smallestPrimeFactor: Infinity, factors: [] };
  }
  if (isPrime(a)) {
    return { kind: "prime", omegaBig: 1, smallestPrimeFactor: a, factors: [{ p: a, exp: 1 }] };
  }
  let rem = a;
  let omegaBig = 0;
  let spf = Infinity;
  const factors: PrimeFactorExp[] = [];
  for (let p = 2; p * p <= rem; p++) {
    if (rem % p === 0) {
      let exp = 0;
      while (rem % p === 0) {
        rem /= p;
        exp++;
        omegaBig++;
      }
      if (spf === Infinity) spf = p;
      factors.push({ p, exp });
    }
  }
  if (rem > 1) {
    omegaBig++;
    if (spf === Infinity) spf = rem;
    factors.push({ p: rem, exp: 1 });
  }
  return {
    kind: omegaBig === 2 ? "semiprime" : "higher",
    omegaBig,
    smallestPrimeFactor: spf,
    factors,
  };
}

function makeOriginVertex(): WalkVertex {
  return {
    index: 0,
    n: 0,
    kind: "origin",
    from: { re: 0, im: 0 },
    to: { re: 0, im: 0 },
    delta: { re: 0, im: 0 },
  };
}

function makeOscillator(
  nInt: number,
  aVal: number,
  label: string,
  amp: number,
  rawPhase: number,
  angularVelocity: number,
  vec: Complex
): OscillatorTerm {
  const f = factorInfo(aVal);
  const wrapped = wrapAngle(rawPhase);
  return {
    n: nInt,
    kind: f.kind,
    omegaBig: f.omegaBig,
    smallestPrimeFactor: f.smallestPrimeFactor,
    factors: f.factors,
    factorizationLabel: label,
    frequency: Math.abs(angularVelocity),
    angularVelocity,
    amplitude: amp,
    rawPhase,
    wrappedPhase: wrapped,
    phaseMod2Pi: normalize0To2Pi(rawPhase),
    sign: 1,
    effectivePhase: wrapped,
    term: vec,
    rawTerm: vec,
    activeInMode: true,
  };
}

/**
 * Evaluates any experimental rotation law (or non-default initial condition / unit-length
 * experiment) and emits standard WalkVertex[] (origin at index 0) & OscillatorTerm[]
 * compatible directly with PhaseWalkCanvas and the oscillator dial grid.
 */
export function buildRotationLawWalk(params: RotationLawParams): RotationLawResult {
  const {
    law,
    initialCondition,
    lengthMode,
    frameMode,
    countN,
    t,
    sigma,
    mirror,
  } = params;

  const N = Math.max(1, Math.min(200, Math.floor(countN)));
  const ampOf = (a: number) =>
    lengthMode === "unit" ? 1 : Math.pow(Math.max(1e-6, a), -sigma);

  // -------------------------------------------------------------------------
  // 1. Direct Mirror of Continuous Dynamics (model_original)
  // -------------------------------------------------------------------------
  if (law === "mirror_continuous" && initialCondition === "model_original") {
    const mModel = mirror?.continuousModel ?? "harmonic";
    const mGrid = mirror?.grid ?? "integer";
    const mRes = mirror?.resolution ?? 2;
    const mMoving = frameMode === "accumulated";
    const x = Math.max(1, t);

    let rawSteps: {
      a: number;
      from: { x: number; y: number };
      to: { x: number; y: number };
      omega: number;
    }[] = [];

    if (mModel === "perpendicular" && mGrid === "integer") {
      const sys = evaluatePerpendicularSystem(x);
      rawSteps = sys.steps.map((st) => ({
        a: st.a,
        from: st.from,
        to: st.to,
        omega: st.accumulatedVelocityRad,
      }));
    } else if (mModel === "synced" && mGrid === "integer") {
      const sc = syncedChain(x, mMoving);
      rawSteps = sc.steps.map((st) => ({
        a: st.a,
        from: st.from,
        to: st.to,
        omega: Math.PI / (2 * st.a),
      }));
    } else {
      const layers = sampleLayers(x, mGrid, mRes);
      const cc = continuousChain(x, layers, mMoving);
      let hSum = 0;
      rawSteps = cc.steps.map((st) => {
        hSum += 1 / st.a;
        return {
          a: st.a,
          from: st.from,
          to: st.to,
          omega: (Math.PI / 2) * (mMoving ? hSum : 1 / st.a),
        };
      });
    }

    let re = 0;
    let im = 0;
    const oscillators: OscillatorTerm[] = [];
    const vertices: WalkVertex[] = [makeOriginVertex()];

    rawSteps.forEach((st, idx) => {
      const dx = st.to.x - st.from.x;
      const dy = st.to.y - st.from.y;
      const rawLen = Math.hypot(dx, dy);
      const scale = lengthMode === "unit" ? 1 : ampOf(st.a);
      const vx = snap(dx * scale);
      const vy = snap(dy * scale);
      const angle = rawLen < 1e-12 ? 0 : Math.atan2(dy, dx);
      const from: Complex = { re, im };
      re = snap(re + vx);
      im = snap(im + vy);
      const to: Complex = { re, im };
      const delta: Complex = { re: vx, im: vy };
      const nInt = Number.isInteger(st.a) ? st.a : idx + 1;
      const label = Number.isInteger(st.a) ? `a=${st.a}` : `a=${st.a.toFixed(2)}`;
      const osc = makeOscillator(nInt, st.a, label, rawLen * scale, angle, st.omega, delta);
      oscillators.push(osc);
      vertices.push({
        index: idx + 1,
        n: nInt,
        kind: osc.kind,
        from,
        to,
        delta,
      });
    });

    return {
      law,
      initialCondition,
      oscillators,
      vertices,
      resultant: { re, im },
      magnitude: Math.hypot(re, im),
      activeCount: oscillators.length,
      formulaLatex:
        mModel === "perpendicular"
          ? "\\Theta_a(x) = \\Theta_{a-1}(x) + \\frac{\\pi}{2} + \\frac{\\pi}{2a}(x - a^2)"
          : "P(x) = \\sum_{a^2 \\le x} e^{i\\theta_a(x)}",
      notePt:
        "Espelhamento direto do núcleo da Dinâmica Contínua (reproduz orientações, comprimentos, nascimentos e caminho ponta a ponta; experimento geométrico, não representa ζ(s)).",
      noteEn:
        "Direct mirror of the Continuous Dynamics core (reproduces orientations, lengths, births, and tip-to-tail path; geometric experiment, does not represent ζ(s)).",
    };
  }

  // -------------------------------------------------------------------------
  // 2. Perpendicular frames with model_original (exact evaluatePerpendicularSystem)
  // -------------------------------------------------------------------------
  if (law === "perpendicular" && initialCondition === "model_original") {
    const x = Math.max(1, t);
    const sys = evaluatePerpendicularSystem(x);
    let re = 0;
    let im = 0;
    const oscillators: OscillatorTerm[] = [];
    const vertices: WalkVertex[] = [makeOriginVertex()];

    sys.steps.forEach((st, idx) => {
      const amp = ampOf(st.a);
      const vx = snap(st.vx * amp);
      const vy = snap(st.vy * amp);
      const from: Complex = { re, im };
      re = snap(re + vx);
      im = snap(im + vy);
      const to: Complex = { re, im };
      const delta: Complex = { re: vx, im: vy };
      const label = `a=${st.a} (H=${st.harmonicH.toFixed(2)})`;
      const osc = makeOscillator(
        st.a,
        st.a,
        label,
        amp,
        st.absoluteAngleRad,
        st.accumulatedVelocityRad,
        delta
      );
      oscillators.push(osc);
      vertices.push({
        index: idx + 1,
        n: st.a,
        kind: osc.kind,
        from,
        to,
        delta,
      });
    });

    return {
      law,
      initialCondition,
      oscillators,
      vertices,
      resultant: { re, im },
      magnitude: Math.hypot(re, im),
      activeCount: oscillators.length,
      formulaLatex:
        "\\Theta_a(t) = \\Theta_{a-1}(t) + \\frac{\\pi}{2} + \\frac{\\pi}{2a}(t - a^2)",
      notePt:
        "Referenciais perpendiculares com nascimento em t = a² (experimento geométrico; não representa ζ(s)).",
      noteEn:
        "Perpendicular reference frames with births at t = a² (geometric experiment; does not represent ζ(s)).",
    };
  }

  // -------------------------------------------------------------------------
  // 3. All N layers present from t = 0 (aligned_zero, perpendicular_birth, or fixed-N laws)
  // -------------------------------------------------------------------------
  const oscillators: OscillatorTerm[] = [];
  const vertices: WalkVertex[] = [makeOriginVertex()];
  let re = 0;
  let im = 0;
  let prevTheta = REFERENCE_ZERO_ANGLE_RAD;

  const useAccumulated =
    law === "harmonic_accumulated" ||
    law === "perpendicular" ||
    (law === "mirror_continuous" &&
      (mirror?.continuousModel === "perpendicular" || frameMode === "accumulated")) ||
    (law === "harmonic_individual" && frameMode === "accumulated");

  for (let a = 1; a <= N; a++) {
    const amp = ampOf(a);
    const hA = harmonicNumber(a);
    const omega =
      law === "logarithmic"
        ? -Math.log(a)
        : useAccumulated
        ? (Math.PI / 2) * hA
        : Math.PI / (2 * a);

    let theta = 0;
    if (initialCondition === "aligned_zero") {
      // ALL N vectors start aligned horizontally right (0°) at t = 0!
      // At t = 0: theta === 0 for every a -> with unit lengths, P(0) = (N, 0) EXACTLY!
      theta = omega * t;
    } else if (initialCondition === "perpendicular_birth") {
      // Each layer starts +90° relative to the previous layer at t = 0, then rotates
      if (law !== "logarithmic" && (law === "perpendicular" || useAccumulated)) {
        const ownPhi = (Math.PI / (2 * a)) * t;
        theta = prevTheta + Math.PI / 2 + ownPhi;
        prevTheta = theta;
      } else {
        theta = (a - 1) * (Math.PI / 2) + omega * t;
      }
    } else {
      // model_original for harmonic_individual / harmonic_accumulated / logarithmic-unit
      theta = omega * t;
    }

    const vx = snap(amp * Math.cos(theta));
    const vy = snap(amp * Math.sin(theta));
    const from: Complex = { re, im };
    re = snap(re + vx);
    im = snap(im + vy);
    const to: Complex = { re, im };
    const delta: Complex = { re: vx, im: vy };
    const osc = makeOscillator(a, a, `a=${a}`, amp, theta, omega, delta);
    oscillators.push(osc);
    vertices.push({
      index: a,
      n: a,
      kind: osc.kind,
      from,
      to,
      delta,
    });
  }

  const speedTex =
    law === "logarithmic"
      ? "-\\ln(a)"
      : useAccumulated
      ? "\\frac{\\pi}{2} H_a"
      : "\\frac{\\pi}{2a}";

  const formulaLatex =
    initialCondition === "aligned_zero"
      ? `\\theta_a(t) = (${speedTex})\\,t,\\quad \\theta_a(0)=0^\\circ,\\; a=1\\ldots ${N}`
      : initialCondition === "perpendicular_birth"
      ? `\\theta_a(0) = (a-1)\\frac{\\pi}{2},\\quad \\dot\\theta_a = ${speedTex}`
      : `\\theta_a(t) = (${speedTex})\\,t`;

  const lenPt = lengthMode === "unit" ? "unitário 1" : `a^(-σ), σ=${sigma.toFixed(2)}`;
  const lenEn = lengthMode === "unit" ? "unit 1" : `a^(-σ), σ=${sigma.toFixed(2)}`;

  return {
    law,
    initialCondition,
    oscillators,
    vertices,
    resultant: { re, im },
    magnitude: Math.hypot(re, im),
    activeCount: oscillators.length,
    formulaLatex,
    notePt:
      initialCondition === "aligned_zero"
        ? `Experimento geométrico: todas as ${N} camadas partem alinhadas em 0° em t = 0 (comprimento ${lenPt}; P(0) = (${N}, 0) no modo unitário). Não representa valores de ζ(s).`
        : `Experimento geométrico com ${N} osciladores (${lenPt}). Soma vetorial exploratória — não representa valores de ζ(s) nem herda cotas analíticas.`,
    noteEn:
      initialCondition === "aligned_zero"
        ? `Geometric experiment: all ${N} layers start aligned at 0° at t = 0 (${lenEn} length; P(0) = (${N}, 0) in unit mode). Does not represent ζ(s) values.`
        : `Geometric experiment with ${N} oscillators (${lenEn}). Exploratory vector sum — does not represent ζ(s) values or inherit analytic bounds.`,
  };
}
