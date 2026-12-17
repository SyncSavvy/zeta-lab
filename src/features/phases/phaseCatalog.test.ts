import { test, expect } from "vitest";
import {loadHeights,windowZeros,nearest,entry} from "./phaseCatalog";
import {zetaRaw} from "../../math/specialFunctions";
import {rotated} from "./PhaseGeometry";
test("10k heights, conjugates and local windows", async()=>{
  const a=await loadHeights();
  expect(a.length).toBe(10000);
  expect(a[123]).toBeCloseTo(276.4520495031329,9);
  expect(a[185]).toBeCloseTo(375.82591276673935,9);
  expect(a[9999]).toBeCloseTo(9877.7826540055,8);
  expect(a.every((v,i)=>i===0||v>a[i-1])).toBe(true);
  for(const k of [1,50,51,124,186,1000,10000,-10000,-186,-1]){
    const {gamma}=entry(a,k);
    expect(nearest(a,gamma,true)).toBe(k);
    expect(windowZeros(a,gamma-.001,gamma+.001)).toEqual([entry(a,k)]);
    expect(rotated(gamma).N).toBe(Math.floor(Math.sqrt(Math.abs(gamma)/(2*Math.PI))));
    expect(rotated(gamma).x).toBeCloseTo(rotated(-gamma).x,9);
  }
  expect(windowZeros(a,-15,15).map(z=>z.signedIdx)).toEqual([-1,1]);
});
test("all residuals on the critical line",async()=>{
  const a=await loadHeights();
  const worst=Math.max(...a.map(t=>Math.hypot(...zetaRaw(.5,t))));
  console.log("max |ζ|",worst);
  expect(worst).toBeLessThan(1e-8);
},30000);
