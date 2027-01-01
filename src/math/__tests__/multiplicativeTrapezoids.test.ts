import { expect, it } from "vitest";
import { trapezoids, refine } from "../multiplicativeTrapezoids";

it("recovers both regions of 12 and their cumulative areas", () => {
  const m=trapezoids(12);
  expect(m.bases.map(b=>b.span)).toEqual([11,4,1]);
  expect(m.regions.map(r=>r.size)).toEqual([37.5,2.5]);
  expect(m.regions.map(r=>r.total)).toEqual([37.5,40]);
  expect(m.regions.map(r=>r.center)).toEqual([10.5,7.5]);
  expect(m.efficiency).toBeCloseTo(0.959667106,8);
  expect(trapezoids(20).total).toBe(135);
});
it("distinguishes unit, prime and triangular end",()=>{
  expect(trapezoids(1).efficiency).toBeNull();
  expect(trapezoids(19).efficiency).toBe(0);
  expect(trapezoids(4).regions[0]).toMatchObject({triangle:true,size:1.5});
  expect(trapezoids(36).regions.map(r=>r.triangle)).toEqual([false,false,false,true]);
});
it("checks circles, polygon areas and monotone convergence independently",()=>{
  for(const n of [...Array.from({length:150},(_,i)=>i+2),720720,999983,1000000]){
    const m=trapezoids(n);
    for(const r of m.regions){
      const {outer:u,inner:v}=r;
      const points=[[u.a,u.b],[u.b,u.a],[v.b,v.a],[v.a,v.b]];
      let twice=0;
      points.forEach(([x,y],j)=>{
        const [a,b]=points[(j+1)%4];
        twice+=x*b-y*a;
        expect(Math.hypot(x-r.center,y-r.center)).toBeCloseTo(r.radius,7);
      });
      expect(Math.abs(twice)).toBe(2*r.size);
    }
    let previous=m.total;
    for(let k=1;k<=5;k++){
      const mesh=refine(m,k);
      expect(mesh.total).toBeGreaterThan(previous);
      expect(mesh.total).toBeLessThanOrEqual(m.continuous);
      previous=mesh.total;
    }
  }
});
