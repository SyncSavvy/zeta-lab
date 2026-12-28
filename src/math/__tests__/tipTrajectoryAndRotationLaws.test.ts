import { describe, expect, it } from "vitest";
import { computeTipTrajectory, evaluateTipAt } from "../tipTrajectory";
import {
  buildRotationLawWalk,
  type PhaseRotationLaw,
} from "../phaseRotationLaws";
import {
  continuousChain,
  sampleLayers,
  syncedChain,
} from "../continuousLayers";
import { evaluatePerpendicularSystem } from "../perpendicularFrames";

describe("Tip Trajectory (Continuous Dynamics — Trajetória da ponta)", () => {
  it("classifies unit, primes, composites, and squares accurately at x=1,7,9,21", () => {
    const cfg = {
      model: "harmonic" as const,
      grid: "integer" as const,
      resolution: 2,
      movingChain: true,
      frozenLayerCount: null,
    };
    expect(evaluateTipAt(1, cfg).integerKind).toBe("unit");
    expect(evaluateTipAt(7, cfg).integerKind).toBe("prime");
    expect(evaluateTipAt(9, cfg).integerKind).toBe("square");
    expect(evaluateTipAt(21, cfg).integerKind).toBe("composite");

    for (const xv of [9, 21]) {
      const sample = evaluateTipAt(xv, cfg);
      expect(sample.distSq).toBeCloseTo(sample.re * sample.re + sample.im * sample.im, 11);
      expect(sample.dist).toBeCloseTo(Math.sqrt(sample.distSq), 11);
    }
  });

  it("splits discontinuous square birth jumps (e.g., x=9) into disjoint continuous segments", () => {
    const cfg = {
      model: "perpendicular" as const,
      grid: "integer" as const,
      resolution: 2,
      movingChain: true,
      frozenLayerCount: null,
    };
    const res = computeTipTrajectory(4, 14, cfg);
    // Square birth at x=9 strictly inside (4, 14) -> 2 disjoint continuous segments!
    expect(res.segments.length).toBe(2);
    const beforeEnd = res.segments[0][res.segments[0].length - 1];
    const afterStart = res.segments[1][0];
    expect(beforeEnd.layerCount).toBe(2);
    expect(afterStart.layerCount).toBe(3);
    expect(res.birthMarks.some((b) => b.a === 3 && b.x === 9)).toBe(true);
  });

  it("detects exact consecutive-layer cancellations in harmonic fixed (x=10) and perpendicular (x=6)", () => {
    const harmFixed = evaluateTipAt(10, {
      model: "harmonic",
      grid: "integer",
      resolution: 2,
      movingChain: false,
      frozenLayerCount: null,
    });
    expect(harmFixed.hasExactCancellation).toBe(true);
    expect(harmFixed.cancellationPairs).toContainEqual([1, 2]);

    const perp = evaluateTipAt(6, {
      model: "perpendicular",
      grid: "integer",
      resolution: 2,
      movingChain: true,
      frozenLayerCount: null,
    });
    expect(perp.hasExactCancellation).toBe(true);
    expect(perp.cancellationPairs).toContainEqual([1, 2]);
    expect(perp.dist).toBeCloseTo(0, 10);
  });

  it("supports frozen layer count and before/after birth comparison around x=9 and x=21", () => {
    const frozenRes = computeTipTrajectory(4, 21, {
      model: "harmonic",
      grid: "integer",
      resolution: 2,
      movingChain: true,
      frozenLayerCount: 3,
    });
    // Frozen layers => no birth breaks => single continuous segment
    expect(frozenRes.segments.length).toBe(1);
    expect(frozenRes.allSamples.every((s) => s.layerCount === 3)).toBe(true);
    expect(frozenRes.globalMin).not.toBeNull();
    expect(frozenRes.globalMax).not.toBeNull();
    expect(frozenRes.globalMin!.dist).toBeLessThanOrEqual(frozenRes.globalMax!.dist);

    const cmpRes = computeTipTrajectory(
      6,
      14,
      {
        model: "perpendicular",
        grid: "integer",
        resolution: 2,
        movingChain: true,
        frozenLayerCount: null,
      },
      { compareBirthA: 3 }
    );
    expect(cmpRes.birthComparison).not.toBeNull();
    expect(cmpRes.birthComparison!.birthX).toBe(9);
    expect(cmpRes.birthComparison!.beforeSamples.every((s) => s.layerCount === 2)).toBe(true);
    expect(cmpRes.birthComparison!.afterSamples.every((s) => s.layerCount === 3)).toBe(true);
  });

  it("identifies refined numerical extrema including fractional sub-integer extrema", () => {
    const res = computeTipTrajectory(9, 21, {
      model: "harmonic",
      grid: "integer",
      resolution: 2,
      movingChain: true,
      frozenLayerCount: null,
    });
    const allExtrema = [...res.localMinima, ...res.localMaxima];
    expect(allExtrema.length).toBeGreaterThan(0);
    expect(allExtrema.some((e) => !e.isInteger)).toBe(true);
  });
});

describe("Arithmetic Phases — Alternative Rotation Laws & Initial Conditions", () => {
  it("mirror_continuous reproduces Continuous Dynamics exactly at x=9 and x=21 across all 3 models", () => {
    for (const x of [9, 21]) {
      // 1. Harmonic (accumulated & fixed)
      for (const moving of [true, false]) {
        const expected = continuousChain(x, sampleLayers(x, "integer", 2), moving);
        const mirrored = buildRotationLawWalk({
          law: "mirror_continuous",
          initialCondition: "model_original",
          lengthMode: "unit",
          frameMode: moving ? "accumulated" : "fixed",
          countN: 30,
          t: x,
          sigma: 0.5,
          mirror: {
            continuousModel: "harmonic",
            grid: "integer",
            resolution: 2,
            movingChain: moving,
          },
        });
        expect(mirrored.activeCount).toBe(expected.steps.length);
        expect(mirrored.vertices[0].kind).toBe("origin");
        expect(mirrored.vertices.length).toBe(expected.steps.length + 1);
        expect(mirrored.resultant.re).toBeCloseTo(expected.re, 11);
        expect(mirrored.resultant.im).toBeCloseTo(expected.im, 11);
        expected.steps.forEach((st, i) => {
          expect(mirrored.vertices[i + 1].to.re).toBeCloseTo(st.to.x, 11);
          expect(mirrored.vertices[i + 1].to.im).toBeCloseTo(st.to.y, 11);
        });
      }

      // 2. Synced
      const expectedSync = syncedChain(x, true);
      const mirroredSync = buildRotationLawWalk({
        law: "mirror_continuous",
        initialCondition: "model_original",
        lengthMode: "unit",
        frameMode: "accumulated",
        countN: 30,
        t: x,
        sigma: 0.5,
        mirror: {
          continuousModel: "synced",
          grid: "integer",
          resolution: 2,
          movingChain: true,
        },
      });
      expect(mirroredSync.resultant.re).toBeCloseTo(expectedSync.re, 11);
      expect(mirroredSync.resultant.im).toBeCloseTo(expectedSync.im, 11);

      // 3. Perpendicular reference frames
      const expectedPerp = evaluatePerpendicularSystem(x);
      const mirroredPerp = buildRotationLawWalk({
        law: "mirror_continuous",
        initialCondition: "model_original",
        lengthMode: "unit",
        frameMode: "accumulated",
        countN: 30,
        t: x,
        sigma: 0.5,
        mirror: {
          continuousModel: "perpendicular",
          grid: "integer",
          resolution: 2,
          movingChain: true,
        },
      });
      expect(mirroredPerp.activeCount).toBe(expectedPerp.steps.length);
      expect(mirroredPerp.resultant.re).toBeCloseTo(expectedPerp.re, 11);
      expect(mirroredPerp.resultant.im).toBeCloseTo(expectedPerp.im, 11);
    }
  });

  it("aligned_zero + unit length gives exact P(0) = (N, 0) at t=0 for every rotation law", () => {
    const laws: PhaseRotationLaw[] = [
      "logarithmic",
      "harmonic_individual",
      "harmonic_accumulated",
      "perpendicular",
      "mirror_continuous",
    ];
    for (const law of laws) {
      for (const N of [1, 5, 12, 30]) {
        const res0 = buildRotationLawWalk({
          law,
          initialCondition: "aligned_zero",
          lengthMode: "unit",
          frameMode: "accumulated",
          countN: N,
          t: 0,
          sigma: 0.5,
          mirror: {
            continuousModel: "harmonic",
            grid: "integer",
            resolution: 2,
            movingChain: true,
          },
        });
        expect(res0.activeCount).toBe(N);
        expect(res0.resultant.re).toBeCloseTo(N, 12);
        expect(res0.resultant.im).toBeCloseTo(0, 12);
        expect(res0.magnitude).toBeCloseTo(N, 12);
        expect(res0.oscillators.every((o) => o.phaseMod2Pi === 0)).toBe(true);
      }
    }

    // At t > 0, different speeds separate the aligned vectors so |P(t)| < N
    const res1 = buildRotationLawWalk({
      law: "harmonic_individual",
      initialCondition: "aligned_zero",
      lengthMode: "unit",
      frameMode: "fixed",
      countN: 12,
      t: 1.5,
      sigma: 0.5,
    });
    expect(res1.activeCount).toBe(12);
    expect(res1.magnitude).toBeLessThan(12);
  });

  it("perpendicular_birth starts successive vectors orthogonally at t=0", () => {
    const res = buildRotationLawWalk({
      law: "perpendicular",
      initialCondition: "perpendicular_birth",
      lengthMode: "unit",
      frameMode: "accumulated",
      countN: 6,
      t: 0,
      sigma: 0.5,
    });
    expect(res.activeCount).toBe(6);
    for (let i = 1; i < res.oscillators.length; i++) {
      const prev = res.oscillators[i - 1].term;
      const curr = res.oscillators[i].term;
      const dot = prev.re * curr.re + prev.im * curr.im;
      expect(dot).toBeCloseTo(0, 11);
    }
  });
});
