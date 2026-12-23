import { describe, expect, it } from "vitest";
import { getCanonicalDivisorPairs } from "../../math/arithmeticGeometry";
import { pairLattice } from "./PairLattice";

describe("Pair lattice", () => {
  it.each([1, 8, 12, 30, 36, 60, 210, 720720])(
    "projects all divisors of %i once",
    (n) => {
      const { points, rows, powers, axes } = pairLattice(
        n,
        getCanonicalDivisorPairs(n),
      );
      expect(new Set(points.map((pt) => pt.d)).size).toBe(points.length);
      expect(points.length).toBe(powers.reduce((t, x) => t * (x + 1), 1));
      for (const { v, d } of points)
        expect(v.reduce((t, x, i) => t * axes[i].prime ** x, 1)).toBe(d);
      for (const { pair, k, next, birth } of rows) {
        expect(birth + pair.d * k).toBe(n);
        expect(next).toBe(pair.d * (pair.dBar + 1));
      }
    },
  );
  it("places 3 and 4 on complementary axes", () => {
    expect(pairLattice(12, getCanonicalDivisorPairs(12)).rows[2]).toMatchObject(
      {
        left: [0, 1],
        right: [2, 0],
        k: 1,
        next: 15,
        birth: 9,
      },
    );
  });
});
