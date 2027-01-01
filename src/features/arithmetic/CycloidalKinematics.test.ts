import { describe, expect, it } from "vitest";
import { rollingPoint } from "./CycloidalKinematics";
describe("cycloidal kinematics", () => {
  it("starts at the origin and returns at the full period", () => {
    for (const dyadic of [false,true]) for(let a=1;a<=8;a++){
      const p=rollingPoint(0,a,dyadic);
      expect(p.x).toBe(0); expect(p.y).toBe(0);
      expect(rollingPoint(2*p.q,a,dyadic).y).toBeCloseTo(2*p.r);
      expect(rollingPoint(4*p.q,a,dyadic).y).toBeCloseTo(0);
      expect(rollingPoint(4*p.q,a,dyadic).x).toBeCloseTo(4*p.q);
    }
  });
  it("has odd horizontal and even vertical symmetry",()=>{
    for(let a=1;a<=8;a++){
      const p=rollingPoint(7.3,a), m=rollingPoint(-7.3,a);
      expect(m.x).toBeCloseTo(-p.x);expect(m.y).toBeCloseTo(p.y);
    }
  });
  it("aligns precisely at integer multiples of the layer",()=>{
    for(let n=-100;n<=100;n++) for(let a=1;a<=20;a++){
      const k=rollingPoint(n,a).phase/(Math.PI/2);
      expect(Math.abs(k-Math.round(k))<1e-9).toBe(n%a===0);
    }
  });
});

describe("variable divisor-distance pointers", () => {
  it("collapses at both signed square births", () => {
    for(let a=1;a<=8;a++) for(const sign of [-1,1]){
      const n=sign*a*a, p=rollingPoint(n,a,false,true);
      expect(p.length).toBe(0); expect(p.x).toBe(n); expect(p.y).toBe(p.r);
    }
  });
  it("preserves the exact divisor distance and signed symmetry",()=>{
    for(let a=1;a<=8;a++){
      const p=rollingPoint(12,a,false,true), m=rollingPoint(-12,a,false,true);
      expect(p.length).toBeCloseTo(Math.SQRT2*Math.abs(12/a-a));
      expect(Math.hypot(p.x-12,p.y-p.r)).toBeCloseTo(p.length);
      expect(m.x).toBeCloseTo(-p.x); expect(m.y).toBeCloseTo(p.y);
    }
  });
});
