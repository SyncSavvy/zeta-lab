/**
 * Continuous Dynamics — Tip Trajectory Analysis (Trajetória da ponta)
 *
 * Reuses the existing mathematical cores (continuousChain, syncedChain,
 * evaluatePerpendicularSystem, isPrime) without duplicating formulas.
 *
 * Features:
 * - Segmented continuous tip path P(x) that NEVER connects points across
 *   discontinuous birth jumps at square boundaries x = a².
 * - Classification of integer landmarks: primes (green), composites (white),
 *   perfect squares (gold), and exact consecutive-layer cancellations (red).
 * - Synchronized distance |P(x)| and squared distance D(x) = |P(x)|².
 * - Numerical local/global minima and maxima refined via golden-section search
 *   (detecting fractional sub-integer extrema).
 * - Frozen layer count mode (fixed layers 1..m) to observe full cycles cleanly.
 * - Before- vs. after-birth trajectory comparison around any square b = a².
 */

import {
  continuousChain,
  maxTime,
  sampleLayers,
  syncedChain,
  type Grid,
} from "./continuousLayers";
import {
  evaluatePerpendicularSystem,
  REFERENCE_ZERO_ANGLE_RAD,
} from "./perpendicularFrames";
import { isPrime } from "./engine";
import type { ContinuousMotionModel } from "../state/ObservatoryContext";

export interface TipEvalConfig {
  model: ContinuousMotionModel;
  grid: Grid;
  resolution: number;
  movingChain: boolean;
  /** When set (> 0), evaluates with the fixed integer layers 1..frozenLayerCount */
  frozenLayerCount: number | null;
}

export interface TipSample {
  x: number;
  re: number;
  im: number;
  dist: number;
  distSq: number;
  layerCount: number;
  isInteger: boolean;
  integerKind: "none" | "unit" | "prime" | "composite" | "square";
  /** True when two consecutive unit vectors cancel out (v_a + v_{a-1} ≈ 0) */
  hasExactCancellation: boolean;
  cancellationPairs: [number, number][];
}

export interface TipExtremum {
  x: number;
  re: number;
  im: number;
  dist: number;
  distSq: number;
  kind: "min" | "max";
  isInteger: boolean;
}

export interface BirthComparisonCurves {
  birthA: number;
  birthX: number;
  /** Trajectory & distances evaluated with (birthA - 1) fixed layers */
  beforeSamples: TipSample[];
  /** Trajectory & distances evaluated with (birthA) fixed layers */
  afterSamples: TipSample[];
}

export interface TipTrajectoryResult {
  xMin: number;
  xMax: number;
  /** Disjoint continuous curve segments (never bridges birth jumps!) */
  segments: TipSample[][];
  /** Flattened samples ordered by x for distance graph & extrema */
  allSamples: TipSample[];
  /** Integer landmark samples */
  integers: TipSample[];
  /** Samples exhibiting exact consecutive-layer cancellation */
  cancellations: TipSample[];
  /** Birth x-positions inside [xMin, xMax] */
  birthMarks: { a: number; x: number }[];
  globalMin: TipExtremum | null;
  globalMax: TipExtremum | null;
  localMinima: TipExtremum[];
  localMaxima: TipExtremum[];
  birthComparison: BirthComparisonCurves | null;
}

const CANCEL_TOL = 0.045;
const EPS = 1e-9;

function classifyInteger(n: number): TipSample["integerKind"] {
  if (n <= 1) return "unit";
  const r = Math.round(Math.sqrt(n));
  if (r * r === n) return "square";
  if (isPrime(n)) return "prime";
  return "composite";
}

/**
 * Evaluates perpendicular reference frames for a fixed integer layer count m
 * (allowing observation of frozen cycles even across or beyond square boundaries).
 */
function evaluatePerpendicularFixedLayers(x: number, count: number) {
  let prevTheta = REFERENCE_ZERO_ANGLE_RAD;
  let re = 0;
  let im = 0;
  const steps: { a: number; from: { x: number; y: number }; to: { x: number; y: number } }[] = [];
  for (let a = 1; a <= count; a++) {
    const phi = (Math.PI / (2 * a)) * (x - a * a);
    const theta = prevTheta + Math.PI / 2 + phi;
    const vx = Math.cos(theta);
    const vy = Math.sin(theta);
    const from = { x: re, y: im };
    re += vx;
    im += vy;
    steps.push({ a, from, to: { x: re, y: im } });
    prevTheta = theta;
  }
  return { steps, re, im, length: Math.hypot(re, im) };
}

/**
 * Evaluates the tip P(x) and consecutive-layer cancellations under the active model.
 */
export function evaluateTipAt(xInput: number, config: TipEvalConfig): TipSample {
  const x = Math.max(1, Math.min(maxTime, xInput));
  const { model, grid, resolution, movingChain, frozenLayerCount } = config;

  let steps: { a: number; from: { x: number; y: number }; to: { x: number; y: number } }[];
  let re = 0;
  let im = 0;

  if (frozenLayerCount !== null && frozenLayerCount >= 1) {
    const fixedLayers = Array.from({ length: frozenLayerCount }, (_, i) => i + 1);
    if (model === "perpendicular" && grid === "integer") {
      const p = evaluatePerpendicularFixedLayers(x, frozenLayerCount);
      steps = p.steps;
      re = p.re;
      im = p.im;
    } else {
      const c = continuousChain(x, fixedLayers, movingChain);
      steps = c.steps;
      re = c.re;
      im = c.im;
    }
  } else if (model === "perpendicular" && grid === "integer") {
    const sys = evaluatePerpendicularSystem(x);
    steps = sys.steps;
    re = sys.re;
    im = sys.im;
  } else if (model === "synced" && grid === "integer") {
    const sc = syncedChain(x, movingChain);
    steps = sc.steps;
    re = sc.re;
    im = sc.im;
  } else {
    const layers = sampleLayers(x, grid, resolution);
    const c = continuousChain(x, layers, movingChain);
    steps = c.steps;
    re = c.re;
    im = c.im;
  }

  // Detect exact cancellations between consecutive unit steps (v_{i-1} + v_i ≈ 0)
  const cancellationPairs: [number, number][] = [];
  for (let i = 1; i < steps.length; i++) {
    const prev = steps[i - 1];
    const curr = steps[i];
    const pvx = prev.to.x - prev.from.x;
    const pvy = prev.to.y - prev.from.y;
    const cvx = curr.to.x - curr.from.x;
    const cvy = curr.to.y - curr.from.y;
    const prevLen = Math.hypot(pvx, pvy);
    const currLen = Math.hypot(cvx, cvy);
    if (prevLen > 0.5 && currLen > 0.5) {
      const sumLen = Math.hypot(pvx + cvx, pvy + cvy);
      if (sumLen < CANCEL_TOL) {
        cancellationPairs.push([prev.a, curr.a]);
      }
    }
  }

  const distSq = re * re + im * im;
  const dist = Math.sqrt(distSq);
  const nearestInt = Math.round(x);
  const isInt = Math.abs(x - nearestInt) < 1e-7;

  return {
    x: isInt ? nearestInt : x,
    re: Math.abs(re) < EPS ? 0 : re,
    im: Math.abs(im) < EPS ? 0 : im,
    dist: Math.abs(dist) < EPS ? 0 : dist,
    distSq: Math.abs(distSq) < EPS ? 0 : distSq,
    layerCount: steps.length,
    isInteger: isInt,
    integerKind: isInt ? classifyInteger(nearestInt) : "none",
    hasExactCancellation: cancellationPairs.length > 0,
    cancellationPairs,
  };
}

/**
 * Refines a 1D local extremum of |P(x)| inside [a, b] via golden-section search.
 */
function refineExtremum(
  lo: number,
  hi: number,
  kind: "min" | "max",
  config: TipEvalConfig
): TipExtremum {
  const phi = (Math.sqrt(5) - 1) / 2;
  let a = lo;
  let b = hi;
  let c = b - phi * (b - a);
  let d = a + phi * (b - a);
  let fc = evaluateTipAt(c, config).dist;
  let fd = evaluateTipAt(d, config).dist;

  for (let i = 0; i < 14; i++) {
    const pickLeft = kind === "min" ? fc < fd : fc > fd;
    if (pickLeft) {
      b = d;
      d = c;
      fd = fc;
      c = b - phi * (b - a);
      fc = evaluateTipAt(c, config).dist;
    } else {
      a = c;
      c = d;
      fc = fd;
      d = a + phi * (b - a);
      fd = evaluateTipAt(d, config).dist;
    }
  }
  const bestX = (a + b) / 2;
  const s = evaluateTipAt(bestX, config);
  const nearInt = Math.round(bestX);
  const isInt = Math.abs(bestX - nearInt) < 1e-3;
  const finalSample = isInt && nearInt >= lo && nearInt <= hi ? evaluateTipAt(nearInt, config) : s;

  return {
    x: finalSample.x,
    re: finalSample.re,
    im: finalSample.im,
    dist: finalSample.dist,
    distSq: finalSample.distSq,
    kind,
    isInteger: isInt,
  };
}

/**
 * Computes segmented tip trajectory, integer markers, cancellations, extrema,
 * and optional before/after birth comparison over [xMin, xMax].
 */
export function computeTipTrajectory(
  xMinInput: number,
  xMaxInput: number,
  config: TipEvalConfig,
  options?: {
    samplesPerUnit?: number;
    compareBirthA?: number | null;
  }
): TipTrajectoryResult {
  const xMin = Math.max(1, Math.min(maxTime, xMinInput));
  const xMax = Math.max(xMin + 0.25, Math.min(maxTime, xMaxInput));
  const span = xMax - xMin;
  const spu = options?.samplesPerUnit ?? Math.max(6, Math.min(20, Math.floor(320 / span)));

  // Collect all square births inside (xMin, xMax]
  const birthMarks: { a: number; x: number }[] = [];
  const minA = Math.ceil(Math.sqrt(xMin));
  const maxA = Math.floor(Math.sqrt(xMax));
  for (let a = Math.max(2, minA); a <= maxA; a++) {
    const sq = a * a;
    if (sq >= xMin && sq <= xMax) birthMarks.push({ a, x: sq });
  }

  // Split interval at discontinuous square births unless layers are frozen or synced (which grows continuously)
  const splitAtBirths =
    config.frozenLayerCount === null &&
    !(config.model === "synced" && config.grid === "integer");

  const cutPoints: number[] = [xMin];
  if (splitAtBirths) {
    for (const bm of birthMarks) {
      if (bm.x > xMin + 1e-6 && bm.x < xMax - 1e-6) {
        cutPoints.push(bm.x);
      }
    }
  }
  cutPoints.push(xMax);

  const segments: TipSample[][] = [];
  const allSamples: TipSample[] = [];
  const localMinima: TipExtremum[] = [];
  const localMaxima: TipExtremum[] = [];

  for (let segIdx = 0; segIdx < cutPoints.length - 1; segIdx++) {
    const segStart = cutPoints[segIdx];
    const segEnd = cutPoints[segIdx + 1];
    // For a segment ending right at a birth square, freeze layers to the pre-birth layer count
    // so the left-limit endpoint never jumps to the post-birth arrow!
    const segIsPreBirth =
      splitAtBirths && segIdx < cutPoints.length - 2;
    const preBirthLayers = segIsPreBirth
      ? Math.max(1, Math.floor(Math.sqrt(segStart + 1e-6)))
      : config.frozenLayerCount;
    const segConfig: TipEvalConfig =
      segIsPreBirth && config.grid === "integer"
        ? { ...config, frozenLayerCount: preBirthLayers }
        : config;

    const segSpan = segEnd - segStart;
    const steps = Math.max(4, Math.ceil(segSpan * spu));
    const xs = new Set<number>();
    for (let i = 0; i <= steps; i++) {
      xs.add(segStart + (segSpan * i) / steps);
    }
    // Guarantee every integer inside [segStart, segEnd) (and segEnd if last segment) is sampled exactly
    for (let k = Math.ceil(segStart); k <= Math.floor(segEnd); k++) {
      if (k === segEnd && segIsPreBirth) continue;
      if (k >= segStart && k <= segEnd) xs.add(k);
    }
    const sortedX = Array.from(xs).sort((u, v) => u - v);
    const segSamples = sortedX.map((xv) => evaluateTipAt(xv, segConfig));
    segments.push(segSamples);
    allSamples.push(...segSamples);

    // Detect & refine local minima / maxima strictly inside this continuous segment
    for (let i = 1; i < segSamples.length - 1; i++) {
      const dPrev = segSamples[i - 1].dist;
      const dCurr = segSamples[i].dist;
      const dNext = segSamples[i + 1].dist;
      if (dCurr <= dPrev && dCurr < dNext) {
        localMinima.push(
          refineExtremum(segSamples[i - 1].x, segSamples[i + 1].x, "min", segConfig)
        );
      } else if (dCurr >= dPrev && dCurr > dNext) {
        localMaxima.push(
          refineExtremum(segSamples[i - 1].x, segSamples[i + 1].x, "max", segConfig)
        );
      }
    }
  }

  // Deduplicate integers (only post-birth sample at exact square boundaries)
  const intMap = new Map<number, TipSample>();
  for (const s of allSamples) {
    if (s.isInteger) {
      intMap.set(s.x, s);
    }
  }
  const integers = Array.from(intMap.values()).sort((a, b) => a.x - b.x);
  const cancellations = allSamples.filter((s) => s.hasExactCancellation);

  // Global min & max across all samples + refined extrema
  let globalMin: TipExtremum | null = null;
  let globalMax: TipExtremum | null = null;
  const candidates: TipExtremum[] = [
    ...localMinima,
    ...localMaxima,
    ...allSamples.map((s) => ({
      x: s.x,
      re: s.re,
      im: s.im,
      dist: s.dist,
      distSq: s.distSq,
      kind: "min" as const,
      isInteger: s.isInteger,
    })),
  ];
  for (const c of candidates) {
    if (!globalMin || c.dist < globalMin.dist) globalMin = { ...c, kind: "min" };
    if (!globalMax || c.dist > globalMax.dist) globalMax = { ...c, kind: "max" };
  }

  // Optional before/after birth comparison around b = compareBirthA²
  let birthComparison: BirthComparisonCurves | null = null;
  const cmpA = options?.compareBirthA ?? null;
  if (cmpA !== null && cmpA >= 2) {
    const birthX = cmpA * cmpA;
    const cmpMin = Math.max(1, Math.min(xMin, birthX - 1.5));
    const cmpMax = Math.min(maxTime, Math.max(xMax, birthX + 2.5));
    const cmpSteps = 96;
    const beforeCfg: TipEvalConfig = { ...config, grid: "integer", frozenLayerCount: cmpA - 1 };
    const afterCfg: TipEvalConfig = { ...config, grid: "integer", frozenLayerCount: cmpA };
    const beforeSamples: TipSample[] = [];
    const afterSamples: TipSample[] = [];
    for (let i = 0; i <= cmpSteps; i++) {
      const xv = cmpMin + ((cmpMax - cmpMin) * i) / cmpSteps;
      beforeSamples.push(evaluateTipAt(xv, beforeCfg));
      afterSamples.push(evaluateTipAt(xv, afterCfg));
    }
    birthComparison = {
      birthA: cmpA,
      birthX,
      beforeSamples,
      afterSamples,
    };
  }

  return {
    xMin,
    xMax,
    segments,
    allSamples,
    integers,
    cancellations,
    birthMarks,
    globalMin,
    globalMax,
    localMinima: localMinima.slice(0, 8),
    localMaxima: localMaxima.slice(0, 8),
    birthComparison,
  };
}
