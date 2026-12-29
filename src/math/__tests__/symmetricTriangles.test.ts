import { describe, expect, it } from "vitest";
import {
  analyzeSymmetricTriangles,
  compareSymmetricTriangles,
} from "../symmetricTriangles";
import { evaluateWeightedPendulum } from "../normalizedRadiusZeta";

const REQUIRED_NUMBERS = [
  1, 2, 3, 4, 7, 9, 12, 16, 24, 36, 41, 48, 60, 120, 239, 360, 420,
] as const;

describe("Symmetric Triangles of Complementary Divisors (Triângulos Simétricos)", () => {
  it("validates count floor(τ(n)/2), nesting, and all 7 identities across all 17 required numbers", () => {
    for (const n of REQUIRED_NUMBERS) {
      const res = analyzeSymmetricTriangles(n);
      expect(res.nonDegenerateCount).toBe(Math.floor(res.tau / 2));
      expect(res.strictlyNested).toBe(true);
      expect(res.geometricUnionArea).toBeCloseTo(res.triangles[0].area, 12);

      // Verify all 7 identities & no NaN/Infinity on every triangle
      for (const tri of res.triangles) {
        expect(tri.identities.h2MinusR2Eq2n).toBeLessThan(1e-8);
        expect(tri.identities.h2PlusR2EqRSq).toBeLessThan(1e-8);
        expect(tri.identities.areaEqHR).toBeLessThan(1e-8);
        expect(tri.identities.rSqEq2nPlusK2).toBeLessThan(1e-8);
        expect(tri.identities.hEqSqrt2nCosh).toBeLessThan(1e-8);
        expect(tri.identities.rEqSqrt2nSinh).toBeLessThan(1e-8);
        expect(tri.identities.areaEqNSinhU).toBeLessThan(1e-8);

        expect(Number.isFinite(tri.sideR)).toBe(true);
        expect(Number.isFinite(tri.openingAngleRad)).toBe(true);
        expect(Number.isFinite(tri.hyperbolicU)).toBe(true);

        if (tri.isDegenerate) {
          expect(tri.baseD).toBe(0);
          expect(tri.area).toBe(0);
          expect(tri.openingAngleRad).toBe(0);
          expect(tri.inradius).toBeNull();
          expect(tri.circumradius).toBeNull();
        } else {
          expect(tri.inradius).not.toBeNull();
          expect(tri.circumradius).not.toBeNull();
          expect(Number.isFinite(tri.inradius!)).toBe(true);
          expect(Number.isFinite(tri.circumradius!)).toBe(true);
        }
      }
    }
  });

  it("matches exact acceptance values for n = 48 (5 triangles, areas 1151.5, 286, 123.5, 64, 14, sum 1639)", () => {
    const r48 = analyzeSymmetricTriangles(48);
    expect(r48.nonDegenerateCount).toBe(5);
    expect(r48.hasDegenerate).toBe(false);
    expect(r48.triangles.map((t) => t.area)).toEqual([1151.5, 286, 123.5, 64, 14]);
    expect(r48.totalIndividualAreaSum).toBe(1639);
    expect(r48.geometricUnionArea).toBe(1151.5);
    expect(r48.areaRows[4].cumulativeArea).toBe(1639);

    // Pythagorean pair (6, 8) -> R = 10
    const p68 = r48.triangles.find((t) => t.a === 6 && t.b === 8);
    expect(p68).toBeDefined();
    expect(p68!.isPythagorean).toBe(true);
    expect(p68!.pythagoreanHypotenuse).toBe(10);
    expect(p68!.sideRExact.text).toBe("10");
  });

  it("classifies negative Pell cases (n = 7, 41, 239) and distinguishes general a² + b² = 2m²", () => {
    // n = 7: R = 5√2, r = 3√2, h = 4√2, A = 24, 3²+4²=5², 4²-3²=7
    const r7 = analyzeSymmetricTriangles(7);
    const t7 = r7.triangles[0];
    expect(t7.isNegativePell).toBe(true);
    expect(t7.isRoot2MultipleSides).toBe(true);
    expect(t7.sideRExact.text).toBe("5√2");
    expect(t7.semibaseExact.text).toBe("3√2");
    expect(t7.heightExact.text).toBe("4√2");
    expect(t7.area).toBe(24);
    expect(t7.rightHalfDecomposition).toEqual({ p: 3, q: 4, m: 5, verified: true });

    // n = 41: R = 29√2
    const t41 = analyzeSymmetricTriangles(41).triangles[0];
    expect(t41.isNegativePell).toBe(true);
    expect(t41.sideRExact.text).toBe("29√2");

    // n = 239: R = 169√2
    const t239 = analyzeSymmetricTriangles(239).triangles[0];
    expect(t239.isNegativePell).toBe(true);
    expect(t239.sideRExact.text).toBe("169√2");

    // General a² + b² = 2m² with a > 1 (e.g. n = 28, pair (2, 14): 2² + 14² = 200 = 2·10²) is NOT negative Pell (a = 1)
    const r28 = analyzeSymmetricTriangles(28);
    const t2_14 = r28.triangles.find((t) => t.a === 2 && t.b === 14);
    expect(t2_14).toBeDefined();
    expect(t2_14!.isRoot2MultipleSides).toBe(true);
    expect(t2_14!.root2SideFactor).toBe(10);
    expect(t2_14!.isNegativePell).toBe(false);
  });

  it("handles perfect squares cleanly with degenerate collapse on y = x", () => {
    for (const sq of [1, 4, 9, 16, 36]) {
      const res = analyzeSymmetricTriangles(sq);
      expect(res.hasDegenerate).toBe(true);
      const deg = res.triangles[res.triangles.length - 1];
      expect(deg.isDegenerate).toBe(true);
      expect(deg.a).toBe(Math.sqrt(sq));
      expect(deg.b).toBe(Math.sqrt(sq));
      expect(deg.area).toBe(0);
      expect(deg.baseD).toBe(0);
      expect(deg.openingAngleRad).toBe(0);
    }
  });

  it("detects comparative match 60 = 5×12 ↔ 120 = 8×15 sharing k = 7, base 7√2, and arc 7π/2", () => {
    const cmp = compareSymmetricTriangles(60, 120);
    const match = cmp.matches.find(
      (m) => m.t1.a === 5 && m.t1.b === 12 && m.t2.a === 8 && m.t2.b === 15
    );
    expect(match).toBeDefined();
    expect(match!.invariants).toContain("same_base_k");
    expect(match!.t1.k).toBe(7);
    expect(match!.t2.k).toBe(7);
    expect(match!.t1.baseExact.text).toBe("7√2");
    expect(match!.t1.arcExact.text).toBe("7π/2");
    expect(match!.t1.area).not.toBe(match!.t2.area);
    expect(match!.t1.sideR).not.toBe(match!.t2.sideR);
  });

  it("transports geometric lengths cleanly to Continuous Dynamics pendulums preserving angles", () => {
    const baseRun = evaluateWeightedPendulum(48, 2, "perpendicular", true, "base");
    const heightRun = evaluateWeightedPendulum(48, 2, "perpendicular", true, "height");
    const areaRun = evaluateWeightedPendulum(48, 2, "perpendicular", true, "normalized_area");

    expect(baseRun.steps.length).toBe(6); // floor(sqrt(48)) = 6
    // Orientations identical across all geometric length modes
    baseRun.steps.forEach((st, i) => {
      expect(st.angleRad).toBeCloseTo(heightRun.steps[i].angleRad, 12);
      expect(st.angleRad).toBeCloseTo(areaRun.steps[i].angleRad, 12);
    });
    // Layer a = 6 is a divisor of 48 -> pair (6, 8) has base 2√2, height 7√2, normalized area 14/48
    expect(baseRun.steps[5].mathLength).toBeCloseTo(2 * Math.SQRT2, 12);
    expect(heightRun.steps[5].mathLength).toBeCloseTo(7 * Math.SQRT2, 12);
    expect(areaRun.steps[5].mathLength).toBeCloseTo(14 / 48, 12);
  });
});
