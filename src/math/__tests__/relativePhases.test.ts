import { evaluateLayerCell, formatLayerCellValue } from "../arithmeticLayers";
import { describe, expect, it } from "vitest";
import { layerDials } from "../layerRotation";
import { relativePhases } from "../relativePhases";

describe("QST-0004", () => {
  it("formats only occupied layers, preserving square births", () => {
    const value = (n: number) => formatLayerCellValue(evaluateLayerCell(n, 2), "logRatio", false);
    expect([value(3), value(4), value(5), value(12)]).toEqual(["", "0", "", "1,0986"]);
  });
  it("counts the diagonal once, including the unit", () => {
    for (const n of [1, 2, 6, 9, 12, 16, 360, 100000]) {
      const z = relativePhases(n, 0);
      expect(z.re).toBe(z.pairs.length);
      expect(z.ordered).toBe(z.pairs.length * 2 - Number(Number.isInteger(Math.sqrt(n))));
    }
  });
  it("separates the two cancellation criteria", () => {
    expect(relativePhases(6, 0).re).toBe(2);
    const z = relativePhases(9, Math.PI / (2 * Math.log(3)));
    expect(z.alignment).toBeCloseTo(0, 12);
    expect(z.ordered).toBeCloseTo(-1, 12);
  });
  it("uses the positive orientation and the same pairs as the discrete dials", () => {
    for (let n = 1; n <= 200; n++) {
      const d = layerDials(n);
      const t = 14.134725141734;
      const z = relativePhases(n, t);
      expect([z.discreteRe, z.discreteIm]).toEqual([d.re, d.im]);
      let ordered = 0, im = 0;
      for (let a = 1; a <= n; a++) if (n % a === 0) {
        const b = n / a;
        ordered += Math.cos(t * (Math.log(b) - Math.log(a)));
        if (a <= b) im += Math.sin(2 * t * Math.asinh((b-a)/(2*Math.sqrt(n))));
      }
      expect(z.ordered).toBeCloseTo(ordered, 10);
      expect(z.im).toBeCloseTo(im, 10);
    }
  });
});
