import type { Complex } from "../types/math";

export const C_ZERO: Complex = { re: 0, im: 0 };
export const C_ONE: Complex = { re: 1, im: 0 };
export const C_I: Complex = { re: 0, im: 1 };

export function c(re: number, im = 0): Complex {
  return { re, im };
}

export function cAdd(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

export function cSub(a: Complex, b: Complex): Complex {
  return { re: a.re - b.re, im: a.im - b.im };
}

export function cScale(a: Complex, k: number): Complex {
  return { re: a.re * k, im: a.im * k };
}

export function cMul(a: Complex, b: Complex): Complex {
  return {
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  };
}

/**
 * Overflow-resistant complex division using Smith's algorithm.
 */
export function cDiv(a: Complex, b: Complex): Complex {
  if (b.re === 0 && b.im === 0) {
    return { re: NaN, im: NaN };
  }
  if (Math.abs(b.re) >= Math.abs(b.im)) {
    const r = b.im / b.re;
    const denom = b.re + b.im * r;
    return {
      re: (a.re + a.im * r) / denom,
      im: (a.im - a.re * r) / denom,
    };
  } else {
    const r = b.re / b.im;
    const denom = b.im + b.re * r;
    return {
      re: (a.re * r + a.im) / denom,
      im: (a.im * r - a.re) / denom,
    };
  }
}

export function cConj(a: Complex): Complex {
  return { re: a.re, im: -a.im };
}

export function cAbs(a: Complex): number {
  return Math.hypot(a.re, a.im);
}

/**
 * Principal argument in (-π, π]. Returns null for zero or non-finite values,
 * since arg(0) is mathematically undefined.
 */
export function cArgSafe(a: Complex): number | null {
  if (!Number.isFinite(a.re) || !Number.isFinite(a.im)) return null;
  if (a.re === 0 && a.im === 0) return null;
  return Math.atan2(a.im, a.re);
}

export function cExp(z: Complex): Complex {
  if (z.re > 709) {
    return { re: Infinity, im: Infinity };
  }
  const er = Math.exp(z.re);
  return {
    re: er * Math.cos(z.im),
    im: er * Math.sin(z.im),
  };
}

export function cLog(z: Complex): Complex {
  const r = Math.hypot(z.re, z.im);
  if (r === 0) return { re: -Infinity, im: NaN };
  return {
    re: Math.log(r),
    im: Math.atan2(z.im, z.re),
  };
}

export function cPowRealBase(base: number, exp: Complex): Complex {
  const lnB = Math.log(base);
  const mag = Math.exp(exp.re * lnB);
  const ang = exp.im * lnB;
  return { re: mag * Math.cos(ang), im: mag * Math.sin(ang) };
}

export function cPow(base: Complex, exp: Complex): Complex {
  if (base.re === 0 && base.im === 0) {
    if (exp.re > 0) return C_ZERO;
    return { re: NaN, im: NaN };
  }
  return cExp(cMul(exp, cLog(base)));
}

export function cSin(z: Complex): Complex {
  if (Math.abs(z.im) > 709) return { re: Infinity, im: Infinity };
  return {
    re: Math.sin(z.re) * Math.cosh(z.im),
    im: Math.cos(z.re) * Math.sinh(z.im),
  };
}

export function cCos(z: Complex): Complex {
  if (Math.abs(z.im) > 709) return { re: Infinity, im: Infinity };
  return {
    re: Math.cos(z.re) * Math.cosh(z.im),
    im: -Math.sin(z.re) * Math.sinh(z.im),
  };
}

export function cSqrt(z: Complex): Complex {
  const r = Math.hypot(z.re, z.im);
  const u = Math.sqrt(0.5 * (r + z.re));
  const v = Math.sqrt(0.5 * (r - z.re));
  return { re: u, im: z.im < 0 ? -v : v };
}

export function formatComplex(z: Complex, digits = 5): string {
  if (!Number.isFinite(z.re) || !Number.isFinite(z.im)) return "∞";
  const sign = z.im >= 0 ? "+" : "−";
  const absRe = Math.abs(z.re) < Math.pow(10, -(digits + 2)) ? 0 : z.re;
  const absIm = Math.abs(z.im) < Math.pow(10, -(digits + 2)) ? 0 : Math.abs(z.im);
  return `${absRe.toFixed(digits)} ${sign} ${absIm.toFixed(digits)}i`;
}

export function formatNumberCompact(x: number, digits = 6): string {
  if (!Number.isFinite(x)) return Number.isNaN(x) ? "NaN" : x > 0 ? "+∞" : "−∞";
  const ax = Math.abs(x);
  if (ax === 0) return "0";
  if (ax < 1e-4 || ax >= 1e6) return x.toExponential(Math.min(4, digits));
  return x.toFixed(digits);
}

export function formatPolar(z: Complex, digits = 4): string {
  const r = cAbs(z);
  const arg = cArgSafe(z);
  if (!Number.isFinite(r)) return "∞";
  if (arg === null) return "0 (arg indefinido)";
  return `${formatNumberCompact(r, digits)} ∠ ${((arg * 180) / Math.PI).toFixed(2)}°`;
}

export function formatExponential(z: Complex, digits = 4): string {
  const r = cAbs(z);
  const arg = cArgSafe(z);
  if (!Number.isFinite(r)) return "∞";
  if (arg === null) return "0";
  return `${formatNumberCompact(r, digits)} · e^(${arg.toFixed(digits)}i)`;
}
