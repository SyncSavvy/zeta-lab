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
