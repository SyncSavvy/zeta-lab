/**
 * Second Difference of Diagonal Circle Squared Radius R² and Order-2 Pendulum Moment -> ζ(2)
 * (Issue #88 / Etapa 3)
 *
 * Exact algebraic identities for fixed layer indices 1 <= a < b and real x >= b²:
 *   F_{ab}(x) = R_{ab}(x)² = (a² + b²)/2 + (x² / 2)(a⁻² + b⁻²)
 *   Δ_h F_{ab}(x) = (F_{ab}(x + h) - F_{ab}(x)) / h = (x + h/2)(a⁻² + b⁻²)
 *   Q_{ab}(x, h) = (F_{ab}(x + 2h) - 2 F_{ab}(x + h) + F_{ab}(x)) / h² = a⁻² + b⁻²
 *
 * Order-2 local pendulum moment identity for fixed cutoff m >= 2:
 *   (1 / (m - 1)) Σ_{1 <= a < b <= m} Q_{ab} = 1 + Σ_{b=2}^m (Q_{1b} - 1) = Σ_{a=1}^m a⁻²
 *                                             = Σ_{a=1}^m (2 ω_a / π)²   (ω_a = π / (2a))
 * converging to ζ(2) = π² / 6 with integral tail bounds 1/(m+1) < ζ(2) - H_m^(2) < 1/m.
 */

import { pendulum, zetaValues } from "./pendulumZeta";
import {
  addFrac,
  divFrac,
  eqFrac,
  frac,
  fracToNumber,
  lcmBig,
  mulFrac,
  subFrac,
  type ExactFrac,
} from "./staircaseHelix";

export interface RadiusEvolutionPoint {
  x: number;
  a: number;
  b: number;
  /** True iff BOTH a | x and b | x (real integer-divisor diagonal circle) */
  isIntegerDivisorCircle: boolean;
  /** True iff x === b² (layer b is at its degenerate birth point (b, b)) */
  isBirthDegenerate: boolean;
  hCenterFrac: ExactFrac;
  hCenter: number;
  r2Frac: ExactFrac;
  r2: number;
  r: number;
  /** First divided difference (F(x+h) - F(x)) / h (computed from step j to j+1) */
  firstDiffFrac: ExactFrac | null;
  firstDiff: number | null;
  /** Second divided difference (F(x+2h) - 2F(x+h) + F(x)) / h² */
  secondDiffFrac: ExactFrac | null;
  secondDiff: number | null;
}

export interface FixedPairEvolutionReport {
  a: number;
  b: number;
  xStart: number;
  step: number;
  lcmStep: number;
  /** Exact theoretical second difference Q_{ab} = a⁻² + b⁻² */
  expectedQFrac: ExactFrac;
  expectedQ: number;
  /** Individual layer contributions a⁻² and b⁻² */
  contribAFrac: ExactFrac;
  contribBFrac: ExactFrac;
  points: RadiusEvolutionPoint[];
  allSecondDiffsExact: boolean;
  integerCount: number;
  interpolatedCount: number;
}

/**
 * Exact squared radius F_{ab}(x) computed directly from Cartesian distance
 * to the diagonal circle center (h, h) with 2h = a + x/a + b + x/b.
 */
export function radiusSquaredCartesianExact(x: number, a: number, b: number): {
  hFrac: ExactFrac;
  r2Frac: ExactFrac;
  matchesClosedForm: boolean;
} {
  const xF = frac(BigInt(Math.round(x)));
  const aF = frac(BigInt(Math.round(a)));
  const bF = frac(BigInt(Math.round(b)));
  const uF = divFrac(xF, aF);
  const vF = divFrac(xF, bF);
  const hFrac = divFrac(addFrac(addFrac(aF, uF), addFrac(bF, vF)), frac(2n));

  const dx1 = subFrac(aF, hFrac);
  const dy1 = subFrac(uF, hFrac);
  const r2a = addFrac(mulFrac(dx1, dx1), mulFrac(dy1, dy1));

  const dx2 = subFrac(bF, hFrac);
  const dy2 = subFrac(vF, hFrac);
  const r2b = addFrac(mulFrac(dx2, dx2), mulFrac(dy2, dy2));

  // Closed form: (a² + b²)/2 + (x² / 2)(a⁻² + b⁻²)
  const a2 = mulFrac(aF, aF);
  const b2 = mulFrac(bF, bF);
  const invA2 = divFrac(frac(1n), a2);
  const invB2 = divFrac(frac(1n), b2);
  const closed = addFrac(
    divFrac(addFrac(a2, b2), frac(2n)),
    mulFrac(divFrac(mulFrac(xF, xF), frac(2n)), addFrac(invA2, invB2))
  );

  return {
    hFrac,
    r2Frac: r2a,
    matchesClosedForm: eqFrac(r2a, r2b) && eqFrac(r2a, closed),
  };
}

export function evaluateFixedPairEvolution(
  aInput: number,
  bInput: number,
  xStartInput: number,
  stepInput: number,
  countInput = 9
): FixedPairEvolutionReport {
  const a = Math.max(1, Math.min(Math.floor(aInput), Math.floor(bInput)));
  const b = Math.max(a + 1, Math.max(Math.floor(aInput), Math.floor(bInput)));
  const step = Math.max(1, Math.floor(stepInput));
  const xStart = Math.max(b * b, Math.floor(xStartInput));
  const count = Math.max(3, Math.min(40, Math.floor(countInput)));
  const lcmStep = Number(lcmBig(BigInt(a), BigInt(b)));

  const contribAFrac = frac(1n, BigInt(a * a));
  const contribBFrac = frac(1n, BigInt(b * b));
  const expectedQFrac = addFrac(contribAFrac, contribBFrac);
  const hFrac = frac(BigInt(step));
  const h2Frac = mulFrac(hFrac, hFrac);

  const rawPoints = Array.from({ length: count }, (_, j) => {
    const x = xStart + j * step;
    const { hFrac: hCenterFrac, r2Frac } = radiusSquaredCartesianExact(x, a, b);
    const r2 = fracToNumber(r2Frac);
    return {
      x,
      a,
      b,
      isIntegerDivisorCircle: x % a === 0 && x % b === 0,
      isBirthDegenerate: x === b * b,
      hCenterFrac,
      hCenter: fracToNumber(hCenterFrac),
      r2Frac,
      r2,
      r: Math.sqrt(Math.max(0, r2)),
    };
  });

  let allSecondDiffsExact = true;
  let integerCount = 0;
  let interpolatedCount = 0;

  const points: RadiusEvolutionPoint[] = rawPoints.map((pt, j) => {
    if (pt.isIntegerDivisorCircle) integerCount++;
    else interpolatedCount++;

    const firstDiffFrac =
      j + 1 < rawPoints.length
        ? divFrac(subFrac(rawPoints[j + 1].r2Frac, pt.r2Frac), hFrac)
        : null;
    const secondDiffFrac =
      j + 2 < rawPoints.length
        ? divFrac(
            addFrac(
              subFrac(rawPoints[j + 2].r2Frac, mulFrac(frac(2n), rawPoints[j + 1].r2Frac)),
              pt.r2Frac
            ),
            h2Frac
          )
        : null;

    if (secondDiffFrac && !eqFrac(secondDiffFrac, expectedQFrac)) {
      allSecondDiffsExact = false;
    }

    return {
      ...pt,
      firstDiffFrac,
      firstDiff: firstDiffFrac ? fracToNumber(firstDiffFrac) : null,
      secondDiffFrac,
      secondDiff: secondDiffFrac ? fracToNumber(secondDiffFrac) : null,
    };
  });

  return {
    a,
    b,
    xStart,
    step,
    lcmStep,
    expectedQFrac,
    expectedQ: fracToNumber(expectedQFrac),
    contribAFrac,
    contribBFrac,
    points,
    allSecondDiffsExact,
    integerCount,
    interpolatedCount,
  };
}

export interface LayerZetaContribution {
  a: number;
  termFrac: ExactFrac;
  term: number;
  omega: number;
  pendulumTerm: number;
  partialSumFrac: ExactFrac;
  partialSum: number;
  /** Tail error ζ(2) - H_a^(2) */
  tailError: number;
  /** Integral upper bound 1 / a */
  integralUpperBound: number;
  /** Integral lower bound 1 / (a + 1) */
  integralLowerBound: number;
}

export interface Zeta2CutoffReport {
  m: number;
  /** Exact H_m^(2) = Σ_{a=1}^m 1/a² from (1/(m-1)) Σ_{a<b} Q_{ab} */
  pairAverageFrac: ExactFrac;
  pairAverage: number;
  /** Linear-cost outer-layer sum 1 + Σ_{b=2}^m (Q_{1b} - 1) */
  linearOuterFrac: ExactFrac;
  linearOuter: number;
  /** Direct order-2 moment from pendulumZeta.ts */
  pendulumMoment: number;
  pendulumFixedEstimateAtSmallX: number;
  pendulumJointEstimate: number;
  /** Machine discrepancy between radius second-diff average and pendulumZeta moment */
  pendulumDiscrepancy: number;
  zeta2: number;
  tailError: number;
  upperBound: number;
  lowerBound: number;
  exactAgreementAllPairsAndLinear: boolean;
  layers: LayerZetaContribution[];
}

export function evaluateZeta2FromCutoff(mInput: number, xProbe = 0.05): Zeta2CutoffReport {
  const m = Math.max(2, Math.min(80, Math.floor(mInput)));
  const zeta2 = zetaValues[2];

  // 1. All-pairs average (1 / (m - 1)) Σ_{1 <= a < b <= m} (a⁻² + b⁻²)
  let pairSum = frac(0n);
  for (let a = 1; a <= m; a++) {
    const invA2 = frac(1n, BigInt(a * a));
    for (let b = a + 1; b <= m; b++) {
      pairSum = addFrac(pairSum, addFrac(invA2, frac(1n, BigInt(b * b))));
    }
  }
  const pairAverageFrac = divFrac(pairSum, frac(BigInt(m - 1)));

  // 2. Linear-cost outer-layer sum: 1 + Σ_{b=2}^m (Q_{1b} - 1)
  let linearOuterFrac = frac(1n);
  for (let b = 2; b <= m; b++) {
    const q1b = addFrac(frac(1n), frac(1n, BigInt(b * b)));
    linearOuterFrac = addFrac(linearOuterFrac, subFrac(q1b, frac(1n)));
  }

  // 3. Per-layer running partial sums
  let running = frac(0n);
  const layers: LayerZetaContribution[] = [];
  for (let a = 1; a <= m; a++) {
    const termFrac = frac(1n, BigInt(a * a));
    running = addFrac(running, termFrac);
    const partialSum = fracToNumber(running);
    const omega = Math.PI / (2 * a);
    layers.push({
      a,
      termFrac,
      term: fracToNumber(termFrac),
      omega,
      pendulumTerm: ((2 * omega) / Math.PI) ** 2,
      partialSumFrac: running,
      partialSum,
      tailError: zeta2 - partialSum,
      integralUpperBound: 1 / a,
      integralLowerBound: 1 / (a + 1),
    });
  }

  // 4. Direct comparison with pendulumZeta.ts
  const pFixed = pendulum("fixed", m, xProbe, 0, 2);
  const pJoint = pendulum("joint", m, xProbe, 0, 2);
  const pairAverage = fracToNumber(pairAverageFrac);
  const linearOuter = fracToNumber(linearOuterFrac);

  return {
    m,
    pairAverageFrac,
    pairAverage,
    linearOuterFrac,
    linearOuter,
    pendulumMoment: pFixed.moment,
    pendulumFixedEstimateAtSmallX: pFixed.estimate,
    pendulumJointEstimate: pJoint.estimate,
    pendulumDiscrepancy: Math.abs(pairAverage - pFixed.moment),
    zeta2,
    tailError: zeta2 - pairAverage,
    upperBound: 1 / m,
    lowerBound: 1 / (m + 1),
    exactAgreementAllPairsAndLinear:
      eqFrac(pairAverageFrac, linearOuterFrac) && eqFrac(pairAverageFrac, running),
    layers,
  };
}

/**
 * Explicit counterexample proving why sorted-rank indexing breaks Q_{ab}:
 * at x = 16, 20, 24 (step h = 4, fixed m = 4), the smallest integer diagonal circle
 * swaps from pair (2, 4) at x = 16, 20 (R² = 50, 72.5) to pair (3, 4) at x = 24 (R² = 62.5),
 * yielding second difference -65/32 instead of +5/16.
 */
export function getRankSwapCounterexample() {
  const r16 = radiusSquaredCartesianExact(16, 2, 4).r2Frac; // 50
  const r20 = radiusSquaredCartesianExact(20, 2, 4).r2Frac; // 145/2
  const r24Fixed = radiusSquaredCartesianExact(24, 2, 4).r2Frac; // 100
  const r24Smallest = radiusSquaredCartesianExact(24, 3, 4).r2Frac; // 125/2

  const qFixedFrac = divFrac(
    addFrac(subFrac(r24Fixed, mulFrac(frac(2n), r20)), r16),
    frac(16n)
  );
  const qRankSwapFrac = divFrac(
    addFrac(subFrac(r24Smallest, mulFrac(frac(2n), r20)), r16),
    frac(16n)
  );

  return {
    xs: [16, 20, 24] as const,
    step: 4,
    fixedPair: [2, 4] as const,
    swappedPairAt24: [3, 4] as const,
    r2Fixed: [r16, r20, r24Fixed] as const,
    r2RankSwapped: [r16, r20, r24Smallest] as const,
    qFixedFrac,
    qFixed: fracToNumber(qFixedFrac),
    qRankSwapFrac,
    qRankSwap: fracToNumber(qRankSwapFrac),
  };
}
