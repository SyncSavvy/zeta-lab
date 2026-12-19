import { describe, expect, it } from "vitest";
import { getCanonicalDivisorPairs } from "../arithmeticGeometry";
import { circleBounds, diagonalCircles } from "../diagonalCircles";
import { getIntegerPoints } from "../divisor";

const family = (n: number) => diagonalCircles(getCanonicalDivisorPairs(n));

describe("diagonal circles", () => {
  it("distinguishes equal centres, square pairs and half-integer squares of radii", () => {
    expect(family(10).map(c => [c.h, c.r2])).toEqual([[9, 65]]);
    expect(family(16).map(c => [c.h, c.r2])).toEqual([[9, 50], [12.5, 144.5], [13.5, 162.5]]);
    expect(family(16)[0].b.d).toBe(4);
    expect(family(14)[0].h).toBe(12);
    expect(family(15)[0].h).toBe(12);
  });

  it("requires two different unordered factor pairs", () => {
    for (const n of [1, 2, 17]) expect(family(n)).toEqual([]);
    expect(family(4)).toHaveLength(1);
    expect(family(36)).toHaveLength(10);
    expect(family(720720)).toHaveLength(120 * 119 / 2);
  });

  it("places both pairs and their reflections exactly on each circle", () => {
    for (let n = 1; n <= 250; n++) {
      const pairs = getCanonicalDivisorPairs(n);
      const circles = diagonalCircles(pairs);
      expect(circles.length).toBe(pairs.length * (pairs.length - 1) / 2);
      for (const { a, b, h, r2 } of circles) {
        expect(a.index).toBeLessThan(b.index);
        expect(r2).toBe(2 * n + (a.diff ** 2 + b.diff ** 2) / 2);
        for (const p of [a, b]) {
          expect((p.d - h) ** 2 + (p.dBar - h) ** 2).toBe(r2);
          expect((p.dBar - h) ** 2 + (p.d - h) ** 2).toBe(r2);
        }
      }
    }
  });

  it("fits the whole circle, including negative coordinates", () => {
    const circles = family(100);
    const { lo, hi } = circleBounds(circles);
    expect(lo).toBeLessThan(0);
    expect(circles.every(c => c.h - c.r >= lo && c.h + c.r <= hi)).toBe(true);
  });
});

it("keeps lattice points, signs and their order without scanning the square", () => {
  for (const r2 of [1, 2, 3, 4, 9, 25, 50, 65, 101, 325]) {
    const ref = [];
    for (let x = -20; x <= 20; x++)
      for (let y = -20; y <= 20; y++)
        if (x*x + y*y === r2) ref.push([x, y]);
    expect(getIntegerPoints(r2)).toEqual(ref);
  }
});
