import { expect, it } from "vitest";
import { pointerTriangle } from "../pointerTriangle";
import { continuousPhase, syncedPhase } from "../continuousLayers";
it("uses local layer angles and exact axis projections", () => {
  for (const model of [continuousPhase, syncedPhase]) {
    expect(
      [1, 2, 3].map((a) => {
        const p = pointerTriangle(model(a, 12).angle);
        return [p.degrees, p.cos, p.sin, p.tan, p.area];
      }),
    ).toEqual([
      [270, 0, -1, null, 0],
      [0, 1, 0, 0, 0],
      [90, 0, 1, null, 0],
    ]);
  }
});
it("keeps signs in every quadrant and normalizes turns", () => {
  for (const d of [-45, 45, 135, 225, 315, 765]) {
    const p = pointerTriangle((d * Math.PI) / 180);
    expect(p.degrees).toBeCloseTo((d + 360) % 360);
    expect(p.area).toBeCloseTo(0.25);
    expect(p.tan).toBeCloseTo(Math.tan((d * Math.PI) / 180));
  }
  expect(pointerTriangle(Math.PI).csc).toBeNull();
  expect(pointerTriangle(Math.PI / 2 + 1e-7).tan).not.toBeNull();
});
