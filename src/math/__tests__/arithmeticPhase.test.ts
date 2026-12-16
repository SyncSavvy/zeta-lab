import { describe, expect, it } from "vitest";
import { c, cAbs, cSub } from "../complex";
import { KNOWN_ZEROS, zetaRaw } from "../specialFunctions";
import {
  LN_2,
  REMOVABLE_PERIOD_T,
  analyzeNeighborTransition,
  buildCompositePhaseDecomposition,
  buildEulerMaclaurinSpiral,
  buildOscillators,
  buildPrimeSemiprimeDecomposition,
  buildTipToTailWalk,
  dirichletTerm,
  evaluateZetaAnalytic,
  factorizePositiveInt,
  formatFactorization,
  wrapAngle,
  wrapAngleMod2Pi,
} from "../arithmeticPhase";

/**
 * Independent 50-digit multiprecision reference mesh (mpmath dps=50)
 * ported from SyncSavvy/prime-research-lab@54e18260438baa7e57f814c63d62cd28e3c3980f.
 */
const MPMATH_REFERENCE_MESH = [
  {
    name: "s=2",
    s: c(2, 0),
    zeta: c(1.6449340668482264, 0),
    eta: c(0.8224670334241132, 0),
    tolZeta: 1e-12,
    tolEta: 1e-12,
  },
  {
    name: "s=1.5+10i",
    s: c(1.5, 10),
    zeta: c(1.2783911664347597, -0.09572405598670885),
    eta: c(0.5986986032156046, 0.5040605338128798),
    tolZeta: 1e-12,
    tolEta: 1e-12,
  },
  {
    name: "near_pole_real_dyadic (1 + 2^-24)",
    s: c(1 + 1 / 16777216, 0),
    zeta: c(16777216.577215669, 0),
    eta: c(0.6931471900888744, 0),
    tolZeta: 1e-8,
    tolEta: 1e-13,
  },
  {
    name: "near_pole_imag (1 + 1e-7 i)",
    s: c(1, 1e-7),
    zeta: c(0.5772156649015329, -9999999.999999993),
    eta: c(0.6931471805599456, 1.5986890374243096e-8),
    tolZeta: 1e-7,
    tolEta: 1e-13,
  },
  {
    name: "removable_s1 (1 + i*2pi/ln 2)",
    s: c(1, REMOVABLE_PERIOD_T),
    zeta: c(1.346579542836317, 0.10988313679626964),
    eta: c(0, 0),
    tolZeta: 1e-12,
    tolEta: 1e-12,
  },
  {
    name: "line1_t20",
    s: c(1, 20),
    zeta: c(0.699684899895985, -0.6725464961960005),
    eta: c(1.1576280119175873, 0.18312041028101267),
    tolZeta: 1e-11,
    tolEta: 1e-11,
  },
  {
    name: "crit_t5",
    s: c(0.5, 5),
    zeta: c(0.7018123711656866, 0.23103800839141993),
    eta: c(1.7467035125745774, 0.22464786828496986),
    tolZeta: 1e-12,
    tolEta: 1e-12,
  },
  {
    name: "crit_zero1",
    s: c(0.5, KNOWN_ZEROS[0]),
    zeta: c(0, 0),
    eta: c(0, 0),
    tolZeta: 1e-9,
    tolEta: 1e-9,
  },
  {
    name: "crit_t45",
    s: c(0.5, 45),
    zeta: c(2.7135255356308153, 1.8000551514008348),
    eta: c(-0.461622083304768, -1.535402292365772),
    tolZeta: 1e-10,
    tolEta: 1e-10,
  },
  {
    name: "zero_t10",
    s: c(0, 10),
    zeta: c(1.756468592974963, -0.10151198543617117),
    eta: c(-0.9211723281709604, 2.1815091495039698),
    tolZeta: 1e-11,
    tolEta: 1e-11,
  },
  {
    name: "neg1_t15",
    s: c(-1, 15),
    zeta: c(-2.3923371999351934, 1.7948321654824981),
    eta: c(-1.8507209240435144, 13.745641690230138),
    tolZeta: 1e-10,
    tolEta: 1e-9,
  },
  {
    name: "neg2_t30",
    s: c(-2, 30),
    zeta: c(-46.675067801817626, 7.506879031028488),
    eta: c(-239.01811256550685, -318.12899906725874),
    tolZeta: 1e-8,
    tolEta: 1e-7,
  },
] as const;

describe("Arithmetic Phase Engine & Core Zeta Agreement", () => {
  it("matches 12-point mpmath reference mesh AND agrees with zeta-lab zetaRaw", () => {
    for (const pt of MPMATH_REFERENCE_MESH) {
      const res = evaluateZetaAnalytic(pt.s, 30);
      expect(res.zeta, pt.name).not.toBeNull();
      const errZ = cAbs(cSub(res.zeta!, pt.zeta));
      const errE = cAbs(cSub(res.eta, pt.eta));
      expect(errZ, `${pt.name} zeta error`).toBeLessThan(pt.tolZeta);
      expect(errE, `${pt.name} eta error`).toBeLessThan(pt.tolEta);
      expect(res.remainderBoundCertified).toBe(true);
      expect(res.analyticRemainderBound).not.toBeNull();
      expect(Number.isFinite(res.analyticRemainderBound!)).toBe(true);
      expect(Number.isFinite(res.heuristicRoundingEstimate)).toBe(true);
      expect(res.heuristicRoundingEstimate).toBeGreaterThan(0);

      // Cross-check against existing zeta-lab specialFunctions.zetaRaw outside tiny pole radius
      if (res.poleDistance >= 1e-4) {
        const [rawR, rawI] = zetaRaw(pt.s.re, pt.s.im);
        expect(cAbs(cSub(res.zeta!, { re: rawR, im: rawI })), `${pt.name} vs zetaRaw`).toBeLessThan(
          Math.max(pt.tolZeta * 10, 1e-8)
        );
      }
    }

    // Classical exact values ζ(0) = -1/2, ζ(-1) = -1/12, ζ(-2) = 0, ζ(2) = π²/6
    expect(cAbs(cSub(evaluateZetaAnalytic(c(0, 0)).zeta!, c(-0.5, 0)))).toBeLessThan(1e-12);
    expect(cAbs(cSub(evaluateZetaAnalytic(c(-1, 0)).zeta!, c(-1 / 12, 0)))).toBeLessThan(1e-12);
    expect(cAbs(evaluateZetaAnalytic(c(-2, 0)).zeta!)).toBeLessThan(1e-11);
    expect(cAbs(cSub(evaluateZetaAnalytic(c(2, 0)).zeta!, c((Math.PI * Math.PI) / 6, 0)))).toBeLessThan(1e-12);
  });

  it("only certifies analytic remainder bounds when theorem hypotheses hold", () => {
    // Deep left plane σ = -10 delegates to functional equation and must NOT display certified EM bound
    const deep = evaluateZetaAnalytic(c(-10, 0));
    expect(deep.evaluationMethod).toBe("functional-equation");
    expect(deep.remainderBoundCertified).toBe(false);
    expect(deep.analyticRemainderBound).toBeNull();
    expect(deep.zeta).not.toBeNull();
    expect(cAbs(deep.zeta!)).toBeLessThan(1e-10); // trivial zero ζ(-10) = 0
  });

  it("classifies ONLY exact s=1 as pole, keeps punctured neighborhood finite, and handles removable η singularities", () => {
    const pole = evaluateZetaAnalytic(c(1, 0));
    expect(pole.singularity).toBe("pole_s1");
    expect(pole.evaluationMethod).toBe("exact-pole");
    expect(pole.zeta).toBeNull();
    expect(Math.abs(pole.eta.re - LN_2)).toBeLessThan(1e-14);

    const nearReal = evaluateZetaAnalytic(c(1 + 1e-7, 0));
    expect(nearReal.singularity).toBe("near_pole_s1");
    expect(nearReal.evaluationMethod).toBe("stieltjes-laurent");
    expect(nearReal.zeta).not.toBeNull();
    expect(nearReal.eta.re - LN_2).toBeGreaterThan(1.5e-8);
    expect(nearReal.eta.re - LN_2).toBeLessThan(1.7e-8);

    const nearImag = evaluateZetaAnalytic(c(1, 1e-7));
    expect(nearImag.singularity).toBe("near_pole_s1");
    expect(nearImag.zeta).not.toBeNull();
    expect(Math.abs(nearImag.eta.im - 1.598689e-8)).toBeLessThan(1e-12);

    // Removable singularity s_1 = 1 + i * 2π / ln 2: η = 0, denominator = 0, ζ != 0 finite!
    const rem = evaluateZetaAnalytic(c(1, REMOVABLE_PERIOD_T));
    expect(rem.singularity).toBe("removable_eta_singularity");
    expect(rem.etaDenominatorAbs).toBeLessThan(1e-12);
    expect(cAbs(rem.eta)).toBeLessThan(1e-12);
    expect(rem.zeta).not.toBeNull();
    expect(cAbs(rem.zeta!)).toBeGreaterThan(1.3);
  });

  it("computes all 6 Euler–Maclaurin spiral regimes with exact boundary checks", () => {
    const N = 40;

    const spCon = buildEulerMaclaurinSpiral(c(1.4, 14.135), N);
    expect(spCon.regime).toBe("contractive");
    expect(spCon.radialFactorPerTurn!).toBeGreaterThan(0);
    expect(spCon.radialFactorPerTurn!).toBeLessThan(1);
    expect(spCon.deviationRatio!).toBeGreaterThan(0.3);
    expect(spCon.deviationRatio!).toBeLessThan(0.8);

    const spCirc = buildEulerMaclaurinSpiral(c(1.0, 20.0), N);
    expect(spCirc.regime).toBe("critical_circle");
    expect(spCirc.radialFactorPerTurn!).toBeCloseTo(1.0, 12);
    expect(spCirc.theoreticalRadius!).toBeCloseTo(1 / 20, 12);

    // Zero of ζ does NOT vanish the raw partial sum S_N(ρ₁)
    const spExp = buildEulerMaclaurinSpiral(c(0.5, KNOWN_ZEROS[0]), N);
    expect(spExp.regime).toBe("expansive");
    expect(spExp.radialFactorPerTurn!).toBeGreaterThan(1);
    expect(cAbs(spExp.center!)).toBeLessThan(1e-8);
    expect(cAbs(spExp.partialSum)).toBeGreaterThan(0.15);

    expect(buildEulerMaclaurinSpiral(c(2.0, 0), N).regime).toBe("real_convergent");
    expect(buildEulerMaclaurinSpiral(c(0.5, 0), N).regime).toBe("real_divergent");

    const spPole = buildEulerMaclaurinSpiral(c(1.0, 0), N);
    expect(spPole.regime).toBe("pole_s1");
    expect(spPole.center).toBeNull();
    expect(Math.abs(spPole.partialSum.re - spPole.harmonicEstimateAtPole!)).toBeLessThan(1e-3);

    // Exact equality checks on boundaries
    expect(buildEulerMaclaurinSpiral(c(1.0, 1e-10), N).regime).toBe("critical_circle");
    expect(buildEulerMaclaurinSpiral(c(1 + 1e-7, 20.0), N).regime).toBe("contractive");
    expect(buildEulerMaclaurinSpiral(c(1 - 1e-7, 20.0), N).regime).toBe("expansive");
  });

  it("decomposes composites multiplicatively (n=12 = 2²·3) and contrasts against vector addition", () => {
    const s = c(0.5, KNOWN_ZEROS[0]);
    const d12 = buildCompositePhaseDecomposition(12, s);
    expect(d12.factorizationLabel).toBe("2²·3");
    expect(d12.eulerTotient).toBe(4);
    expect(d12.divisorPairs.map((p) => [p.d, p.dBar])).toEqual([
      [1, 12],
      [2, 6],
      [3, 4],
    ]);
    expect(d12.exponentCoords.slice(0, 2)).toEqual([
      { prime: 2, exp: 2 },
      { prime: 3, exp: 1 },
    ]);
    expect(d12.compositionError).toBeLessThan(1e-13);
    // Multiplicative composition differs from naive additive sum 2^{-s} + 2^{-s} + 3^{-s}
    expect(cAbs(cSub(d12.finalVector, d12.additivePrimeSum))).toBeGreaterThan(0.1);

    for (const n of [6, 15, 18, 24, 30, 36]) {
      const dec = buildCompositePhaseDecomposition(n, s);
      expect(dec.compositionError).toBeLessThan(1e-13);
      expect(Math.abs(dec.sumPrimeFrequencies - dec.totalFrequency)).toBeLessThan(1e-13);
      const sumAngle = dec.steps.reduce((acc, st) => acc + st.primeAngle, 0);
      expect(Math.abs(wrapAngle(sumAngle - dec.totalUnwrappedAngle))).toBeLessThan(1e-12);
      expect(cAbs(cSub(dec.finalVector, dirichletTerm(n, s)))).toBeLessThan(1e-13);
    }

    expect(formatFactorization(12, factorizePositiveInt(12))).toBe("2²·3");
    expect(formatFactorization(30, factorizePositiveInt(30))).toBe("2·3·5");
  });

  it("separates primes (Ω=1) and semiprimes (Ω=2, prime squares once) and respects min-factor cutoff", () => {
    const s = c(0.5, KNOWN_ZEROS[1]);
    const osc = buildOscillators(30, s, "dirichlet");
    const walk = buildTipToTailWalk(osc);
    const ps = buildPrimeSemiprimeDecomposition(osc);
    expect(cAbs(cSub(ps.totalAll, walk.resultant))).toBeLessThan(1e-13);
    expect(ps.primeCount).toBe(10); // 2,3,5,7,11,13,17,19,23,29
    expect(ps.semiprimeCount).toBe(10); // 4,6,9,10,14,15,21,22,25,26 (squares 4,9,25 once each!)
    expect(ps.primeSquareCount).toBe(3); // 4, 9, 25
    expect(ps.higherCount).toBe(9);

    // Cutoff P^-(n) > 3 removes multiples of 2 and 3:
    // Remaining primes <= 30: 5,7,11,13,17,19,23,29 (8)
    // Remaining semiprimes <= 30: 25 = 5^2 (1)
    const psCut = buildPrimeSemiprimeDecomposition(osc, 3);
    expect(psCut.primeCount).toBe(8);
    expect(psCut.semiprimeCount).toBe(1);
    expect(psCut.primeSquareCount).toBe(1);

    // Check oscillator angular velocity -ln(n) and phaseMod2Pi in [0, 2π)
    expect(osc[11].n).toBe(12);
    expect(osc[11].angularVelocity).toBeCloseTo(-Math.log(12), 12);
    expect(osc[11].phaseMod2Pi).toBeGreaterThanOrEqual(0);
    expect(osc[11].phaseMod2Pi).toBeLessThan(2 * Math.PI);
    expect(wrapAngleMod2Pi(-0.5)).toBeCloseTo(2 * Math.PI - 0.5, 12);

    // Eta alternating signs
    const oscEta = buildOscillators(30, s, "eta");
    expect(oscEta[0].sign).toBe(1);
    expect(oscEta[1].sign).toBe(-1);
    expect(cAbs(cSub(oscEta[1].term, c(-osc[1].term.re, -osc[1].term.im)))).toBeLessThan(1e-14);
  });

  it("analyzes neighbor transitions 12 -> 13 vs 20 -> 21 with exact BigInt coprimality", () => {
    const t12 = analyzeNeighborTransition(12n);
    expect(t12.coprime).toBe(true);
    expect(t12.gcdExact).toBe(1n);
    expect(t12.supportsDisjoint).toBe(true);
    expect(t12.nextIsPrime).toBe(true);
    expect(t12.nextPrimalityProof).toBe("deterministic");
    expect(t12.nLabel).toBe("2²·3");

    const t20 = analyzeNeighborTransition(20n);
    expect(t20.coprime).toBe(true);
    expect(t20.gcdExact).toBe(1n);
    expect(t20.supportsDisjoint).toBe(true);
    expect(t20.nextIsPrime).toBe(false); // 21 = 3 * 7 is composite despite gcd(20, 21) = 1!
    expect(t20.nextLabel).toBe("3·7");
    expect(t20.smallestWitnessOfNext).toBe(3);

    // Exact BigInt beyond Number.MAX_SAFE_INTEGER
    const huge = 2305843009213693950n; // (2^61 - 1) - 1 -> next is Mersenne prime 2^61 - 1
    const tHuge = analyzeNeighborTransition(huge);
    expect(tHuge.gcdExact).toBe(1n);
    expect(tHuge.nextIsPrime).toBe(true);
    expect(tHuge.nextPrimalityProof).toBe("deterministic");
  });
});
