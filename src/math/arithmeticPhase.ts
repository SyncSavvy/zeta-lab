/**
 * Arithmetic Phase Observatory — Isolated Mathematical Extensions
 *
 * Adapted from SyncSavvy/prime-research-lab@54e18260438baa7e57f814c63d62cd28e3c3980f
 * into the Riemann Zeta Observatory core.
 *
 * Reuses existing zeta-lab core modules (`complex.ts`, `specialFunctions.ts`,
 * `arithmeticGeometry.ts`, `divisor.ts`, `numberTheory.ts`) and isolates ONLY
 * the missing phase-oscillator, Euler–Maclaurin remainder/spiral, prime–semiprime
 * walk, multiplicative composite decomposition, and neighbor-transition operations.
 */

import type { Complex } from "../types/math";
import {
  c,
  cAbs,
  cAdd,
  cArgSafe,
  cDiv,
  cMul,
  cPowRealBase,
  cScale,
  cSub,
} from "./complex";
import { EULER_GAMMA, KNOWN_ZEROS, zetaCutoff, zetaRaw } from "./specialFunctions";
import { getCanonicalDivisorPairs, type CanonicalDivisorPair } from "./arithmeticGeometry";
import { getPrimeFactorCounts } from "./divisor";
import { checkPrimalityBigInt } from "./numberTheory";

export type ArithmeticKind = "unit" | "prime" | "semiprime" | "higher";

export type PhaseObservatoryMode = "dirichlet" | "eta" | "zeta" | "prime-semiprime";

export type SingularityKind =
  | "regular"
  | "pole_s1"
  | "near_pole_s1"
  | "removable_eta_singularity";

export type PhaseEvaluationMethod =
  | "exact-pole"
  | "stieltjes-laurent"
  | "euler-maclaurin"
  | "functional-equation";

export type SpiralRegimeKind =
  | "pole_s1"
  | "real_convergent"
  | "real_divergent"
  | "contractive"
  | "critical_circle"
  | "expansive";

export interface PrimeFactorExp {
  p: number;
  exp: number;
}

export interface OscillatorTerm {
  n: number;
  kind: ArithmeticKind;
  /** Ω(n): total prime factors counted with multiplicity. */
  omegaBig: number;
  /** P⁻(n): smallest prime factor of n (Infinity for n = 1). */
  smallestPrimeFactor: number;
  factors: PrimeFactorExp[];
  factorizationLabel: string;
  /** Logarithmic frequency ω_n = ln(n) >= 0. */
  frequency: number;
  /** Angular velocity d/dt(-t ln n) = -ln(n) <= 0. */
  angularVelocity: number;
  /** Modulus |n^{-s}| = n^{-σ}. */
  amplitude: number;
  /** Unwrapped phase -t * ln(n) (radians). */
  rawPhase: number;
  /** Principal wrapped phase in (-π, π]. */
  wrappedPhase: number;
  /** Phase -t * ln(n) mod 2π in [0, 2π). */
  phaseMod2Pi: number;
  /** Alternating sign (-1)^{n-1} in eta mode, +1 otherwise. */
  sign: 1 | -1;
  /** Wrapped phase after sign flip in (-π, π]. */
  effectivePhase: number;
  /** Effective complex vector contribution in active mode. */
  term: Complex;
  /** Raw Dirichlet term n^{-s} without alternating sign. */
  rawTerm: Complex;
  /** Whether this term participates in the active sum / cutoff filter. */
  activeInMode: boolean;
}

export interface WalkVertex {
  index: number;
  n: number;
  kind: ArithmeticKind | "origin";
  from: Complex;
  to: Complex;
  delta: Complex;
}

export interface ZetaContinuationResult {
  s: Complex;
  /** null ONLY at the exact simple pole s = 1 + 0i. */
  zeta: Complex | null;
  /** Finite everywhere (η(1) = ln 2 exact). */
  eta: Complex;
  /** Quotient denominator D(s) = 1 - 2^{1-s}. */
  etaDenominator: Complex;
  etaDenominatorAbs: number;
  singularity: SingularityKind;
  singularityNotePt: string;
  singularityNoteEn: string;
  evaluationMethod: PhaseEvaluationMethod;
  poleDistance: number;
  nearestRemovableT: number;
  laurentPrincipal: Complex | null;
  emN: number;
  emM: number;
  /** Whether the hypotheses for the analytic remainder bound theorem are verified at s. */
  remainderBoundCertified: boolean;
  remainderBoundHypothesisPt: string;
  remainderBoundHypothesisEn: string;
  /**
   * Rigorous analytic truncation bound (only non-null when remainderBoundCertified === true):
   * - Euler–Maclaurin (NIST DLMF §25.2.9, σ + 2M + 1 > 0):
   *   |R_{N,M}(s)| <= (1 + |s + 2M + 1| / (σ + 2M + 1)) * |T_{M+1}(s)|.
   * - Stieltjes–Laurent near s = 1 (0 < |w| < 1/2):
   *   |R_3(w)| <= 4 * (2|w|)^4 / (1 - 2|w|).
   */
  analyticRemainderBound: number | null;
  /**
   * Heuristic IEEE-754 Float64 rounding estimate (strictly separated from the analytic bound).
   */
  heuristicRoundingEstimate: number;
  /** Finite Dirichlet head sum_{n=1}^{emN - 1} n^{-s} used inside Euler–Maclaurin. */
  partialHead: Complex;
  /** Analytic Euler–Maclaurin correction ζ(s) - partialHead (integral + ½ term + Bernoulli terms). */
  emCorrection: Complex | null;
  /** Bridge vector ζ(s) - S_{viewN}(s) from the displayed partial sum to analytic ζ(s). */
  continuationBridge: Complex | null;
}

export interface EulerMaclaurinSpiralAnalysis {
  s: Complex;
  N: number;
  regime: SpiralRegimeKind;
  regimeTitlePt: string;
  regimeTitleEn: string;
  regimeExplanationPt: string;
  regimeExplanationEn: string;
  center: Complex | null;
  partialSum: Complex;
  asymptoticTerm: Complex | null;
  asymptoticEndpoint: Complex | null;
  theoreticalRadius: number | null;
  actualRadius: number | null;
  deviation: number | null;
  referenceScaleNSigma: number;
  deviationRatio: number | null;
  radialFactorPerTurn: number | null;
  logRadialFactorPerTurn: number | null;
  turnsCompleted: number;
  spiralPoints: Complex[];
  harmonicEstimateAtPole: number | null;
}

export interface CompositeRotationStep {
  stepIndex: number;
  prime: number;
  primeFrequency: number;
  primeAmplitude: number;
  primeAngle: number;
  primeWrappedAngle: number;
  primeVector: Complex;
  productBefore: number;
  productAfter: number;
  cumulativeAngleBefore: number;
  cumulativeAngleAfter: number;
  cumulativeWrappedAngle: number;
  cumulativeAmplitude: number;
  cumulativeVector: Complex;
}

export interface CompositePhaseDecomposition {
  n: number;
  kind: ArithmeticKind;
  factors: PrimeFactorExp[];
  factorizationLabel: string;
  expandedPrimes: number[];
  /** Finite-support exponent monoid coordinates v(n) = (ν_p(n)) over primes <= max(7, P^+(n)). */
  exponentCoords: { prime: number; exp: number }[];
  /** Euler totient φ(n) alongside the exponent-monoid reconstruction Φ(v(n)) = n. */
  eulerTotient: number;
  /** Canonical divisor pairs (d, n/d) with d <= √n (reused from arithmeticGeometry.ts). */
  divisorPairs: CanonicalDivisorPair[];
  steps: CompositeRotationStep[];
  finalVector: Complex;
  directVector: Complex;
  /** Contrast: naive vector sum ∑ p_j^{-s} (a DIFFERENT operation from multiplicative composition!). */
  additivePrimeSum: Complex;
  compositionError: number;
  totalFrequency: number;
  sumPrimeFrequencies: number;
  totalUnwrappedAngle: number;
  totalWrappedAngle: number;
  totalPhaseMod2Pi: number;
  finalAmplitude: number;
}

export interface PrimeSemiprimeDecomposition {
  primeWalk: WalkVertex[];
  semiprimeWalk: WalkVertex[];
  higherWalk: WalkVertex[];
  primeSum: Complex;
  semiprimeSum: Complex;
  higherSum: Complex;
  unitSum: Complex;
  combinedPB: Complex;
  /** Raw unnormalized difference S_P - S_B in log-frequency space (distinct from QST-0009 additive contrast F). */
  contrastPB: Complex;
  totalAll: Complex;
  primeCount: number;
  semiprimeCount: number;
  /** Number of prime squares p^2 included in semiprimeSum (each counted exactly once). */
  primeSquareCount: number;
  higherCount: number;
  /** Least-prime-factor cutoff y active (0 = no cutoff, all n <= N). */
  minPrimeFactorCutoff: number;
  relativePhaseRad: number;
  coherenceCos: number;
}

export interface NeighborTransitionAnalysis {
  n: bigint;
  nextN: bigint;
  gcdExact: bigint;
  coprime: boolean;
  nFactors: PrimeFactorExp[];
  nextFactors: PrimeFactorExp[];
  nLabel: string;
  nextLabel: string;
  nextIsPrime: boolean;
  nextPrimalityProof: "deterministic" | "probabilistic";
  supportsDisjoint: boolean;
  /** Residue profiles modulo small primes {2, 3, 5, 7, 11}. */
  residues: {
    prime: number;
    nModP: number;
    nextModP: number;
    dividesN: boolean;
    dividesNext: boolean;
  }[];
  /** Smallest prime factor of n + 1 (if composite, witnesses why coprimality fails to certify primality). */
  smallestWitnessOfNext: number | null;
}

export const LN_2 = Math.LN2;
export const TWO_PI = 2 * Math.PI;
export const REMOVABLE_PERIOD_T = TWO_PI / LN_2; // ~ 9.064720283654388

/** Stieltjes constants γ_0..γ_4 for Laurent expansion ζ(1+w) = 1/w + Σ (-1)^k γ_k w^k / k!. */
const STIELTJES_GAMMA = [
  EULER_GAMMA, // γ_0
  -0.07281584548367672, // γ_1
  -0.009690363192872318, // γ_2
  0.0020538344203033458, // γ_3
  0.0023253700654673001, // γ_4
] as const;

/** Exact B_{2k} / (2k)! for k = 1..10. */
const BERNOULLI_OVER_FACTORIAL: readonly number[] = [
  1 / 12,
  -1 / 720,
  1 / 30240,
  -1 / 1209600,
  1 / 47900160,
  -691 / 1307674368000,
  1 / 74724249600,
  -3617 / 10670622842880000,
  43867 / 5109094217170944000,
  -174611 / 802857662698291200000,
];

/** Catalogued zeros referencing zeta-lab's verified 50-zero table (Odlyzko / LMFDB). */
export const CATALOGUED_ZEROS = KNOWN_ZEROS.map((gamma, idx) => ({
  index: idx + 1,
  gamma,
  label: `ρ${idx + 1} (γ${idx + 1} ≈ ${gamma.toFixed(3)})`,
}));

// ---------------------------------------------------------------------------
// Angle & Term Primitives
// ---------------------------------------------------------------------------

/** Computes n^{-s} = n^{-σ} * exp(-i * t * ln(n)) for integer n >= 1. */
export function dirichletTerm(n: number, s: Complex): Complex {
  if (n <= 1) return { re: 1, im: 0 };
  const lnn = Math.log(n);
  const amp = Math.exp(-s.re * lnn);
  const phase = -s.im * lnn;
  return {
    re: amp * Math.cos(phase),
    im: amp * Math.sin(phase),
  };
}

/** Wraps an angle in radians to (-π, π]. */
export function wrapAngle(theta: number): number {
  let a = (((theta + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI - Math.PI;
  if (a <= -Math.PI) a += TWO_PI;
  return a;
}

/** Wraps an angle in radians to [0, 2π). */
export function wrapAngleMod2Pi(theta: number): number {
  const m = ((theta % TWO_PI) + TWO_PI) % TWO_PI;
  return m >= TWO_PI ? 0 : m;
}

/** Evaluates (1 - exp(-u)) / u stably via Taylor series for |u| < 1e-2 (avoids 0/0 cancellation). */
function oneMinusExpNegOverU(u: Complex): Complex {
  if (cAbs(u) < 1e-2) {
    const negU = cScale(u, -1);
    let term: Complex = c(1, 0);
    let sum: Complex = c(1, 0);
    for (let m = 1; m <= 6; m++) {
      term = cScale(cMul(term, negU), 1 / (m + 1));
      sum = cAdd(sum, term);
    }
    return sum;
  }
  const expNegU: Complex = {
    re: Math.exp(-u.re) * Math.cos(-u.im),
    im: Math.exp(-u.re) * Math.sin(-u.im),
  };
  return cDiv(cSub(c(1, 0), expNegU), u);
}

// ---------------------------------------------------------------------------
// Factorization & Arithmetic Classification (reusing divisor.ts)
// ---------------------------------------------------------------------------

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

function toSuperscript(n: number): string {
  return String(n)
    .split("")
    .map((ch) => SUPERSCRIPTS[ch] ?? ch)
    .join("");
}

export function factorizePositiveInt(n: number): PrimeFactorExp[] {
  const safe = Math.floor(n);
  if (safe <= 1) return [];
  return getPrimeFactorCounts(safe).map(({ prime, power }) => ({ p: prime, exp: power }));
}

export function formatFactorization(
  n: number,
  factors: PrimeFactorExp[],
  lang: "pt" | "en" = "pt"
): string {
  if (n === 1) return lang === "pt" ? "1 (unidade)" : "1 (unit)";
  if (factors.length === 1 && factors[0].exp === 1) {
    return lang === "pt" ? `${n} (primo)` : `${n} (prime)`;
  }
  return factors
    .map(({ p, exp }) => (exp === 1 ? `${p}` : `${p}${toSuperscript(exp)}`))
    .join("·");
}

export function classifyArithmeticKind(
  n: number,
  factors: PrimeFactorExp[]
): { kind: ArithmeticKind; omegaBig: number; smallestPrimeFactor: number } {
  if (n <= 1) return { kind: "unit", omegaBig: 0, smallestPrimeFactor: Infinity };
  const omegaBig = factors.reduce((acc, f) => acc + f.exp, 0);
  const smallestPrimeFactor = factors[0]?.p ?? n;
  if (omegaBig === 1) return { kind: "prime", omegaBig, smallestPrimeFactor };
  if (omegaBig === 2) return { kind: "semiprime", omegaBig, smallestPrimeFactor };
  return { kind: "higher", omegaBig, smallestPrimeFactor };
}

function computeEulerTotientFromFactors(n: number, factors: PrimeFactorExp[]): number {
  if (n <= 1) return 1;
  let result = n;
  for (const { p } of factors) {
    result = (result / p) * (p - 1);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Analytic Continuation of ζ(s) and η(s) with Certified vs Heuristic Bounds
// ---------------------------------------------------------------------------

/**
 * Evaluates ζ(s) and η(s) across ℂ with explicit separation of:
 * - Finite Dirichlet head sum
 * - Analytic Euler–Maclaurin correction (or Stieltjes–Laurent near s = 1)
 * - Certified analytic remainder bound (ONLY when theorem hypotheses hold!)
 * - Heuristic Float64 IEEE-754 rounding estimate
 * - Functional equation fallback (`zetaRaw` from specialFunctions.ts) in deep left half-plane
 */
export function evaluateZetaAnalytic(s: Complex, viewPartialN?: number): ZetaContinuationResult {
  const w = cSub(s, c(1, 0));
  const poleDistance = cAbs(w);

  // Denominator D(s) = 1 - 2^{1-s} = 1 - exp(-w ln 2)
  const u = cScale(w, LN_2);
  const etaDenominator =
    poleDistance < 1e-2
      ? cMul(u, oneMinusExpNegOverU(u))
      : cSub(c(1, 0), cPowRealBase(2, cSub(c(1, 0), s)));
  const etaDenominatorAbs = cAbs(etaDenominator);

  const nearestK = Math.max(1, Math.round(Math.abs(s.im) / REMOVABLE_PERIOD_T));
  const nearestRemovableT = (s.im < 0 ? -1 : 1) * nearestK * REMOVABLE_PERIOD_T;

  const M = 8;
  const sAbs = cAbs(s);
  const emN = Math.min(280, Math.max(24, Math.ceil(1.6 * sAbs + 20)));

  const computeViewPartial = (): Complex | null => {
    if (typeof viewPartialN !== "number" || viewPartialN < 1) return null;
    let re = 0;
    let im = 0;
    for (let n = 1; n <= viewPartialN; n++) {
      const term = dirichletTerm(n, s);
      re += term.re;
      im += term.im;
    }
    return { re, im };
  };

  // 1. Exact pole ONLY at s = 1 + 0i
  if (s.re === 1 && s.im === 0) {
    let headRe = 0;
    for (let n = 1; n < emN; n++) headRe += 1 / n;
    return {
      s,
      zeta: null,
      eta: c(LN_2, 0),
      etaDenominator: c(0, 0),
      etaDenominatorAbs: 0,
      singularity: "pole_s1",
      singularityNotePt:
        "Polo simples genuíno em s = 1 (resíduo 1): ζ(s) não possui valor finito e diverge como 1/(s−1) + γ + O(s−1); η(1) = ln 2 é exata e regular.",
      singularityNoteEn:
        "Genuine simple pole at s = 1 (residue 1): ζ(s) has no finite value and diverges as 1/(s−1) + γ + O(s−1); η(1) = ln 2 is exact and regular.",
      evaluationMethod: "exact-pole",
      poleDistance: 0,
      nearestRemovableT,
      laurentPrincipal: null,
      emN,
      emM: M,
      remainderBoundCertified: true,
      remainderBoundHypothesisPt: "Polo exato em s = 1; η(1) = ln 2 exato.",
      remainderBoundHypothesisEn: "Exact pole at s = 1; η(1) = ln 2 exact.",
      analyticRemainderBound: 0,
      heuristicRoundingEstimate: Number.EPSILON,
      partialHead: { re: headRe, im: 0 },
      emCorrection: null,
      continuationBridge: null,
    };
  }

  // 2. Punctured neighborhood 0 < |s - 1| < 1e-4: Stieltjes–Laurent + cancellation-free η(1+w)
  if (poleDistance < 1e-4) {
    const w2 = cMul(w, w);
    const w3 = cMul(w2, w);
    const regPart = cAdd(
      cAdd(c(STIELTJES_GAMMA[0], 0), cScale(w, -STIELTJES_GAMMA[1])),
      cAdd(cScale(w2, STIELTJES_GAMMA[2] / 2), cScale(w3, -STIELTJES_GAMMA[3] / 6))
    );
    const invW = cDiv(c(1, 0), w);
    const zeta = cAdd(invW, regPart);
    const laurentPrincipal = cAdd(invW, c(EULER_GAMMA, 0));

    const sincExp = oneMinusExpNegOverU(u);
    const onePlusWg = cAdd(c(1, 0), cMul(w, regPart));
    const eta = cScale(cMul(sincExp, onePlusWg), LN_2);

    // Verified Cauchy hypothesis: 0 < |w| < 1/2 where |g(w)| <= 4 on |w| = 1/2
    const twoW = 2 * poleDistance;
    const analyticRemainderBound = (4 * Math.pow(twoW, 4)) / (1 - twoW);
    const heuristicRoundingEstimate =
      Number.EPSILON * (8 * Math.max(1, cAbs(zeta)) + 1 / (poleDistance * poleDistance));

    const viewS = computeViewPartial();
    return {
      s,
      zeta,
      eta,
      etaDenominator,
      etaDenominatorAbs,
      singularity: "near_pole_s1",
      singularityNotePt: `Vizinhança perfurada do polo s = 1 (0 < |s−1| = ${poleDistance.toExponential(2)} < 10⁻⁴): ζ(s) é finita via expansão de Laurent–Stieltjes; η(s) evita cancelamento 0/0.`,
      singularityNoteEn: `Punctured neighborhood of pole s = 1 (0 < |s−1| = ${poleDistance.toExponential(2)} < 10⁻⁴): ζ(s) is finite via Stieltjes–Laurent; η(s) avoids 0/0 cancellation.`,
      evaluationMethod: "stieltjes-laurent",
      poleDistance,
      nearestRemovableT,
      laurentPrincipal,
      emN: 0,
      emM: 0,
      remainderBoundCertified: true,
      remainderBoundHypothesisPt: "Hipótese verificada: 0 < |s−1| < 10⁻⁴ < 1/2 (desigualdade de Cauchy).",
      remainderBoundHypothesisEn: "Verified hypothesis: 0 < |s−1| < 10⁻⁴ < 1/2 (Cauchy inequality).",
      analyticRemainderBound,
      heuristicRoundingEstimate,
      partialHead: viewS ?? c(0, 0),
      emCorrection: viewS ? cSub(zeta, viewS) : null,
      continuationBridge: viewS ? cSub(zeta, viewS) : null,
    };
  }

  // 3. Deep left half-plane (σ < -6 or σ + 2M + 1 <= 0) or very high |t| > 320:
  // Delegate to zetaRaw (reflection only for negative real parts) from specialFunctions.ts
  // and DO NOT claim a certified DLMF §25.2.9 direct EM bound!
  const denomReal = s.re + 2 * M + 1;
  if (s.re < -6 || denomReal <= 0 || Math.abs(s.im) > 320) {
    const reflected = s.re < 0;
    const [zr, zi] = zetaRaw(s.re, s.im);
    const zeta = Number.isFinite(zr) && Number.isFinite(zi) ? { re: zr, im: zi } : null;
    const eta = zeta ? cMul(etaDenominator, zeta) : c(NaN, NaN);
    const viewS = computeViewPartial();
    return {
      s,
      zeta,
      eta,
      etaDenominator,
      etaDenominatorAbs,
      singularity: "regular",
      singularityNotePt:
        !reflected ? "Euler–Maclaurin direto com até 6800 termos. Sem cota certificada para |t| > 320. A precisão pode cair em grandes alturas." :
        "Semiplano esquerdo profundo ou |t| elevado: avaliado pela equação funcional χ(s)ζ(1−s) do núcleo specialFunctions.ts (cota direta de Euler–Maclaurin DLMF §25.2.9 não certificada aqui).",
      singularityNoteEn:
        !reflected ? "Direct Euler–Maclaurin with up to 6800 terms. No certified bound for |t| > 320. Accuracy can degrade at large heights." :
        "Deep left half-plane or high |t|: evaluated via the functional equation χ(s)ζ(1−s) from specialFunctions.ts (direct Euler–Maclaurin DLMF §25.2.9 bound is not certified here).",
      evaluationMethod: reflected ? "functional-equation" : "euler-maclaurin",
      poleDistance,
      nearestRemovableT,
      laurentPrincipal: null,
      emN: reflected ? 0 : zetaCutoff(s.im),
      emM: reflected ? 0 : 10,
      remainderBoundCertified: false,
      remainderBoundHypothesisPt: "Hipótese direta DLMF §25.2.9 fora da faixa segura.",
      remainderBoundHypothesisEn: "Direct DLMF §25.2.9 hypothesis outside safe range.",
      analyticRemainderBound: null,
      heuristicRoundingEstimate: zeta ? 16 * Number.EPSILON * Math.max(1, cAbs(zeta)) : Number.POSITIVE_INFINITY,
      partialHead: viewS ?? c(0, 0),
      emCorrection: zeta && viewS ? cSub(zeta, viewS) : null,
      continuationBridge: zeta && viewS ? cSub(zeta, viewS) : null,
    };
  }

  // 4. General complex plane (|s - 1| >= 1e-4, σ >= -6, σ + 2M + 1 > 0):
  // Direct Euler–Maclaurin (NIST DLMF §25.2.9) separating finite sum, EM correction, and certified remainder bound
  let sumRe = 0;
  let sumIm = 0;
  let absSum = 0;
  for (let n = 1; n < emN; n++) {
    const term = dirichletTerm(n, s);
    sumRe += term.re;
    sumIm += term.im;
    absSum += Math.hypot(term.re, term.im);
  }
  const partialHead: Complex = { re: sumRe, im: sumIm };

  const nPowNegS = dirichletTerm(emN, s);
  const nPowOneMinusS = cScale(nPowNegS, emN);
  const integralTerm = cDiv(nPowOneMinusS, w);
  const halfTerm = cScale(nPowNegS, 0.5);

  let corrRe = integralTerm.re + halfTerm.re;
  let corrIm = integralTerm.im + halfTerm.im;
  let condScale = absSum + cAbs(integralTerm) + cAbs(halfTerm);

  const invN2 = 1 / (emN * emN);
  let risingProd: Complex = { re: s.re, im: s.im }; // (s)_1
  let nPowShift: Complex = cScale(nPowNegS, 1 / emN); // N^{-(s+1)}

  for (let k = 1; k <= M; k++) {
    const coeff = BERNOULLI_OVER_FACTORIAL[k - 1];
    const term = cScale(cMul(risingProd, nPowShift), coeff);
    corrRe += term.re;
    corrIm += term.im;
    condScale += cAbs(term);

    const f1: Complex = { re: s.re + (2 * k - 1), im: s.im };
    const f2: Complex = { re: s.re + 2 * k, im: s.im };
    risingProd = cMul(cMul(risingProd, f1), f2);
    nPowShift = cScale(nPowShift, invN2);
  }

  const emCorrection: Complex = { re: corrRe, im: corrIm };
  const zeta: Complex = { re: sumRe + corrRe, im: sumIm + corrIm };
  const eta: Complex = cMul(etaDenominator, zeta);

  // Certified DLMF §25.2.9 remainder bound (verified: σ + 2M + 1 > 0, emN >= 24, M = 8)
  const nextTermMag =
    Math.abs(BERNOULLI_OVER_FACTORIAL[M]) * cAbs(risingProd) * cAbs(nPowShift);
  const tailRatio = Math.hypot(s.re + 2 * M + 1, s.im) / denomReal;
  const analyticRemainderBound = (1 + tailRatio) * nextTermMag;
  const remainderBoundCertified =
    denomReal > 0 && Number.isFinite(analyticRemainderBound) && analyticRemainderBound >= 0;

  const heuristicRoundingEstimate = 4 * Math.sqrt(emN) * Number.EPSILON * Math.max(1, condScale);

  let singularity: SingularityKind = "regular";
  let singularityNotePt =
    "Região regular: continuação analítica via Euler–Maclaurin (DLMF §25.2.9), separando soma finita, correção analítica, cota de resto certificada e arredondamento Float64.";
  let singularityNoteEn =
    "Regular region: analytic continuation via Euler–Maclaurin (DLMF §25.2.9), separating finite head, analytic correction, certified remainder bound, and Float64 rounding.";
  let laurentPrincipal: Complex | null = null;

  if (poleDistance < 0.12) {
    singularity = "near_pole_s1";
    laurentPrincipal = cAdd(cDiv(c(1, 0), w), c(EULER_GAMMA, 0));
    singularityNotePt = `Proximidade do polo simples s = 1 (0 < |s−1| = ${poleDistance.toExponential(2)}): ζ(s) permanece finita e dominada por 1/(s−1) + γ.`;
    singularityNoteEn = `Near simple pole s = 1 (0 < |s−1| = ${poleDistance.toExponential(2)}): ζ(s) remains finite and dominated by 1/(s−1) + γ.`;
  } else if (etaDenominatorAbs < 0.08) {
    singularity = "removable_eta_singularity";
    singularityNotePt = `Singularidade removível no quociente η(s)/(1 − 2^{1−s}) próxima a s = 1 + 2πik/ln 2 (|1 − 2^{1−s}| = ${etaDenominatorAbs.toExponential(2)}): η anula-se, mas ζ(s) é finita e NÃO possui zero aqui.`;
    singularityNoteEn = `Removable singularity in η(s)/(1 − 2^{1−s}) near s = 1 + 2πik/ln 2 (|1 − 2^{1−s}| = ${etaDenominatorAbs.toExponential(2)}): η vanishes, while ζ(s) is finite and NOT zero here.`;
  }

  const viewS = computeViewPartial();
  const continuationBridge = viewS ? cSub(zeta, viewS) : null;

  return {
    s,
    zeta,
    eta,
    etaDenominator,
    etaDenominatorAbs,
    singularity,
    singularityNotePt,
    singularityNoteEn,
    evaluationMethod: "euler-maclaurin",
    poleDistance,
    nearestRemovableT,
    laurentPrincipal,
    emN,
    emM: M,
    remainderBoundCertified,
    remainderBoundHypothesisPt: `Hipótese DLMF §25.2.9 verificada: σ + 2M + 1 = ${denomReal.toFixed(2)} > 0 (N=${emN}, M=${M}).`,
    remainderBoundHypothesisEn: `DLMF §25.2.9 hypothesis verified: σ + 2M + 1 = ${denomReal.toFixed(2)} > 0 (N=${emN}, M=${M}).`,
    analyticRemainderBound: remainderBoundCertified ? analyticRemainderBound : null,
    heuristicRoundingEstimate,
    partialHead,
    emCorrection,
    continuationBridge,
  };
}

// ---------------------------------------------------------------------------
// Classical Euler–Maclaurin Geometric Reference Spiral (NIST DLMF §25.2)
// ---------------------------------------------------------------------------

export function buildEulerMaclaurinSpiral(
  s: Complex,
  N: number,
  analyticRes?: ZetaContinuationResult
): EulerMaclaurinSpiralAnalysis {
  const safeN = Math.max(2, Math.floor(N));
  const res = analyticRes ?? evaluateZetaAnalytic(s, safeN);

  let pRe = 0;
  let pIm = 0;
  for (let n = 1; n <= safeN; n++) {
    const term = dirichletTerm(n, s);
    pRe += term.re;
    pIm += term.im;
  }
  const partialSum: Complex = { re: pRe, im: pIm };
  const referenceScaleNSigma = Math.pow(safeN, -s.re);
  const absT = Math.abs(s.im);
  const isRealAxis = s.im === 0;
  const turnsCompleted = (absT * Math.log(safeN)) / TWO_PI;

  if (res.singularity === "pole_s1" || !res.zeta) {
    const harmonicEstimateAtPole = Math.log(safeN) + EULER_GAMMA + 1 / (2 * safeN);
    return {
      s,
      N: safeN,
      regime: "pole_s1",
      regimeTitlePt: "Polo simples s = 1 (σ = 1, t = 0) — divergência harmônica",
      regimeTitleEn: "Simple pole s = 1 (σ = 1, t = 0) — harmonic divergence",
      regimeExplanationPt:
        "Em s = 1 o termo N^{1−s}/(1−s) degenera no polo simples de ζ(s) (resíduo 1). A soma parcial é a série harmônica H_N = ln N + γ + 1/(2N) + O(N⁻²), divergindo sem centro finito.",
      regimeExplanationEn:
        "At s = 1 the term N^{1−s}/(1−s) degenerates at the simple pole of ζ(s) (residue 1). The partial sum is the harmonic series H_N = ln N + γ + 1/(2N) + O(N⁻²), diverging with no finite center.",
      center: null,
      partialSum,
      asymptoticTerm: null,
      asymptoticEndpoint: null,
      theoreticalRadius: null,
      actualRadius: null,
      deviation: null,
      referenceScaleNSigma,
      deviationRatio: null,
      radialFactorPerTurn: null,
      logRadialFactorPerTurn: null,
      turnsCompleted: 0,
      spiralPoints: [],
      harmonicEstimateAtPole,
    };
  }

  const center = res.zeta;
  const oneMinusS = cSub(c(1, 0), s);
  const nPowOneMinusS = cPowRealBase(safeN, oneMinusS);
  const asymptoticTerm = cDiv(nPowOneMinusS, oneMinusS);
  const asymptoticEndpoint = cAdd(center, asymptoticTerm);
  const theoreticalRadius = cAbs(asymptoticTerm);
  const actualRadius = cAbs(cSub(partialSum, center));
  const deviation = cAbs(cSub(partialSum, asymptoticEndpoint));
  const deviationRatio = referenceScaleNSigma > 0 ? deviation / referenceScaleNSigma : null;

  let logRadialFactorPerTurn: number | null = null;
  let radialFactorPerTurn: number | null = null;
  if (!isRealAxis) {
    logRadialFactorPerTurn = (TWO_PI * (1 - s.re)) / absT;
    radialFactorPerTurn =
      logRadialFactorPerTurn > 700
        ? Number.POSITIVE_INFINITY
        : Math.exp(logRadialFactorPerTurn);
  }

  let regime: SpiralRegimeKind;
  let regimeTitlePt: string;
  let regimeTitleEn: string;
  let regimeExplanationPt: string;
  let regimeExplanationEn: string;

  if (isRealAxis) {
    if (s.re > 1) {
      regime = "real_convergent";
      regimeTitlePt = "Eixo real t = 0, σ > 1 — convergência radial monotônica";
      regimeTitleEn = "Real axis t = 0, σ > 1 — monotonic radial convergence";
      regimeExplanationPt = `Sem rotação (t = 0): os termos reais n⁻σ somam-se positivamente, convergindo a ζ(${s.re.toFixed(2)}) com resto N^{1−σ}/(1−σ) → 0.`;
      regimeExplanationEn = `No rotation (t = 0): positive real terms n⁻σ converge monotonically to ζ(${s.re.toFixed(2)}) with remainder N^{1−σ}/(1−σ) → 0.`;
    } else {
      regime = "real_divergent";
      regimeTitlePt = "Eixo real t = 0, σ < 1 — soma divergente, continuação finita";
      regimeTitleEn = "Real axis t = 0, σ < 1 — divergent sum, finite continuation";
      regimeExplanationPt = `Sem rotação (t = 0): S_N(${s.re.toFixed(2)}) cresce para +∞ como N^{1−σ}/(1−σ), afastando-se do valor finito da continuação analítica ζ(${s.re.toFixed(2)}) ≈ ${center.re.toFixed(4)}.`;
      regimeExplanationEn = `No rotation (t = 0): S_N(${s.re.toFixed(2)}) diverges to +∞ as N^{1−σ}/(1−σ), away from the finite analytic continuation ζ(${s.re.toFixed(2)}) ≈ ${center.re.toFixed(4)}.`;
    }
  } else if (s.re === 1) {
    regime = "critical_circle";
    regimeTitlePt = "Fronteira σ = 1 (t ≠ 0) — circunferência assintótica (k = 1)";
    regimeTitleEn = "Boundary σ = 1 (t ≠ 0) — asymptotic circle (k = 1)";
    regimeExplanationPt = `Em σ = 1 com t ≠ 0, k = 1: a espiral degenera numa circunferência assintótica de raio constante 1/|t| = ${(1 / absT).toFixed(4)} centrada em ζ(1 + it).`;
    regimeExplanationEn = `At σ = 1 with t ≠ 0, k = 1: the spiral becomes an asymptotic circle of constant radius 1/|t| = ${(1 / absT).toFixed(4)} centered at ζ(1 + it).`;
  } else if (s.re > 1) {
    regime = "contractive";
    regimeTitlePt = "Regime σ > 1 (t ≠ 0) — espiral contrativa (0 < k < 1)";
    regimeTitleEn = "Regime σ > 1 (t ≠ 0) — contractive spiral (0 < k < 1)";
    regimeExplanationPt =
      "Como 1 − σ < 0, o raio teórico N^{1−σ}/|1−s| decai para 0 e a trajetória S_N(s) espirala convergentemente para ζ(s).";
    regimeExplanationEn =
      "Since 1 − σ < 0, the theoretical radius N^{1−σ}/|1−s| decays to 0 and S_N(s) spirals convergently into ζ(s).";
  } else {
    regime = "expansive";
    regimeTitlePt =
      s.re === 0.5
        ? "Reta crítica σ = 1/2 (t ≠ 0) — espiral expansiva (k > 1)"
        : "Regime σ < 1 (t ≠ 0) — espiral expansiva (k > 1)";
    regimeTitleEn =
      s.re === 0.5
        ? "Critical line σ = 1/2 (t ≠ 0) — expanding spiral (k > 1)"
        : "Regime σ < 1 (t ≠ 0) — expanding spiral (k > 1)";
    regimeExplanationPt =
      "Como 1 − σ > 0, o raio teórico cresce como N^{1−σ}/|1−s| (∝ √N em σ = 1/2). A soma parcial bruta NÃO se anula num zero de ζ; a espiral permanece centrada em ζ(s) = 0, enquanto a correção de Euler–Maclaurin fecha o retorno ao centro.";
    regimeExplanationEn =
      "Since 1 − σ > 0, the theoretical radius grows as N^{1−σ}/|1−s| (∝ √N at σ = 1/2). The raw partial sum does NOT vanish at a zero of ζ; the spiral stays centered at ζ(s) = 0 while the Euler–Maclaurin correction bridges back to the center.";
  }

  const logN = Math.log(safeN);
  const sampleCount = isRealAxis
    ? 60
    : Math.max(160, Math.min(820, Math.ceil(absT * logN * 10) + 80));
  const spiralPoints: Complex[] = [];
  for (let i = 0; i <= sampleCount; i++) {
    const tau = (i / sampleCount) * logN;
    const rad = Math.exp((1 - s.re) * tau);
    const ang = -s.im * tau;
    const uPowOneMinusS: Complex = {
      re: rad * Math.cos(ang),
      im: rad * Math.sin(ang),
    };
    const pt = cAdd(center, cDiv(uPowOneMinusS, oneMinusS));
    if (Number.isFinite(pt.re) && Number.isFinite(pt.im)) {
      spiralPoints.push(pt);
    }
  }

  return {
    s,
    N: safeN,
    regime,
    regimeTitlePt,
    regimeTitleEn,
    regimeExplanationPt,
    regimeExplanationEn,
    center,
    partialSum,
    asymptoticTerm,
    asymptoticEndpoint,
    theoreticalRadius,
    actualRadius,
    deviation,
    referenceScaleNSigma,
    deviationRatio,
    radialFactorPerTurn,
    logRadialFactorPerTurn,
    turnsCompleted,
    spiralPoints,
    harmonicEstimateAtPole: null,
  };
}

// ---------------------------------------------------------------------------
// Oscillators, Tip-to-Tail Walks & Prime/Semiprime Decomposition
// ---------------------------------------------------------------------------

export function buildOscillators(
  N: number,
  s: Complex,
  mode: PhaseObservatoryMode,
  options?: { minPrimeFactorCutoff?: number; lang?: "pt" | "en" }
): OscillatorTerm[] {
  const count = Math.max(2, Math.min(120, Math.floor(N)));
  const cutoff = Math.max(0, Math.floor(options?.minPrimeFactorCutoff ?? 0));
  const lang = options?.lang ?? "pt";
  const items: OscillatorTerm[] = [];

  for (let n = 1; n <= count; n++) {
    const factors = factorizePositiveInt(n);
    const { kind, omegaBig, smallestPrimeFactor } = classifyArithmeticKind(n, factors);
    const factorizationLabel = formatFactorization(n, factors, lang);
    const frequency = Math.log(n);
    const angularVelocity = n === 1 ? 0 : -frequency;
    const amplitude = n === 1 ? 1 : Math.exp(-s.re * frequency);
    const rawPhase = -s.im * frequency;
    const wrappedPhase = wrapAngle(rawPhase);
    const phaseMod2Pi = wrapAngleMod2Pi(rawPhase);
    const sign: 1 | -1 = mode === "eta" && n % 2 === 0 ? -1 : 1;
    const rawTerm: Complex =
      n === 1
        ? { re: 1, im: 0 }
        : {
            re: amplitude * Math.cos(rawPhase),
            im: amplitude * Math.sin(rawPhase),
          };
    const term: Complex = sign === -1 ? { re: -rawTerm.re, im: -rawTerm.im } : rawTerm;
    const effectivePhase = sign === -1 ? wrapAngle(rawPhase + Math.PI) : wrappedPhase;
    const passesCutoff = cutoff <= 0 || smallestPrimeFactor > cutoff;
    const activeInMode =
      mode !== "prime-semiprime" || ((kind === "prime" || kind === "semiprime") && passesCutoff);

    items.push({
      n,
      kind,
      omegaBig,
      smallestPrimeFactor,
      factors,
      factorizationLabel,
      frequency,
      angularVelocity,
      amplitude,
      rawPhase,
      wrappedPhase,
      phaseMod2Pi,
      sign,
      effectivePhase,
      term,
      rawTerm,
      activeInMode,
    });
  }

  return items;
}

export function buildTipToTailWalk(oscillators: OscillatorTerm[]): {
  vertices: WalkVertex[];
  resultant: Complex;
} {
  let acc: Complex = { re: 0, im: 0 };
  const vertices: WalkVertex[] = [
    {
      index: 0,
      n: 0,
      kind: "origin",
      from: { re: 0, im: 0 },
      to: { re: 0, im: 0 },
      delta: { re: 0, im: 0 },
    },
  ];

  for (let i = 0; i < oscillators.length; i++) {
    const osc = oscillators[i];
    const next = cAdd(acc, osc.term);
    vertices.push({
      index: i + 1,
      n: osc.n,
      kind: osc.kind,
      from: acc,
      to: next,
      delta: osc.term,
    });
    acc = next;
  }

  return { vertices, resultant: acc };
}

export function buildPrimeSemiprimeDecomposition(
  oscillators: OscillatorTerm[],
  minPrimeFactorCutoff = 0
): PrimeSemiprimeDecomposition {
  const cutoff = Math.max(0, Math.floor(minPrimeFactorCutoff));
  const passes = (o: OscillatorTerm) => cutoff <= 0 || o.smallestPrimeFactor > cutoff;

  // Primes: Ω(n) = 1. Semiprimes: Ω(n) = 2 (squares p² appear once since each integer n is iterated once).
  const primes = oscillators.filter((o) => o.kind === "prime" && passes(o));
  const semiprimes = oscillators.filter((o) => o.kind === "semiprime" && passes(o));
  const highers = oscillators.filter((o) => o.kind === "higher" && passes(o));
  const unit = oscillators.find((o) => o.kind === "unit");

  const primeSquareCount = semiprimes.filter(
    (o) => o.factors.length === 1 && o.factors[0].exp === 2
  ).length;

  const pWalk = buildTipToTailWalk(primes);
  const bWalk = buildTipToTailWalk(semiprimes);
  const hWalk = buildTipToTailWalk(highers);
  const unitSum = unit && cutoff <= 0 ? unit.rawTerm : { re: 0, im: 0 };

  const combinedPB = cAdd(pWalk.resultant, bWalk.resultant);
  const contrastPB = cSub(pWalk.resultant, bWalk.resultant);
  const totalAll = cAdd(cAdd(unitSum, combinedPB), hWalk.resultant);

  const argP = cArgSafe(pWalk.resultant);
  const argB = cArgSafe(bWalk.resultant);
  const relativePhaseRad = argP !== null && argB !== null ? wrapAngle(argP - argB) : 0;
  const coherenceCos =
    cAbs(pWalk.resultant) > 1e-12 && cAbs(bWalk.resultant) > 1e-12
      ? Math.cos(relativePhaseRad)
      : 0;

  return {
    primeWalk: pWalk.vertices,
    semiprimeWalk: bWalk.vertices,
    higherWalk: hWalk.vertices,
    primeSum: pWalk.resultant,
    semiprimeSum: bWalk.resultant,
    higherSum: hWalk.resultant,
    unitSum,
    combinedPB,
    contrastPB,
    totalAll,
    primeCount: primes.length,
    semiprimeCount: semiprimes.length,
    primeSquareCount,
    higherCount: highers.length,
    minPrimeFactorCutoff: cutoff,
    relativePhaseRad,
    coherenceCos,
  };
}

// ---------------------------------------------------------------------------
// Composite Multiplicative Rotation Decomposition (n^{-s} = ∏ p_j^{-s})
// ---------------------------------------------------------------------------

export function buildCompositePhaseDecomposition(
  n: number,
  s: Complex,
  lang: "pt" | "en" = "pt"
): CompositePhaseDecomposition {
  const safeN = Math.max(1, Math.floor(n));
  const factors = factorizePositiveInt(safeN);
  const { kind } = classifyArithmeticKind(safeN, factors);
  const factorizationLabel = formatFactorization(safeN, factors, lang);
  const divisorPairs = getCanonicalDivisorPairs(safeN);
  const eulerTotient = computeEulerTotientFromFactors(safeN, factors);

  const maxPrime = Math.max(7, factors.length > 0 ? factors[factors.length - 1].p : 7);
  const factorMap = new Map(factors.map((f) => [f.p, f.exp]));
  const basePrimes = [2, 3, 5, 7, ...factors.map((f) => f.p)].filter(
    (p, idx, arr) => p <= maxPrime && arr.indexOf(p) === idx
  );
  basePrimes.sort((a, b) => a - b);
  const exponentCoords = basePrimes.map((prime) => ({
    prime,
    exp: factorMap.get(prime) ?? 0,
  }));

  const expandedPrimes: number[] = [];
  for (const { p, exp } of factors) {
    for (let k = 0; k < exp; k++) expandedPrimes.push(p);
  }

  const steps: CompositeRotationStep[] = [];
  let prod = 1;
  let cumAngle = 0;
  let cumAmp = 1;
  let cumVec: Complex = { re: 1, im: 0 };
  let additivePrimeSum: Complex = { re: 0, im: 0 };
  let sumFreq = 0;

  for (let i = 0; i < expandedPrimes.length; i++) {
    const p = expandedPrimes[i];
    const pFreq = Math.log(p);
    const pAmp = Math.exp(-s.re * pFreq);
    const pAngle = -s.im * pFreq;
    const pVec: Complex = {
      re: pAmp * Math.cos(pAngle),
      im: pAmp * Math.sin(pAngle),
    };

    const nextProd = prod * p;
    const nextAngle = cumAngle + pAngle;
    const nextAmp = cumAmp * pAmp;
    const nextVec = cMul(cumVec, pVec);
    additivePrimeSum = cAdd(additivePrimeSum, pVec);

    steps.push({
      stepIndex: i + 1,
      prime: p,
      primeFrequency: pFreq,
      primeAmplitude: pAmp,
      primeAngle: pAngle,
      primeWrappedAngle: wrapAngle(pAngle),
      primeVector: pVec,
      productBefore: prod,
      productAfter: nextProd,
      cumulativeAngleBefore: cumAngle,
      cumulativeAngleAfter: nextAngle,
      cumulativeWrappedAngle: wrapAngle(nextAngle),
      cumulativeAmplitude: nextAmp,
      cumulativeVector: nextVec,
    });

    prod = nextProd;
    cumAngle = nextAngle;
    cumAmp = nextAmp;
    cumVec = nextVec;
    sumFreq += pFreq;
  }

  const directVector = dirichletTerm(safeN, s);
  const compositionError = cAbs(cSub(cumVec, directVector));
  const totalUnwrappedAngle = -s.im * Math.log(safeN);

  return {
    n: safeN,
    kind,
    factors,
    factorizationLabel,
    expandedPrimes,
    exponentCoords,
    eulerTotient,
    divisorPairs,
    steps,
    finalVector: cumVec,
    directVector,
    additivePrimeSum,
    compositionError,
    totalFrequency: Math.log(safeN),
    sumPrimeFrequencies: sumFreq,
    totalUnwrappedAngle,
    totalWrappedAngle: wrapAngle(totalUnwrappedAngle),
    totalPhaseMod2Pi: wrapAngleMod2Pi(totalUnwrappedAngle),
    finalAmplitude: safeN === 1 ? 1 : Math.exp(-s.re * Math.log(safeN)),
  };
}

// ---------------------------------------------------------------------------
// Exact BigInt Neighbor Transition Analysis (12 -> 13 vs 20 -> 21, INV-0002)
// ---------------------------------------------------------------------------

export function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

const RESIDUE_MODULI = [2, 3, 5, 7, 11] as const;

/**
 * Analyzes the additive neighbor step n -> n + 1 using exact BigInt gcd and
 * deterministic Miller–Rabin primality, illustrating why gcd(n, n + 1) = 1
 * guarantees disjoint prime supports (supp(v(n)) ∩ supp(v(n+1)) = ∅) yet NEVER
 * certifies primality of n + 1 (e.g. 12 -> 13 prime vs 20 -> 21 = 3·7 composite).
 */
export function analyzeNeighborTransition(
  nInput: number | bigint,
  lang: "pt" | "en" = "pt"
): NeighborTransitionAnalysis {
  const nBig = typeof nInput === "bigint" ? nInput : BigInt(Math.max(1, Math.floor(nInput)));
  const nextBig = nBig + 1n;
  const gcdExact = gcdBigInt(nBig, nextBig);
  const primality = checkPrimalityBigInt(nextBig);

  const safeN = Number(nBig <= BigInt(Number.MAX_SAFE_INTEGER) ? nBig : 0n);
  const safeNext = Number(nextBig <= BigInt(Number.MAX_SAFE_INTEGER) ? nextBig : 0n);

  const nFactors = safeN > 0 ? factorizePositiveInt(safeN) : [];
  const nextFactors = safeNext > 0 ? factorizePositiveInt(safeNext) : [];

  const nPrimeSet = new Set(nFactors.map((f) => f.p));
  const supportsDisjoint =
    gcdExact === 1n && nextFactors.every((f) => !nPrimeSet.has(f.p));

  const residues = RESIDUE_MODULI.map((prime) => {
    const pBig = BigInt(prime);
    const nModP = Number(nBig % pBig);
    const nextModP = Number(nextBig % pBig);
    return {
      prime,
      nModP,
      nextModP,
      dividesN: nModP === 0,
      dividesNext: nextModP === 0,
    };
  });

  const smallestWitnessOfNext =
    !primality.isPrime && nextFactors.length > 0 ? nextFactors[0].p : null;

  return {
    n: nBig,
    nextN: nextBig,
    gcdExact,
    coprime: gcdExact === 1n,
    nFactors,
    nextFactors,
    nLabel: safeN > 0 ? formatFactorization(safeN, nFactors, lang) : nBig.toString(),
    nextLabel: safeNext > 0 ? formatFactorization(safeNext, nextFactors, lang) : nextBig.toString(),
    nextIsPrime: primality.isPrime,
    nextPrimalityProof: primality.proofType,
    supportsDisjoint,
    residues,
    smallestWitnessOfNext,
  };
}

export function formatPhaseComplex(z: Complex | null, digits = 4, lang: "pt" | "en" = "pt"): string {
  if (!z || !Number.isFinite(z.re) || !Number.isFinite(z.im)) {
    return lang === "pt" ? "∞ (polo)" : "∞ (pole)";
  }
  const sign = z.im >= 0 ? "+" : "−";
  const r = Math.abs(z.re) < Math.pow(10, -(digits + 2)) ? 0 : z.re;
  const im = Math.abs(z.im) < Math.pow(10, -(digits + 2)) ? 0 : Math.abs(z.im);
  return `${r.toFixed(digits)} ${sign} ${im.toFixed(digits)}i`;
}
