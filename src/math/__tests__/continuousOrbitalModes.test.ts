import { describe, expect, it } from "vitest";
import {
  evaluatePerpendicularOrbitals,
  formatUnitComplex,
} from "../continuousOrbitalModes";
import { evaluatePerpendicularSystem } from "../perpendicularFrames";

describe("Continuous Dynamics — Orbital Angle Modes & Birth Representation", () => {
  it("at x = 9 (Referenciais perpendiculares), own phase gives a=1→0°, a=2→225°, a=3→0° while vector path gives 0°, 315°, 45°", () => {
    const own = evaluatePerpendicularOrbitals(9, "own");
    expect(own.map((r) => r.a)).toEqual([1, 2, 3]);
    expect(own[0].orbital.displayDeg).toBeCloseTo(0, 8);
    expect(own[1].orbital.displayDeg).toBeCloseTo(225, 8);
    expect(own[2].orbital.displayDeg).toBeCloseTo(0, 8);
    // Newborn layer a=3 has zero trail arc at exact birth x=9
    expect(own[2].orbital.trailDeltaRad).toBeCloseTo(0, 10);
    expect(formatUnitComplex(own[2].orbital.displayAngleRad, true)).toBe("1");

    // Right vector path & absolute orbital mode remain unchanged: 0°, 315°, 45°
    const abs = evaluatePerpendicularOrbitals(9, "absolute");
    expect(abs[0].orbital.displayDeg).toBeCloseTo(0, 8);
    expect(abs[1].orbital.displayDeg).toBeCloseTo(315, 8);
    expect(abs[2].orbital.displayDeg).toBeCloseTo(45, 8);

    const sys = evaluatePerpendicularSystem(9);
    expect((sys.steps[0].absolutePrincipalRad * 180) / Math.PI).toBeCloseTo(0, 8);
    expect((sys.steps[1].absolutePrincipalRad * 180) / Math.PI).toBeCloseTo(315, 8);
    expect((sys.steps[2].absolutePrincipalRad * 180) / Math.PI).toBeCloseTo(45, 8);

    // Relative-to-previous mode: α_a(x) = π/2 + φ_a(x) -> a=3 born at 90°
    const rel = evaluatePerpendicularOrbitals(9, "relative");
    expect(rel[2].orbital.displayDeg).toBeCloseTo(90, 8);
  });

  it("at x = 9.011, a = 3 gives ~0.33° in own phase and ~46.815° in absolute path with frame-consistent trails", () => {
    const own = evaluatePerpendicularOrbitals(9.011, "own");
    const abs = evaluatePerpendicularOrbitals(9.011, "absolute");
    const rel = evaluatePerpendicularOrbitals(9.011, "relative");

    const a3Own = own[2].orbital;
    const a3Abs = abs[2].orbital;
    const a3Rel = rel[2].orbital;

    // φ_3(9.011) = (π/6) * 0.011 rad = 30° * 0.011 = 0.33°
    expect(a3Own.displayDeg).toBeCloseTo(0.33, 6);
    expect(a3Own.ownDeg).toBeCloseTo(0.33, 6);
    // Θ_3(9.011) = 46.815°
    expect(a3Own.absoluteDeg).toBeCloseTo(46.815, 6);
    expect(a3Abs.displayDeg).toBeCloseTo(46.815, 6);
    // α_3(9.011) = 90° + 0.33° = 90.33°
    expect(a3Rel.displayDeg).toBeCloseTo(90.33, 6);

    // Trails match the angular velocity of the active frame (no stale carry-over)
    expect(a3Own.trailDeltaRad).toBeCloseTo((Math.PI / 6) * 0.011, 9);
    expect(a3Abs.trailDeltaRad).toBeCloseTo((Math.PI / 2) * (1 + 0.5 + 1 / 3) * 0.011, 9);
    expect(a3Abs.trailDeltaRad).toBeGreaterThan(a3Own.trailDeltaRad);
  });

  it("every new layer at births x = 1, 4, 9, 16, 25, 36, 49 starts at exact 0° in own phase while vector path stays perpendicular", () => {
    const births = [1, 4, 9, 16, 25, 36, 49];
    for (const xBirth of births) {
      const a = Math.round(Math.sqrt(xBirth));
      const own = evaluatePerpendicularOrbitals(xBirth, "own");
      const rel = evaluatePerpendicularOrbitals(xBirth, "relative");
      const newbornOwn = own[own.length - 1];
      const newbornRel = rel[rel.length - 1];

      expect(newbornOwn.a).toBe(a);
      expect(newbornOwn.orbital.displayDeg).toBeCloseTo(0, 8);
      expect(newbornOwn.orbital.ownDeg).toBeCloseTo(0, 8);
      expect(newbornOwn.orbital.trailDeltaRad).toBeCloseTo(0, 10);
      expect(newbornOwn.orbital.ownPeriod).toBe(4 * a);
      expect(newbornOwn.orbital.birthX).toBe(xBirth);

      expect(newbornRel.orbital.displayDeg).toBeCloseTo(90, 8);

      // Right vector path perpendicularity untouched
      const sys = evaluatePerpendicularSystem(xBirth);
      const lastStep = sys.steps[sys.steps.length - 1];
      if (a >= 2) {
        expect(lastStep.dotWithPrev).toBeCloseTo(0, 10);
        expect(lastStep.detWithPrev).toBeCloseTo(1, 10);
      }
    }
  });
});
