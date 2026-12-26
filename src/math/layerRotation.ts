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
export function turnsAtBirth(a: number) {
  const known = birthTurns.get(a);
  if (known !== undefined) return known;
  let turns = 0;
  for (let j = 1; j < a; j++) turns += Math.floor(a * a / j) - j;
  birthTurns.set(a, turns);
  return turns;
}

// Preserve every inherited turn on single steps. For jumps, skip whole
// revolutions so a long slider move cannot cause a burst of rapid spins.
export function tweenTurns(target: number, delta: number, progress: number, jump: boolean) {
  return target - (1 - progress) * (jump ? delta % 4 : delta);
}

export function dialTurnDelta(d: LayerDial, previousN: number) {
  return previousN < d.a * d.a ? 0 : d.k - (Math.floor(previousN / d.a) - d.a);
}

/** Exact quarter turns at rest, with interpolation in either direction. */
export function layerVectorPath(
  dials: readonly LayerDial[],
  origin: VectorOrigin = "chain",
  scope: LayerVectorScope = "occupied",
  moving = false,
  progress = 1,
  previousN = dials[0]?.k,
) {
  let re = 0, im = 0, turns = 0, advancing = 0;
  const steps = [];
  const jump = Math.abs(dials[0]?.k + 1 - previousN) > 1;
  for (const d of dials) {
    // Filtering a link from the drawing does not stop its reference frame.
    turns += d.k;
    const delta = dialTurnDelta(d, previousN);
    advancing += delta;
    if (scope === "occupied" && !d.active) continue;
    const from = origin === "chain" ? { x: re, y: im } : { x: 0, y: 0 };
    const inherited = origin === "chain" && moving;
    const q = inherited ? turns - turnsAtBirth(d.a) : d.k;
    const rotation = previousN < d.a * d.a ? q :
      tweenTurns(q, inherited ? advancing : delta, progress, jump);
    const angle = (rotation % 4) * Math.PI / 2;
    const { x, y } = Number.isInteger(rotation)
      ? phase(rotation)
      : { x: Math.cos(angle), y: Math.sin(angle) };
    re += x;
    im += y;
    const to = { x: from.x + x, y: from.y + y };
    steps.push({ a: d.a, active: d.active, from, to });
  }
  return { steps, re, im, length: Math.hypot(re, im) };
}

/** Compare settled, complete moving chains, independently of playback direction. */
export function compareLayerChains(n: number) {
  if (n < 2) return null;
  const chain = (k: number) => layerVectorPath(layerDials(k).dials, "chain", "born", true);
  const previous = chain(n - 1), current = chain(n);
  const birth = current.steps.length > previous.steps.length;
  const joints: number[] = [];
  let D = Number(birth);
  const reference = previous.steps.map(({ a, from, to }) => {
    const step = current.steps[a - 1];
    const dx = step.to.x - step.from.x + (to.y - from.y);
    const dy = step.to.y - step.from.y - (to.x - from.x);
    D += dx * dx + dy * dy;
    // A local turn changes the angle at the joint. Inherited turns do not.
    if (a > 1 && step.active) joints.push(a);
    return { x: -to.y, y: to.x };
  });
  const sameTip = current.re === -previous.im && current.im === previous.re;
  return { D, joints, birth, reference, sameTip };
}
