import { describe, expect, it } from "vitest";
import {
  buildHelicalFieldCsv,
  classifyPositiveIntegerBigInt,
  computeMisalignment,
  evaluateHelicalFieldState,
  evaluateHelicalLayer,
  evaluateIsometricUnrollPoint,
  getCycloidArchMetrics,
  getHelicalRadius,
  getRollingRadius,
  isExactDivisorBigInt,
  sampleEvolutionTrail,
  sampleHelicalStaircase,
  sampleHelixCurve,
  type HelicalRadiusConvention,
} from "../helicalField";

describe("Multiplicative Helical Field — Mathematical Core & Acceptance Criteria", () => {
  it("matches mandatory n = 12 acceptance benchmark exactly", () => {
    const { summary, layers } = evaluateHelicalFieldState(12, "visual_separation");
    expect(summary.kind).toBe("composite");
    expect(summary.divisorLayerCount).toBe(3);
    expect(summary.maxHeight).toBeCloseTo(2.75, 14);
    expect(summary.maxQuarterTurns).toBe(11);
    expect(layers.length).toBe(3);

    // Layer 1: 990°, z = 2.75, #38BDF8
    expect(layers[0].a).toBe(1);
    expect(layers[0].thetaDeg).toBeCloseTo(990, 12);
    expect(layers[0].thetaModDeg).toBeCloseTo(270, 12);
    expect(layers[0].z).toBeCloseTo(2.75, 14);
    expect(layers[0].status).toBe("divisor");
    expect(layers[0].color).toBe("#38BDF8");
    expect(layers[0].radius).toBeCloseTo(1, 14);

    // Layer 2: 360°, z = 1, #A78BFA
    expect(layers[1].a).toBe(2);
    expect(layers[1].thetaDeg).toBeCloseTo(360, 12);
    expect(layers[1].thetaModDeg).toBeCloseTo(0, 12);
    expect(layers[1].z).toBeCloseTo(1, 14);
    expect(layers[1].status).toBe("divisor");
    expect(layers[1].color).toBe("#A78BFA");
    expect(layers[1].radius).toBeCloseTo(1 / Math.SQRT2, 14);

    // Layer 3: 90°, z = 0.25, #FBBF24
    expect(layers[2].a).toBe(3);
    expect(layers[2].thetaDeg).toBeCloseTo(90, 12);
    expect(layers[2].thetaModDeg).toBeCloseTo(90, 12);
    expect(layers[2].z).toBeCloseTo(0.25, 14);
    expect(layers[2].status).toBe("divisor");
    expect(layers[2].color).toBe("#FBBF24");
    expect(layers[2].radius).toBeCloseTo(1 / Math.sqrt(3), 14);
  });

  it("matches top-down XY phase field reference for n = 28", () => {
    const { layers } = evaluateHelicalFieldState(28, "visual_separation");
    expect(layers.length).toBe(5);
    const expected = [
      { a: 1, status: "divisor", modDeg: 270 },
      { a: 2, status: "divisor", modDeg: 0 },
      { a: 3, status: "intermediate", modDeg: 210 },
      { a: 4, status: "divisor", modDeg: 270 },
      { a: 5, status: "intermediate", modDeg: 54 },
    ];
    for (let i = 0; i < expected.length; i++) {
      expect(layers[i].a).toBe(expected[i].a);
      expect(layers[i].status).toBe(expected[i].status);
      expect(layers[i].thetaModDeg).toBeCloseTo(expected[i].modDeg, 10);
    }
  });

  it("validates all mandatory benchmark integers: 1, 2, 3, 4, 6, 9, 12, 16, 19, 20, 21, 22, 23, 25, 36, 120", () => {
    const cases: { n: number; kind: "one" | "prime" | "composite"; sq: boolean; divLayers: number }[] = [
      { n: 1, kind: "one", sq: true, divLayers: 1 },
      { n: 2, kind: "prime", sq: false, divLayers: 1 },
      { n: 3, kind: "prime", sq: false, divLayers: 1 },
      { n: 4, kind: "composite", sq: true, divLayers: 2 },
      { n: 6, kind: "composite", sq: false, divLayers: 2 },
      { n: 9, kind: "composite", sq: true, divLayers: 2 },
      { n: 12, kind: "composite", sq: false, divLayers: 3 },
      { n: 16, kind: "composite", sq: true, divLayers: 3 },
      { n: 19, kind: "prime", sq: false, divLayers: 1 },
      { n: 20, kind: "composite", sq: false, divLayers: 3 },
      { n: 21, kind: "composite", sq: false, divLayers: 2 },
      { n: 22, kind: "composite", sq: false, divLayers: 2 },
      { n: 23, kind: "prime", sq: false, divLayers: 1 },
      { n: 25, kind: "composite", sq: true, divLayers: 2 },
      { n: 36, kind: "composite", sq: true, divLayers: 5 },
      { n: 120, kind: "composite", sq: false, divLayers: 8 },
    ];

    for (const c of cases) {
      const { summary, layers } = evaluateHelicalFieldState(c.n, "visual_separation", {
        includeUnbornExtra: 1,
      });
      expect(summary.kind).toBe(c.kind);
      expect(summary.isPerfectSquare).toBe(c.sq);
      expect(summary.divisorLayerCount).toBe(c.divLayers);

      // Verify exact birth at squares and unborn status for a > sqrt(n)
      const unbornLayer = layers.find((l) => l.a === summary.sqrtFloor + 1);
      expect(unbornLayer?.status).toBe("unborn");
      expect(unbornLayer?.born).toBe(false);

      if (c.sq) {
        const birthLayer = layers.find((l) => l.a === summary.sqrtFloor)!;
        expect(birthLayer.isBirth).toBe(true);
        expect(birthLayer.k).toBe(0);
        expect(birthLayer.thetaRad).toBe(0);
        expect(birthLayer.z).toBe(0);
        expect(birthLayer.status).toBe("divisor");
      }

      // Exact divisor alignment <=> BigInt divisibility <=> D_a(n) === 0
      for (const l of layers.filter((x) => x.born)) {
        const exactDiv = isExactDivisorBigInt(c.n, l.a);
        expect(l.status === "divisor").toBe(exactDiv);
        if (exactDiv) {
          expect(l.misalignment).toBe(0);
          expect(Math.abs(l.thetaModDeg % 90)).toBeLessThan(1e-10);
        } else {
          expect(l.misalignment).toBeGreaterThan(0);
        }
      }
    }
  });

  it("verifies constant phase offset φ_a(x) − θ_a(x) = πa/2 for continuous and integer x", () => {
    for (const x of [1, 4.35, 9, 12, 27.8, 120]) {
      for (let a = 1; a <= 10; a++) {
        const layer = evaluateHelicalLayer(x, a, "visual_separation");
        expect(layer.phiRad - layer.thetaRad).toBeCloseTo((Math.PI * a) / 2, 12);
        expect(layer.phaseOffsetRad).toBeCloseTo((Math.PI * a) / 2, 14);
      }
    }
  });

  it("conserves exact 3D arc length under cylindrical unrolling across all 3 radius conventions", () => {
    const conventions: HelicalRadiusConvention[] = ["visual_separation", "unit", "rolling"];
    for (const conv of conventions) {
      expect(getHelicalRadius(4, conv)).toBeCloseTo(
        conv === "visual_separation" ? 0.5 : conv === "unit" ? 1 : 8 / Math.PI,
        14
      );
      for (const a of [1, 2, 3, 4]) {
        const layer = evaluateHelicalLayer(36, a, conv);
        // Exact analytical equality: S_3D === √(s² + z²)
        expect(layer.helixArcLength).toBeCloseTo(layer.unrolledLength, 12);

        // Numerical polygonal arc-length check along dense sampled 3D helix
        const pts = sampleHelixCurve(layer, 60);
        let polyLen = 0;
        for (let i = 1; i < pts.length; i++) {
          polyLen += Math.hypot(
            pts[i].x - pts[i - 1].x,
            pts[i].y - pts[i - 1].y,
            pts[i].z - pts[i - 1].z
          );
        }
        expect(polyLen).toBeCloseTo(layer.helixArcLength, 2);
      }
    }
  });

  it("verifies no-slip rolling geometry R_a = 2a/π, C_a = 4a, cusps and peaks", () => {
    for (let a = 1; a <= 8; a++) {
      const r = getRollingRadius(a);
      expect(r).toBeCloseTo((2 * a) / Math.PI, 14);
      const atCusp = evaluateHelicalLayer(4 * a, a, "rolling");
      expect(atCusp.angularVelocity * r).toBeCloseTo(1, 14); // no-slip ω·R = 1
      expect(atCusp.cycloidTip.x).toBeCloseTo(4 * a, 12);
      expect(atCusp.cycloidTip.y).toBeCloseTo(0, 12);

      const atPeak = evaluateHelicalLayer(2 * a, a, "rolling");
      expect(atPeak.cycloidTip.y).toBeCloseTo(2 * r, 12);
    }
  });

  it("builds discrete 90° staircase, temporal evolution trail, and CSV export cleanly", () => {
    const l1 = evaluateHelicalLayer(12, 1, "visual_separation");
    const stair = sampleHelicalStaircase(l1);
    expect(stair[0]).toEqual({ x: 1, y: 0, z: 0 });
    const last = stair[stair.length - 1];
    expect(last.z).toBeCloseTo(2.75, 13);
    expect(last.x).toBeCloseTo(l1.tip.x, 12);
    expect(last.y).toBeCloseTo(l1.tip.y, 12);

    const trail = sampleEvolutionTrail(2, 4, 12, "visual_separation");
    expect(trail.length).toBeGreaterThan(10);
    expect(trail[0].z).toBeCloseTo(0, 12);
    expect(trail[trail.length - 1].z).toBeCloseTo(1, 12);

    const { layers } = evaluateHelicalFieldState(12, "visual_separation");
    const csv = buildHelicalFieldCsv(layers);
    expect(csv.split("\n").length).toBe(4); // header + 3 layers
    expect(csv).toContain("phi_minus_theta_deg");
  });

  it("matches an independent sieve for BigInt primality classification across 2..10,000", () => {
    const LIMIT = 10_000;
    const sieve = new Uint8Array(LIMIT + 1);
    sieve.fill(1, 2);
    for (let p = 2; p * p <= LIMIT; p++) {
      if (sieve[p]) for (let m = p * p; m <= LIMIT; m += p) sieve[m] = 0;
    }
    let primes = 0;
    for (let n = 2; n <= LIMIT; n++) {
      const cls = classifyPositiveIntegerBigInt(n);
      const isP = sieve[n] === 1;
      expect(cls.kind === "prime").toBe(isP);
      if (isP) primes++;
    }
    expect(primes).toBe(1229); // exact π(10,000)
    expect(computeMisalignment(12, 3)).toBe(0);
    expect(computeMisalignment(19, 3)).toBeGreaterThan(0.5);
  });

  it("satisfies Section 14 & 15 cycloidal integration acceptance criteria (n=12 rolling phases, 2-adic 1:2:4, R_a·θ_a = x - a², misalignment invariance, 4 cardinals & isometric unroll)", () => {
    // 1. Section 14 n = 12 table: helical phase, rolling phase, height
    const { layers } = evaluateHelicalFieldState(12, "rolling");
    expect(layers[0].thetaDeg).toBeCloseTo(990, 12);
    expect((layers[0].phiRad * 180) / Math.PI).toBeCloseTo(1080, 12);
    expect(layers[0].z).toBeCloseTo(2.75, 14);
    expect(layers[0].cardinalKind).toBe("cusp"); // 12 mod 4 = 0

    expect(layers[1].thetaDeg).toBeCloseTo(360, 12);
    expect((layers[1].phiRad * 180) / Math.PI).toBeCloseTo(540, 12);
    expect(layers[1].z).toBeCloseTo(1, 14);
    expect(layers[1].cardinalKind).toBe("max_height"); // 12/2 = 6 ≡ 2 (mod 4)

    expect(layers[2].thetaDeg).toBeCloseTo(90, 12);
    expect((layers[2].phiRad * 180) / Math.PI).toBeCloseTo(360, 12);
    expect(layers[2].z).toBeCloseTo(0.25, 14);
    expect(layers[2].cardinalKind).toBe("cusp"); // 12/3 = 4 ≡ 0 (mod 4)

    // 2. Exact cylindrical unrolling identity R_a · θ_a(x) === x - a² when ρ_a = R_a = 2a/π
    for (const x of [4, 9, 12, 19.7, 36]) {
      for (let a = 1; a <= 5; a++) {
        const l = evaluateHelicalLayer(x, a, "rolling");
        expect(l.rollingRadius * l.thetaRad).toBeCloseTo(x - a * a, 12);
        if (l.born) expect(l.unrolledS).toBeCloseTo(x - a * a, 12);

        // 3. Misalignment phase-shift invariance: sin²(πx/a) = sin²(2φ_a) = sin²(2θ_a)
        const dBase = Math.sin((Math.PI * x) / a) ** 2;
        const dPhi = Math.sin(2 * l.phiRad) ** 2;
        const dTheta = Math.sin(2 * l.thetaRad) ** 2;
        expect(dPhi).toBeCloseTo(dBase, 12);
        expect(dTheta).toBeCloseTo(dBase, 12);
      }
    }

    // 4. Preset A 2-adic hierarchy proportions: 1:2:4 radii/heights/periods and 4:2:1 arches on [0, 16]
    const m1 = getCycloidArchMetrics(1, "dyadic");
    const m2 = getCycloidArchMetrics(2, "dyadic");
    const m3 = getCycloidArchMetrics(3, "dyadic");
    expect(m2.radius / m1.radius).toBeCloseTo(2, 14);
    expect(m3.radius / m1.radius).toBeCloseTo(4, 14);
    expect(m2.maxHeight / m1.maxHeight).toBeCloseTo(2, 14);
    expect(m3.maxHeight / m1.maxHeight).toBeCloseTo(4, 14);
    expect(m1.circumference).toBe(4);
    expect(m2.circumference).toBe(8);
    expect(m3.circumference).toBe(16);
    expect([16 / m1.circumference, 16 / m2.circumference, 16 / m3.circumference]).toEqual([4, 2, 1]);

    // 5. Four cardinal states along multiplicative cycloid: 0, a, 2a, 3a, 4a -> heights 0, R_a, 2R_a, R_a, 0
    for (const a of [1, 2, 3]) {
      const r = getRollingRadius(a);
      expect(evaluateHelicalLayer(a, a, "rolling").cycloidTip.y).toBeCloseTo(r, 12);
      expect(evaluateHelicalLayer(2 * a, a, "rolling").cycloidTip.y).toBeCloseTo(2 * r, 12);
      expect(evaluateHelicalLayer(3 * a, a, "rolling").cycloidTip.y).toBeCloseTo(r, 12);
      expect(evaluateHelicalLayer(4 * a, a, "rolling").cycloidTip.y).toBeCloseTo(0, 12);
    }

    // 6. Exact isometric cylinder-to-plane unrolling preserves intrinsic arc length for every alpha ∈ [0, 1]
    const rho = 1.25;
    const uMax = 6;
    const exactLen = Math.hypot(rho * ((Math.PI * uMax) / 2), uMax / 4);
    for (const alpha of [0, 0.25, 0.5, 0.75, 1]) {
      const steps = 400;
      let poly = 0;
      let prev = evaluateIsometricUnrollPoint(0, rho, alpha);
      for (let i = 1; i <= steps; i++) {
        const cur = evaluateIsometricUnrollPoint((uMax * i) / steps, rho, alpha);
        poly += Math.hypot(cur.x - prev.x, cur.y - prev.y, cur.z - prev.z);
        prev = cur;
      }
      expect(poly).toBeCloseTo(exactLen, 2);
    }
  });
});
