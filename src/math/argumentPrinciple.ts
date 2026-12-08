/**
 * Argument Principle Numerical Contour Integrator
 *
 * Evaluates the Argument Principle along a closed counterclockwise contour γ:
 *   N − P = (1 / 2π) Δ_γ arg f(s)
 * Uses adaptive bisection whenever the principal argument jump exceeds π/5
 * to prevent branch-cut aliasing, and flags when γ passes close to a zero or pole.
 */

import type { Complex, FunctionId } from "../types/math";
import { evaluateFunctionFast } from "./functionRegistry";

export interface ArgumentPrincipleResult {
  deltaArgRadians: number;
  windingNumberRaw: number;
  windingNumberRounded: number;
  samplesEvaluated: number;
  minModulusOnContour: number;
  maxModulusOnContour: number;
  reliable: boolean;
  warnings: string[];
  contourPoints: Complex[];
  imagePoints: Complex[];
}

export function evaluateArgumentPrinciple(
  functionId: FunctionId,
  paramPoint: (t: number) => Complex,
  baseSamples = 180,
  maxDepth = 5
): ArgumentPrincipleResult {
  const warnings: string[] = [];
  const contourPoints: Complex[] = [];
  const imagePoints: Complex[] = [];

  let totalDeltaArg = 0;
  let minMod = Infinity;
  let maxMod = 0;
  let samplesEvaluated = 0;

  function evalAt(t: number): { s: Complex; w: Complex; mod: number; arg: number } {
    const s = paramPoint(t);
    const [wr, wi] = evaluateFunctionFast(functionId, s.re, s.im);
    const w = { re: wr, im: wi };
    const mod = Math.hypot(wr, wi);
    const arg = Math.atan2(wi, wr);
    samplesEvaluated++;
    if (Number.isFinite(mod)) {
      if (mod < minMod) minMod = mod;
      if (mod > maxMod) maxMod = mod;
    }
    return { s, w, mod, arg };
  }

  function integrateSegment(
    t0: number,
    p0: ReturnType<typeof evalAt>,
    t1: number,
    p1: ReturnType<typeof evalAt>,
    depth: number
  ) {
    let dArg = p1.arg - p0.arg;
    while (dArg > Math.PI) dArg -= 2 * Math.PI;
    while (dArg <= -Math.PI) dArg += 2 * Math.PI;

    if (
      depth < maxDepth &&
      (Math.abs(dArg) > Math.PI / 5 || !Number.isFinite(p0.mod) || !Number.isFinite(p1.mod))
    ) {
      const tm = 0.5 * (t0 + t1);
      const pm = evalAt(tm);
      integrateSegment(t0, p0, tm, pm, depth + 1);
      integrateSegment(tm, pm, t1, p1, depth + 1);
      return;
    }

    if (Number.isFinite(dArg)) {
      totalDeltaArg += dArg;
    }
    contourPoints.push(p1.s);
    imagePoints.push(p1.w);
  }

  let prev = evalAt(0);
  contourPoints.push(prev.s);
  imagePoints.push(prev.w);

  for (let i = 1; i <= baseSamples; i++) {
    const t0 = (i - 1) / baseSamples;
    const t1 = i / baseSamples;
    const next = evalAt(t1);
    integrateSegment(t0, prev, t1, next, 0);
    prev = next;
  }

  const windingRaw = totalDeltaArg / (2 * Math.PI);
  const windingRounded = Math.round(windingRaw);
  const integerDeviation = Math.abs(windingRaw - windingRounded);

  if (minMod < 1e-4) {
    warnings.push("Contour passes very close to a zero (min |f| < 10⁻⁴); argument jump may be unreliable.");
  }
  if (!Number.isFinite(maxMod) || maxMod > 1e6) {
    warnings.push("Contour passes very close to a pole (max |f| > 10⁶).");
  }
  if (integerDeviation > 0.05) {
    warnings.push(
      `Non-integer winding estimate (${windingRaw.toFixed(4)}); increase sampling or move contour away from singularities.`
    );
  }

  return {
    deltaArgRadians: totalDeltaArg,
    windingNumberRaw: windingRaw,
    windingNumberRounded: windingRounded,
    samplesEvaluated,
    minModulusOnContour: minMod,
    maxModulusOnContour: maxMod,
    reliable: warnings.length === 0,
    warnings,
    contourPoints,
    imagePoints,
  };
}
