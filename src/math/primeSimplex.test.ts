import { describe, expect, it } from "vitest";
import { primeSimplex, rotate } from "./primeSimplex";

const distance = (a: number[], b: number[]) => Math.hypot(...a.map((x, i) => x - b[i]));

for (const count of [3, 4] as const) {
  describe(`prime simplex in ${count} axes`, () => {
    const { axes, points, products, primes, squares, edges } = primeSimplex(count);
    it("enumerates precisely the first two layers and the origin", () => {
      const pairs = [4, 6, 9, 10, 15, 25];
      if (count === 4) pairs.push(14, 21, 35, 49);
      expect(products.map((p) => p.n)).toEqual(pairs.sort((a, b) => a - b));
      expect(points.map((p) => p.n)).toEqual([1, ...axes, ...pairs]);
      for (const p of points) {
        expect(p.exponents.reduce((a, b) => a + b)).toBe(p.factors.length);
        expect(axes.reduce((m, q, i) => m * q ** p.exponents[i], 1)).toBe(p.n);
      }
    });
    it("keeps layer distances, including repeated factors", () => {
      for (const layer of [primes, products]) {
        for (const a of layer)
          for (const b of layer) {
            expect(distance(a.position, b.position)).toBeCloseTo(
              distance(a.exponents, b.exponents),
              12,
            );
          }
      }
    });
    it("puts pq halfway between the two squares even after rotating", () => {
      expect(edges).toHaveLength((count * (count - 1)) / 2);
      for (const { i, j, middle } of edges) {
        const [a, b, m] = [squares[i], squares[j], middle].map((p) => rotate(p.position, 0.72, -0.46));
        expect(middle.n).toBe(axes[i] * axes[j]);
        expect(distance(a, b)).toBeCloseTo(2 * Math.SQRT2, 12);
        m.forEach((x, k) => expect(x).toBeCloseTo((a[k] + b[k]) / 2, 12));
      }
    });
  });
}
