import { expect, it } from "vitest";
import { efficiencyPoint } from "./EfficiencyCircle";

it("maps balanced factors to the right endpoint", () => {
  expect(efficiencyPoint(1, 1)).toEqual({ eta: 1, delta: 0, angle: 0 });
});

it("preserves the angle under scaling and reflection", () => {
  const point = efficiencyPoint(2, 6);
  expect(point.angle).toBeCloseTo(30, 10);
  expect(point).toEqual(efficiencyPoint(3, 1));
});

it("keeps all pairs on the unit circle", () => {
  for (const [a,b] of [[1, 12], [3, 4], [1, 1000000], [999, 1000]]) {
    const { eta, delta } = efficiencyPoint(a, b);
    expect(eta ** 2 + delta ** 2).toBeCloseTo(1, 12);
  }
});
