export const rotations = {
  degrees: "θ = 90° · k",
  rotation: "θ = kπ/2 (mod 2π)",
  complex: "z = iᵏ",
  spiral: "z = k√2 · iᵏ",
};
export type RotationMode = keyof typeof rotations;

export function phase(k: number) {
  const q = k % 4;
  const x = [1, 0, -1, 0][q],
    y = [0, 1, 0, -1][q];
  const unit = ["1", "i", "−1", "−i"][q];
  const radius = k === 1 ? "√2" : k + "√2";
  return {
    degrees: 90 * k + "°",
    rotation: ["→", "↑", "←", "↓"][q],
    complex: unit,
    spiral: k === 0 ? "0" : (q >= 2 ? "−" : "") + radius + (q % 2 ? "i" : ""),
    x,
    y,
  };
}

// Between occupations a dial holds its last phase. Only occupied layers contribute.
export function layerDials(n: number) {
  const dials = [];
  let re = 0,
    im = 0;
  for (let a = 1; a * a <= n; a++) {
    const k = Math.floor(n / a) - a,
      active = n % a === 0;
    const p = phase(k);
    if (active) {
      re += p.x;
      im += p.y;
    }
    dials.push({ a, k, active, ...p });
  }
  return { dials, re, im };
}


export type LayerDial = ReturnType<typeof layerDials>["dials"][number];
export type VectorOrigin = "chain" | "common";
export type LayerVectorScope = "occupied" | "born";

// Each arrow starts east. Subtract the parent rotations already completed
// at its birth, so only later turns are inherited, even after a direct jump.
const birthTurns = new Map<number, number>();
function turnsAtBirth(a: number) {
  const known = birthTurns.get(a);
  if (known !== undefined) return known;
  let turns = 0;
  for (let j = 1; j < a; j++) turns += Math.floor(a * a / j) - j;
  birthTurns.set(a, turns);
  return turns;
}

/** Exact quarter turns at rest. Interpolate only the current forward step. */
export function layerVectorPath(
  dials: readonly LayerDial[],
  origin: VectorOrigin = "chain",
  scope: LayerVectorScope = "occupied",
  moving = false,
  progress = 1,
) {
  let re = 0, im = 0, turns = 0, advancing = 0;
  const steps = [];
  for (const d of dials) {
    // Filtering a link from the drawing does not stop its reference frame.
    turns += d.k;
    if (d.active) advancing++;
    if (scope === "occupied" && !d.active) continue;
    const from = origin === "chain" ? { x: re, y: im } : { x: 0, y: 0 };
    let { x, y } = d;
    if (origin === "chain" && moving) {
      const q = turns - turnsAtBirth(d.a);
      if (progress === 1 || d.k === 0 && d.active) {
        ({ x, y } = phase(q));
      } else {
        const angle = (q % 4 - (1 - progress) * advancing) * Math.PI / 2;
        x = Math.cos(angle);
        y = Math.sin(angle);
      }
    }
    re += x;
    im += y;
    const to = { x: from.x + x, y: from.y + y };
    steps.push({ a: d.a, active: d.active, from, to });
  }
  return { steps, re, im, length: Math.hypot(re, im) };
}
