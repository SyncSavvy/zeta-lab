import { expect, it } from "vitest";
import { buildArithmeticLayersCsv, evaluateLayerCell, formatLayerCellValue } from "../arithmeticLayers";
import { evaluateIntegerLayerCell, formatIntegerLayerCell } from "../integerLayers";
import { unrollPoint } from "../helicalField";

it("keeps natural births and empty positions under all angular references", () => {
  for (const origin of [null, 0, 37.5]) {
    for (const n of [2, 3, 4, 5, 6, 10]) {
      const cell = evaluateLayerCell(n, 2);
      for (const mode of ["degrees", "complex", "rotation", "spiral", "arc"] as const) {
        expect(formatLayerCellValue(cell, mode, true, origin)).toBe(n < 4 || n % 2 ? "" :
          formatIntegerLayerCell(evaluateIntegerLayerCell(n, 2), mode, true, origin));
      }
    }
  }
  expect(buildArithmeticLayersCsv(4, 4, 2, "degrees", true, 0)).toContain("360°,180°");
  expect(buildArithmeticLayersCsv(4, 4, 2, "degrees", true)).toContain("270°,0°");
});

it("advances by a quarter turn through the universal origin", () => {
  for (let a = 1; a <= 12; a++) {
    expect([-a, 0, a].map(n => formatIntegerLayerCell(evaluateIntegerLayerCell(n, a), "degrees", true, 0)))
      .toEqual(["-90°", "0°", "90°"]);
  }
});

it("joins the developed line tangentially and preserves speed on the cylinder", () => {
  const h = 1e-6;
  for (const r of [.2, 1, 3]) {
    expect(unrollPoint(4, 4, r)).toEqual({x:4, y:0});
    expect(unrollPoint(3, 4, r)).toEqual({x:3, y:0});
    expect(unrollPoint(4+h, 4, r).x).toBeCloseTo(4+h, 10);
    for (const s of [4, 5, 7, 20]) {
      const a = unrollPoint(s, 4, r), b = unrollPoint(s+h, 4, r);
      expect(Math.hypot(b.x-a.x, b.y-a.y)/h).toBeCloseTo(1, 6);
    }
  }
});
