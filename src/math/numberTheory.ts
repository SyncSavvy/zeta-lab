/**
 * Analytic Number Theory & Prime Observatory Core
 *
 * Implements:
 * - Fast Sieve of Eratosthenes + deterministic Miller–Rabin for integers < 3.317×10²⁴ (via BigInt)
 * - Prime counting π(x), x/ln(x), offset logarithmic integral Li(x) = ∫₂ˣ dt/ln(t), Riemann R(x)
 * - Chebyshev functions θ(x), ψ(x), Möbius μ(n), Mertens M(x), von Mangoldt Λ(n)
 * - Interactive Euler Product ∏_{p ≤ P} (1 - p⁻ˢ)⁻¹ with explicit convergence domain tracking
 * - Riemann Explicit Formula for ψ₀(x) with symmetric conjugate zero pairs & individual wave decomposition
 * - Zero spacing statistics, Riemann–von Mangoldt N(T), GUE Wigner surmise reference
 */

import type { Complex } from "../types/math";
import { cDiv, cMul, cPowRealBase } from "./complex";
import { KNOWN_ZEROS, zetaRaw } from "./specialFunctions";

// ---------------------------------------------------------------------------
// Sieve & Deterministic Primality
// ---------------------------------------------------------------------------

/** Fast Uint8Array sieve up to `limit` (1 = prime, 0 = composite). */
export function fastSieve(limit: number): Uint8Array {
  const max = Math.max(2, Math.floor(limit));
  const isP = new Uint8Array(max + 1);
  isP.fill(1, 2);
  for (let i = 2; i * i <= max; i++) {
    if (isP[i]) {
      for (let j = i * i; j <= max; j += i) {
        isP[j] = 0;
      }
    }
  }
  return isP;
}

/** Returns sorted list of all primes ≤ limit. */
export function getPrimesUpTo(limit: number): number[] {
  if (limit < 2) return [];
  const flags = fastSieve(limit);
  const primes: number[] = [];
  for (let i = 2; i <= limit; i++) {
    if (flags[i]) primes.push(i);
  }
  return primes;
}

function modPowBigInt(base: bigint, exp: bigint, mod: bigint): bigint {
  let result = 1n;
  let b = base % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod;
    b = (b * b) % mod;
    e >>= 1n;
  }
  return result;
}

export interface PrimalityResult {
  n: bigint;
  isPrime: boolean;
  proofType: "deterministic" | "probabilistic";
  method: string;
}

/**
 * Deterministic Miller–Rabin for all n < 3,317,044,064,679,887,385,961,981 (~3.3×10²⁴)
 * using the 12 prime bases {2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37}
 * (Sorenson & Webster, 2015). Above that bound, flags result as probabilistic.
 */
const MR_DETERMINISTIC_LIMIT = 3317044064679887385961981n;
const MR_BASES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];

export function checkPrimalityBigInt(n: bigint): PrimalityResult {
  const proofType: "deterministic" | "probabilistic" =
    n < MR_DETERMINISTIC_LIMIT ? "deterministic" : "probabilistic";
  const method =
    proofType === "deterministic"
      ? "Deterministic Miller–Rabin (12-base proven bound < 3.3×10²⁴)"
      : "Probabilistic Miller–Rabin (12 bases)";

  if (n < 2n) return { n, isPrime: false, proofType: "deterministic", method: "Definition (n < 2)" };
  for (const p of MR_BASES) {
    if (n === p) return { n, isPrime: true, proofType: "deterministic", method: "Small prime table" };
    if (n % p === 0n) return { n, isPrime: false, proofType: "deterministic", method: `Divisible by ${p}` };
  }

  let d = n - 1n;
  let s = 0n;
  while ((d & 1n) === 0n) {
    d >>= 1n;
    s++;
  }

  for (const a of MR_BASES) {
    if (a >= n) continue;
    let x = modPowBigInt(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    let composite = true;
    for (let r = 1n; r < s; r++) {
      x = (x * x) % n;
      if (x === n - 1n) {
        composite = false;
        break;
      }
    }
    if (composite) {
      return { n, isPrime: false, proofType: "deterministic", method: `Miller–Rabin composite witness a=${a}` };
    }
  }

  return { n, isPrime: true, proofType, method };
}

// ---------------------------------------------------------------------------
// Arithmetic Functions: μ(n), Λ(n), θ(x), ψ(x), M(x), π(x)
// ---------------------------------------------------------------------------

/** Precompute Möbius μ(n) for 0..limit via linear/Eratosthenes sieve. */
export function computeMobiusTable(limit: number): Int8Array {
  const max = Math.max(1, Math.floor(limit));
  const mu = new Int8Array(max + 1);
  const spf = new Int32Array(max + 1);
  mu[1] = 1;
  for (let i = 2; i <= max; i++) {
    if (spf[i] === 0) {
      spf[i] = i;
      mu[i] = -1;
      for (let j = i * i; j <= max; j += i) {
        if (spf[j] === 0) spf[j] = i;
      }
    } else {
      const p = spf[i];
      const prev = i / p;
      mu[i] = prev % p === 0 ? 0 : (-mu[prev] as -1 | 0 | 1);
    }
  }
  return mu;
}

/** Precompute von Mangoldt Λ(n) for 0..limit (ln p if n = p^k, else 0). */
export function computeVonMangoldtTable(limit: number): Float64Array {
  const max = Math.max(1, Math.floor(limit));
  const lambda = new Float64Array(max + 1);
  const primes = getPrimesUpTo(max);
  for (const p of primes) {
    const lnP = Math.log(p);
    let pk = p;
    while (pk <= max) {
      lambda[pk] = lnP;
      pk *= p;
    }
  }
  return lambda;
}

/**
 * Offset Logarithmic Integral: Li(x) = ∫₂ˣ dt / ln(t) for x >= 2.
 * Convention: Offset Li(x) (0 at x = 2) so Li(x) = li(x) - li(2), where li(2) ≈ 1.0451637801174928.
 * Computed via composite Simpson's rule with adaptive panels on ln(t).
 */
export const LI_2 = 1.0451637801174928;

export function offsetLi(x: number): number {
  if (x <= 2) return 0;
  // Change of variable t = e^u => ∫_{ln 2}^{ln x} (e^u / u) du
  const a = Math.LN2;
  const b = Math.log(x);
  const n = Math.max(40, Math.min(2000, Math.ceil((b - a) * 60) * 2));
  const h = (b - a) / n;
  let sum = Math.exp(a) / a + Math.exp(b) / b;
  for (let i = 1; i < n; i++) {
    const u = a + i * h;
    sum += (i % 2 === 0 ? 2 : 4) * (Math.exp(u) / u);
  }
  return (h / 3) * sum;
}

/** Principal value li(x) = Li(x) + li(2) for x > 1 (using Ramanujan series for 1 < x < 2). */
export function principalLi(x: number): number {
  if (x <= 1) return NaN;
  if (x >= 2) return offsetLi(x) + LI_2;
  // Series for li(x) = γ + ln|ln x| + ∑_{k=1}^∞ (ln x)^k / (k · k!)
  const u = Math.log(x);
  let sum = 0.5772156649015329 + Math.log(Math.abs(u));
  let term = u;
  for (let k = 1; k <= 40; k++) {
    sum += term / k;
    term = (term * u) / (k + 1);
    if (Math.abs(term) < 1e-15) break;
  }
  return sum;
}

/**
 * Riemann's prime-counting function R(x) evaluated via Gram's rapidly convergent exact series:
 *   R(x) = 1 + ∑_{k=1}^∞ (ln x)^k / (k · k! · ζ(k + 1))
 * Avoids the slow conditional convergence of truncating ∑ (μ(k)/k) li(x^(1/k)),
 * achieving full Float64 precision (~14 digits) across the entire domain x > 1.
 */
export function riemannR(x: number, _muTable?: Int8Array): number {
  if (x <= 1) return 0;
  const lnX = Math.log(x);
  let sum = 1;
  let powerOverFact = lnX; // (ln x)^k / k!
  for (let k = 1; k <= 120; k++) {
    const zetaKp1 = k >= 55 ? 1 : zetaRaw(k + 1, 0)[0];
    const term = powerOverFact / (k * zetaKp1);
    sum += term;
    if (Math.abs(term) < 1e-15 * Math.abs(sum)) break;
    powerOverFact = (powerOverFact * lnX) / (k + 1);
  }
  return sum;
}

export interface PrimeCountingSample {
  x: number;
  pi: number;
  xOverLnX: number;
  Li: number;
  R: number;
  theta: number;
  psi: number;
  mertens: number;
}

/**
 * Computes synchronized samples of π(x), x/ln(x), Li(x), R(x), θ(x), ψ(x), M(x) up to xMax.
 */
export function samplePrimeCountingFunctions(
  xMax: number,
  sampleCount = 160
): PrimeCountingSample[] {
  const max = Math.max(10, Math.min(200000, Math.floor(xMax)));
  const isP = fastSieve(max);
  const mu = computeMobiusTable(max);
  const lambda = computeVonMangoldtTable(max);

  // Prefix tables
  const piArr = new Int32Array(max + 1);
  const thetaArr = new Float64Array(max + 1);
  const psiArr = new Float64Array(max + 1);
  const mertensArr = new Int32Array(max + 1);

  for (let n = 1; n <= max; n++) {
    piArr[n] = piArr[n - 1] + (isP[n] ? 1 : 0);
    thetaArr[n] = thetaArr[n - 1] + (isP[n] ? Math.log(n) : 0);
    psiArr[n] = psiArr[n - 1] + lambda[n];
    mertensArr[n] = mertensArr[n - 1] + mu[n];
  }

  const samples: PrimeCountingSample[] = [];
  const steps = Math.min(sampleCount, max - 1);
  const seen = new Set<number>();
  for (let i = 0; i <= steps; i++) {
    const x = Math.max(2, Math.round(2 + ((max - 2) * i) / Math.max(1, steps)));
    if (seen.has(x)) continue;
    seen.add(x);
    samples.push({
      x,
      pi: piArr[x],
      xOverLnX: x / Math.log(x),
      Li: offsetLi(x),
      R: riemannR(x, mu),
      theta: thetaArr[x],
      psi: psiArr[x],
      mertens: mertensArr[x],
    });
  }
  return samples;
}

// ---------------------------------------------------------------------------
// Interactive Euler Product ∏_{p ≤ P} (1 - p⁻ˢ)⁻¹
// ---------------------------------------------------------------------------

export interface EulerProductStep {
  primeIndex: number;
  prime: number;
  partialProduct: Complex;
  absError: number;
  relError: number;
}

export interface EulerProductResult {
  s: Complex;
  convergentRegion: boolean;
  zetaReference: Complex;
  steps: EulerProductStep[];
  finalProduct: Complex;
}

export function evaluateEulerProduct(
  s: Complex,
  primeCount: number
): EulerProductResult {
  const count = Math.max(1, Math.min(2000, Math.floor(primeCount)));
  // Upper bound for nth prime (Rosser's theorem: p_n < n(ln n + ln ln n) for n >= 6)
  const bound =
    count < 6
      ? 20
      : Math.ceil(count * (Math.log(count) + Math.log(Math.log(count)))) + 32;
  const primes = getPrimesUpTo(bound).slice(0, count);

  const [zr, zi] = zetaRaw(s.re, s.im);
  const zetaRef: Complex = { re: zr, im: zi };
  const refMag = Math.max(1e-12, Math.hypot(zr, zi));

  let prod: Complex = { re: 1, im: 0 };
  const steps: EulerProductStep[] = [];

  for (let i = 0; i < primes.length; i++) {
    const p = primes[i];
    const pNegS = cPowRealBase(p, { re: -s.re, im: -s.im });
    const factor = cDiv({ re: 1, im: 0 }, { re: 1 - pNegS.re, im: -pNegS.im });
    prod = cMul(prod, factor);

    const err = Number.isFinite(zr)
      ? Math.hypot(prod.re - zr, prod.im - zi)
      : NaN;

    steps.push({
      primeIndex: i + 1,
      prime: p,
      partialProduct: { ...prod },
      absError: err,
      relError: Number.isFinite(err) ? err / refMag : NaN,
    });
  }

  return {
    s,
    convergentRegion: s.re > 1,
    zetaReference: zetaRef,
    steps,
    finalProduct: prod,
  };
}

// ---------------------------------------------------------------------------
// Riemann Explicit Formula for Chebyshev ψ₀(x)
// ---------------------------------------------------------------------------

/**
 * Contribution of a conjugate pair of non-trivial zeros ρ = 1/2 ± iγ:
 * −(x^ρ / ρ + x^ρ̄ / ρ̄) = −2 Re(x^{1/2 + iγ} / (1/2 + iγ))
 *   = −2 √x · ( (1/2) cos(γ ln x) + γ sin(γ ln x) ) / (1/4 + γ²)
 */
export function explicitFormulaZeroPairTerm(x: number, gamma: number): number {
  const lnX = Math.log(x);
  const sqrtX = Math.sqrt(x);
  const denom = 0.25 + gamma * gamma;
  return (-2 * sqrtX * (0.5 * Math.cos(gamma * lnX) + gamma * Math.sin(gamma * lnX))) / denom;
}

/** Wave contribution W(u, γ) in log-variable u = ln(x) from older.html. */
export function waveContribLogU(u: number, gamma: number): number {
  return -(Math.cos(gamma * u) + 2 * gamma * Math.sin(gamma * u)) / (0.25 + gamma * gamma);
}

export interface ExplicitFormulaSample {
  x: number;
  psiExact: number;
  psiApprox: number;
  error: number;
  pairTerms?: number[];
}

/**
 * Evaluates truncated Riemann explicit formula:
 * ψ₀(x) = x − ∑_{k=1}^K 2 Re(x^{ρ_k} / ρ_k) − ln(2π) − ½ ln(1 − x⁻²)
 * and compares against exact normalized ψ₀(x) (midpoint value at jumps).
 */
export function evaluateExplicitFormulaPsi(options: {
  xMin: number;
  xMax: number;
  zeroCount: number;
  includeCorrectionTerms: boolean;
  includeIndividualPairs?: boolean;
  samples?: number;
  zeros?: readonly number[];
}): ExplicitFormulaSample[] {
  const xMin = Math.max(1.2, options.xMin);
  const xMax = Math.max(xMin + 1, Math.min(2000, options.xMax));
  const zeroPool = options.zeros ?? KNOWN_ZEROS;
  const K = Math.max(0, Math.min(zeroPool.length, options.zeroCount));
  const nSamples = Math.max(80, Math.min(800, options.samples ?? 260));

  // Precompute exact ψ(n) up to ceil(xMax)
  const ceilMax = Math.ceil(xMax) + 1;
  const lambda = computeVonMangoldtTable(ceilMax);
  const psiPrefix = new Float64Array(ceilMax + 1);
  for (let n = 1; n <= ceilMax; n++) {
    psiPrefix[n] = psiPrefix[n - 1] + lambda[n];
  }

  const ln2Pi = Math.log(2 * Math.PI);
  const out: ExplicitFormulaSample[] = [];

  for (let i = 0; i <= nSamples; i++) {
    const x = xMin + ((xMax - xMin) * i) / nSamples;
    const fl = Math.floor(x);
    // Midpoint convention ψ₀(x) = (ψ(x⁺) + ψ(x⁻))/2 at integer jumps
    const isInt = Math.abs(x - Math.round(x)) < 1e-9;
    const psiExact = isInt
      ? 0.5 * (psiPrefix[Math.round(x)] + psiPrefix[Math.max(0, Math.round(x) - 1)])
      : psiPrefix[fl];

    let approx = x;
    const pairTerms: number[] | undefined = options.includeIndividualPairs ? [] : undefined;
    for (let k = 0; k < K; k++) {
      const term = explicitFormulaZeroPairTerm(x, zeroPool[k]);
      approx += term;
      if (pairTerms) pairTerms.push(term);
    }
    if (options.includeCorrectionTerms) {
      approx -= ln2Pi + 0.5 * Math.log(1 - 1 / (x * x));
    }

    out.push({
      x,
      psiExact,
      psiApprox: approx,
      error: approx - psiExact,
      pairTerms,
    });
  }

  return out;
}

// ---------------------------------------------------------------------------
// Zero Counting N(T) & Normalized Spacing Statistics
// ---------------------------------------------------------------------------

/** Riemann–von Mangoldt smooth approximation N_RvM(T) = (T/2π) ln(T/2πe) + 7/8. */
export function riemannVonMangoldtN(T: number): number {
  if (T <= 0) return 0;
  return (T / (2 * Math.PI)) * Math.log(T / (2 * Math.PI * Math.E)) + 0.875;
}

/** GUE Wigner surmise PDF: p(s) = (32/π²) s² exp(-4s²/π). */
export function gueWignerSurmise(s: number): number {
  if (s < 0) return 0;
  return (32 / (Math.PI * Math.PI)) * s * s * Math.exp((-4 * s * s) / Math.PI);
}

/** Poisson nearest-neighbor spacing PDF: p(s) = exp(-s). */
export function poissonSpacingPdf(s: number): number {
  return s < 0 ? 0 : Math.exp(-s);
}

export interface ZeroSpacingStats {
  gaps: number[];
  normalizedSpacings: number[];
  meanGap: number;
  minGap: number;
  maxGap: number;
  histogram: { binCenter: number; density: number; gue: number; poisson: number }[];
}

export function computeZeroSpacingStats(
  zeros: readonly number[] = KNOWN_ZEROS,
  bins = 12
): ZeroSpacingStats {
  const gaps: number[] = [];
  const normalizedSpacings: number[] = [];
  let sumGap = 0;
  let minGap = Infinity;
  let maxGap = 0;

  for (let i = 0; i < zeros.length - 1; i++) {
    const g = zeros[i + 1] - zeros[i];
    gaps.push(g);
    sumGap += g;
    if (g < minGap) minGap = g;
    if (g > maxGap) maxGap = g;
    const meanLocal = (2 * Math.PI) / Math.log(zeros[i] / (2 * Math.PI));
    normalizedSpacings.push(g / meanLocal);
  }

  const maxS = 3.0;
  const binWidth = maxS / bins;
  const counts = new Array<number>(bins).fill(0);
  for (const s of normalizedSpacings) {
    const idx = Math.min(bins - 1, Math.floor(s / binWidth));
    if (idx >= 0) counts[idx]++;
  }
  const total = Math.max(1, normalizedSpacings.length);
  const histogram = counts.map((cnt, idx) => {
    const binCenter = (idx + 0.5) * binWidth;
    return {
      binCenter,
      density: cnt / (total * binWidth),
      gue: gueWignerSurmise(binCenter),
      poisson: poissonSpacingPdf(binCenter),
    };
  });

  return {
    gaps,
    normalizedSpacings,
    meanGap: gaps.length ? sumGap / gaps.length : 0,
    minGap: gaps.length ? minGap : 0,
    maxGap: gaps.length ? maxGap : 0,
    histogram,
  };
}
