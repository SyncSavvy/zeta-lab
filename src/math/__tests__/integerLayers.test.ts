import { describe, expect, it } from "vitest";
import { evaluateLayerCell, type LayerDisplayMode } from "../arithmeticLayers";
import { integerTableCell, buildIntegerLayersCsv, evaluateIntegerLayerCell, formatIntegerLayerCell } from "../integerLayers";

const label = (n: number, a: number, mode: LayerDisplayMode = "radical") =>
  formatIntegerLayerCell(evaluateIntegerLayerCell(n, a), mode, false);

describe("Extended table over ℤ", () => {
  it("mirrors signed values, including the multiples inside the two squares", () => {
    const row = (a: number) => Array.from({ length: 9 }, (_, i) => label(i - 4, a));
    expect(row(1)).toEqual(["3√2", "2√2", "√2", "0", "−√2", "0", "√2", "2√2", "3√2"]);
    expect(row(2)).toEqual(["0", "", "−√2", "", "−2√2", "", "−√2", "", "0"]);
    expect(row(3)).toEqual(["", "−2√2", "", "", "−3√2", "", "", "−2√2", ""]);
    expect(row(4)).toEqual(["−3√2", "", "", "", "−4√2", "", "", "", "−3√2"]);
  });

  it("marks zero on every row, with two distinct occupied zeros at ±a²", () => {
    for (let a = 1; a <= 100; a++) {
      expect(evaluateIntegerLayerCell(0, a)).toMatchObject({
        state: "occupied", k: -a, turns: -a, isBirth: false, b: 0,
      });
      for (const sign of [-1, 1]) {
        const n = sign * a * a;
        expect(evaluateIntegerLayerCell(n, a)).toMatchObject({ k: 0, d: 0, isBirth: true });
        expect(label(n, a)).toBe("0");
      }
    }
  });

  it("advances by one quarter turn per multiple through zero, independently of D", () => {
    const turn = (n: number, a: number) => label(n, a, "rotation");
    expect([1, 2, 3, 4, 5].map(a => turn(0, a))).toEqual(["↓", "←", "↑", "→", "↓"]);
    expect([-2, -1, 0, 1, 2].map(n => turn(n, 1))).toEqual(["↑", "←", "↓", "→", "↑"]);
    expect([-4, -2, 0, 2, 4].map(n => turn(n, 2))).toEqual(["→", "↑", "←", "↓", "→"]);
    expect(label(0, 1, "spiral")).toBe("√2i");
    expect(label(-4, 1, "spiral")).toBe("−3√2i");
    expect(label(0, 2, "degrees")).toBe("-180°");
    expect(label(0, 3, "complex")).toBe("i");
  });

  it("keeps signed pairs and undefined logarithms distinct from blanks and zeros", () => {
    expect(label(-6, 2, "pair")).toBe("2×(−3)");
    expect(label(0, 3, "pair")).toBe("3×0");
    expect(label(0, 3, "logRatio")).toBe("indef.");
    expect(label(-3, 3, "logRatio")).toBe("-1,0986");
    expect(label(-3, 2, "logRatio")).toBe("");
    expect(label(-2, 2, "arc")).toBe("−π/2");
    expect(label(-4, 2, "binary")).toBe("■");
    expect(label(-5, 2, "binary")).toBe("");
    expect(evaluateIntegerLayerCell(-5, 3).remainder).toBe(1);
    expect(() => evaluateIntegerLayerCell(0, 0)).toThrow(RangeError);
    expect(() => evaluateIntegerLayerCell(1.5, 1)).toThrow(RangeError);
  });

  it("agrees on every occupied natural cell without changing the original birth rule", () => {
    expect(evaluateLayerCell(2, 2).state).toBe("before_birth");
    expect(evaluateIntegerLayerCell(2, 2).state).toBe("occupied");
    for (let a = 1; a <= 12; ++a) {
      for (let n = a * a; n <= 200; ++n) {
        const cell = evaluateLayerCell(n, a);
        expect(label(n, a)).toBe(cell.exactLabel);
        expect(label(-n, a)).toBe(cell.exactLabel);
      }
    }
  });

  it("exports the entire signed range with empty fields and exact zero marks", () => {
    const rows = buildIntegerLayersCsv(4, 3, "radical", false).split("\n");
    expect(rows).toHaveLength(10);
    expect(rows[0]).toBe("n,layer_1,layer_2,layer_3");
    expect(rows[1]).toBe("-4,3√2,0,");
    expect(rows[5]).toBe("0,−√2,−2√2,−3√2");
    expect(rows[9]).toBe("4,3√2,0,");
    expect(buildIntegerLayersCsv(1, 2, "decimal", false)).toContain("0,-1.414214,-2.828427");
  });
});

it("aligns zero across layers and preserves the signed quarter turn and distances", () => {
  for (let a = 1; a <= 12; a++) {
    const zero = evaluateIntegerLayerCell(0, a);
    expect(formatIntegerLayerCell(zero, "complex", false, 0)).toBe("1");
    expect(formatIntegerLayerCell(zero, "degrees", false, 45)).toBe("45°");
    expect(formatIntegerLayerCell(zero, "radical", false, 45)).toBe(zero.exactLabel);
    expect(formatIntegerLayerCell(evaluateIntegerLayerCell(-a, a), "complex", false, 0)).toBe("−i");
    expect(formatIntegerLayerCell(evaluateIntegerLayerCell(a, a), "arc", false, 0)).toBe("π/2");
  }
  expect(buildIntegerLayersCsv(1, 2, "complex", false, 0)).toContain("0,1,1");
});

it("uses the natural cells by default and keeps both signs and zero reachable", () => {
  for (let a=1; a<=12; a++) {
    for (let n=1; n<=100; n++) {
      const natural = evaluateLayerCell(n,a);
      expect(integerTableCell(n,a,false,null)).toEqual(natural);
      expect(integerTableCell(-n,a,false,null).state).toEqual(natural.state);
    }
    expect(integerTableCell(0,a,false,null).k).toBe(-a);
  }
  expect(integerTableCell(60,10,true,null).k).toBe(-4);
  expect(integerTableCell(-60,10,true,null).b).toBe(-6);
  expect(integerTableCell(60,6,false,0)).toHaveProperty("turns");
});

it("exports the same pre-birth mask and prime filter as the signed view", () => {
  const csv = buildIntegerLayersCsv(4,3,"radical",false,null,false,n=>Math.abs(n)!==3);
  expect(csv.split("\n")).toEqual(["n,layer_1,layer_2,layer_3","-4,3√2,0,","-2,√2,,","-1,0,,","0,−√2,−2√2,−3√2","1,0,,","2,√2,,","4,3√2,0,"]);
});
