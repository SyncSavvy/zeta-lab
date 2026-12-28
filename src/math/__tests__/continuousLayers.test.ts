import { expect, test } from "vitest";
import { continuousPhase, parseTime, sampleLayers } from "../continuousLayers";
import { layerDials } from "../layerRotation";

test("real time expressions and bounds", () => {
  expect(parseTime("1,5")).toBe(1.5);
  expect(parseTime("√2")).toBe(Math.SQRT2);
  expect(parseTime("2π + sqrt(9)/3")).toBeCloseTo(2 * Math.PI + 1);
  expect(parseTime("(pi+e)/2")).toBeCloseTo((Math.PI + Math.E) / 2);
  for (const s of ["0", "1/0", "√(-1)", "1001", "1..5", "window()", "1+"])
    expect(parseTime(s)).toBeNull();
});

test("layers appear at their squares and begin facing east", () => {
  expect(sampleLayers(2.24, "fraction", 2)).toEqual([1]);
  expect(sampleLayers(2.25, "fraction", 2)).toEqual([1, 1.5]);
  expect(sampleLayers(2, "real", 2)).toEqual([1, Math.SQRT2]);
  expect(continuousPhase(Math.SQRT2, 2).angle).toBe(0);
  expect(continuousPhase(1, 1.5).angle).toBe(Math.PI / 4);
  expect(continuousPhase(2, 25).angle).toBeCloseTo((5 * Math.PI) / 4);
});

test("a multiple and a completed quarter are distinct for fractional layers", () => {
  expect(continuousPhase(1.5, 4.5)).toMatchObject({
    multiple: true,
    age: 0.75,
  });
  expect(continuousPhase(1.5, 3.75)).toMatchObject({ multiple: false, age: 0 });
  expect(continuousPhase(2, 4).age).toBe(Infinity);
});

test("continuous and held phases coincide at integer occupations", () => {
  for (let n = 1; n <= 100; n++)
    for (const d of layerDials(n).dials) {
      const p = continuousPhase(d.a, n);
      expect(p.multiple).toBe(d.active);
      if (d.active) expect(p.angle).toBeCloseTo(((d.k % 4) * Math.PI) / 2);
    }
});

import { continuousChain } from "../continuousLayers";
test("moving chain inherits parent rotation only after birth", () => {
  const birth = continuousChain(4, [1, 2]);
  expect(birth.re).toBeCloseTo(1);
  expect(birth.im).toBeCloseTo(-1);
  const moving = continuousChain(5, [1, 2]);
  expect(moving.re).toBeCloseTo(1 - Math.SQRT1_2);
  expect(moving.im).toBeCloseTo(Math.SQRT1_2);
  expect(moving.steps[1].from).toEqual(moving.steps[0].to);
  expect(continuousChain(5, [1, 2], false).re).toBeCloseTo(1 + Math.SQRT1_2);
});
test("all sampled links are unit length and start facing east", () => {
  for (const grid of ["fraction", "real"] as const) {
    const layers = sampleLayers(6, grid, 4);
    const x = layers[layers.length - 1] ** 2;
    const { steps } = continuousChain(x, layers);
    for (const { to, from } of steps)
      expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeCloseTo(1);
    const last = steps[steps.length - 1];
    expect(last.to.x - last.from.x).toBeCloseTo(1);
  }
});
