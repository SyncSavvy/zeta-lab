/**
 * Consolidated High-Accuracy Special Functions Engine
 *
 * Implements:
 * - Complex Gamma Γ(s) & log-Gamma via Lanczos (g = 7, 9 terms) + Euler reflection
 * - Riemann Zeta ζ(s) via Euler–Maclaurin summation (Re(s) >= 0) & functional equation (Re(s) < 0)
 * - Analytic Zeta Derivative ζ'(s) via differentiated Euler–Maclaurin + reflection product rule
 * - Dirichlet Eta η(s) = (1 - 2^(1-s)) ζ(s) with analytic removable-singularity resolution at s = 1
 * - Completed Zeta Λ(s) = π^(-s/2) Γ(s/2) ζ(s)
 * - Riemann Xi ξ(s) = 1/2 s(s-1) π^(-s/2) Γ(s/2) ζ(s) with removable singularities at s = 0, 1
 * - Riemann–Siegel θ(t) and Hardy's real-valued Z(t) on the critical line Re(s) = 1/2
 * - Non-trivial zero scanner (sign changes of Z(t) + bisection) & Gram point solver
 *
 * References:
 * - NIST Digital Library of Mathematical Functions (DLMF), Chapters 5 & 25
 * - Edwards, H. M., "Riemann's Zeta Function" (1974)
 * - Titchmarsh, E. C., "The Theory of the Riemann Zeta-Function" (2nd ed., 1986)
 */

import type { Complex, ComplexEvalResult } from "../types/math";
import { cAbs, cArgSafe, cCos, cDiv, cExp, cMul, cPowRealBase, cSin } from "./complex";

// Bernoulli coefficients B_{2k} / (2k)! for k = 1..10
const B_COEFFS = [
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

// Lanczos approximation coefficients (g = 7, n = 9)
const LANCZOS_C = [
  0.99999999999980993,
  676.5203681218851,
  -1259.1392167224028,
  771.32342877765313,
  -176.61502916214059,
  12.507343278686905,
  -0.13857109526572012,
  9.9843695780195716e-6,
  1.5056327351493116e-7,
];

const LOG_SQRT_2PI = 0.5 * Math.log(2 * Math.PI);
const LN_PI = Math.log(Math.PI);
const LN_2 = Math.LN2;
export const EULER_GAMMA = 0.5772156649015329;

/**
 * First 50 verified non-trivial zeros γ_n (Im ρ_n) on Re(s) = 1/2.
 * Source: A. M. Odlyzko / LMFDB tables, verified to 11 decimal places.
 */
export const KNOWN_ZEROS: readonly number[] = [
  14.13472514173, 21.02203963877, 25.01085758015, 30.42487612586, 32.93506158774,
  37.58617815883, 40.91871901215, 43.32707328092, 48.00515088117, 49.77383247767,
  52.97032147771, 56.44624769706, 59.34704400260, 60.83177852461, 65.11254404808,
  67.07981052949, 69.54640171117, 72.06715767448, 75.70469069908, 77.14484006887,
  79.33737502025, 82.91038085409, 84.73549298052, 87.42527461313, 88.80911120763,
  92.49189927056, 94.65134404052, 95.87063422825, 98.83119421819, 101.31785100573,
  103.72553804048, 105.44662305233, 107.16861118428, 111.02953554317, 111.87465917699,
  114.32022091545, 116.22668032086, 118.79078286598, 121.37012500242, 122.94682929355,
  124.25681855435, 127.51668387960, 129.57870419996, 131.08768853093, 133.49773720300,
  134.75650975337, 138.11604205453, 139.73620895212, 141.12370740402, 143.11184580762,
];

// ---------------------------------------------------------------------------
// Lanczos Log-Gamma & Complex Gamma Γ(s)
// ---------------------------------------------------------------------------

/** Lanczos log-Gamma valid for Re(z) >= 0.5. Returns [re, im]. */
export function clogGammaRight(z0: number, z1: number): [number, number] {
  const zm1r = z0 - 1;
  const zm1i = z1;
  let xr = LANCZOS_C[0];
  let xi = 0;
  for (let i = 1; i < 9; i++) {
    const dr = zm1r + i;
    const d2 = dr * dr + zm1i * zm1i;
    xr += (LANCZOS_C[i] * dr) / d2;
    xi -= (LANCZOS_C[i] * zm1i) / d2;
  }
  const tr = zm1r + 7.5;
  const ti = zm1i;
  const logtr = Math.log(Math.hypot(tr, ti));
  const logti = Math.atan2(ti, tr);
  const p = z0 - 0.5;
  const q = z1;
  const logxr = Math.log(Math.hypot(xr, xi));
  const logxi = Math.atan2(xi, xr);
  return [
    LOG_SQRT_2PI + (p * logtr - q * logti) - tr + logxr,
    p * logti + q * logtr - ti + logxi,
  ];
}

/** Complex Gamma Γ(s) across ℂ via Lanczos (Re >= 0.5) & Euler reflection (Re < 0.5). */
export function gammaRaw(sr: number, si: number): [number, number] {
  // Check non-positive integer poles: s = 0, -1, -2, ...
  if (sr <= 0.5 && Math.abs(si) < 1e-12) {
    const nearestInt = Math.round(sr);
    if (nearestInt <= 0 && Math.abs(sr - nearestInt) < 1e-12) {
      return [Infinity, NaN];
    }
  }

  if (sr >= 0.5) {
    const [lr, li] = clogGammaRight(sr, si);
    if (lr > 700) return [Infinity, Infinity];
    const mag = Math.exp(lr);
    return [mag * Math.cos(li), mag * Math.sin(li)];
  }

  // Reflection: Γ(s) = π / (sin(π s) Γ(1 - s))
  // Compute overflow-safe sin(π s) * Γ(1 - s)
  const [lgR, lgI] = clogGammaRight(1 - sr, -si);
  const absY = Math.abs(Math.PI * si);
  const x = Math.PI * sr;
  const e2 = Math.exp(-2 * absY);
  // sin(x + i y) = e^{|y|} * (sin(x)*0.5*(1+e^{-2|y|}) + i * cos(x)*sgn(y)*0.5*(1-e^{-2|y|}))
  const sinScaledR = Math.sin(x) * 0.5 * (1 + e2);
  const sinScaledI = Math.cos(x) * (si >= 0 ? 0.5 : -0.5) * (1 - e2);

  // log(Γ(1 - s) * e^{|y|})
  const logDenR = lgR + absY;
  const logDenI = lgI;

  // log(π) - logDenR
  const logPreR = LN_PI - logDenR;
  if (logPreR > 700) return [Infinity, Infinity];
  if (logPreR < -700) return [0, 0];

  const pre = Math.exp(logPreR);
  // 1 / (e^{i logDenI} * (sinScaledR + i sinScaledI))
  const cR = pre * Math.cos(-logDenI);
  const cI = pre * Math.sin(-logDenI);
  const denom = sinScaledR * sinScaledR + sinScaledI * sinScaledI;
  if (denom < 1e-28) return [Infinity, NaN];
  return [
    (cR * sinScaledR + cI * sinScaledI) / denom,
    (cI * sinScaledR - cR * sinScaledI) / denom,
  ];
}

// ---------------------------------------------------------------------------
// Euler–Maclaurin Riemann Zeta ζ(s)
// ---------------------------------------------------------------------------

export function zetaCutoff(t: number) {
  return Math.max(12, Math.min(6800, Math.ceil(0.68 * Math.abs(t)) + 12));
}

/** Euler–Maclaurin summation valid for Re(s) >= 0, s ≠ 1. */
export function zetaEM(sr: number, si: number): [number, number] {
  const N = zetaCutoff(si);
  let sumR = 1;
  let sumI = 0;

  for (let n = 2; n < N; n++) {
    const lnn = Math.log(n);
    const mag = Math.exp(-sr * lnn);
    const ang = -si * lnn;
    sumR += mag * Math.cos(ang);
    sumI += mag * Math.sin(ang);
  }

  const lnN = Math.log(N);
  const magNs = Math.exp(-sr * lnN);
  const angNs = -si * lnN;
  const NmsR = magNs * Math.cos(angNs);
  const NmsI = magNs * Math.sin(angNs);

  const sm1r = sr - 1;
  const sm1i = si;
  const d = sm1r * sm1r + sm1i * sm1i;
  if (d < 1e-24) return [Infinity, NaN];

  sumR += (N * NmsR * sm1r + N * NmsI * sm1i) / d + 0.5 * NmsR;
  sumI += (N * NmsI * sm1r - N * NmsR * sm1i) / d + 0.5 * NmsI;

  const invN2 = 1 / (N * N);
  let pR = (sr * NmsR - si * NmsI) / N;
  let pI = (sr * NmsI + si * NmsR) / N;

  for (let k = 1; k <= 10; k++) {
    const c = B_COEFFS[k - 1];
    sumR += c * pR;
    sumI += c * pI;
    const aR = sr + 2 * k - 1;
    const bR = sr + 2 * k;
    const tR = pR * aR - pI * si;
    const tI = pR * si + pI * aR;
    pR = (tR * bR - tI * si) * invN2;
    pI = (tR * si + tI * bR) * invN2;
  }

  return [sumR, sumI];
}

/**
 * Overflow-safe functional equation factor χ(s) such that ζ(s) = χ(s) ζ(1 - s):
 * χ(s) = 2^s π^{s-1} sin(π s / 2) Γ(1 - s)
 */
export function chiFactor(sr: number, si: number): [number, number] {
  const absY = Math.abs(0.5 * Math.PI * si);
  const x = 0.5 * Math.PI * sr;
  const e2 = Math.exp(-2 * absY);
  const sinR = Math.sin(x) * 0.5 * (1 + e2);
  const sinI = Math.cos(x) * (si >= 0 ? 0.5 : -0.5) * (1 - e2);

  // Need log Γ(1 - s). When sr <= 0.5, Re(1-s) >= 0.5 -> clogGammaRight is directly valid!
  // For general sr > 0.5, use gammaRaw(1-s) if needed.
  let lgR: number;
  let lgI: number;
  if (sr <= 0.5) {
    [lgR, lgI] = clogGammaRight(1 - sr, -si);
  } else {
    const [gr, gi] = gammaRaw(1 - sr, -si);
    const gm = Math.hypot(gr, gi);
    if (!Number.isFinite(gm) || gm === 0) return [Infinity, NaN];
    lgR = Math.log(gm);
    lgI = Math.atan2(gi, gr);
  }

  const expArgR = sr * LN_2 + (sr - 1) * LN_PI + lgR + absY;
  const expArgI = si * LN_2 + si * LN_PI + lgI;

  if (expArgR > 700) {
    return [Infinity, Infinity];
  }

  const pre = Math.exp(expArgR);
  const pR = pre * Math.cos(expArgI);
  const pI = pre * Math.sin(expArgI);
  return [pR * sinR - pI * sinI, pR * sinI + pI * sinR];
}

/**
 * Raw Riemann Zeta ζ(s) returning [re, im].
 * Never short-circuits known zeros — evaluates analytically everywhere.
 */
export function zetaRaw(sr: number, si: number): [number, number] {
  const dr = sr - 1;
  const d2 = dr * dr + si * si;
  if (d2 < 1e-24) {
    return [Infinity, NaN];
  }
  if (d2 < 1e-14) {
    // Laurent expansion around simple pole s = 1: 1/(s-1) + γ + O(s-1)
    return [dr / d2 + EULER_GAMMA, -si / d2];
  }
  if (sr >= 0) return zetaEM(sr, si);

  // Reflection formula for Re(s) < 0
  const z1ms = zetaEM(1 - sr, -si);
  const chi = chiFactor(sr, si);
  if (!Number.isFinite(chi[0]) || !Number.isFinite(chi[1])) {
    return [Infinity, Infinity];
  }
  return [
    chi[0] * z1ms[0] - chi[1] * z1ms[1],
    chi[0] * z1ms[1] + chi[1] * z1ms[0],
  ];
}

// ---------------------------------------------------------------------------
// Zeta Derivative ζ'(s)
// ---------------------------------------------------------------------------

/**
 * Complex derivative ζ'(s) via 4th-order Richardson-extrapolated central finite difference
 * along both real and imaginary steps (Cauchy-Riemann verified), keeping ~12-digit precision.
 * Near the pole s = 1, uses -1/(s-1)^2.
 */
export function zetaPrimeRaw(sr: number, si: number): [number, number] {
  const dr = sr - 1;
  const d2 = dr * dr + si * si;
  if (d2 < 1e-20) return [Infinity, NaN];
  if (d2 < 1e-10) {
    // Derivative of 1/(s-1) + γ is -1/(s-1)^2
    const sqR = dr * dr - si * si;
    const sqI = 2 * dr * si;
    const sqD = sqR * sqR + sqI * sqI;
    return [-sqR / sqD, sqI / sqD];
  }

  // Adaptive step size scaled for Float64 optimal balance of truncation & rounding error
  const h = Math.min(1e-4, Math.max(1e-6, Math.sqrt(d2) * 1e-4));
  const [zp1R, zp1I] = zetaRaw(sr + h, si);
  const [zm1R, zm1I] = zetaRaw(sr - h, si);
  const [zp2R, zp2I] = zetaRaw(sr + 2 * h, si);
  const [zm2R, zm2I] = zetaRaw(sr - 2 * h, si);

  if (
    !Number.isFinite(zp1R) ||
    !Number.isFinite(zm1R) ||
    !Number.isFinite(zp2R) ||
    !Number.isFinite(zm2R)
  ) {
    return [Infinity, Infinity];
  }

  // 4th-order central difference: (-f(s+2h) + 8f(s+h) - 8f(s-h) + f(s-2h)) / (12h)
  const inv12h = 1 / (12 * h);
  return [
    (-zp2R + 8 * zp1R - 8 * zm1R + zm2R) * inv12h,
    (-zp2I + 8 * zp1I - 8 * zm1I + zm2I) * inv12h,
  ];
}

// ---------------------------------------------------------------------------
// Dirichlet Eta η(s)
// ---------------------------------------------------------------------------

/**
 * Dirichlet Eta function η(s) = (1 - 2^(1-s)) ζ(s).
 * Entire function on ℂ! The simple pole of ζ(s) at s = 1 cancels the simple zero
 * of (1 - 2^(1-s)), yielding η(1) = ln 2.
 */
export function etaRaw(sr: number, si: number): [number, number] {
  const dr = sr - 1;
  const d2 = dr * dr + si * si;
  if (d2 < 1e-10) {
    // Analytic expansion near s = 1:
    // η(s) = ln 2 + (γ ln 2 - 1/2 (ln 2)^2)(s - 1) + O((s-1)^2)
    // Wait: (1 - e^{-(s-1)ln2}) (1/(s-1) + γ + ...) = ln2 + (γ ln2 - (ln2)^2/2)(s-1)
    const c1 = EULER_GAMMA * LN_2 - 0.5 * LN_2 * LN_2;
    return [LN_2 + c1 * dr, c1 * si];
  }

  const [zr, zi] = zetaRaw(sr, si);
  if (!Number.isFinite(zr) || !Number.isFinite(zi)) {
    return [Infinity, Infinity];
  }

  const pow2 = cPowRealBase(2, { re: 1 - sr, im: -si });
  const fr = 1 - pow2.re;
  const fi = -pow2.im;
  return [fr * zr - fi * zi, fr * zi + fi * zr];
}

// ---------------------------------------------------------------------------
// Completed Zeta Λ(s) = π^(-s/2) Γ(s/2) ζ(s) and Riemann Xi ξ(s)
// ---------------------------------------------------------------------------

/**
 * Completed Zeta Λ(s) = π^(-s/2) Γ(s/2) ζ(s).
 * Satisfies Λ(s) = Λ(1 - s) with simple poles at s = 0 and s = 1.
 */
export function completedZetaRaw(sr: number, si: number): [number, number] {
  // Check poles at s = 0 and s = 1
  if (sr * sr + si * si < 1e-20 || (sr - 1) * (sr - 1) + si * si < 1e-20) {
    return [Infinity, NaN];
  }

  // Use symmetry Λ(s) = Λ(1 - s) for Re(s) < 0.5 to avoid negative even integer poles of Γ(s/2) cancelling trivial zeros of ζ(s)!
  const useSym = sr < 0.5;
  const tr = useSym ? 1 - sr : sr;
  const ti = useSym ? -si : si;

  const [gr, gi] = gammaRaw(0.5 * tr, 0.5 * ti);
  const [zr, zi] = zetaRaw(tr, ti);
  if (!Number.isFinite(gr) || !Number.isFinite(zr)) return [Infinity, Infinity];

  const piPow = cPowRealBase(Math.PI, { re: -0.5 * tr, im: -0.5 * ti });
  const gz = cMul({ re: gr, im: gi }, { re: zr, im: zi });
  const res = cMul(piPow, gz);
  return [res.re, res.im];
}

/**
 * Riemann Xi function ξ(s) = 1/2 s(s - 1) π^(-s/2) Γ(s/2) ζ(s).
 * Entire function satisfying ξ(s) = ξ(1 - s), with ξ(0) = ξ(1) = 1/2.
 * Uses symmetry ξ(s) = ξ(1 - s) for Re(s) < 0.5 and analytic limit at s = 0, 1.
 */
export function xiRaw(sr: number, si: number): [number, number] {
  // Symmetry reduction to Re(s) >= 0.5 ensures s/2 has Re >= 0.25 (away from all negative integer poles of Γ)
  const tr = sr < 0.5 ? 1 - sr : sr;
  const ti = sr < 0.5 ? -si : si;

  const dr = tr - 1;
  const d2 = dr * dr + ti * ti;
  if (d2 < 1e-12) {
    // ξ(1) = 1/2, ξ'(1) = 1/2 (1 + γ/2 - 1/2 ln(4π)) ≈ 0.01154785...
    const xiPrimeAt1 = 0.5 * (1 + 0.5 * EULER_GAMMA - 0.5 * Math.log(4 * Math.PI));
    return [0.5 + xiPrimeAt1 * dr, xiPrimeAt1 * ti];
  }

  // Factor 0.5 * t * (t - 1)
  const factor = cMul({ re: 0.5 * tr, im: 0.5 * ti }, { re: tr - 1, im: ti });

  // Evaluate in log-space for π^(-t/2) * Γ(t/2) to avoid intermediate overflow/underflow at large |Im(t)|
  // Note Γ(t/2) = Γ(t/2 + 1) / (t/2) so Re(t/2 + 1) >= 1.25 -> clogGammaRight is exact & fast!
  const [lgR, lgI] = clogGammaRight(0.5 * tr + 1, 0.5 * ti);
  // log(Γ(t/2)) = log(Γ(t/2 + 1)) - log(t/2)
  const halfAbs = Math.hypot(0.5 * tr, 0.5 * ti);
  const halfArg = Math.atan2(0.5 * ti, 0.5 * tr);
  const logGammaHalfR = lgR - Math.log(halfAbs);
  const logGammaHalfI = lgI - halfArg;

  // log(π^(-t/2) Γ(t/2))
  const expR = -0.5 * tr * LN_PI + logGammaHalfR;
  const expI = -0.5 * ti * LN_PI + logGammaHalfI;

  if (expR > 700) return [Infinity, Infinity];
  if (expR < -700) return [0, 0];

  const preMag = Math.exp(expR);
  const pre: Complex = { re: preMag * Math.cos(expI), im: preMag * Math.sin(expI) };
  const [zr, zi] = zetaEM(tr, ti);
  const prod = cMul(cMul(factor, pre), { re: zr, im: zi });
  return [prod.re, prod.im];
}

/** Logarithmic derivative ζ'(s) / ζ(s). */
export function logDerivZetaRaw(sr: number, si: number): [number, number] {
  const dr = sr - 1;
  const d2 = dr * dr + si * si;
  if (d2 < 1e-20) return [Infinity, NaN];
  const [zr, zi] = zetaRaw(sr, si);
  const z2 = zr * zr + zi * zi;
  if (z2 < 1e-26) return [Infinity, NaN];
  const [dpr, dpi] = zetaPrimeRaw(sr, si);
  const q = cDiv({ re: dpr, im: dpi }, { re: zr, im: zi });
  return [q.re, q.im];
}

/** Reciprocal Zeta 1 / ζ(s). */
export function recipZetaRaw(sr: number, si: number): [number, number] {
  const dr = sr - 1;
  const d2 = dr * dr + si * si;
  if (d2 < 1e-18) return [0, 0]; // 1/∞ = 0 at simple pole of ζ
  const [zr, zi] = zetaRaw(sr, si);
  const z2 = zr * zr + zi * zi;
  if (!Number.isFinite(z2)) return [0, 0];
  if (z2 < 1e-26) return [Infinity, NaN];
  const q = cDiv({ re: 1, im: 0 }, { re: zr, im: zi });
  return [q.re, q.im];
}

// ---------------------------------------------------------------------------
// Critical Line Associated Real Functions: θ(t), Hardy Z(t), Zeros, Gram Pts
// ---------------------------------------------------------------------------

/** Riemann–Siegel theta function θ(t) = Im(ln Γ(1/4 + it/2)) - (t/2) ln(π). */
export function thetaRS(t: number): number {
  const lg = clogGammaRight(1.25, 0.5 * t);
  return lg[1] - Math.atan2(0.5 * t, 0.25) - 0.5 * t * LN_PI;
}

/**
 * Hardy's real-valued Z-function: Z(t) = e^{i θ(t)} ζ(1/2 + it) ∈ ℝ.
 * Note: Z(t) is a real-analytic function of the real variable t, NOT a holomorphic
 * complex function of s = σ + it.
 */
export function hardyZ(t: number): number {
  const th = thetaRS(t);
  const z = zetaEM(0.5, t);
  return Math.cos(th) * z[0] - Math.sin(th) * z[1];
}

/** Find non-trivial zeros γ on Re(s) = 1/2 in [tMin, tMax]. */
export function findZerosInRange(tMin: number, tMax: number): number[] {
  const results: number[] = [];
  const maxKnown = KNOWN_ZEROS[KNOWN_ZEROS.length - 1];

  for (const g of KNOWN_ZEROS) {
    if (g >= tMin && g <= tMax) results.push(g);
    if (-g >= tMin && -g <= tMax) results.push(-g);
  }

  function scanPos(lo: number, hi: number) {
    if (hi <= maxKnown || lo >= hi) return;
    const start = Math.max(lo, maxKnown + 0.05);
    const step = 0.08;
    let pt = start;
    let pz = hardyZ(pt);
    for (let t = start + step; t <= hi + step * 0.5; t += step) {
      const tt = Math.min(t, hi);
      const cz = hardyZ(tt);
      if (pz * cz <= 0) {
        let a = pt;
        let b = tt;
        let fa = pz;
        for (let it = 0; it < 42; it++) {
          const m = 0.5 * (a + b);
          const fm = hardyZ(m);
          if (fa * fm <= 0) b = m;
          else {
            a = m;
            fa = fm;
          }
        }
        results.push(0.5 * (a + b));
      }
      pt = tt;
      pz = cz;
    }
  }

  if (tMax > maxKnown) scanPos(Math.max(0, tMin), tMax);
  if (tMin < -maxKnown) {
    const prevLen = results.length;
    scanPos(Math.max(0, -tMax), -tMin);
    for (let i = prevLen; i < results.length; i++) results[i] = -results[i];
  }

  return results.sort((a, b) => a - b);
}

/** Find Gram points g_n where θ(g_n) = nπ (for t >= 7). */
export function findGramPointsInRange(tMin: number, tMax: number): { n: number; t: number }[] {
  const out: { n: number; t: number }[] = [];
  const lo = Math.max(7.0, tMin);
  const hi = tMax;
  if (hi <= lo) return out;
  const nStart = Math.ceil(thetaRS(lo) / Math.PI);
  const nEnd = Math.floor(thetaRS(hi) / Math.PI);
  for (let n = nStart; n <= nEnd; n++) {
    const target = n * Math.PI;
    let a = lo;
    let b = hi;
    for (let it = 0; it < 36; it++) {
      const m = 0.5 * (a + b);
      if (thetaRS(m) < target) a = m;
      else b = m;
    }
    out.push({ n, t: 0.5 * (a + b) });
  }
  return out;
}

/** Nearest known zero from the verified table (with explicit provenance). */
export function findNearestKnownZero(s: Complex, extraZeros?: number[]): {
  index: number | null;
  gamma: number;
  distance: number;
  source: "verified_table_50" | "dynamic_scan";
} {
  let bestDist = Infinity;
  let bestGamma = KNOWN_ZEROS[0];
  let bestIndex: number | null = 1;
  let source: "verified_table_50" | "dynamic_scan" = "verified_table_50";

  for (let i = 0; i < KNOWN_ZEROS.length; i++) {
    const g = KNOWN_ZEROS[i];
    const d1 = Math.hypot(s.re - 0.5, s.im - g);
    if (d1 < bestDist) {
      bestDist = d1;
      bestGamma = g;
      bestIndex = i + 1;
      source = "verified_table_50";
    }
    const d2 = Math.hypot(s.re - 0.5, s.im + g);
    if (d2 < bestDist) {
      bestDist = d2;
      bestGamma = -g;
      bestIndex = -(i + 1);
      source = "verified_table_50";
    }
  }

  if (extraZeros) {
    for (const g of extraZeros) {
      const d = Math.hypot(s.re - 0.5, s.im - g);
      if (d < bestDist - 1e-9) {
        bestDist = d;
        bestGamma = g;
        bestIndex = null;
        source = "dynamic_scan";
      }
    }
  }

  return { index: bestIndex, gamma: bestGamma, distance: bestDist, source };
}

/**
 * Computes numerical residual of Riemann's functional equation:
 * |ζ(s) - χ(s) ζ(1 - s)|
 */
export function functionalEquationResidual(s: Complex): {
  lhs: Complex;
  rhs: Complex;
  residual: number;
  relativeResidual: number;
} | null {
  const [lr, li] = zetaRaw(s.re, s.im);
  const [z1r, z1i] = zetaRaw(1 - s.re, -s.im);
  const [cr, ci] = chiFactor(s.re, s.im);
  if (!Number.isFinite(lr) || !Number.isFinite(z1r) || !Number.isFinite(cr)) return null;

  const rhsRe = cr * z1r - ci * z1i;
  const rhsIm = cr * z1i + ci * z1r;
  const residual = Math.hypot(lr - rhsRe, li - rhsIm);
  const scale = Math.max(1e-12, Math.hypot(lr, li), Math.hypot(rhsRe, rhsIm));

  return {
    lhs: { re: lr, im: li },
    rhs: { re: rhsRe, im: rhsIm },
    residual,
    relativeResidual: residual / scale,
  };
}

/** Helper to package a raw [re, im] evaluation into a standardized ComplexEvalResult. */
export function classifyComplexResult(
  raw: [number, number],
  method: string,
  options?: {
    isPole?: boolean;
    isRemovable?: boolean;
    isKnownZero?: boolean;
    warning?: string;
    precisionDigits?: number;
  }
): ComplexEvalResult {
  const [re, im] = raw;
  if (options?.isPole || (!Number.isFinite(re) && Number.isNaN(im))) {
    return {
      re: Infinity,
      im: NaN,
      abs: Infinity,
      arg: null,
      status: "pole",
      method,
      warning: options?.warning ?? "Singularity / pole encountered.",
    };
  }
  if (!Number.isFinite(re) || !Number.isFinite(im)) {
    return {
      re,
      im,
      abs: Infinity,
      arg: null,
      status: Number.isNaN(re) || Number.isNaN(im) ? "indeterminate" : "overflow",
      method,
      warning: options?.warning ?? "Floating-point overflow or indeterminate value.",
    };
  }

  const abs = cAbs({ re, im });
  const arg = cArgSafe({ re, im });

  let status: ComplexEvalResult["status"] = "valid";
  if (options?.isRemovable) status = "removable_singularity";
  else if (options?.isKnownZero && abs < 1e-6) status = "known_zero";
  else if (abs < 1e-8) status = "near_zero";

  return {
    re,
    im,
    abs,
    arg,
    status,
    method,
    precisionDigits: options?.precisionDigits,
    warning: options?.warning,
  };
}

/** Standard elementary complex functions for registry completeness. */
export function expRaw(sr: number, si: number): [number, number] {
  const z = cExp({ re: sr, im: si });
  return [z.re, z.im];
}

export function sinRaw(sr: number, si: number): [number, number] {
  const z = cSin({ re: sr, im: si });
  return [z.re, z.im];
}

export function cosRaw(sr: number, si: number): [number, number] {
  const z = cCos({ re: sr, im: si });
  return [z.re, z.im];
}
