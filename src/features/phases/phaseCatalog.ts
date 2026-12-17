import { KNOWN_ZEROS } from "../../math/specialFunctions";

// Extra heights are numerical estimates. Keep the original verified table intact.
export const MAX_HEIGHT = 9878;
export async function loadHeights(): Promise<readonly number[]> {
  const extra = (await import("./phaseHeights.json")).default;
  return [...KNOWN_ZEROS, ...extra];
}
export function lower(a: readonly number[], x: number) {
  let l = 0, r = a.length;
  while (l < r) {
    const m = (l+r) >>> 1;
    if (a[m] < x) l = m+1;
    else r = m;
  }
  return l;
}
export function entry(a: readonly number[], k: number) {
  return {signedIdx:k, gamma: Math.sign(k)*a[Math.abs(k)-1], label:(k<0 ? "ρ̄" : "ρ")+Math.abs(k)};
}
export function nearest(a: readonly number[], t: number, both: boolean) {
  const x = both ? Math.abs(t) : t;
  let j = Math.min(lower(a,x),a.length-1);
  if(j && x-a[j-1] <= a[j]-x) j--;
  return (both && t<0 ? -1 : 1)*(j+1);
}
export function windowZeros(a: readonly number[], lo: number, hi: number) {
  const out = [];
  for(let i=lower(a,-hi); i<a.length && a[i]<=-lo; i++) out.push(entry(a,-i-1));
  out.reverse();
  for(let i=lower(a,lo); i<a.length && a[i]<=hi; i++) out.push(entry(a,i+1));
  return out;
}
