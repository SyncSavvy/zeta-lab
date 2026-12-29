/**
 * Continuous Dynamics — Orbital Angle Modes & Oscillator Readouts
 *
 * Strictly preserves the existing perpendicular reference frames core
 * (`perpendicularFrames.ts`) without altering any of its equations.
 *
 * Provides three independent angle representations for the left orbital view
 * and individual oscillator cards:
 *   - "own" (DEFAULT):   φ_a(x) = (π / (2a)) · (x − a²)   [starts at 0° at birth x = a²]
 *   - "absolute":        Θ_a(x) = Θ_{a-1}(x) + π/2 + φ_a(x)
 *   - "relative":        α_a(x) = π/2 + φ_a(x)            [relative to predecessor]
 */

import {
  evaluatePerpendicularSystem,
  type PerpendicularLayerStep,
} from "./perpendicularFrames";

export type OrbitalAngleMode = "own" | "absolute" | "relative";

const TWO_PI = 2 * Math.PI;
const HALF_PI = Math.PI / 2;

export function normalizePrincipalRad(rad: number): number {
  const m = ((rad % TWO_PI) + TWO_PI) % TWO_PI;
  return Math.abs(m) < 1e-10 || Math.abs(m - TWO_PI) < 1e-10 ? 0 : m;
}

export function radToPrincipalDeg(rad: number): number {
  const d = (normalizePrincipalRad(rad) * 180) / Math.PI;
  return Math.abs(d) < 1e-8 || Math.abs(d - 360) < 1e-8 ? 0 : d;
}

export function formatUnitComplex(rad: number, en: boolean): string {
  const re = Math.cos(rad);
  const im = Math.sin(rad);
  const eps = 1e-4;
  const r = Math.abs(re) < eps ? 0 : re;
  const i = Math.abs(im) < eps ? 0 : im;

  const f = (v: number) => {
    const s = String(+Math.abs(v).toFixed(2));
    return en ? s : s.replace(".", ",");
  };

  if (Math.abs(r - 1) < eps && i === 0) return "1";
  if (Math.abs(r + 1) < eps && i === 0) return "−1";
  if (r === 0 && Math.abs(i - 1) < eps) return "i";
  if (r === 0 && Math.abs(i + 1) < eps) return "−i";
  if (i === 0) return r < 0 ? `−${f(r)}` : f(r);
  if (r === 0) return i < 0 ? `−${f(i)}i` : `${f(i)}i`;
  const reStr = r < 0 ? `−${f(r)}` : f(r);
  const sign = i < 0 ? "−" : "+";
  return `${reStr}${sign}${f(i)}i`;
}

export interface OrbitalDisplayValues {
  /** Principal angle in [0, 2π) currently shown on the orbital dial & card pointer */
  displayAngleRad: number;
  /** Principal degrees in [0, 360) */
  displayDeg: number;
  /** Unwrapped own phase φ_a(x) */
  ownRawRad: number;
  /** Principal own phase in [0, 2π) */
  ownPrincipalRad: number;
  /** Principal own degrees in [0, 360) */
  ownDeg: number;
  /** Unwrapped absolute orientation Θ_a(x) */
  absoluteRawRad: number;
  /** Principal absolute orientation in [0, 2π) */
  absolutePrincipalRad: number;
  /** Principal absolute degrees in [0, 360) */
  absoluteDeg: number;
  /** Principal relative-to-previous angle α_a(x) in [0, 2π) */
  relativePrincipalRad: number;
  /** Principal relative degrees in [0, 360) */
  relativeDeg: number;
  /** Sweep arc length (radians, >= 0, capped at 0.82π) for the trail in the active frame */
  trailDeltaRad: number;
  /** Number of turns in the active frame */
  turns: number;
  /** Own period T = 4a */
  ownPeriod: number;
  /** Birth instant b_a = a² */
  birthX: number;
}

/**
 * Resolves display angle, trail arc sweep, and turn count for a Perpendicular
 * Reference Frames step under any of the 3 orbital angle modes.
 */
export function resolvePerpendicularOrbital(
  step: PerpendicularLayerStep,
  x: number,
  mode: OrbitalAngleMode
): OrbitalDisplayValues {
  const dx = Math.max(0, x - step.birthN);
  const ownRaw = step.ownPhaseRad;
  const ownPrincipal = normalizePrincipalRad(ownRaw);
  const absRaw = step.absoluteAngleRad;
  const absPrincipal = normalizePrincipalRad(absRaw);
  // Relative to predecessor: α_a(x) = π/2 + φ_a(x)
  const relRaw = HALF_PI + ownRaw;
  const relPrincipal = normalizePrincipalRad(relRaw);

  let displayAngleRad = ownPrincipal;
  let trailDeltaRad = Math.min(Math.PI * 0.82, step.ownVelocityRad * dx);
  let turns = ownRaw / TWO_PI;

  if (mode === "absolute") {
    displayAngleRad = absPrincipal;
    // Absolute angular velocity Ω_a = (π/2) H_a
    trailDeltaRad = Math.min(Math.PI * 0.82, step.accumulatedVelocityRad * dx);
    turns = Math.abs(absRaw) / TWO_PI;
  } else if (mode === "relative") {
    displayAngleRad = relPrincipal;
    // Relative angle sweeps at own velocity ω_a = π/(2a) starting from π/2 at birth
    trailDeltaRad = Math.min(Math.PI * 0.82, step.ownVelocityRad * dx);
    turns = ownRaw / TWO_PI;
  }

  return {
    displayAngleRad,
    displayDeg: radToPrincipalDeg(displayAngleRad),
    ownRawRad: ownRaw,
    ownPrincipalRad: ownPrincipal,
    ownDeg: radToPrincipalDeg(ownPrincipal),
    absoluteRawRad: absRaw,
    absolutePrincipalRad: absPrincipal,
    absoluteDeg: radToPrincipalDeg(absPrincipal),
    relativePrincipalRad: relPrincipal,
    relativeDeg: radToPrincipalDeg(relPrincipal),
    trailDeltaRad,
    turns,
    ownPeriod: 4 * step.a,
    birthX: step.birthN,
  };
}

/**
 * Convenience batch evaluator for Perpendicular Reference Frames orbital readouts
 * (ideal for both UI rendering and deterministic unit testing).
 */
export function evaluatePerpendicularOrbitals(
  x: number,
  mode: OrbitalAngleMode
): { a: number; step: PerpendicularLayerStep; orbital: OrbitalDisplayValues }[] {
  const sys = evaluatePerpendicularSystem(x);
  return sys.steps.map((step) => ({
    a: step.a,
    step,
    orbital: resolvePerpendicularOrbital(step, x, mode),
  }));
}

/**
 * Resolves orbital display angles for non-perpendicular continuous models
 * (Harmonic original & Synced to integers) consistently with the 3-mode selector.
 */
export function resolveStandardOrbital(params: {
  a: number;
  x: number;
  ownRawRad: number;
  accumulatedRawRad: number;
  prevOwnRawRad: number | null;
  aligned: boolean;
  mode: OrbitalAngleMode;
}): OrbitalDisplayValues {
  const { a, x, ownRawRad, accumulatedRawRad, prevOwnRawRad, aligned, mode } = params;
  const birthX = a * a;
  const dx = Math.max(0, x - birthX);
  const whole = Math.floor(x);

  const ownPrincipal = normalizePrincipalRad(ownRawRad);
  const absPrincipal = normalizePrincipalRad(accumulatedRawRad);
  const relRaw = prevOwnRawRad !== null ? ownRawRad - prevOwnRawRad : ownRawRad;
  const relPrincipal = normalizePrincipalRad(relRaw);

  const baseTrail = Math.min(
    Math.PI * 0.82,
    aligned
      ? (Math.floor((x - birthX) / a) + ((whole + 1) % a === 0 ? x - whole : 0)) * HALF_PI
      : (dx * HALF_PI) / a
  );

  let displayAngleRad = ownPrincipal;
  let trailDeltaRad = baseTrail;
  let turns = ownRawRad / TWO_PI;

  if (mode === "absolute") {
    displayAngleRad = absPrincipal;
    trailDeltaRad = Math.min(Math.PI * 0.82, Math.max(0, accumulatedRawRad));
    turns = Math.abs(accumulatedRawRad) / TWO_PI;
  } else if (mode === "relative") {
    displayAngleRad = relPrincipal;
    trailDeltaRad = baseTrail;
    turns = ownRawRad / TWO_PI;
  }

  return {
    displayAngleRad,
    displayDeg: radToPrincipalDeg(displayAngleRad),
    ownRawRad,
    ownPrincipalRad: ownPrincipal,
    ownDeg: radToPrincipalDeg(ownPrincipal),
    absoluteRawRad: accumulatedRawRad,
    absolutePrincipalRad: absPrincipal,
    absoluteDeg: radToPrincipalDeg(absPrincipal),
    relativePrincipalRad: relPrincipal,
    relativeDeg: radToPrincipalDeg(relPrincipal),
    trailDeltaRad,
    turns,
    ownPeriod: 4 * a,
    birthX,
  };
}
