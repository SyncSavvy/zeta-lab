import { expect, it } from "vitest";
import { pendulum, zetaValues, advanceTime, timeBound, tracePoint } from "../pendulumZeta";

it("measures projected shortening even near zero and with a rotated origin", () => {
  const zero = pendulum("fixed", 12, 0);
  expect(zero.x).toBe(12);
  expect(zero.estimate).toBeCloseTo(1.56497663842, 10);
  expect(pendulum("fixed", 12, 1e-9, 45).estimate).toBeCloseTo(zero.estimate, 12);
  expect(pendulum("fixed", 12, 0.01).estimate).toBeCloseTo(1.5649543877, 9);
  expect(pendulum("fixed", 128, 1, 0, 4).moment).toBeCloseTo(zetaValues[4], 6);
});
it("accumulates unwrapped joint angles and reflects through zero", () => {
  const p = pendulum("joint", 3, 8);
  expect(p.rods[1].angle).toBeCloseTo(6 * Math.PI);
  expect(p.estimate).toBeCloseTo(1 + 1/4 + 1/9);
  expect(pendulum("joint", 3, -8).y).toBeCloseTo(-p.y);
});
it("equalizes tangential speeds at zero and collapses only the square layer", () => {
  for (const r of pendulum("distance", 32, 0).rods)
    expect(r.tangential).toBeCloseTo(Math.PI / Math.SQRT2, 12);
  for (const t of [-9, 9]) expect(pendulum("distance", 4, t).rods[2].length).toBe(0);
});

it("clamps or wraps in either direction and expands to global n",()=>{
  expect(advanceTime(99,4,100,true)).toBe(-97);
  expect(advanceTime(-99,-4,100,true)).toBe(97);
  expect(advanceTime(-99,-4,100,false)).toBe(-100);
  expect(timeBound(-1250,32)).toBe(10000);
  expect(timeBound(20,500)).toBe(500);
});
it("keeps the sampled tip on the rod chain at large negative x",()=>{
  for(const mode of ["fixed","joint","distance"] as const){
    const p=pendulum(mode,256,-999999.125,45);
    expect(tracePoint(mode,256,-999999.125,45)).toEqual({x:p.x,y:p.y});
  }
});
