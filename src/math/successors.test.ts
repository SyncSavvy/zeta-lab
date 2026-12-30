import { expect, test } from "vitest";
import { region, frontier, connections } from "./successors";

test("integer hits occur only at the endpoint, counting square centers once", () => {
  expect(frontier(12)).toEqual([1, 2, 3, 4, 6, 12]);
  expect(frontier(13)).toEqual([1, 13]);
  expect(frontier(9)).toEqual([1, 3, 9]);
  expect(region(1)).toEqual({ area: 0, points: 1 });
  for (let n = 1; n <= 500; n++) {
    const count = region(n).points;
    expect(region(n + 0.999).points).toBe(count);
    expect(region(n + 1).points - count).toBe(frontier(n + 1).length);
  }
});
test("all three projections land on the successor", () => {
  for (const a of [1, 2, 2.5, Math.sqrt(12), 12]) {
    const targets = connections(12, a);
    for (const [x, y] of targets) expect(x * y).toBeCloseTo(13);
    expect(targets[0][1] - 12 / a).toBeCloseTo(1 / a);
    expect(targets[1][1]).toBe(12 / a);
    expect(targets[2][1] / targets[2][0]).toBeCloseTo(12 / (a * a));
  }
});
