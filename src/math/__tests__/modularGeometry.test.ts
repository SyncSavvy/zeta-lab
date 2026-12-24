import { describe, expect, it } from "vitest";
import { MAX_BAND, smallestFactors, modularPoint, forbiddenOffset, bandStats } from "../modularGeometry";

const independentPrime = (n: number) => n >= 2 && !Array.from({length: Math.floor(Math.sqrt(n)) - 1}, (_,i) => i + 2).some(p => n % p === 0);
describe("square-band modular geometry", () => {
  it("matches independent trial division at every point in the first 100 bands", () => {
    const spf = smallestFactors(10200);
    for (let a = 1; a <= 100; a++) for (let k = 1; k <= 2 * a; k++) {
      const v = modularPoint(a,k,spf,null);
      expect(v.prime).toBe(independentPrime(v.n));
      expect(!v.layers.length).toBe(v.prime);
      for (const p of v.layers) expect(k % p).toBe(forbiddenOffset(a,p));
    }
  });
  it("preserves actual primality under partial selection", () => {
    const spf = smallestFactors(200);
    const v = modularPoint(10, 1, spf, new Set([2,3,5]));
    expect(v.prime).toBe(true);
    const other = modularPoint(10, 19, spf, new Set([2,3,5]));
    expect(other.n).toBe(119);
    expect(other.prime).toBe(false);
    expect(other.covered).toEqual([]);
    expect(other.layers).toEqual([7]);
    expect(bandStats(10,spf,null).uncovered).toBe(bandStats(10,spf,null).primes);
  });
  it("handles births, unit, prime itself and intersections", () => {
    const spf = smallestFactors(200);
    expect(modularPoint(1,0,spf,null).prime).toBe(false);
    expect(modularPoint(1,1,spf,new Set([2])).covered).toEqual([]);
    expect(modularPoint(1,1,spf,null).prime).toBe(true);
    expect(modularPoint(10,20,spf,null).layers).toEqual([2,3,5]);
    expect(modularPoint(10,0,spf,null).square).toBe(true);
  });
  it("supports the maximum band and rejects invalid coordinates", () => {
    const spf=smallestFactors((MAX_BAND+1)**2-1);
    expect(modularPoint(MAX_BAND,2*MAX_BAND,spf,null).n).toBe(999999);
    expect(()=>modularPoint(4,9,spf,null)).toThrow();
  });
});
