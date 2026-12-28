import { describe, expect, it } from "vitest";
import {
  comparePerpendicularWithOriginal,
  evaluatePerpendicularSystem,
  harmonicNumber,
  REFERENCE_ZERO_ANGLE_RAD,
} from "../perpendicularFrames";

const deg = (rad: number) => (((rad * 180) / Math.PI) % 360 + 360) % 360;

describe("Perpendicular Reference Frames (Referenciais perpendiculares) — Mandatory Validations", () => {
  it("matches exact mandatory examples at x = 1, x = 4, and x = 9 (purple -45°/315°, yellow born perpendicular at 45°)", () => {
    // x = 1: Reference zero = -90° ↓, Layer 1 = 0° →
    const s1 = evaluatePerpendicularSystem(1);
    expect(s1.referenceZero.angleRad).toBeCloseTo(REFERENCE_ZERO_ANGLE_RAD, 12);
    expect([s1.referenceZero.vx, s1.referenceZero.vy]).toEqual([0, -1]);
    expect(s1.steps.length).toBe(1);
    expect(deg(s1.steps[0].absolutePrincipalRad)).toBeCloseTo(0, 10);
    expect([s1.steps[0].vx, s1.steps[0].vy]).toEqual([1, 0]);
    expect(s1.steps[0].dotWithPrev).toBe(0);
    expect(s1.steps[0].detWithPrev).toBe(1);
    // Layer 0 NEVER alters resultant tip or layer count
    expect(s1.re).toBe(1);
    expect(s1.im).toBe(0);

    // x = 4: Layer 1 = 270° ↓, Layer 2 = 0° →
    const s4 = evaluatePerpendicularSystem(4);
    expect(s4.steps.length).toBe(2);
    expect(deg(s4.steps[0].absolutePrincipalRad)).toBeCloseTo(270, 10);
    expect(deg(s4.steps[1].absolutePrincipalRad)).toBeCloseTo(0, 10);
    expect(s4.steps[1].dotWithPrev).toBe(0);
    expect(s4.steps[1].detWithPrev).toBe(1);

    // x = 9 (CRITICAL): Layer 1 = 0° →, Layer 2 = 315° (-45°) ↘, Layer 3 = 45° ↗ (perpendicular to Layer 2, NOT 0°!)
    const s9 = evaluatePerpendicularSystem(9);
    expect(s9.steps.length).toBe(3);
    expect(deg(s9.steps[0].absolutePrincipalRad)).toBeCloseTo(0, 10);
    expect(deg(s9.steps[1].absolutePrincipalRad)).toBeCloseTo(315, 10);
    expect(deg(s9.steps[2].absolutePrincipalRad)).toBeCloseTo(45, 10);
    expect(s9.steps[2].vx).toBeCloseTo(Math.SQRT1_2, 12);
    expect(s9.steps[2].vy).toBeCloseTo(Math.SQRT1_2, 12);
    expect(s9.steps[2].dotWithPrev).toBe(0);
    expect(s9.steps[2].detWithPrev).toBe(1);
  });

  it("validates orthogonality v_a · v_{a-1} = 0 and orientation det(v_{a-1}, v_a) = 1 at all births x = 4, 9, 16, 25, 36, 49, 64, 81, 100", () => {
    const squares = [4, 9, 16, 25, 36, 49, 64, 81, 100];
    const eps = 1e-4;

    for (const sq of squares) {
      const a = Math.round(Math.sqrt(sq));

      // Immediately before birth: layer a does not exist yet
      const before = evaluatePerpendicularSystem(sq - eps);
      expect(before.steps.length).toBe(a - 1);

      // Exact birth: layer a appears with φ_a = 0, perpendicular (+π/2) to v_{a-1}
      const exact = evaluatePerpendicularSystem(sq);
      expect(exact.steps.length).toBe(a);
      const newborn = exact.steps[a - 1];
      const prev = exact.steps[a - 2];

      expect(newborn.a).toBe(a);
      expect(newborn.ownPhaseRad).toBeCloseTo(0, 12);
      expect(newborn.absoluteAngleRad - prev.absoluteAngleRad).toBeCloseTo(Math.PI / 2, 12);

      // Explicit dot product & determinant checks
      const rawDot = newborn.vx * prev.vx + newborn.vy * prev.vy;
      const rawDet = prev.vx * newborn.vy - prev.vy * newborn.vx;
      expect(Math.abs(rawDot)).toBeLessThan(1e-11);
      expect(rawDet).toBeCloseTo(1, 11);
      expect(newborn.dotWithPrev).toBe(0);
      expect(newborn.detWithPrev).toBe(1);

      // Vector chain continuity P_a = P_{a-1} + v_a
      expect(newborn.from.x).toBeCloseTo(prev.to.x, 12);
      expect(newborn.from.y).toBeCloseTo(prev.to.y, 12);
      expect(newborn.to.x).toBeCloseTo(newborn.from.x + newborn.vx, 12);
      expect(newborn.to.y).toBeCloseTo(newborn.from.y + newborn.vy, 12);

      // Immediately after birth: layer a advances smoothly with own phase (π/(2a))*eps
      const after = evaluatePerpendicularSystem(sq + eps);
      expect(after.steps.length).toBe(a);
      const afterNew = after.steps[a - 1];
      expect(afterNew.ownPhaseRad).toBeCloseTo((Math.PI / (2 * a)) * eps, 10);
      expect(afterNew.relativeToPrevRad).toBeCloseTo(Math.PI / 2 + (Math.PI / (2 * a)) * eps, 10);
    }
  });

  it("verifies own velocity ω_a/ω_1 = 1/a and accumulated velocity Ω_a = (π/2) * H_a numerically", () => {
    const x = 42.37;
    const h = 1e-5;
    const sMid = evaluatePerpendicularSystem(x);
    const sMinus = evaluatePerpendicularSystem(x - h);
    const sPlus = evaluatePerpendicularSystem(x + h);

    expect(sMid.steps.length).toBe(6); // 6² = 36 <= 42.37 < 49

    for (let i = 0; i < sMid.steps.length; i++) {
      const a = i + 1;
      const st = sMid.steps[i];
      const expectedH = harmonicNumber(a);
      const expectedOmega = (Math.PI / 2) * expectedH;

      // Exact proportionality ω_a / ω_1 = 1/a
      expect(st.velocityRatio).toBeCloseTo(1 / a, 12);
      expect(st.ownVelocityRad).toBeCloseTo(Math.PI / (2 * a), 12);
      expect(st.harmonicH).toBeCloseTo(expectedH, 12);
      expect(st.accumulatedVelocityRad).toBeCloseTo(expectedOmega, 12);

      // Numerical derivative dΘ_a/dx matches Ω_a = (π/2) H_a
      const numDeriv = (sPlus.steps[i].absoluteAngleRad - sMinus.steps[i].absoluteAngleRad) / (2 * h);
      expect(numDeriv).toBeCloseTo(expectedOmega, 7);

      // Numerical derivative of own phase dφ_a/dx matches ω_a = π/(2a)
      const numOwnDeriv = (sPlus.steps[i].ownPhaseRad - sMinus.steps[i].ownPhaseRad) / (2 * h);
      expect(numOwnDeriv).toBeCloseTo(st.ownVelocityRad, 7);
    }
  });

  it("compares Perpendicular Reference Frames against Original Harmonic without assuming equivalence", () => {
    // At x = 6 (only layers 1 & 2): both models agree modulo 2π (Θ_2(4) = 2π ≡ 0°)
    const cmp6 = comparePerpendicularWithOriginal(6, true);
    expect(cmp6.tipDelta.length).toBeCloseTo(0, 10);

    // At x = 9 (layer 3 is born at +45° instead of 0°): models strictly diverge!
    const cmp9 = comparePerpendicularWithOriginal(9, true);
    expect(cmp9.layerDiffs[2].diffDeg).toBeCloseTo(45, 10);
    expect(cmp9.tipDelta.length).toBeGreaterThan(0.7);
    expect(cmp9.birthEventsInInterval.some((e) => e.a === 3 && e.atX === 9)).toBe(true);
  });
});
