import { it, expect } from "vitest";
import {
  compareAt,
  energies,
  spectrum,
  modular,
  scan,
  smoothBirth,
  rotations3d,
} from "../geometryComparison";
import {
  continuousChain,
  syncedChain,
  sampleLayers,
} from "../continuousLayers";

it("distinguishes internal agreement from cancellation", () => {
  expect(energies([{ x: 0, y: 0 }]).coherence).toBeNull();
  expect(
    energies([
      { x: 1, y: 0 },
      { x: -1, y: 0 },
    ]),
  ).toEqual({
    dx: 0,
    dy: 0,
    global: 0,
    individual: 2,
    interference: -2,
    coherence: 0,
  });
});
it("matches rendered tips, pairwise interference, inversion and Parseval", () => {
  for (const moving of [true, false])
    for (const x of [
      1, 3.5, 4, 8.5, 9, 10, 13, 16, 122, 327, 960.77, 961, 1000,
    ]) {
      const c = compareAt(x, moving),
        f = spectrum(c);
      const h = continuousChain(x, sampleLayers(x, "integer", 1), moving),
        s = syncedChain(x, moving);
      expect(c.global).toBeCloseTo((h.re - s.re) ** 2 + (h.im - s.im) ** 2, 10);
      let cross = 0;
      c.rows.forEach(({ delta: v }, j) =>
        c.rows
          .slice(0, j)
          .forEach(({ delta: w }) => (cross += 2 * (v.x * w.x + v.y * w.y))),
      );
      expect(c.interference).toBeCloseTo(cross, 10);
      expect(f.error).toBeLessThan(1e-11);
      expect(f.parseval).toBeLessThan(1e-10);
      expect(f.powers[0] * c.rows.length).toBeCloseTo(c.global, 10);
    }
});
it("finds equal moduli with unequal internal energy", () => {
  const r = scan(true);
  expect(r.collisions).toContainEqual([10, 13]);
  expect(r.sameVector).not.toContainEqual([10, 13]);
  for (const n of [10, 13])
    expect(r.samples[n - 1].global).toBeCloseTo(
      2 - 2 * Math.cos(Math.PI / 12),
      12,
    );
  expect(r.closest?.x).toBe(122);
  expect(scan(false).closest?.x).toBe(327);
});
it("keeps the unit separate and uses exact remainders", () => {
  expect(modular(1).clocks).toHaveLength(0);
  expect(modular(13).product).toBeGreaterThan(0);
  expect(modular(9).product).toBe(0);
  expect(modular(12).clocks[0].u).toBeCloseTo(Math.log(3));
});
it("preserves birth endpoints and quaternion norm", () => {
  expect([8, 8.5, 9].map((x) => smoothBirth(x).w)).toEqual([0, 0.5, 1]);
  expect(Math.hypot(...rotations3d(12, true))).toBeCloseTo(1);
  expect(rotations3d(5, true)).not.toEqual(rotations3d(5, false));
});
