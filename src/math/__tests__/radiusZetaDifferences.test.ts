import { describe, expect, it } from "vitest";
import {
  evaluateFixedPairEvolution,
  evaluateZeta2FromCutoff,
  getRankSwapCounterexample,
  radiusSquaredCartesianExact,
} from "../radiusZetaDifferences";
import { formatFrac } from "../staircaseHelix";

describe("radiusZetaDifferences — Issue #88 exact R² differences & ζ(2) bridge", () => {
  it("reproduces a = 2, b = 4, x = 16, h = 4 exact example (50, 145/2, 100 -> Q = 5/16)", () => {
    const rep = evaluateFixedPairEvolution(2, 4, 16, 4, 4);
    expect(formatFrac(rep.points[0].r2Frac)).toBe("50");
    expect(formatFrac(rep.points[1].r2Frac)).toBe("145/2");
    expect(formatFrac(rep.points[2].r2Frac)).toBe("100");
    expect(formatFrac(rep.expectedQFrac)).toBe("5/16");
    expect(formatFrac(rep.points[0].secondDiffFrac!)).toBe("5/16");
    expect(rep.allSecondDiffsExact).toBe(true);
    expect(rep.integerCount).toBe(4);
    expect(rep.interpolatedCount).toBe(0);
  });

  it("separates integer-divisor circles from interpolated circles in unit step h = 1", () => {
    const rep = evaluateFixedPairEvolution(2, 4, 16, 1, 9);
    // Multiples of lcm(2, 4) = 4 in [16..24] are 16, 20, 24 (3 integer, 6 interpolated)
    expect(rep.integerCount).toBe(3);
    expect(rep.interpolatedCount).toBe(6);
    expect(rep.points[0].isBirthDegenerate).toBe(true); // x = 16 = 4²
    expect(rep.allSecondDiffsExact).toBe(true);
    expect(formatFrac(rep.points[0].firstDiffFrac!)).toBe("165/32"); // (16 + 1/2)*(5/16) = 33*5/32
  });

  it("matches Cartesian distance and closed form for all pairs in 4 <= n <= 60", () => {
    for (let n = 4; n <= 60; n++) {
      const m = Math.floor(Math.sqrt(n));
      for (let a = 1; a <= m; a++) {
        for (let b = a + 1; b <= m; b++) {
          expect(radiusSquaredCartesianExact(n, a, b).matchesClosedForm).toBe(true);
        }
      }
    }
  });

  it("verifies cutoff m = 4 (205/144), linear outer formula, tail bounds, and exact match with pendulumZeta.ts", () => {
    const r4 = evaluateZeta2FromCutoff(4);
    expect(formatFrac(r4.pairAverageFrac)).toBe("205/144");
    expect(formatFrac(r4.linearOuterFrac)).toBe("205/144");
    expect(r4.exactAgreementAllPairsAndLinear).toBe(true);
    expect(r4.pendulumDiscrepancy).toBeLessThan(1e-12);
    expect(r4.tailError).toBeGreaterThan(r4.lowerBound);
    expect(r4.tailError).toBeLessThan(r4.upperBound);

    for (const m of [2, 5, 10, 25, 50]) {
      const rep = evaluateZeta2FromCutoff(m);
      expect(rep.exactAgreementAllPairsAndLinear).toBe(true);
      expect(rep.pendulumDiscrepancy).toBeLessThan(1e-12);
      expect(rep.tailError).toBeGreaterThan(rep.lowerBound);
      expect(rep.tailError).toBeLessThan(rep.upperBound);
    }
  });

  it("proves sorted-rank swap breaks Q_{ab} at x = 16, 20, 24 (-65/32 instead of +5/16)", () => {
    const ce = getRankSwapCounterexample();
    expect(formatFrac(ce.qFixedFrac)).toBe("5/16");
    expect(formatFrac(ce.qRankSwapFrac)).toBe("-65/32");
    expect(ce.qRankSwap).toBeLessThan(0);
  });
});
