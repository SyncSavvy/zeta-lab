import { expect, it } from "vitest";
import { layerDials, phase } from "../layerRotation";
import {
  evaluateLayerCell,
  formatLayerCellValue,
  buildArithmeticLayersCsv,
} from "../arithmeticLayers";

it("tracks quadrants, cumulative angles and spiral radii", () => {
  const p = [0, 1, 2, 3, 4].map(phase);
  expect(p.map((z) => z.rotation)).toEqual(["→", "↑", "←", "↓", "→"]);
  expect(p.map((z) => z.complex)).toEqual(["1", "i", "−1", "−i", "1"]);
  expect(p.map((z) => z.spiral)).toEqual(["0", "√2i", "−2√2", "−3√2i", "4√2"]);
  expect(phase(5).degrees).toBe("450°");
});
it("sums only occupied phases at 30", () => {
  const { dials, re, im } = layerDials(30);
  expect(dials.filter((d) => d.active).map((d) => d.k)).toEqual([29, 13, 7, 1]);
  expect([re, im]).toEqual([0, 2]);
  expect(dials[3]).toMatchObject({ active: false, k: 3 });
});
it("keeps zero, empty and pre-birth distinct across modes", () => {
  for (const mode of ["degrees", "rotation", "complex", "spiral"] as const) {
    expect(formatLayerCellValue(evaluateLayerCell(8, 3), mode, false)).toBe("");
    expect(formatLayerCellValue(evaluateLayerCell(10, 3), mode, false)).toBe(
      "",
    );
    expect(formatLayerCellValue(evaluateLayerCell(9, 3), mode, false)).toBe(
      phase(0)[mode],
    );
  }
  expect(buildArithmeticLayersCsv(12, 12, 3, "rotation", false)).toContain(
    "↓,→,↑",
  );
});
