import { it, expect } from "vitest";
import { naturalFrame, energy, vertices } from "../naturalDynamics";
it("matches actual rotating-frame deformation and the first energy classes", () => {
  const prime = (x: number) => {
    for (let i = 2; i * i <= x; i++) if (x % i === 0) return false;
    return x >= 2;
  };
  for (let n = 2; n <= 2500; n++) {
    const m = Math.floor(Math.sqrt(n)),
      v = naturalFrame(n),
      prev = naturalFrame(n - 1),
      E = energy(n);
    const direct = prev.reduce(
      (sum, d, i) => sum + [0, 2, 4, 2][(v[i].q - d.q) % 4],
      v.length - prev.length,
    );
    expect([v[0].q, E, E === 0, E === 1, E === 2, E === 4]).toEqual([
      0,
      direct,
      prime(n),
      m * m === n && prime(m),
      n === 6 || n === 8 || (m * (m + 2) === n && prime(m) && prime(m + 2)),
      n === 10 ||
        n === 14 ||
        ((m - 1) * (m + 3) === n && prime(m - 1) && prime(m + 3)),
    ]);
  }
});
it("keeps the tip fixed in the 13 to 14 transition despite an internal turn", () => {
  const tip = (n: number) => vertices(naturalFrame(n).map((d) => d.q)).at(-1);
  expect(tip(13)).toEqual(tip(14));
  expect(energy(14)).toBe(4);
  expect(naturalFrame(12).map((d) => d.rotation)).toEqual(["↓", "→", "↑"]);
});
