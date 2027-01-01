export type ChainMode = "fixed" | "joint" | "distance";
export const zetaValues = [0, 0, Math.PI ** 2 / 6, 1.202056903159594, Math.PI ** 4 / 90,
  1.03692775514337, Math.PI ** 6 / 945];

// All layers exist on both sides of zero. Time is an arithmetic parameter.
export function pendulum(mode: ChainMode, count: number, time: number, origin = 0, order = 2) {
  let x = 0, y = 0, accumulated = 0, loss = 0, energy = 0, moment = 0;
  const rods = [];
  for (let a = 1; a <= count; a++) {
    const rate = Math.PI / (2 * a);
    const local = time * rate;
    accumulated += local;
    const angle = origin * Math.PI / 180 + (mode === "joint" ? accumulated : local);
    const length = mode === "distance" ? Math.SQRT2 * Math.abs(Math.abs(time) / a - a) : 1;
    x += length * Math.cos(angle);
    y += length * Math.sin(angle);
    // Avoid cancellation near zero. Loss is projected onto the initial axis.
    loss += 2 * Math.sin(local / 2) ** 2;
    energy += local ** 2 / 2;
    moment += (rate * 2 / Math.PI) ** order;
    rods.push({a, x, y, angle, length, rate, tangential: rate * length});
  }
  const estimate = time === 0 ? rods.reduce((s, r) => s + 1 / r.a ** 2, 0)
    : 8 * (mode === "joint" ? energy : loss) / (Math.PI * time) ** 2;
  return {x, y, rods, moment, loss, energy, estimate};
}

export const timeBounds = [32,100,500,1000,10_000,100_000,1_000_000];
export function timeBound(x: number, current: number) {
  return timeBounds.find(b => b >= Math.max(Math.abs(x),current)) ?? 1_000_000;
}

export function advanceTime(x:number, delta:number, bound:number, repeat:boolean) {
  const next = x + delta;
  if (!repeat) return Math.min(bound, Math.max(-bound, next));
  if (next >= -bound && next <= bound) return next;
  return ((next+bound) % (2*bound) + 2*bound) % (2*bound) - bound;
}

// Sample only the tip for the trace; avoid building hundreds of arrays of rods per frame.
export function tracePoint(mode:ChainMode,count:number,time:number,origin:number) {
  let x=0, y=0, cumulative=0;
  for(let a=1;a<=count;a++){
    const local=time*(Math.PI/(2*a));
    cumulative+=local;
    const angle=origin*Math.PI/180+(mode==="joint"?cumulative:local);
    const length=mode==="distance"?Math.SQRT2*Math.abs(Math.abs(time)/a-a):1;
    x+=length*Math.cos(angle);
    y+=length*Math.sin(angle);
  }
  return {x,y};
}
