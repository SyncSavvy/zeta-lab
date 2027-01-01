import { expect, it } from "vitest";
import { alignments, integerCrossing } from "../rodAlignments";

it("distinguishes visible counts from the complete divisor set",()=>{
  expect(alignments(6,8)).toMatchObject({horizontal:[1,3],vertical:[2,6],inclined:4,full:{h:2,v:2,missing:[]}});
  expect(alignments(-12,8)).toMatchObject({horizontal:[1,2,3,6],vertical:[4],full:{h:4,v:2,missing:[12]}});
  expect(alignments(16,8)).toMatchObject({vertical:[],full:{h:4,v:1,missing:[16]}});
  expect(alignments(19,8).full).toEqual({h:0,v:2,missing:[19]});
});
it("treats zero, units, fractions and signs exactly",()=>{
  expect(alignments(0,3)).toMatchObject({horizontal:[1,2,3],vertical:[],full:null});
  expect(alignments(-1,3).full).toEqual({h:0,v:1,missing:[]});
  expect(alignments(6.000000001,8)).toMatchObject({inclined:8,full:null});
  for(let n=1;n<=1000;n++){
    const full=alignments(-n,12).full!;
    expect(full.h/full.v).toBe(Math.log2(n & -n));
  }
});
it("samples integer crossings in both directions without rounding nearby values",()=>{
  expect(integerCrossing(5.9,6.1,1)).toBe(6);
  expect(integerCrossing(6,6.05,1)).toBe(6.05);
  expect(integerCrossing(-5.8,-6.3,-1)).toBe(-6);
  expect(integerCrossing(-0.1,0.02,1)).toBe(0);
});
