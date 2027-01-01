import { describe, expect, it } from "vitest";
import { rollingPoint } from "./CycloidalKinematics";
import {
  classifyArithmeticNumber,
  computeTrailIntervals,
  evaluateLayerRow,
  evaluateRollingPoint,
  exactCardinalAlignment,
  findSpatialIntersections,
  getCycloidArchMetrics,
  layerSynchronizationPeriods,
  MAX_DYADIC_LAYER,
  variablePendulumLength,
} from "../../math/cycloidalKinematics";
import { evaluateIntegerLayerCell, formatIntegerLayerCell } from "../../math/integerLayers";

describe("cycloidal kinematics (preserved PR #40 suite)", () => {
  it("starts at the origin and returns at the full period", () => {
    for (const dyadic of [false, true]) {
      for (let a = 1; a <= 8; a++) {
        const p = rollingPoint(0, a, dyadic);
        expect(p.x).toBe(0);
        expect(p.y).toBe(0);
        expect(rollingPoint(2 * p.q, a, dyadic).y).toBeCloseTo(2 * p.r, 12);
        expect(rollingPoint(4 * p.q, a, dyadic).y).toBeCloseTo(0, 12);
        expect(rollingPoint(4 * p.q, a, dyadic).x).toBeCloseTo(4 * p.q, 12);
      }
    }
  });

  it("has odd horizontal and even vertical symmetry", () => {
    for (let a = 1; a <= 8; a++) {
      const p = rollingPoint(7.3, a);
      const m = rollingPoint(-7.3, a);
      expect(m.x).toBeCloseTo(-p.x, 12);
      expect(m.y).toBeCloseTo(p.y, 12);
    }
  });

  it("aligns precisely at integer multiples of the layer", () => {
    for (let n = -100; n <= 100; n++) {
      for (let a = 1; a <= 20; a++) {
        const k = rollingPoint(n, a).phase / (Math.PI / 2);
        expect(Math.abs(k - Math.round(k)) < 1e-9).toBe(n % a === 0);
      }
    }
  });
});

describe("variable divisor-distance pointers (preserved PR #40 suite)", () => {
  it("collapses at both signed square births", () => {
    for (let a = 1; a <= 8; a++) {
      for (const sign of [-1, 1]) {
        const n = sign * a * a;
        const p = rollingPoint(n, a, false, true);
        expect(p.length).toBe(0);
        expect(p.x).toBe(n);
        expect(p.y).toBe(p.r);
      }
    }
  });

  it("preserves the exact divisor distance and signed symmetry", () => {
    for (let a = 1; a <= 8; a++) {
      const p = rollingPoint(12, a, false, true);
      const m = rollingPoint(-12, a, false, true);
      expect(p.length).toBeCloseTo(Math.SQRT2 * Math.abs(12 / a - a), 12);
      expect(Math.hypot(p.x - 12, p.y - p.r)).toBeCloseTo(p.length, 12);
      expect(m.x).toBeCloseTo(-p.x, 12);
      expect(m.y).toBeCloseTo(p.y, 12);
    }
  });
});

describe("multiplicative & 2-adic geometry, cusps, arch formulas, and overflow protection", () => {
  it("verifies R_a, C_a, H_a, S_a, A_a for multiplicative and 2-adic models", () => {
    for (let a = 1; a <= 12; a++) {
      const mul = getCycloidArchMetrics(a, "multiplicative");
      expect(mul.radius).toBeCloseTo((2 * a) / Math.PI, 14);
      expect(mul.circumference).toBe(4 * a);
      expect(mul.maxHeight).toBeCloseTo((4 * a) / Math.PI, 14);
      expect(mul.arcLength).toBeCloseTo((16 * a) / Math.PI, 14);
      expect(mul.archArea).toBeCloseTo((12 * a * a) / Math.PI, 12);

      const dya = getCycloidArchMetrics(a, "dyadic");
      const pow2a = 2 ** a;
      expect(dya.radius).toBeCloseTo(pow2a / Math.PI, 12);
      expect(dya.circumference).toBe(2 ** (a + 1));
      expect(dya.maxHeight).toBeCloseTo((2 * pow2a) / Math.PI, 12);
    }

    // Overflow protection for huge 2-adic layer indices
    const huge = evaluateRollingPoint(100, 1200, "dyadic", false);
    expect(Number.isFinite(huge.r)).toBe(true);
    expect(Number.isFinite(huge.x)).toBe(true);
    expect(Number.isFinite(huge.y)).toBe(true);
    expect(huge.q).toBe(2 ** (MAX_DYADIC_LAYER - 1));
  });

  it("verifies trajectory continuity across origin and radial collapses", () => {
    const eps = 1e-4;
    for (const a of [1, 2, 3, 5]) {
      for (const center of [-a * a, 0, a * a]) {
        for (const variable of [false, true]) {
          const left = evaluateRollingPoint(center - eps, a, "multiplicative", variable);
          const mid = evaluateRollingPoint(center, a, "multiplicative", variable);
          const right = evaluateRollingPoint(center + eps, a, "multiplicative", variable);
          expect(Math.hypot(mid.x - left.x, mid.y - left.y)).toBeLessThan(0.05);
          expect(Math.hypot(right.x - mid.x, right.y - mid.y)).toBeLessThan(0.05);
        }
      }
    }
  });

  it("distinguishes radial collapse at (t=±a², y=R_a) from classical cusp at y=0", () => {
    for (let a = 1; a <= 8; a++) {
      const n = a * a;
      const row = evaluateLayerRow(n, a, "multiplicative", true);
      expect(row.isRadialCollapse).toBe(true);
      expect(row.admissibility).toBe("collapse");
      expect(row.pendulumLength).toBe(0);
      expect(row.variableX).toBe(n);
      expect(row.variableY).toBeCloseTo(row.radius, 13);
      // Radial collapse sits at wheel center height R_a > 0, never on ground y = 0
      expect(row.variableY).toBeGreaterThan(0);

      // Classical cusp occurs at t = 4ka where cycloidY === 0
      const cuspRow = evaluateLayerRow(4 * a, a, "multiplicative", false);
      expect(cuspRow.cycloidY).toBeCloseTo(0, 13);
      expect(cuspRow.distanceToNextCusp).toBe(0);
      expect(variablePendulumLength(4 * a, a)).toBeCloseTo(
        Math.SQRT2 * Math.abs(4 - a),
        12
      );
    }
  });
});

describe("exact modular alignment, table consistency, and lcm synchronizations", () => {
  it("reproduces exact original arithmetic table directions under table_birth law", () => {
    for (let n = -60; n <= 60; n++) {
      for (let a = 1; a <= 10; a++) {
        const cell = evaluateIntegerLayerCell(n, a);
        const align = exactCardinalAlignment(n, a, "table_birth");
        expect(align.isIntegerTime).toBe(true);
        expect(align.aligned).toBe(cell.state === "occupied");
        if (cell.state === "occupied") {
          const tableDir = formatIntegerLayerCell(cell, "rotation", true, null);
          expect(align.tableCardinal).toBe(tableDir);
        }
      }
    }
    // Non-integers are never classified as exact integer alignments
    expect(exactCardinalAlignment(4.00000001, 2, "multiplicative").aligned).toBe(false);
    expect(exactCardinalAlignment(4.00000001, 2, "multiplicative").isIntegerTime).toBe(false);
  });

  it("verifies simultaneous cardinal alignments at lcm(a,b) and full returns at 4*lcm(a,b)", () => {
    const pairs: [number, number][] = [
      [2, 3],
      [3, 4],
      [4, 6],
      [5, 7],
      [6, 8],
    ];
    for (const [a, b] of pairs) {
      const { cardinalPeriod, fullReturnPeriod } = layerSynchronizationPeriods(
        a,
        b,
        "multiplicative"
      );
      expect(fullReturnPeriod).toBe(4 * cardinalPeriod);

      // First positive simultaneous cardinal alignment is exactly cardinalPeriod
      for (let n = 1; n < cardinalPeriod; n++) {
        const aa = exactCardinalAlignment(n, a, "multiplicative").aligned;
        const bb = exactCardinalAlignment(n, b, "multiplicative").aligned;
        expect(aa && bb).toBe(false);
      }
      expect(exactCardinalAlignment(cardinalPeriod, a, "multiplicative").aligned).toBe(true);
      expect(exactCardinalAlignment(cardinalPeriod, b, "multiplicative").aligned).toBe(true);

      // Full return brings both pointers simultaneously back to ↓ (quarterClass === 0)
      const rA = exactCardinalAlignment(fullReturnPeriod, a, "multiplicative");
      const rB = exactCardinalAlignment(fullReturnPeriod, b, "multiplicative");
      expect(rA.quarterClass).toBe(0);
      expect(rB.quarterClass).toBe(0);
      expect(rA.rollingCardinal).toBe("↓");
      expect(rB.rollingCardinal).toBe("↓");
    }
  });
});

describe("trail intervals (including negative integers & reverse playback) and intersections", () => {
  it("computes well-ordered past and future intervals in both +1 and -1 directions", () => {
    // Forward at negative t = -10
    const fwdNeg = computeTrailIntervals(-10, -32, 32, "traveled_future", 1, 12);
    expect(fwdNeg.past).toEqual({ start: -22, end: -10 });
    expect(fwdNeg.future).toEqual({ start: -10, end: 2 });

    // Reverse at negative t = -10: past is to the RIGHT (-10..2), future is to the LEFT (-22..-10)
    const revNeg = computeTrailIntervals(-10, -32, 32, "traveled_future", -1, 12);
    expect(revNeg.past).toEqual({ start: -10, end: 2 });
    expect(revNeg.future).toEqual({ start: -22, end: -10 });

    // Full mode always spans entire interval without future split
    const full = computeTrailIntervals(-10, -32, 32, "full", -1, 12);
    expect(full.past).toEqual({ start: -32, end: 32 });
    expect(full.future).toBeNull();
  });

  it("distinguishes simultaneous coincidence at origin from spatial-only intersections", () => {
    // Layers a=2 (period 8) and a=3 (period 12): coincide simultaneously at t=0 (origin)
    // and cross spatially inside (8, 12) at distinct parameter times tA !== tB.
    const inters = findSpatialIntersections(2, 3, -2, 16, "multiplicative", false, 360, 40);
    const originCoincidence = inters.find(
      (i) => i.isSimultaneous && Math.hypot(i.x, i.y) < 0.1
    );
    expect(originCoincidence).toBeDefined();
    const spatialCrossing = inters.find((i) => !i.isSimultaneous && i.x > 8 && i.x < 12);
    expect(spatialCrossing).toBeDefined();
    expect(Math.abs(spatialCrossing!.tA - spatialCrossing!.tB)).toBeGreaterThan(0.05);
  });
});

describe("exact prime rigidity & classification validated from 2 to 100,000 against independent sieve", () => {
  it("classifies zero, units, negatives, and composites with unrendered divisors accurately", () => {
    expect(classifyArithmeticNumber(0).kind).toBe("zero");
    expect(classifyArithmeticNumber(0).isPrime).toBe(false);
    expect(classifyArithmeticNumber(0).isComposite).toBe(false);

    for (const u of [-1, 1]) {
      const c = classifyArithmeticNumber(u);
      expect(c.kind).toBe("unit");
      expect(c.isPrime).toBe(false);
      expect(c.isComposite).toBe(false);
    }

    // 49 = 7² and 121 = 11² remain composite regardless of a small rendered cap like 4 layers!
    const c49 = classifyArithmeticNumber(49);
    expect(c49.kind).toBe("composite");
    expect(c49.rigidityM).toBe(1);
    expect(c49.divisorsUpToSqrt).toEqual([7]);
    expect(c49.isPerfectSquare).toBe(true);

    const cNeg29 = classifyArithmeticNumber(-29);
    expect(cNeg29.kind).toBe("prime");
    expect(cNeg29.rigidityM).toBe(0);

    expect(classifyArithmeticNumber(7.5).kind).toBe("non_integer");
  });

  it("matches an independent Sieve of Eratosthenes for every integer n in [2, 100_000]", () => {
    const LIMIT = 100_000;
    const isPrimeSieve = new Uint8Array(LIMIT + 1);
    isPrimeSieve.fill(1, 2);
    for (let p = 2; p * p <= LIMIT; p++) {
      if (isPrimeSieve[p]) {
        for (let m = p * p; m <= LIMIT; m += p) isPrimeSieve[m] = 0;
      }
    }

    let primeCount = 0;
    for (let n = 2; n <= LIMIT; n++) {
      const cls = classifyArithmeticNumber(n);
      const expectedPrime = isPrimeSieve[n] === 1;
      if (cls.isPrime !== expectedPrime || (cls.rigidityM === 0) !== expectedPrime) {
        throw new Error(`Mismatch at n=${n}: expected prime=${expectedPrime}, got ${JSON.stringify(cls)}`);
      }
      if (expectedPrime) primeCount++;
    }
    // Well-known exact value: π(100,000) = 9,592
    expect(primeCount).toBe(9592);
  });
});
