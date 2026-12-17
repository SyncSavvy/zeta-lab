import { it, expect } from "vitest";
import {
  compose,
  phase,
  dynamics,
  distance,
  windowPower,
} from "../primeDynamics";
import { evaluateZetaAnalytic } from "../arithmeticPhase";

it("composes prime angles, including multiplicities", () => {
  for (let n = 1; n <= 120; n++)
    expect(compose(n, 14.13)).toBeCloseTo(phase(n, 14.13), 10);
});
it("recovers harmonic energy and the cross term", () => {
  const a = dynamics(0.5, 7, 2);
  expect(a.energy).toBeCloseTo(1.5, 13);
  expect(a.interference).toBeCloseTo(
    Math.SQRT2 * Math.cos(7 * Math.log(2)),
    12,
  );
  expect(a.coherence).toBeLessThanOrEqual(1);
});
it("has a positive barycenter approaching zeta on and off the critical line", () => {
  for (const re of [0.25, 0.5, 0.75, 1, 1.5])
    for (const im of [-14.134725141734695, 7, 23]) {
      const z = evaluateZetaAnalytic({ re, im }).zeta!;
      const d = dynamics(re, im, 1024);
      expect(Math.min(...d.weights)).toBeGreaterThanOrEqual(0);
      expect(d.weights.reduce((a, b) => a + b)).toBeCloseTo(1, 14);
      expect(distance(d.center, z)).toBeLessThan(6 * 1024 ** (-1 - re));
      expect(distance(d.center, z)).toBeLessThan(distance(d.path[1024], z));
    }
});
it("matches the two-term integral and long-time mean", () => {
  const x = 5 * Math.log(2);
  expect(windowPower(0.5, 2, 5)).toBeCloseTo(
    1.5 + (Math.SQRT2 * Math.sin(x)) / x,
    12,
  );
  expect(windowPower(0.5, 40, 1e9)).toBeCloseTo(dynamics(0.5, 7, 40).energy, 5);
});
it("distinguishes direct EM from reflection at high t", () => {
  const a = evaluateZetaAnalytic({ re: 0.5, im: 1000 });
  expect(a.evaluationMethod).toBe("euler-maclaurin");
  expect(a.remainderBoundCertified).toBe(false);
  expect(a.emN).toBe(692);
  // Independent mpmath reference for zeta(0.5 + 1000i).
  expect(a.zeta?.re).toBeCloseTo(0.356334367194396, 9);
  expect(a.zeta?.im).toBeCloseTo(0.931997831232994, 9);
  expect(evaluateZetaAnalytic({ re: -0.5, im: 400 }).evaluationMethod).toBe(
    "functional-equation",
  );
});
