import { describe, expect, it } from "vitest";
import { cArgSafe } from "../complex";
import {
  KNOWN_ZEROS,
  functionalEquationResidual,
  gammaRaw,
  hardyZ,
  xiRaw,
  etaRaw,
  zetaPrimeRaw,
  zetaRaw,
  findZerosInRange,
  findGramPointsInRange,
} from "../specialFunctions";
import { evaluateFunction } from "../functionRegistry";
import {
  analyzeCircleR,
  brahmaguptaCompose,
  findBridgesByDifferenceBigInt,
  findBridgesByDivisorsBigInt,
  getCanonicalDivisorPairs,
  getExpectedCircleCount,
  getPythagoreanDivisorTriples,
} from "../arithmeticGeometry";
import {
  checkPrimalityBigInt,
  computeMobiusTable,
  computeVonMangoldtTable,
  evaluateEulerProduct,
  evaluateExplicitFormulaPsi,
  getPrimesUpTo,
  offsetLi,
  riemannR,
} from "../numberTheory";
import {
  computeEquilibriumInterval,
  computeMultiplicativeEquilibrium,
  computePairTransformations,
  formatFractionBigInt,
  reconstructHyperbolaFromAngle,
  verifyPrimeEquilibriumEquivalence,
} from "../arithmeticTransformations";
import { evaluateArgumentPrinciple } from "../argumentPrinciple";
import { formatSqrt, formatSqrtLatex, simplifySqrt } from "../divisor";

describe("12.1 Riemann Zeta Function Validation", () => {
  it("evaluates known special values ζ(0), ζ(-1), ζ(2), ζ(4)", () => {
    const [z0r, z0i] = zetaRaw(0, 0);
    expect(z0r).toBeCloseTo(-0.5, 10);
    expect(z0i).toBeCloseTo(0, 10);

    const [zm1r, zm1i] = zetaRaw(-1, 0);
    expect(zm1r).toBeCloseTo(-1 / 12, 10);
    expect(zm1i).toBeCloseTo(0, 10);

    const [z2r, z2i] = zetaRaw(2, 0);
    expect(z2r).toBeCloseTo((Math.PI * Math.PI) / 6, 10);
    expect(z2i).toBeCloseTo(0, 10);

    const [z4r, z4i] = zetaRaw(4, 0);
    expect(z4r).toBeCloseTo(Math.pow(Math.PI, 4) / 90, 10);
    expect(z4i).toBeCloseTo(0, 10);
  });

  it("evaluates trivial zeros ζ(-2n) = 0", () => {
    for (let n = 1; n <= 6; n++) {
      const [re, im] = zetaRaw(-2 * n, 0);
      expect(Math.hypot(re, im)).toBeLessThan(1e-10);
    }
  });

  it("identifies simple pole at s = 1 with residue 1", () => {
    const poleEval = evaluateFunction("zeta", { re: 1, im: 0 });
    expect(poleEval.status).toBe("pole");
    expect(poleEval.arg).toBeNull();

    // Residue check: lim_{h->0} h * ζ(1 + h) = 1
    const h = 1e-6;
    const [re, im] = zetaRaw(1 + h, 0);
    expect(h * re).toBeCloseTo(1, 5);
    expect(Math.abs(im)).toBeLessThan(1e-9);
  });

  it("verifies first 10 non-trivial zeros analytically (not hardcoded)", () => {
    for (let i = 0; i < 10; i++) {
      const gamma = KNOWN_ZEROS[i];
      const [re, im] = zetaRaw(0.5, gamma);
      expect(Math.hypot(re, im)).toBeLessThan(1e-8);
      expect(Math.abs(hardyZ(gamma))).toBeLessThan(1e-8);
    }
  });

  it("satisfies conjugate symmetry ζ(s̄) = conj(ζ(s)) and functional equation", () => {
    const testPoints = [
      { re: 0.3, im: 7.5 },
      { re: -2.4, im: 11.2 },
      { re: 2.5, im: 18.0 },
      { re: 0.5, im: 99.5 },
    ];
    for (const s of testPoints) {
      const [zR, zI] = zetaRaw(s.re, s.im);
      const [zcR, zcI] = zetaRaw(s.re, -s.im);
      expect(zcR).toBeCloseTo(zR, 10);
      expect(zcI).toBeCloseTo(-zI, 10);

      const fe = functionalEquationResidual(s);
      expect(fe).not.toBeNull();
      expect(fe!.relativeResidual).toBeLessThan(1e-9);
    }
  });

  it("finds zeros and Gram points dynamically in range", () => {
    const zeros = findZerosInRange(10, 35);
    expect(zeros.length).toBe(5);
    expect(zeros[0]).toBeCloseTo(14.134725, 5);

    const grams = findGramPointsInRange(10, 30);
    expect(grams.length).toBeGreaterThanOrEqual(3);
    expect(grams[0].t).toBeCloseTo(17.845599, 4);
  });
});

describe("12.2 Special Functions & Standardized Results Validation", () => {
  it("validates Γ(1) = 1, Γ(1/2) = √π, and Γ(s+1) = s Γ(s)", () => {
    const [g1r, g1i] = gammaRaw(1, 0);
    expect(g1r).toBeCloseTo(1, 12);
    expect(g1i).toBeCloseTo(0, 12);

    const [ghr, ghi] = gammaRaw(0.5, 0);
    expect(ghr).toBeCloseTo(Math.sqrt(Math.PI), 11);
    expect(ghi).toBeCloseTo(0, 11);

    // Recurrence across left and right half-planes
    const s = { re: -1.3, im: 2.2 };
    const [gsr, gsi] = gammaRaw(s.re, s.im);
    const [gs1r, gs1i] = gammaRaw(s.re + 1, s.im);
    const prodR = s.re * gsr - s.im * gsi;
    const prodI = s.re * gsi + s.im * gsr;
    expect(gs1r).toBeCloseTo(prodR, 9);
    expect(gs1i).toBeCloseTo(prodI, 9);
  });

  it("validates ξ(0) = ξ(1) = 1/2 and ξ(s) = ξ(1 - s)", () => {
    const [x0r, x0i] = xiRaw(0, 0);
    const [x1r, x1i] = xiRaw(1, 0);
    expect(x0r).toBeCloseTo(0.5, 11);
    expect(x0i).toBeCloseTo(0, 11);
    expect(x1r).toBeCloseTo(0.5, 11);
    expect(x1i).toBeCloseTo(0, 11);

    const [xr, xi] = xiRaw(0.2, 6.4);
    const [xmr, xmi] = xiRaw(0.8, -6.4);
    expect(xmr).toBeCloseTo(xr, 10);
    expect(xmi).toBeCloseTo(xi, 10);
  });

  it("validates η(1) = ln 2 removable singularity and ζ'(0) = -1/2 ln(2π)", () => {
    const eta1 = evaluateFunction("eta", { re: 1, im: 0 });
    expect(eta1.status).toBe("removable_singularity");
    expect(eta1.re).toBeCloseTo(Math.LN2, 12);

    const [e2r, e2i] = etaRaw(2, 0);
    expect(e2r).toBeCloseTo((Math.PI * Math.PI) / 12, 10);
    expect(e2i).toBeCloseTo(0, 10);

    const [zp0r, zp0i] = zetaPrimeRaw(0, 0);
    expect(zp0r).toBeCloseTo(-0.5 * Math.log(2 * Math.PI), 8);
    expect(Math.abs(zp0i)).toBeLessThan(1e-8);
  });

  it("treats arg(0) as mathematically undefined (null)", () => {
    expect(cArgSafe({ re: 0, im: 0 })).toBeNull();
  });
});

describe("12.3 Arithmetic Geometry & Exact BigInt Bridges Validation", () => {
  it("validates divisor pairs, algebraic identities, and circle counts for benchmark n", () => {
    const cases = [1, 2, 6, 7, 10, 25, 36, 72, 360];
    for (const n of cases) {
      const pairs = getCanonicalDivisorPairs(n);
      expect(pairs.length).toBe(getExpectedCircleCount(n));
      const uniqueR = new Set(pairs.map((p) => p.R));
      expect(uniqueR.size).toBe(pairs.length);

      for (const p of pairs) {
        expect(p.d * p.dBar).toBe(n);
        expect(p.R).toBe(p.d * p.d + p.dBar * p.dBar);
        // R = (d + d̄)² - 2n
        expect(p.R).toBe(p.sum * p.sum - 2 * n);
        // R - 2n = (d - d̄)²
        expect(p.R - 2 * n).toBe(p.diff * p.diff);
        // R >= 2n with equality iff d === d̄
        expect(p.R).toBeGreaterThanOrEqual(2 * n);
        expect(p.R === 2 * n).toBe(p.d === p.dBar);
        // Unit vector norm === 1
        expect(Math.hypot(p.unitVector.re, p.unitVector.im)).toBeCloseTo(1, 12);
      }
    }
  });

  it("validates reference shared circles R = 50, 65, 145 and Jacobi k(R) formula", () => {
    const r50 = analyzeCircleR(50);
    expect(r50.kFormula).toBe(2);
    expect(r50.positivePairs.map((p) => p.n)).toEqual([7, 25]);

    const r65 = analyzeCircleR(65);
    expect(r65.kFormula).toBe(2);
    expect(r65.positivePairs.map((p) => p.n)).toEqual([8, 28]);

    const r145 = analyzeCircleR(145);
    expect(r145.kFormula).toBe(2);
    expect(r145.positivePairs.map((p) => p.n)).toEqual([12, 72]);

    // Exhaustive verification of k(R) === positivePairs.length for R = 1..500
    for (let R = 1; R <= 500; R++) {
      const info = analyzeCircleR(R);
      expect(info.positivePairs.length).toBe(info.kFormula);
    }
  });

  it("verifies Brahmagupta–Fibonacci composition and BigInt bridge solver equivalence", () => {
    const bf = brahmaguptaCompose(1, 2, 2, 3); // 5 * 13 = 65
    expect(bf.productR).toBe(65);
    expect([bf.rep1.area, bf.rep2.area].sort((a, b) => a - b)).toEqual([8, 28]);

    // Exhaustive equivalence between divisor-spectrum & difference-factorization algorithms
    for (let n = 1n; n <= 40n; n++) {
      for (let m = n + 1n; m <= 40n; m++) {
        const b1 = findBridgesByDivisorsBigInt(n, m);
        const b2 = findBridgesByDifferenceBigInt(n, m);
        expect(b2.map((w) => w.R)).toEqual(b1.map((w) => w.R));
      }
    }

    // Certified non-transitivity counterexample from INVESTIGACAO_MATEMATICA.md §10
    expect(findBridgesByDifferenceBigInt(8n, 28n).map((w) => w.R)).toEqual([65n]);
    expect(findBridgesByDifferenceBigInt(28n, 100n).map((w) => w.R)).toEqual([200n]);
    expect(findBridgesByDifferenceBigInt(8n, 100n)).toEqual([]);

    // Exact BigInt beyond Number.MAX_SAFE_INTEGER (9.007e15):
    // u = 4, v = 4e8 => s = 400000004, t = 399999996, n = 200000002^2 > 4e16, m = n - 2uv
    const bigN = 200000002n * 200000002n;
    const bigM = bigN - 3200000000n;
    const expectedR = 2n * bigN;
    const bigBridges = findBridgesByDifferenceBigInt(bigN, bigM);
    expect(bigBridges.some((w) => w.R === expectedR)).toBe(true);
  });
});

describe("12.4 Analytic Number Theory Validation", () => {
  it("matches known π(x) counts and deterministic Miller–Rabin primality", () => {
    expect(getPrimesUpTo(100).length).toBe(25);
    expect(getPrimesUpTo(1000).length).toBe(168);
    expect(getPrimesUpTo(10000).length).toBe(1229);

    const pCheck = checkPrimalityBigInt(2305843009213693951n); // Mersenne prime 2^61 - 1
    expect(pCheck.isPrime).toBe(true);
    expect(pCheck.proofType).toBe("deterministic");

    const cCheck = checkPrimalityBigInt(341550071728321n); // Strong pseudoprime to small bases (10670053 * 32010157)
    expect(cCheck.isPrime).toBe(false);
  });

  it("validates μ(n), Λ(n), Li(x), R(x), Euler product, and explicit formula ψ₀(x)", () => {
    const mu = computeMobiusTable(35);
    expect(mu[1]).toBe(1);
    expect(mu[2]).toBe(-1);
    expect(mu[4]).toBe(0);
    expect(mu[6]).toBe(1);
    expect(mu[30]).toBe(-1);

    const lam = computeVonMangoldtTable(16);
    expect(lam[8]).toBeCloseTo(Math.LN2, 12);
    expect(lam[6]).toBe(0);
    expect(lam[9]).toBeCloseTo(Math.log(3), 12);

    // Li(1000) ≈ 176.564494... and R(1000) ≈ 168.359446...
    expect(offsetLi(1000)).toBeCloseTo(176.5645, 2);
    expect(riemannR(1000, mu)).toBeCloseTo(168.3594, 3);

    // Euler product convergence at s = 2 -> π²/6
    const ep = evaluateEulerProduct({ re: 2, im: 0 }, 200);
    expect(ep.convergentRegion).toBe(true);
    expect(ep.finalProduct.re).toBeCloseTo((Math.PI * Math.PI) / 6, 3);

    // Explicit formula error drops when using 30 zeros vs 0 zeros
    const s0 = evaluateExplicitFormulaPsi({
      xMin: 2,
      xMax: 40,
      zeroCount: 0,
      includeCorrectionTerms: true,
      samples: 80,
    });
    const s30 = evaluateExplicitFormulaPsi({
      xMin: 2,
      xMax: 40,
      zeroCount: 30,
      includeCorrectionTerms: true,
      samples: 80,
    });
    const rms0 = Math.sqrt(s0.reduce((acc, p) => acc + p.error * p.error, 0) / s0.length);
    const rms30 = Math.sqrt(s30.reduce((acc, p) => acc + p.error * p.error, 0) / s30.length);
    expect(rms30).toBeLessThan(rms0 * 0.5);
  });
});

describe("12.5 Argument Principle & Simplified Radicals Validation", () => {
  it("simplifies square roots √R accurately in plain text and LaTeX", () => {
    expect(simplifySqrt(25)).toEqual({ coefficient: 5, radicand: 1 });
    expect(formatSqrt(25)).toBe("5");
    expect(formatSqrtLatex(25)).toBe("5");

    expect(simplifySqrt(50)).toEqual({ coefficient: 5, radicand: 2 });
    expect(formatSqrt(50)).toBe("5√2");
    expect(formatSqrtLatex(50)).toBe("5\\sqrt{2}");

    expect(simplifySqrt(40)).toEqual({ coefficient: 2, radicand: 10 });
    expect(formatSqrt(40)).toBe("2√10");
    expect(formatSqrtLatex(40)).toBe("2\\sqrt{10}");

    expect(simplifySqrt(72)).toEqual({ coefficient: 6, radicand: 2 });
    expect(formatSqrt(72)).toBe("6√2");
    expect(formatSqrtLatex(72)).toBe("6\\sqrt{2}");

    expect(simplifySqrt(29)).toEqual({ coefficient: 1, radicand: 29 });
    expect(formatSqrt(29)).toBe("√29");
    expect(formatSqrtLatex(29)).toBe("\\sqrt{29}");

    // Pythagorean triple detection on divisor pairs
    const p60 = getCanonicalDivisorPairs(60).find((p) => p.d === 5 && p.dBar === 12);
    expect(p60?.isPythagorean).toBe(true);
    expect(p60?.pythagoreanC).toBe(13);
    expect(p60?.isPrimitivePythagorean).toBe(true);

    const t48 = getPythagoreanDivisorTriples(48);
    expect(t48).toEqual([{ a: 6, b: 8, c: 10, primitive: false, scale: 2 }]);
    expect(getPythagoreanDivisorTriples(12)).toEqual([{ a: 3, b: 4, c: 5, primitive: true, scale: 1 }]);
  });

  it("verifies Argument Principle around ζ pole (N-P = -1) and zero ρ₁ (N-P = +1)", () => {
    const poleContour = evaluateArgumentPrinciple("zeta", (t) => ({
      re: 1 + 0.35 * Math.cos(2 * Math.PI * t),
      im: 0.35 * Math.sin(2 * Math.PI * t),
    }));
    expect(poleContour.windingNumberRounded).toBe(-1);
    expect(poleContour.reliable).toBe(true);

    const zeroContour = evaluateArgumentPrinciple("zeta", (t) => ({
      re: 0.5 + 0.3 * Math.cos(2 * Math.PI * t),
      im: KNOWN_ZEROS[0] + 0.3 * Math.sin(2 * Math.PI * t),
    }));
    expect(zeroContour.windingNumberRounded).toBe(1);
    expect(zeroContour.reliable).toBe(true);
  });
});

describe("12.6 Unified Arithmetic Geometry Transformations (Trig, Gaussian, Equilibrium, Hyperbolic)", () => {
  const BENCHMARK_CASES = [1, 4, 12, 25, 36, 97, 100, 360, 2310];

  it("verifies Euclidean, Trigonometric, Gaussian, Equilibrium & Hyperbolic identities on all benchmark integers", () => {
    for (const n of BENCHMARK_CASES) {
      const pairs = getCanonicalDivisorPairs(n);
      expect(pairs.length).toBeGreaterThanOrEqual(1);

      for (const pair of pairs) {
        const tr = pair.transformations;
        const { d: a, dBar: b, R, r } = pair;

        // 1. Unit circle & fundamental identity R * sin(2θ) = 2n
        expect(Math.hypot(tr.cosTheta, tr.sinTheta)).toBeCloseTo(1, 12);
        expect(R * tr.sin2Theta).toBeCloseTo(2 * n, 10);
        expect(Math.sqrt((2 * n) / tr.sin2Theta)).toBeCloseTo(r, 10);

        // Angle-to-hyperbola reconstruction recovers (a, b) as an integer divisor pair
        const recon = reconstructHyperbolaFromAngle(n, tr.thetaRad);
        expect(recon.x).toBeCloseTo(a, 9);
        expect(recon.y).toBeCloseTo(b, 9);
        expect(recon.x * recon.y).toBeCloseTo(n, 8);
        expect(recon.isIntegerDivisorPair).toBe(true);
        expect(recon.matchedIntegerPair).toEqual([a, b]);

        // 2. Gaussian squaring z² = (a² - b²) + 2ni & rational circle w = e^{2iθ}
        expect(tr.z2ReBig).toBe(BigInt(a) * BigInt(a) - BigInt(b) * BigInt(b));
        expect(tr.z2ImBig).toBe(2n * BigInt(n));
        expect(Math.hypot(tr.wRe, tr.wIm)).toBeCloseTo(1, 12);
        expect(tr.wRe).toBeCloseTo(Math.cos(2 * tr.thetaRad), 11);
        expect(tr.wIm).toBeCloseTo(Math.sin(2 * tr.thetaRad), 11);

        // Exact BigInt Pythagorean identity: (a² - b²)² + (2n)² = R²
        const gt = tr.gaussianTriple;
        expect(gt.legA * gt.legA + gt.legB * gt.legB).toBe(gt.hypC * gt.hypC);
        expect(
          gt.primitiveLegA * gt.primitiveLegA + gt.primitiveLegB * gt.primitiveLegB
        ).toBe(gt.primitiveHypC * gt.primitiveHypC);

        // 3. Hyperbolic & logarithmic identities: t = ln(b/a)
        expect(tr.t).toBeCloseTo(Math.log(b / a), 12);
        expect(Math.sqrt(n) * Math.exp(-tr.t / 2)).toBeCloseTo(a, 10);
        expect(Math.sqrt(n) * Math.exp(tr.t / 2)).toBeCloseTo(b, 10);
        expect(R / (2 * n)).toBeCloseTo(tr.coshT, 10);
        expect(tr.equilibrium).toBeCloseTo(1 / tr.coshT, 12);
        expect(tr.equilibrium).toBeCloseTo(tr.sin2Theta, 12);
        expect(tr.tanTheta).toBeCloseTo(Math.exp(tr.t), 10);
        expect(tr.lnA + tr.lnB).toBeCloseTo(tr.lnN, 12);
        // Symmetry around (ln(n)/2, ln(n)/2)
        expect((tr.lnA + tr.lnB) / 2).toBeCloseTo(tr.lnCenter, 12);
        expect(tr.lnB - tr.lnCenter).toBeCloseTo(tr.lnCenter - tr.lnA, 12);
      }
    }
  });

  it("distinguishes non-integer continuous hyperbola points from integer divisor pairs", () => {
    // At n = 12, θ = 45° gives (√12, √12) ≈ (3.464, 3.464): real solution on xy=12, NOT integer pair
    const realPt = reconstructHyperbolaFromAngle(12, Math.PI / 4);
    expect(realPt.x * realPt.y).toBeCloseTo(12, 10);
    expect(realPt.isIntegerDivisorPair).toBe(false);
    expect(realPt.matchedIntegerPair).toBeNull();
  });

  it("validates Multiplicative Equilibrium E(n), squares, primes, and optimal pairs", () => {
    // Perfect squares: E(n) = 1
    for (const sq of [1, 4, 25, 36, 100]) {
      const info = computeMultiplicativeEquilibrium(sq);
      expect(info.isPerfectSquare).toBe(true);
      expect(info.equilibrium).toBeCloseTo(1, 12);
      expect(formatFractionBigInt(info.equilibriumFraction)).toBe("1");
      expect(info.optimalT).toBeCloseTo(0, 12);
    }

    // Prime n = 97: E(97) = 194 / (1 + 97²) = 194 / 9410 = 97 / 4705
    const eq97 = computeMultiplicativeEquilibrium(97);
    expect(eq97.matchesPrimeCharacterization).toBe(true);
    expect(eq97.optimalA).toBe(1);
    expect(eq97.optimalB).toBe(97);
    expect(formatFractionBigInt(eq97.equilibriumFraction)).toBe("97/4705");

    // Composite optimal pairs closest to √n
    const eq12 = computeMultiplicativeEquilibrium(12);
    expect([eq12.optimalA, eq12.optimalB]).toEqual([3, 4]);
    expect(formatFractionBigInt(eq12.equilibriumFraction)).toBe("24/25");

    const eq360 = computeMultiplicativeEquilibrium(360);
    expect([eq360.optimalA, eq360.optimalB]).toEqual([18, 20]);

    const eq2310 = computeMultiplicativeEquilibrium(2310);
    expect([eq2310.optimalA, eq2310.optimalB]).toEqual([42, 55]);
    expect(eq2310.matchesPrimeCharacterization).toBe(false);

    // Exhaustive structural equivalence verification for n ∈ [2, 500]
    expect(verifyPrimeEquilibriumEquivalence(500)).toBe(true);

    // Interval distribution sanity check
    const dist = computeEquilibriumInterval(2, 30);
    expect(dist.items.length).toBe(29);
    expect(dist.primeCount).toBe(10); // primes in [2, 30]: 2,3,5,7,11,13,17,19,23,29
    expect(dist.squareCount).toBe(4); // squares in [2, 30]: 4,9,16,25

    // Sanity check BigInt exactness on computePairTransformations for (42, 55) -> n = 2310
    const t2310 = computePairTransformations(42, 55);
    expect(t2310.z2ReBig).toBe(42n * 42n - 55n * 55n);
    expect(t2310.z2ImBig).toBe(4620n);
  });
});
