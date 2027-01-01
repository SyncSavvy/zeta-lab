import { describe, expect, it } from "vitest";
import {
  computeEnergyCurve,
  evaluateNormalizedRadiusEnergy,
  evaluateWeightedPendulum,
  formatPairDistanceRadical,
  isRealZetaDomainPoint,
  isValidZetaSigma,
  normalizedRadiusLength,
  normalizedRadiusQ,
  pairDistanceRadicalLength,
} from "../normalizedRadiusZeta";
import { evaluatePerpendicularOrbitals } from "../continuousOrbitalModes";
import { evaluatePerpendicularSystem } from "../perpendicularFrames";

describe("Normalized-Radius Pendulums & ζ(σ) Convergence (Issue #19 / PRL Issue #79)", () => {
  it("matches exact acceptance values for σ = 2 at x = 100 and x = 10000", () => {
    const r100 = evaluateNormalizedRadiusEnergy(100, 2);
    expect(r100.valid).toBe(true);
    expect(r100.layerCount).toBe(10);
    expect(r100.energyE).toBeCloseTo(1.58826773116654, 12);
    expect(r100.zetaRef).toBeCloseTo(1.64493406684823, 12);
    expect(r100.zetaRef).toBeCloseTo((Math.PI * Math.PI) / 6, 12);

    // Exact excess identity for σ = 2: m(m+1)(2m+1)/(6 x^2) = 385 / 10000 = 0.0385
    expect(r100.exactSigma2Excess).toBeCloseTo(0.0385, 13);
    expect(r100.geometricExcess).toBeCloseTo(r100.exactSigma2Excess!, 12);
    // Error decomposition: E_σ - ζ(σ) = excess - missingTail
    expect(r100.signedDiff).toBeCloseTo(r100.geometricExcess - r100.missingTail, 12);
    // For σ = 2, L_{a,2} recovers the normalized radius q_a itself
    for (const layer of r100.layers) {
      expect(layer.length).toBeCloseTo(layer.q, 14);
    }

    const r10000 = evaluateNormalizedRadiusEnergy(10000, 2);
    expect(r10000.valid).toBe(true);
    expect(r10000.layerCount).toBe(100);
    expect(r10000.energyE).toBeCloseTo(1.63836740018489, 12);
    expect(r10000.absError).toBeLessThan(r100.absError);
  });

  it("at x = 9, σ = 2: checks before/after birth, newborn length √2/3, own phase 0°, and absolute 45°", () => {
    const before = evaluateWeightedPendulum(8.999999, 2, "perpendicular", true);
    const atBirth = evaluateWeightedPendulum(9, 2, "perpendicular", true);
    const after = evaluateWeightedPendulum(9.0001, 2, "perpendicular", true);

    expect(before.steps.length).toBe(2);
    expect(atBirth.steps.length).toBe(3);
    expect(after.steps.length).toBe(3);

    // Newborn arrow a = 3 at x = 9 has length sqrt(2)/3
    const step3 = atBirth.steps[2];
    expect(step3.a).toBe(3);
    expect(step3.q).toBeCloseTo(Math.SQRT2 / 3, 13);
    expect(step3.mathLength).toBeCloseTo(Math.SQRT2 / 3, 13);
    expect(normalizedRadiusQ(3, 9)).toBeCloseTo(Math.SQRT2 / 3, 13);
    expect(normalizedRadiusLength(3, 9, 2)).toBeCloseTo(Math.SQRT2 / 3, 13);

    // Absolute orientation is 45° in perpendicular model, own phase is 0°
    const ownOrbitals = evaluatePerpendicularOrbitals(9, "own");
    expect(ownOrbitals[2].orbital.displayDeg).toBeCloseTo(0, 8);
    expect((step3.perpStep!.absolutePrincipalRad * 180) / Math.PI).toBeCloseTo(45, 8);

    // Exact upward energy jump at x = 9 is (sqrt(2)/3)^2 = 2/9
    const jump = atBirth.energy.energyE - before.energy.energyE;
    expect(jump).toBeCloseTo(2 / 9, 5);
    // Strictly decreases immediately after birth
    expect(after.energy.energyE).toBeLessThan(atBirth.energy.energyE);
  });

  it("validates σ = 1.5, 2, 3, 4, 5, 6 (including ζ(4) = π⁴/90) and rejects σ ≤ 1 or non-finite", () => {
    for (const sigma of [1.5, 2, 3, 4, 5, 6]) {
      expect(isValidZetaSigma(sigma)).toBe(true);
      const e100 = evaluateNormalizedRadiusEnergy(100, sigma);
      const e10000 = evaluateNormalizedRadiusEnergy(10000, sigma);
      expect(e100.valid).toBe(true);
      expect(e10000.valid).toBe(true);
      expect(e10000.absError).toBeLessThan(e100.absError);
      expect(e100.signedDiff).toBeCloseTo(e100.geometricExcess - e100.missingTail, 10);
    }

    // Exact ζ(4) = π⁴/90
    const s4 = evaluateNormalizedRadiusEnergy(100, 4);
    expect(s4.zetaRef).toBeCloseTo(Math.pow(Math.PI, 4) / 90, 12);

    // Reject σ <= 1 and non-finite
    for (const bad of [1, 0.999999, 0, -2, NaN, Infinity, -Infinity]) {
      expect(isValidZetaSigma(bad)).toBe(false);
      expect(evaluateNormalizedRadiusEnergy(100, bad).valid).toBe(false);
    }

    // Real-axis domain check rejects complex points (Im != 0) and σ <= 1
    expect(isRealZetaDomainPoint(4, 0)).toBe(true);
    expect(isRealZetaDomainPoint(1.5, 0)).toBe(true);
    expect(isRealZetaDomainPoint(4, 0.1)).toBe(false);
    expect(isRealZetaDomainPoint(0.5, 14.1347)).toBe(false);
    expect(isRealZetaDomainPoint(1, 0)).toBe(false);

    // Precision warning near pole and large σ
    expect(evaluateNormalizedRadiusEnergy(100, 1.01).hasPrecisionWarning).toBe(true);
    expect(evaluateNormalizedRadiusEnergy(100, 120).hasPrecisionWarning).toBe(true);
  });

  it("keeps E_σ(x) invariant under angle/model changes while separating tip squared distance |P_σ|²", () => {
    const pPerp = evaluateWeightedPendulum(21, 2.5, "perpendicular", true);
    const pHarmMov = evaluateWeightedPendulum(21, 2.5, "harmonic", true);
    const pHarmFix = evaluateWeightedPendulum(21, 2.5, "harmonic", false);
    const pSync = evaluateWeightedPendulum(21, 2.5, "synced", true);

    expect(pPerp.energy.energyE).toBeCloseTo(pHarmMov.energy.energyE, 14);
    expect(pPerp.energy.energyE).toBeCloseTo(pHarmFix.energy.energyE, 14);
    expect(pPerp.energy.energyE).toBeCloseTo(pSync.energy.energyE, 14);

    // Interference term separates |P_σ(x)|² from E_σ(x)
    expect(pPerp.tipDistanceSq - pPerp.energy.energyE).toBeCloseTo(pPerp.interferenceTerm, 13);
    expect(pPerp.tipDistanceSq).not.toBeCloseTo(pHarmFix.tipDistanceSq, 2);
  });

  it("computes E_σ(x) curve with exact birth jumps (√2/k)^σ and captures non-monotonic crossings", () => {
    const curve4 = computeEnergyCurve(1, 30, 4);
    expect(curve4.segments.length).toBe(5); // [1,4], [4,9], [9,16], [16,25], [25,30]
    expect(curve4.jumps.map((j) => j.k)).toEqual([2, 3, 4, 5]);
    for (const jp of curve4.jumps) {
      expect(jp.jumpSize).toBeCloseTo(Math.pow(Math.SQRT2 / jp.k, 4), 12);
      expect(jp.afterE - jp.beforeE).toBeCloseTo(jp.jumpSize, 12);
    }
    // Strictly decreases within each segment between births
    for (const seg of curve4.segments) {
      expect(seg[seg.length - 1].energyE).toBeLessThan(seg[0].energyE);
    }

    // For σ = 2 on [1, 30], E_2(1) = 2 > ζ(2) ≈ 1.6449 and E_2(3) = 10/9 ≈ 1.111 < ζ(2) -> crosses!
    const curve2 = computeEnergyCurve(1, 30, 2);
    expect(curve2.crossesZeta).toBe(true);
  });
});

describe("Pair-Distance Radical Length Mode: L_a(x) = √2 · |x/a − a|", () => {
  it("matches exact lengths and radical labels at x = 4 and x = 10", () => {
    // x = 4: a=1 -> 3√2, a=2 -> 0
    expect(pairDistanceRadicalLength(1, 4)).toBeCloseTo(3 * Math.SQRT2, 13);
    expect(pairDistanceRadicalLength(2, 4)).toBeCloseTo(0, 14);
    expect(formatPairDistanceRadical(1, 4, false)).toBe("3√2");
    expect(formatPairDistanceRadical(2, 4, false)).toBe("0");

    // x = 10: a=1 -> 9√2, a=2 -> 3√2, a=3 -> √2/3
    expect(pairDistanceRadicalLength(1, 10)).toBeCloseTo(9 * Math.SQRT2, 13);
    expect(pairDistanceRadicalLength(2, 10)).toBeCloseTo(3 * Math.SQRT2, 13);
    expect(pairDistanceRadicalLength(3, 10)).toBeCloseTo(Math.SQRT2 / 3, 13);
    expect(formatPairDistanceRadical(1, 10, false)).toBe("9√2");
    expect(formatPairDistanceRadical(2, 10, false)).toBe("3√2");
    expect(formatPairDistanceRadical(3, 10, false)).toBe("√2/3");

    // Proportions 27 : 9 : 1
    expect(pairDistanceRadicalLength(1, 10) / pairDistanceRadicalLength(3, 10)).toBeCloseTo(27, 12);
    expect(pairDistanceRadicalLength(2, 10) / pairDistanceRadicalLength(3, 10)).toBeCloseTo(9, 12);
  });

  it("births every new layer at exact length 0 and grows smoothly as x increases", () => {
    for (const a of [1, 2, 3, 4, 5]) {
      const birthX = a * a;
      expect(pairDistanceRadicalLength(a, birthX)).toBeCloseTo(0, 14);
      expect(formatPairDistanceRadical(a, birthX, false)).toBe("0");

      const after = pairDistanceRadicalLength(a, birthX + 0.05);
      expect(after).toBeCloseTo((Math.SQRT2 * 0.05) / a, 13);
      expect(after).toBeGreaterThan(0);

      const later = pairDistanceRadicalLength(a, birthX + 0.5);
      expect(later).toBeGreaterThan(after);
    }
  });

  it("preserves exact perpendicular orientations while weighting vectors by L_a(x)", () => {
    for (const x of [1, 4, 9, 10, 12.35]) {
      const perpUnit = evaluatePerpendicularSystem(x);
      const weighted = evaluateWeightedPendulum(x, 2, "perpendicular", true, "pair_distance_radical");
      expect(weighted.lengthMode).toBe("pair_distance_radical");
      expect(weighted.steps.length).toBe(perpUnit.steps.length);

      let sumL = 0;
      let accX = 0;
      let accY = 0;
      for (let i = 0; i < weighted.steps.length; i++) {
        const s = weighted.steps[i];
        const u = perpUnit.steps[i];
        expect(s.a).toBe(u.a);
        expect(s.angleRad).toBeCloseTo(u.absoluteAngleRad, 14);
        const expectedL = Math.SQRT2 * Math.abs(x / s.a - s.a);
        expect(s.mathLength).toBeCloseTo(expectedL, 13);
        expect(s.vx).toBeCloseTo(expectedL * Math.cos(u.absoluteAngleRad), 13);
        expect(s.vy).toBeCloseTo(expectedL * Math.sin(u.absoluteAngleRad), 13);
        accX += s.vx;
        accY += s.vy;
        sumL += expectedL;
      }
      expect(weighted.re).toBeCloseTo(accX, 12);
      expect(weighted.im).toBeCloseTo(accY, 12);
      expect(weighted.totalLengthSum).toBeCloseTo(sumL, 12);
    }
  });
});
