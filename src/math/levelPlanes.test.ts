import { expect, it } from "vitest";
import { boxEdges, dot, latticePoint, section } from "./levelPlanes";

const axes = [2, 3, 5],
  w = axes.map(Math.log);
const edges = boxEdges([0, 0, 0], [1, 1, 1]);

it("distinguishes real sections from lattice points", () => {
  expect(latticePoint(7, axes)).toBeNull();
  expect(latticePoint(7, [2, 3, 7])).toEqual([0, 0, 1]);
  expect(section(edges, w, Math.log(7)).length).toBeGreaterThan(2);
  expect(latticePoint(210, axes)).toBeNull();
});

it("cuts complementary levels of 30 symmetrically", () => {
  for (const k of [1, 2, 3, 5, 6, 10, 15, 30]) {
    const points = section(edges, w, Math.log(k));
    const opposite = section(edges, w, Math.log(30 / k));
    expect(points.length).toBeGreaterThan(0);
    for (const p of points) {
      expect(dot(p, w)).toBeCloseTo(Math.log(k), 10);
      expect(opposite.some((q) => q.every((x, i) => Math.abs(x + p[i] - 1) < 1e-9))).toBe(true);
    }
  }
});

it("handles corners, collapsed axes, extension and empty cuts", () => {
  expect(section(edges, w, 0)).toEqual([[0, 0, 0]]);
  expect(section(edges, w, Math.log(31))).toEqual([]);
  expect(section(boxEdges([-1, -1, -1], [2, 2, 2]), w, 0).length).toBeGreaterThan(2);
  expect(section(boxEdges([0, 0, 0], [2, 0, 0]), w, Math.log(2))).toEqual([[1, 0, 0]]);
  expect(section(boxEdges([0, 0, 0], [0, 0, 0]), w, 0)).toEqual([[0, 0, 0]]);
});
