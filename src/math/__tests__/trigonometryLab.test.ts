import { describe, expect, it } from "vitest";
import {
  applyRotationMatrix,
  createManualPointer,
  evaluateTrigonometry,
  extractArithmeticLayerPointers,
  extractContinuousPointers,
  extractDiscretePointers,
  extractDivisorPairPointers,
  extractVectorPathPointers,
  resolvePointerAngleForFrame,
} from "../trigonometryLab";

describe("Trigonometry & Spin Laboratory — Mathematical Validation", () => {
  it("matches the mandatory validation example for x = 12 across layers a = 1, 2, 3 in continuous harmonic dynamics", () => {
    const pointers = extractContinuousPointers({
      x: 12,
      grid: "integer",
      resolution: 2,
      aligned: false,
      movingChain: true,
    });
    expect(pointers.map((p) => p.layerA)).toEqual([1, 2, 3]);

    // Layer a = 1: θ_principal = 270° = 3π/2, accumulated = 990° = 11π/2
    const p1 = pointers[0];
    const e1 = evaluateTrigonometry(p1.accumulatedRad, 1);
    expect(e1.principalDeg).toBeCloseTo(270, 10);
    expect(e1.principalRadExact).toBe("3π/2");
    expect(e1.accumulatedDeg).toBeCloseTo(990, 10);
    expect(e1.accumulatedRadExact).toBe("11π/2");
    expect(e1.fullTurns).toBe(2);
    expect(e1.sin).toBe(-1);
    expect(e1.cos).toBe(0);
    expect(e1.tan).toBeNull();
    expect(e1.sec).toBeNull();
    expect(e1.cot).toBe(0);
    expect(e1.csc).toBe(-1);
    expect([e1.unitX, e1.unitY]).toEqual([0, -1]);
    expect(e1.isDegenerate).toBe(true);
    expect(e1.triangleArea).toBeNull();
    expect(p1.ratioXOverA).toBe(12);

    // Layer a = 2: θ_principal = 0°, accumulated = 360° = 2π
    const p2 = pointers[1];
    const e2 = evaluateTrigonometry(p2.accumulatedRad, 1);
    expect(e2.principalDeg).toBeCloseTo(0, 10);
    expect(e2.accumulatedDeg).toBeCloseTo(360, 10);
    expect(e2.accumulatedRadExact).toBe("2π");
    expect(e2.fullTurns).toBe(1);
    expect(e2.sin).toBe(0);
    expect(e2.cos).toBe(1);
    expect(e2.tan).toBe(0);
    expect(e2.cot).toBeNull();
    expect(e2.csc).toBeNull();
    expect(e2.sec).toBe(1);
    expect([e2.unitX, e2.unitY]).toEqual([1, 0]);
    expect(e2.isDegenerate).toBe(true);
    expect(e2.triangleArea).toBeNull();
    expect(p2.ratioXOverA).toBe(6);

    // Layer a = 3: θ_principal = 90° = π/2, accumulated = 90° = π/2
    const p3 = pointers[2];
    const e3 = evaluateTrigonometry(p3.accumulatedRad, 1);
    expect(e3.principalDeg).toBeCloseTo(90, 10);
    expect(e3.principalRadExact).toBe("π/2");
    expect(e3.accumulatedDeg).toBeCloseTo(90, 10);
    expect(e3.fullTurns).toBe(0);
    expect(e3.sin).toBe(1);
    expect(e3.cos).toBe(0);
    expect(e3.tan).toBeNull();
    expect(e3.sec).toBeNull();
    expect(e3.cot).toBe(0);
    expect(e3.csc).toBe(1);
    expect([e3.unitX, e3.unitY]).toEqual([0, 1]);
    expect(e3.isDegenerate).toBe(true);
    expect(e3.triangleArea).toBeNull();
    expect(p3.ratioXOverA).toBe(4);
  });

  it("validates non-degenerate special angles (30°, 45°, 60°, 135°, 225°, 315°), signed projections vs leg lengths, and exact symbolic forms", () => {
    const cases: {
      deg: number;
      radExact: string;
      sin: number;
      cos: number;
      tan: number;
      quad: string;
      refDeg: number;
    }[] = [
      { deg: 30, radExact: "π/6", sin: 0.5, cos: Math.sqrt(3) / 2, tan: 1 / Math.sqrt(3), quad: "Q1", refDeg: 30 },
      { deg: 45, radExact: "π/4", sin: Math.SQRT1_2, cos: Math.SQRT1_2, tan: 1, quad: "Q1", refDeg: 45 },
      { deg: 60, radExact: "π/3", sin: Math.sqrt(3) / 2, cos: 0.5, tan: Math.sqrt(3), quad: "Q1", refDeg: 60 },
      { deg: 135, radExact: "3π/4", sin: Math.SQRT1_2, cos: -Math.SQRT1_2, tan: -1, quad: "Q2", refDeg: 45 },
      { deg: 225, radExact: "5π/4", sin: -Math.SQRT1_2, cos: -Math.SQRT1_2, tan: 1, quad: "Q3", refDeg: 45 },
      { deg: 315, radExact: "7π/4", sin: -Math.SQRT1_2, cos: Math.SQRT1_2, tan: -1, quad: "Q4", refDeg: 45 },
    ];

    for (const c of cases) {
      const r = 5;
      const ev = evaluateTrigonometry((c.deg * Math.PI) / 180, r);
      expect(ev.principalRadExact).toBe(c.radExact);
      expect(ev.exact).not.toBeNull();
      expect(ev.sin).toBeCloseTo(c.sin, 12);
      expect(ev.cos).toBeCloseTo(c.cos, 12);
      expect(ev.tan).toBeCloseTo(c.tan, 12);
      expect(ev.quadrantCode).toBe(c.quad);
      expect(ev.referenceAngleDeg).toBeCloseTo(c.refDeg, 10);
      expect(ev.isDegenerate).toBe(false);
      // Signed projections vs positive geometric leg lengths
      expect(ev.signedX).toBeCloseTo(r * c.cos, 12);
      expect(ev.signedY).toBeCloseTo(r * c.sin, 12);
      expect(ev.adjacentLength).toBeCloseTo(Math.abs(r * c.cos), 12);
      expect(ev.oppositeLength).toBeCloseTo(Math.abs(r * c.sin), 12);
      expect(ev.pythagoreanError).toBeLessThan(1e-12);
      expect(ev.triangleArea).toBeCloseTo(0.5 * ev.adjacentLength * ev.oppositeLength, 12);
    }
  });

  it("handles negative angles, angles > 360°, fractional x, and preserves accumulated vs principal distinction", () => {
    // Negative angle -45° -> principal 315° (7π/4), accumulated -π/4
    const pNeg = createManualPointer(-45, 2);
    const eNeg = evaluateTrigonometry(pNeg.accumulatedRad, 2);
    expect(eNeg.accumulatedDeg).toBeCloseTo(-45, 10);
    expect(eNeg.accumulatedRadExact).toBe("−π/4");
    expect(eNeg.principalDeg).toBeCloseTo(315, 10);
    expect(eNeg.principalRadExact).toBe("7π/4");
    expect(eNeg.sin).toBeCloseTo(-Math.SQRT1_2, 12);
    expect(eNeg.cos).toBeCloseTo(Math.SQRT1_2, 12);

    // Multi-turn angle 810° = 2 full turns + 90° -> accumulated 9π/2, principal π/2
    const eMulti = evaluateTrigonometry((810 * Math.PI) / 180, 1);
    expect(eMulti.fullTurns).toBe(2);
    expect(eMulti.principalDeg).toBeCloseTo(90, 10);
    expect(eMulti.accumulatedRadExact).toBe("9π/2");
    expect(eMulti.principalRadExact).toBe("π/2");
    expect(eMulti.tan).toBeNull();

    // Fractional x = 4.5 in harmonic continuous dynamics:
    // a = 1: turns = 3.5 -> 315° = 7π/4
    // a = 2: turns = (4.5 - 4)/2 = 0.25 -> 22.5° = π/8
    const fracPointers = extractContinuousPointers({
      x: 4.5,
      grid: "integer",
      resolution: 2,
      aligned: false,
      movingChain: true,
    });
    expect(fracPointers.length).toBe(2);
    const eFrac1 = evaluateTrigonometry(fracPointers[0].accumulatedRad, 1);
    expect(eFrac1.principalDeg).toBeCloseTo(315, 10);
    expect(eFrac1.sin).toBeCloseTo(-Math.SQRT1_2, 12);

    const eFrac2 = evaluateTrigonometry(fracPointers[1].accumulatedRad, 1);
    expect(eFrac2.principalDeg).toBeCloseTo(22.5, 10);
    expect(eFrac2.isDegenerate).toBe(false);
    expect(eFrac2.pythagoreanError).toBeLessThan(1e-12);
  });

  it("verifies rotation matrix R(θ), spin-1/2 double cover (4π period), null resultant detection, and source adapters", () => {
    // Rotating (1, 0) by 90° gives (0, 1) cleanly without floating residue
    expect(applyRotationMatrix(Math.PI / 2, 1, 0)).toEqual({ x: 0, y: 1 });
    // Rotating (3, 4) by 180° gives (-3, -4)
    expect(applyRotationMatrix(Math.PI, 3, 4)).toEqual({ x: -3, y: -4 });

    // Spin-1/2: 360° gives phase -1; 720° returns to +1
    const spin360 = evaluateTrigonometry(2 * Math.PI, 1);
    expect(spin360.spinHalfPhaseRe).toBeCloseTo(-1, 12);
    expect(spin360.spinHalfPhaseIm).toBe(0);
    const spin720 = evaluateTrigonometry(4 * Math.PI, 1);
    expect(spin720.spinHalfPhaseRe).toBeCloseTo(1, 12);
    expect(spin720.spinHalfPhaseIm).toBe(0);

    // Null resultant vector: in fixed tip-to-tail at x = 6 (layers 1, 2):
    // a=1 -> turns=5 (90°, (0,1)), a=2 -> turns=(6-4)/2=1 (90°)... let's check x = 4 (a=1: turns=3 -> 270° (0,-1); a=2: turns=0 -> 0° (1,0) -> non-zero)
    // At x = 8 fixed tip-to-tail: a=1: 7 -> 270° (0,-1); a=2: (8-4)/2=2 -> 180° (-1,0)
    // At x = 5 fixed tip-to-tail: a=1: 4 -> 0° (1,0); a=2: 0.5 -> 45°
    // At x = 6 moving=false: a=1: 5->90° (0,1); a=2: 1->90° (0,1)
    // At x = 7 moving=false: a=1: 6->180° (-1,0); a=2: 1.5->135°
    // At x = 8 moving=true vs exact null resultant check via x=10 moving=false? Let's check exact null vector at x=4? Wait:
    // Fixed tip-to-tail at x = 6: a=1 (5->90°), a=2 (1->90°). What gives exact (0,0)?
    // a=1 at 180° (x=3 -> only a=1; x=7 -> a=2 at 135°). What about x=12 moving=false?
    // a=1 (270° -> (0,-1)), a=2 (0° -> (1,0)), a=3 (90° -> (0,1)) -> sum = (1,0).
    // Verify extractVectorPathPointers exposes resultant pointer & zero-vector evaluation cleanly:
    const vPointers = extractVectorPathPointers({
      x: 12,
      grid: "integer",
      resolution: 2,
      aligned: false,
      movingChain: false,
    });
    const resultant = vPointers.find((p) => p.id === "vpath-resultant");
    expect(resultant).toBeDefined();
    expect(resultant!.resultantMagnitude).toBeCloseTo(1, 10);
    expect(resultant!.isZeroVector).toBe(false);

    // Explicit null vector evaluation (radius = 0)
    const zeroEv = evaluateTrigonometry(0, 0);
    expect(zeroEv.isDegenerate).toBe(true);
    expect(zeroEv.quadrantCode).toBe("zero");
    expect(zeroEv.triangleArea).toBeNull();

    // Discrete, Arithmetic Layers, and Divisor Pair adapters agree on n = 12
    const disc = extractDiscretePointers(12);
    expect(disc.map((d) => d.layerA)).toEqual([1, 2, 3]);
    expect(evaluateTrigonometry(disc[0].accumulatedRad, 1).principalDeg).toBeCloseTo(270, 10);

    const layers = extractArithmeticLayerPointers(12);
    expect(layers.length).toBe(3);
    expect(layers[0].divisorPair).toEqual([1, 12]);

    const pairs = extractDivisorPairPointers(12);
    expect(pairs.length).toBe(3);
    expect(pairs.some((p) => p.divisorPair?.[0] === 3 && p.divisorPair?.[1] === 4)).toBe(true);
  });
});

describe("Universal angular origin", () => {
  const continuous = (x: number, aligned = false) => extractContinuousPointers({
    x, grid: "integer", resolution: 2, aligned, movingChain: true,
  });
  it("keeps x = 1 at +Y and preserves the original birth frame", () => {
    const [p] = continuous(1);
    expect(resolvePointerAngleForFrame(p, "global").angleRad).toBe(0);
    const ev = evaluateTrigonometry(resolvePointerAngleForFrame(p, "universal").angleRad, 1);
    expect([ev.principalDeg, ev.cos, ev.sin]).toEqual([90, 0, 1]);
  });

  it("retains winding, fractional phases and discrete holds", () => {
    const turns = (p: ReturnType<typeof continuous>[number]) =>
      resolvePointerAngleForFrame(p, "universal").angleRad * 2 / Math.PI;
    expect(turns(continuous(12)[0])).toBeCloseTo(12);
    expect(turns(continuous(5)[1])).toBeCloseTo(2.5);
    expect(turns(continuous(5, true)[1])).toBeCloseTo(2);
    expect(turns(extractDiscretePointers(5)[1])).toBeCloseTo(2);
    expect(turns(extractArithmeticLayerPointers(6)[1])).toBeCloseTo(3);
  });

  it("leaves manual and divisor-pair angles intact", () => {
    for (const p of [createManualPointer(-45, 1), ...extractDivisorPairPointers(12)]) {
      expect(resolvePointerAngleForFrame(p, "universal").angleRad).toBe(p.accumulatedRad);
    }
  });
});
