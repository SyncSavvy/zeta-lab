import { layerDials, layerVectorPath } from "./layerRotation";

export const maxTime = 1000;
export type Grid = "integer" | "fraction" | "real";

// Restricted grammar: numbers, constants, square roots, arithmetic and parentheses.
export function parseTime(input: string, minimum: 0 | 1 = 1): number | null {
  if (!input || input.length > 80) return null;
  const source = input
    .toLowerCase()
    .replaceAll(",", ".")
    .replaceAll("π", "pi")
    .replaceAll("√", "sqrt")
    .replaceAll("×", "*")
    .replaceAll("÷", "/");
  const tokens = source.match(/\d+\.?\d*|\.\d+|sqrt|pi|\S/g) ?? [];
  let i = 0;
  function atom(): number {
    const s = tokens[i++];
    if (s === "(") {
      const v = sum();
      return tokens[i++] === ")" ? v : NaN;
    }
    if (s === "-") return -atom();
    if (s === "+") return atom();
    if (s === "sqrt") return Math.sqrt(atom());
    if (s === "pi") return Math.PI;
    if (s === "e") return Math.E;
    return Number(s);
  }
  function product() {
    let v = atom();
    while (["*", "/", "pi", "e", "sqrt", "("].includes(tokens[i])) {
      if (tokens[i] === "/") {
        i++;
        v /= atom();
      } else {
        if (tokens[i] === "*") i++;
        v *= atom();
      }
    }
    return v;
  }
  function sum() {
    let v = product();
    while (tokens[i] === "+" || tokens[i] === "-")
      v += tokens[i++] === "+" ? product() : -product();
    return v;
  }
  const x = sum();
  return i === tokens.length && x >= minimum && x <= maxTime ? x : null;
}

export function sampleLayers(x: number, grid: Grid, resolution: number) {
  const layers: number[] = [];
  for (let j = 1; j * j <= x; j++) layers.push(j);
  if (grid === "integer") return layers;
  // Keep the integer landmarks in both finer grids for direct comparison.
  const step = (grid === "real" ? Math.SQRT2 : 1) / resolution;
  for (let j = 1; j * step <= Math.sqrt(x) + 1e-12; j++) {
    const a = j * step;
    if (a > 1 && !Number.isInteger(a)) layers.push(a);
  }
  return layers.sort((a, b) => a - b);
}

export function continuousPhase(a: number, x: number) {
  const turns = Math.max(0, (x - a * a) / a);
  const nearest = Math.round(turns);
  const q = Math.abs(turns - nearest) < 1e-10 ? nearest : turns;
  return {
    angle: ((q % 4) * Math.PI) / 2,
    age: q < 1 ? Infinity : (q - Math.floor(q)) * a,
    multiple: Math.abs(x / a - Math.round(x / a)) < 1e-10,
  };
}

// At birth each link faces east. Only rotations since a² are inherited.
// The moving frame turns at the sum of the sampled angular velocities.
export function continuousChain(
  x: number,
  layers: readonly number[],
  moving = true,
) {
  let rate = 0,
    re = 0,
    im = 0;
  const steps = layers.map((a) => {
    rate += 1 / a;
    const q = Math.max(0, x - a * a) * (moving ? rate : 1 / a);
    const angle = ((q % 4) * Math.PI) / 2;
    const from = { x: re, y: im };
    re += Math.cos(angle);
    im += Math.sin(angle);
    return { a, from, to: { x: re, y: im } };
  });
  return { steps, re, im, length: Math.hypot(re, im) };
}

// Only the last unit of time before a multiple advances a local dial.
export function syncedPhase(a: number, x: number) {
  const n = Math.floor(x);
  const k = Math.floor(n / a) - a;
  const q = k + ((n + 1) % a === 0 ? x - n : 0);
  return {
    angle: ((q % 4) * Math.PI) / 2,
    age: k > 0 ? x - (k + a) * a : Infinity,
    multiple: x % a === 0,
  };
}

// Use the discrete renderer's unwrapped turns, including simultaneous events.
// Its newborn already faces east. Only its length needs interpolation.
export function syncedChain(x: number, moving = true) {
  const n = Math.floor(x);
  const end = Math.ceil(x);
  const progress = x === n ? 1 : x - n;
  const path = layerVectorPath(
    layerDials(end).dials,
    "chain",
    "born",
    moving,
    progress,
    n,
  );
  const last = path.steps[path.steps.length - 1];
  if (end !== n && last.a ** 2 === end) {
    last.to.x = last.from.x + progress;
    path.re = last.to.x;
    path.length = Math.hypot(path.re, path.im);
  }
  return path;
}

type Tip = { re: number; im: number };
export function tipDifference(harmonic: Tip, synced: Tip) {
  const x = harmonic.re - synced.re,
    y = harmonic.im - synced.im;
  const length = Math.hypot(x, y);
  return length < 1e-10
    ? { x: 0, y: 0, length: 0, degrees: null }
    : {
        x,
        y,
        length,
        degrees: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360,
      };
}
