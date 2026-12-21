import { describe, expect, it } from "vitest";
import { getCanonicalDivisorPairs } from "../arithmeticGeometry";
import { diagonalCircles } from "../diagonalCircles";
import {
  COMMON_PERIOD_T,
  evaluateChordInterference,
  getConstantKFamily,
  getSqrt2Representation,
  getSymmetricChords,
  sampleInterferenceCycles,
} from "../symmetricChords";

describe("Symmetric Factor Chords, √2 Representation & Exploratory Interference", () => {
  const REQUIRED_NS = [1, 2, 3, 4, 5, 6, 9, 10, 12, 16, 25, 28, 29, 30, 36, 60, 120, 360];

  it("verifies d² = 2(b-a)², 8n = 2(a+b)² - d², no duplicates, and exact midpoint vs diagonal center distinction", () => {
    for (const n of REQUIRED_NS) {
      const pairs = getCanonicalDivisorPairs(n);
      const chords = getSymmetricChords(n, pairs);
      expect(chords.length).toBe(pairs.length);

      // No duplicate segments (unique unordered pair keys)
      const keys = new Set(chords.map((ch) => `${ch.a}-${ch.b}`));
      expect(keys.size).toBe(chords.length);

      for (const ch of chords) {
        expect(ch.a * ch.b).toBe(n);
        expect(ch.a).toBeLessThanOrEqual(ch.b);
        expect(ch.k).toBe(ch.b - ch.a);

        // d² = 2(b - a)²
        expect(ch.dSquared).toBe(2 * (ch.b - ch.a) ** 2);
        expect(ch.dSquaredBig).toBe(2n * BigInt(ch.b - ch.a) ** 2n);
        expect(ch.length).toBeCloseTo(Math.sqrt(ch.dSquared), 12);

        // 8n = 2(a + b)² - d²  <=>  n = c² - d²/8
        expect(ch.identityExactBigInt).toBe(true);
        expect(2 * (ch.a + ch.b) ** 2 - ch.dSquared).toBe(8 * n);
        expect(ch.cSquared - ch.dSquaredOver8).toBeCloseTo(n, 10);
      }

      // Distinguish chord midpoint M = (c, c) from diagonal circle center C = (h, h)
      // Since h = c_a + c_b >= 2√n while c_a >= √n, h is ALWAYS strictly greater than both c_a and c_b!
      const diags = diagonalCircles(pairs);
      for (const dc of diags) {
        const chA = chords.find((ch) => ch.pairIndex === dc.a.index)!;
        const chB = chords.find((ch) => ch.pairIndex === dc.b.index)!;
        expect(dc.h).toBeCloseTo(chA.c + chB.c, 12);
        expect(dc.h).toBeGreaterThan(chA.c);
        expect(dc.h).toBeGreaterThan(chB.c);
      }
    }
  });

  it("verifies prompt reference examples: n=1, n=2, n=4, n=28, n=29, n=30 and perfect squares", () => {
    // n = 1 -> point (1, 1), d = 0
    const c1 = getSymmetricChords(1);
    expect(c1.length).toBe(1);
    expect(c1[0].A).toEqual([1, 1]);
    expect(c1[0].length).toBe(0);
    expect(c1[0].isDegenerate).toBe(true);

    // Primes always have a visible symmetric segment (1, p) <-> (p, 1) with d = (p - 1)√2
    for (const p of [2, 3, 5, 29]) {
      const cp = getSymmetricChords(p);
      expect(cp.length).toBe(1);
      expect(cp[0].A).toEqual([1, p]);
      expect(cp[0].B).toEqual([p, 1]);
      expect(cp[0].k).toBe(p - 1);
      expect(cp[0].length).toBeCloseTo((p - 1) * Math.SQRT2, 10);
    }
    expect(getSymmetricChords(2)[0].exactLabel).toBe("√2");
    expect(getSymmetricChords(2)[0].midpoint).toEqual([1.5, 1.5]);
    expect(getSymmetricChords(29)[0].exactLabel).toBe("28√2");
    expect(getSymmetricChords(29)[0].midpoint).toEqual([15, 15]);

    // n = 4 -> 3√2 and 0
    expect(getSymmetricChords(4).map((c) => c.exactLabel)).toEqual(["3√2", "0"]);

    // n = 28 -> 27√2, 12√2, 3√2
    const c28 = getSymmetricChords(28);
    expect(c28.map((c) => c.exactLabel)).toEqual(["27√2", "12√2", "3√2"]);
    const p47 = c28.find((c) => c.a === 4 && c.b === 7)!;
    expect(p47.midpoint).toEqual([5.5, 5.5]);
    expect(p47.cSquared).toBeCloseTo(30.25, 12);
    expect(p47.dSquaredOver8).toBeCloseTo(2.25, 12);

    // n = 30 -> 29√2, 13√2, 7√2, √2
    expect(getSymmetricChords(30).map((c) => c.exactLabel)).toEqual(["29√2", "13√2", "7√2", "√2"]);

    // Perfect squares always include the k = 0 (length 0) term
    for (const sq of [1, 4, 9, 16, 25, 36]) {
      expect(getSymmetricChords(sq).some((c) => c.k === 0 && c.length === 0)).toBe(true);
    }
  });

  it("verifies D(n+1) - D(n) = √2, n = 1 + D(n)/√2, and constant-k families", () => {
    for (const n of REQUIRED_NS) {
      const info = getSqrt2Representation(n);
      expect(info.stepDiff).toBeCloseTo(Math.SQRT2, 12);
      expect(info.reconstructedN).toBeCloseTo(n, 12);
    }

    expect(getConstantKFamily(0, 6).map((m) => m.n)).toEqual([1, 4, 9, 16, 25, 36]);
    expect(getConstantKFamily(1, 6).map((m) => m.n)).toEqual([2, 6, 12, 20, 30, 42]);
    expect(getConstantKFamily(2, 6).map((m) => m.n)).toEqual([3, 8, 15, 24, 35, 48]);
    expect(getConstantKFamily(3, 6).map((m) => m.n)).toEqual([4, 10, 18, 28, 40, 54]);
  });

  it("verifies exploratory chord interference periodicity, static k=0 term, and normalization", () => {
    // n = 36 has k = [35, 16, 9, 5, 0] -> static term k = 0 and constructive peak at t = 0
    const ch36 = getSymmetricChords(36);
    const snap0 = evaluateChordInterference(ch36, 0);
    expect(snap0.re).toBeCloseTo(ch36.length, 10);
    expect(snap0.im).toBeCloseTo(0, 10);
    expect(snap0.terms.some((t) => t.isStatic && t.vx === 1 && t.vy === 0)).toBe(true);

    // Common period 2π / √2 returns to exact initial state
    const snapPeriod = evaluateChordInterference(ch36, COMMON_PERIOD_T);
    expect(snapPeriod.re).toBeCloseTo(snap0.re, 9);
    expect(snapPeriod.im).toBeCloseTo(snap0.im, 9);

    // n = 28 has k = [27, 12, 3] -> gcd = 3 -> fundamental period is COMMON_PERIOD_T / 3
    const ch28 = getSymmetricChords(28);
    const s28 = evaluateChordInterference(ch28, 0);
    expect(s28.nonZeroGcd).toBe(3);
    expect(s28.fundamentalPeriodT).toBeCloseTo(COMMON_PERIOD_T / 3, 12);
    const s28Fund = evaluateChordInterference(ch28, s28.fundamentalPeriodT!);
    expect(s28Fund.re).toBeCloseTo(s28.re, 9);
    expect(s28Fund.im).toBeCloseTo(s28.im, 9);

    // Normalization scales peak modulus to 1
    const norm0 = evaluateChordInterference(ch28, 0, undefined, true);
    expect(norm0.modulus).toBeCloseTo(1, 12);

    const wave = sampleInterferenceCycles(ch28, 1, 120);
    expect(wave.maxModulus).toBeCloseTo(3, 8);
    expect(wave.minModulus).toBeLessThan(wave.maxModulus);
  });
});
