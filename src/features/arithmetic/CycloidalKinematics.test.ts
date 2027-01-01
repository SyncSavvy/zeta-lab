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
