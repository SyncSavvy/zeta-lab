import { describe, expect, it } from "vitest";
import {
  buildInnerStaircasePolyline,
  buildOuterStaircasePolyline,
  compareConsecutiveStaircases,
  computeLayerPairCircle,
  eqFrac,
  evaluateContinuousStaircase,
  evaluateStaircaseLayer,
  formatFrac,
  frac,
  getStaircaseSnapshot,
  HELIX_ARC_FACTOR,
  HELIX_RADIUS,
  staircasePointExact,
  staircaseVertexInt,
} from "../staircaseHelix";

describe("staircaseHelix — Issue #38 / #87 exact geometry & acceptance criteria", () => {
  it("preserves n = 1 degenerate point (1, 1) and outer staircase stepping down first", () => {
    expect(staircaseVertexInt(1, 0)).toEqual([1, 1]);
    expect(buildOuterStaircasePolyline(1).points).toEqual([[1, 1]]);

    // For n = 4: (1,4) -> (1,3) -> (2,3) -> (2,2) -> (3,2) -> (3,1) -> (4,1)
    expect(buildOuterStaircasePolyline(4).points).toEqual([
      [1, 4],
      [1, 3],
      [2, 3],
      [2, 2],
      [3, 2],
      [3, 1],
      [4, 1],
    ]);
  });

  it("matches every acceptance value for n = 20 and n = 21 (Issue #38)", () => {
    const snap20 = getStaircaseSnapshot(20);
    expect(snap20.divisorLayers.map((l) => l.a)).toEqual([1, 2, 4]);
    expect(snap20.divisorLayers.map((l) => l.exactLengthLabel)).toEqual(["19√2", "8√2", "√2"]);
    expect(snap20.divisorLayers.map((l) => [l.rMinus, l.rPlus])).toEqual([
      [0, 38],
      [11, 27],
      [18, 20],
    ]);
    // Layer 2 in n=20 has both factors even (2, 10) -> lower row x + y = 20
    expect(snap20.divisorLayers[0].rowKind).toBe("upper");
    expect(snap20.divisorLayers[1].rowKind).toBe("lower");
    expect(snap20.divisorLayers[2].rowKind).toBe("upper");

    // Diagonal circle from layers 2 and 4 has R² = 72.5 and satisfies 2R² = 4n + k_i² + k_j²
    const c24 = computeLayerPairCircle(20, 2, 4, snap20.realCircles);
    expect(c24.isRealDivisorCircle).toBe(true);
    expect(c24.r2).toBe(72.5);
    expect(formatFrac(c24.twoR2Frac)).toBe("145");
    expect(c24.identityVerified).toBe(true);

    // Intermediate (empty) layer a = 3 in n = 20
    const layer3 = evaluateStaircaseLayer(20, 3);
    expect(layer3.isDivisor).toBe(false);
    expect(layer3.exactLengthLabel).toBe("11√2/3");
    expect(layer3.birthPhaseDeg).toBeCloseTo(330, 9);
    expect(layer3.universalPhaseMod360).toBeCloseTo(240, 9);
    expect(formatFrac(layer3.uFrac)).toBe("25/3");
    expect(formatFrac(layer3.vFrac)).toBe("12");
    expect(formatFrac(layer3.shiftFrac)).toBe("16/3");
    expect(layer3.rowKind).toBe("edge");

    // n = 21: layer 3 arrives at exact vertex with 4√2 and 360° birth phase
    const layer3At21 = evaluateStaircaseLayer(21, 3);
    expect(layer3At21.isDivisor).toBe(true);
    expect(layer3At21.exactLengthLabel).toBe("4√2");
    expect(layer3At21.birthPhaseDeg).toBe(360);
    expect(layer3At21.birthPhaseMod360).toBe(0);
    expect(layer3At21.transportedA).toEqual([9, 13]);
    expect(layer3At21.transportedB).toEqual([13, 9]);
  });

  it("verifies boundary cases n = 4, 6, 12, 19, 36", () => {
    // n = 4: (2, 2) stays fixed at (2, 2) with shift 0
    const l2At4 = evaluateStaircaseLayer(4, 2);
    expect(l2At4.isDegenerate).toBe(true);
    expect(l2At4.shift).toBe(0);
    expect(l2At4.transportedA).toEqual([2, 2]);
    expect(l2At4.rowKind).toBe("lower");

    // n = 6: (2, 3) moves to (3, 4)
    const l2At6 = evaluateStaircaseLayer(6, 2);
    expect(l2At6.transportedA).toEqual([3, 4]);
    expect(l2At6.transportedB).toEqual([4, 3]);
    expect(l2At6.shift).toBe(1);

    // n = 19 (prime): single canonical chord, zero real diagonal circles
    const snap19 = getStaircaseSnapshot(19);
    expect(snap19.divisorLayers.length).toBe(1);
    expect(snap19.realCircles.length).toBe(0);
    expect(snap19.allBornLayers.length).toBe(4); // a = 1, 2, 3, 4 born

    // n = 12 and n = 36 (perfect square with degenerate (6, 6))
    const snap12 = getStaircaseSnapshot(12);
    expect(snap12.divisorLayers.map((l) => l.a)).toEqual([1, 2, 3]);
    expect(snap12.realCircleInfos.every((c) => c.identityVerified)).toBe(true);

    const snap36 = getStaircaseSnapshot(36);
    expect(snap36.divisorLayers.map((l) => l.a)).toEqual([1, 2, 3, 4, 6]);
    const sqLayer = snap36.divisorLayers.find((l) => l.a === 6)!;
    expect(sqLayer.isDegenerate).toBe(true);
    expect(sqLayer.helixDeltaZ).toBe(0);
    expect(sqLayer.rowKind).toBe("lower");
  });

  it("checks staircase reflection symmetry, helix invariants, inner staircases, and continuous 20->21", () => {
    for (const n of [1, 4, 6, 12, 19, 20, 21, 36]) {
      const snap = getStaircaseSnapshot(n);
      for (const item of snap.allBornLayers) {
        const [u, v] = staircasePointExact(n, item.rMinusFrac);
        const [u2, v2] = staircasePointExact(n, item.rPlusFrac);
        expect(eqFrac(u, v2)).toBe(true);
        expect(eqFrac(v, u2)).toBe(true);
        expect(item.shift >= 0).toBe(true);
        expect(item.helixDeltaZ).toBeCloseTo(item.k / 4, 12);
        expect(item.helixArcLength).toBeCloseTo(item.k * HELIX_ARC_FACTOR, 12);
        expect(HELIX_RADIUS * ((Math.PI * item.k) / 2)).toBeCloseTo(item.chordLength, 12);
      }
    }

    const inner = buildInnerStaircasePolyline(2, 10);
    expect(inner.steps).toBe(8);
    expect(inner.points[0]).toEqual([2, 10]);
    expect(inner.points[inner.points.length - 1]).toEqual([10, 2]);

    const diff20 = compareConsecutiveStaircases(20);
    const row3 = diff20.rows.find((r) => r.a === 3)!;
    expect(row3.locksInAtNext).toBe(true);
    expect(row3.deltaBirthPhaseDeg).toBeCloseTo(30, 9);

    const cont21 = evaluateContinuousStaircase(21);
    expect(cont21.alignedLayers).toContain(3);
  });

  it("confirms exact non-integer real counterexample (n=4, a=6/5 => negative shift) and reduced phase collision (n=6)", () => {
    // At n = 6, layers 1 and 2 have distinct k (5 vs 1) but identical reduced phase 90° mod 360°
    const s6 = getStaircaseSnapshot(6);
    expect(s6.divisorLayers[0].birthPhaseMod360).toBe(90);
    expect(s6.divisorLayers[1].birthPhaseMod360).toBe(90);
    expect(s6.divisorLayers[0].helixDeltaZ).not.toBe(s6.divisorLayers[1].helixDeltaZ);

    // At n = 4, real a = 6/5 -> b = 10/3, k = 32/15, r- = 13/15 -> V(13/15) = (1, 47/15), shift = -1/5 < 0
    const [u] = staircasePointExact(4, frac(13n, 15n));
    expect(eqFrac(u, frac(1n))).toBe(true);
    expect(Number(u.num) / Number(u.den) - 6 / 5).toBeLessThan(0);
  });
});
