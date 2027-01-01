import { getParesDivisores } from "./divisor";

export type Base = { a: number; b: number; sum: number; span: number };
const base = (a: number, b: number): Base => ({ a, b, sum: a + b, span: b - a });

// Each parallel chord has length √2·span and lies on x+y=sum.
function area(outer: Base, inner: Base) {
  return (outer.span + inner.span) * (outer.sum - inner.sum) / 2;
}

export function trapezoids(n: number) {
  if (!Number.isSafeInteger(n) || n < 1 || n > 1_000_000) throw new RangeError("Expected 1 ≤ n ≤ 1000000");
  const bases = getParesDivisores(n).map(([a,b]) => base(a,b));
  let total = 0;
  const regions = bases.slice(1).map((inner,i) => {
    const outer = bases[i];
    const size = area(outer, inner);
    total += size;
    const center = (outer.sum + inner.sum) / 2;
    return {
      outer, inner, size, total, center,
      radius: Math.hypot(outer.a-center, outer.b-center),
      height: (outer.sum - inner.sum) / Math.SQRT2,
      side: Math.hypot(inner.a - outer.a, inner.b - outer.b),
      triangle: inner.span === 0,
    };
  });
  const continuous = (n*n-1)/2 - n*Math.log(n);
  return {n, bases, regions, total, continuous, gap: continuous-total,
    efficiency: n === 1 ? null : total / continuous};
}

// Start with the exact integer polygon. Add the diagonal point if missing,
// then bisect in log(x), keeping every original chord at every level.
export function refine(model: ReturnType<typeof trapezoids>, level: number) {
  const {n, bases} = model;
  if (!Number.isInteger(level) || level < 0 || level > 8) throw new RangeError("Invalid level");
  if (level === 0 || n === 1) return {nodes: bases, total: model.total};
  const nodes = [bases[0]];
  const root = Math.sqrt(n);
  const end = bases[bases.length-1].span === 0 ? bases : [...bases,base(root,root)];
  let total = 0;
  for (let i=1; i<end.length; i++) {
    const left = end[i-1], right = end[i];
    const parts = 2 ** level;
    for (let j=1; j<=parts; j++) {
      const x = left.a * (right.a / left.a) ** (j/parts);
      const next = j === parts ? right : base(x, n/x);
      total += area(nodes[nodes.length-1], next);
      nodes.push(next);
    }
  }
  return {nodes,total};
}
