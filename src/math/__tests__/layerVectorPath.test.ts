import { describe, expect, it } from "vitest";
import { layerDials, layerVectorPath } from "../layerRotation";

describe("arithmetic layer vector paths", () => {
  it("matches the exact n=12 table phases", () => {
    const { dials } = layerDials(12);
    expect(dials.map(d => [d.a, d.k, d.rotation])).toEqual([[1,11,"↓"],[2,4,"→"],[3,1,"↑"]]);
    const result = layerVectorPath(dials);
    expect(result.steps.map(s => s.to)).toEqual([{x:0,y:-1},{x:1,y:-1},{x:1,y:0}]);
    expect([result.re,result.im,result.length]).toEqual([1,0,1]);
  });
  it("excludes empty layers by default and distinguishes the experimental sum", () => {
    const { dials } = layerDials(13);
    expect(layerVectorPath(dials).steps.map(s => s.a)).toEqual([1]);
    expect(layerVectorPath(dials,"chain","born").steps.map(s => s.a)).toEqual([1,2,3]);
  });
  it("includes a newly born square layer as a unit vector", () => {
    const result = layerVectorPath(layerDials(16).dials);
    expect(result.steps.find(s => s.a === 4)).toMatchObject({active:true});
    const step = result.steps.find(s => s.a === 4)!;
    expect([step.to.x-step.from.x,step.to.y-step.from.y]).toEqual([1,0]);
  });
  it("preserves canonical sum, unit lengths and chain continuity for 1..1000", () => {
    for (let n=1; n<=1000; n++) {
      const {dials,re,im} = layerDials(n);
      const chain = layerVectorPath(dials);
      const common = layerVectorPath(dials,"common");
      expect([chain.re,chain.im,common.re,common.im]).toEqual([re,im,re,im]);
      chain.steps.forEach((s,i) => {
        expect(s.from).toEqual(i ? chain.steps[i-1].to : {x:0,y:0});
        expect(Math.hypot(s.to.x-s.from.x,s.to.y-s.from.y)).toBe(1);
      });
      expect(common.steps.every(s=>s.from.x===0 && s.from.y===0)).toBe(true);
    }
  });
});

describe("moving frame", () => {
  const path = (n: number, progress = 1) =>
    layerVectorPath(layerDials(n).dials, "chain", "born", true, progress);

  it("carries the second arrow around the first from 4 to 5", () => {
    expect(path(4).steps.map(s => s.to)).toEqual([{x:0,y:-1},{x:1,y:-1}]);
    expect(path(5).steps.map(s => s.to)).toEqual([{x:1,y:0},{x:1,y:1}]);
    const half = path(5, 0.5);
    expect(half.re).toBeCloseTo(Math.SQRT2);
    expect(half.im).toBeCloseTo(0);
    expect(path(6).steps[1].to).toEqual({x:0,y:0});
  });

  it("matches incremental parent and local turns even on direct jumps", () => {
    const turns: number[] = [];
    for (let n = 1; n <= 500; n++) {
      let delta = 0;
      for (let a = 1; a <= turns.length; a++) {
        if (n % a === 0) delta++;
        turns[a-1] += delta;
      }
      if (Number.isInteger(Math.sqrt(n))) turns.push(0);
      const steps = path(n).steps;
      expect(steps.map(({ from, to }) => [to.x-from.x,to.y-from.y]))
        .toEqual(turns.map(k => [[1,0],[0,1],[-1,0],[0,-1]][k%4]));
    }
  });
});
