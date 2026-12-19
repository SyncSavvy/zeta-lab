import { describe, expect, it } from "vitest";
import {
  buildArithmeticMatrixRows,
  buildDivisibilityBox,
  computeMultiplicativeOperationsBigInt,
  exportMatrixCSV,
  exportMatrixJSON,
  factorizeCanonicalBigInt,
  getDefaultMatrixPrimes,
  getHyperbolicGeometryAnalysis,
  getOrthogonalCircleFamily,
  invertPointInReferenceCircle,
  projectPhiVector,
  reconstructFromExponentsBigInt,
  verifyDivisorHyperbolicBridge,
} from "../unifiedArithmeticGeometry";

describe("Unified Euclidean, Hyperbolic & Multiplicative Arithmetic Geometry", () => {
  const BENCHMARKS = [1, 2, 7, 12, 15, 25, 36, 50, 60, 360];

  it("verifies orthogonal circle family (x-c)²+y²=r², c²-r²=n, orthogonality, degenerate case & inversion", () => {
    for (const n of BENCHMARKS) {
      const fam = getOrthogonalCircleFamily(n);
      expect(fam.referenceRadius).toBeCloseTo(Math.sqrt(n), 12);
      expect(fam.circles.length).toBeGreaterThanOrEqual(1);

      for (const circ of fam.circles) {
        expect(circ.a * circ.b).toBe(n);
        expect(circ.a).toBeLessThanOrEqual(circ.b);
        expect(circ.c).toBeCloseTo((circ.a + circ.b) / 2, 12);
        expect(circ.r).toBeCloseTo((circ.b - circ.a) / 2, 12);
        expect(circ.exactIdentityHolds).toBe(true);
        expect(circ.c * circ.c - circ.r * circ.r).toBeCloseTo(n, 9);

        if (circ.a === circ.b) {
          expect(circ.isDegenerate).toBe(true);
          expect(circ.r).toBe(0);
          expect(circ.intersections.length).toBe(1);
          expect(circ.intersections[0][0]).toBeCloseTo(Math.sqrt(n), 12);
        } else {
          expect(circ.isDegenerate).toBe(false);
          expect(circ.intersections.length).toBe(2);
          // Both intersection points lie on BOTH x²+y²=n AND (x-c)²+y²=r²
          for (const [ix, iy] of circ.intersections) {
            expect(ix * ix + iy * iy).toBeCloseTo(n, 9);
            expect((ix - circ.c) ** 2 + iy * iy).toBeCloseTo(circ.r * circ.r, 9);
          }
          // Orthogonality: dot product of radial vectors is 0
          expect(Math.abs(circ.orthogonalityDot)).toBeLessThan(1e-9);
        }

        // Hyperbolic parameterization c = √n cosh(t), r = √n sinh(t)
        expect(circ.cFromCosh).toBeCloseTo(circ.c, 10);
        expect(circ.rFromSinh).toBeCloseTo(circ.r, 10);

        // Geometric inversion in reference circle x²+y²=n swaps (a,0) <-> (b,0)
        const invA = invertPointInReferenceCircle(circ.a, 0, n);
        const invB = invertPointInReferenceCircle(circ.b, 0, n);
        expect(invA?.x).toBeCloseTo(circ.b, 10);
        expect(invB?.x).toBeCloseTo(circ.a, 10);
      }
    }

    // Perfect squares have degenerate circle; primes do not
    expect(getOrthogonalCircleFamily(1).hasDegenerate).toBe(true);
    expect(getOrthogonalCircleFamily(25).hasDegenerate).toBe(true);
    expect(getOrthogonalCircleFamily(36).hasDegenerate).toBe(true);
    expect(getOrthogonalCircleFamily(7).hasDegenerate).toBe(false);
    expect(getOrthogonalCircleFamily(12).hasDegenerate).toBe(false);
  });

  it("verifies hyperbolic geometry vertices, foci, asymptotes, and non-equivalence of centers", () => {
    const h36 = getHyperbolicGeometryAnalysis(36);
    expect(h36.vertex).toEqual([6, 0]);
    expect(h36.foci[0][0]).toBeCloseTo(-Math.sqrt(72), 12);
    expect(h36.foci[1][0]).toBeCloseTo(Math.sqrt(72), 12);
    expect(h36.centerComparison.vertexAttainedByIntegerPair).toBe(true);
    expect(h36.centerComparison.focusAttainedByIntegerPair).toBe(false);
    // Diagonal circle center h = c1 + c2 is strictly larger than vertex √n and focus √(2n)
    expect(h36.centerComparison.diagonalCenterMinH).not.toBeNull();
    expect(h36.centerComparison.diagonalCenterMinH!).toBeGreaterThan(h36.centerComparison.focusSqrt2N);
    expect(h36.centerComparison.meanCenterC).toBeGreaterThan(h36.centerComparison.vertexSqrtN);
  });

  it("verifies canonical multiplicative representation Φ(n), reconstruction, and omitted-factor detection", () => {
    const primes3 = [2, 3, 5];
    expect(projectPhiVector(1, primes3).coords).toEqual([0, 0, 0]);
    expect(projectPhiVector(2, primes3).coords).toEqual([1, 0, 0]);
    expect(projectPhiVector(12, primes3).coords).toEqual([2, 1, 0]);
    expect(projectPhiVector(50, primes3).coords).toEqual([1, 0, 2]);
    expect(projectPhiVector(60, primes3).coords).toEqual([2, 1, 1]);

    // Omitted factor warning: 42 = 2 * 3 * 7 on axes [2, 3, 5] MUST flag omitted factor 7!
    const p42 = projectPhiVector(42, primes3);
    expect(p42.isComplete).toBe(false);
    expect(p42.omittedFactors).toEqual([{ prime: 7, exponent: 1 }]);

    // Exact BigInt reconstruction round-trip (including beyond Number.MAX_SAFE_INTEGER)
    const big = reconstructFromExponentsBigInt([
      { prime: 2, exponent: 40 },
      { prime: 3, exponent: 15 },
      { prime: 5, exponent: 5 },
    ]);
    const facBig = factorizeCanonicalBigInt(big);
    expect(facBig.n).toBe(big);
    expect(facBig.valuationMap.get(2)).toBe(40);
    expect(facBig.valuationMap.get(3)).toBe(15);
    expect(facBig.valuationMap.get(5)).toBe(5);
    expect(facBig.tau).toBe(41n * 16n * 6n);
  });

  it("verifies divisibility box and exact BigInt geometric operations (+, -, *, min=gcd, max=lcm, |)", () => {
    const box60 = buildDivisibilityBox(60, [2, 3, 5]);
    expect(box60.isCompleteProjection).toBe(true);
    expect(box60.points.length).toBe(12); // τ(60) = 12
    expect(box60.maxCoords).toEqual([2, 1, 1]);
    expect(box60.edges.length).toBeGreaterThan(0);

    const ops = computeMultiplicativeOperationsBigInt(12n, 18n, 3);
    expect(ops.product.n).toBe(216n);
    expect(ops.bDividesA).toBe(false);
    expect(ops.exactQuotientAB).toBeNull();
    expect(ops.powerAK.n).toBe(1728n);
    expect(ops.gcd.n).toBe(6n);
    expect(ops.lcm.n).toBe(36n);

    // Exact division when B | A
    const opsDiv = computeMultiplicativeOperationsBigInt(60n, 12n, 2);
    expect(opsDiv.bDividesA).toBe(true);
    expect(opsDiv.exactQuotientAB?.n).toBe(5n);
    expect(opsDiv.gcd.n).toBe(12n);
    expect(opsDiv.lcm.n).toBe(60n);
  });

  it("verifies arithmetic matrix M[n,p], difference matrix ΔM[n,p], omitted factors, and CSV/JSON export", () => {
    const primes = getDefaultMatrixPrimes(5); // [2, 3, 5, 7, 11]
    const rows = buildArithmeticMatrixRows(1, 20, primes, "all");
    expect(rows.length).toBe(20);

    const r12 = rows.find((r) => r.n === 12)!;
    expect(r12.valuations).toEqual([2, 1, 0, 0, 0]);
    expect(r12.isComplete).toBe(true);
    // 13 has v_p(13) = 0 for p in [2,3,5,7,11], so ΔM[12, p] = -v_p(12)
    expect(r12.deltas).toEqual([-2, -1, 0, 0, 0]);

    // 13 is prime > 11 so its projection on [2,3,5,7,11] MUST be flagged incomplete!
    const r13 = rows.find((r) => r.n === 13)!;
    expect(r13.isComplete).toBe(false);
    expect(r13.omittedPrimes).toEqual([{ prime: 13, exponent: 1 }]);

    const csv = exportMatrixCSV(rows.slice(0, 5), primes, "values");
    expect(csv.split("\n").length).toBe(6);
    const json = JSON.parse(exportMatrixJSON(rows.slice(0, 5), primes, "delta"));
    expect(json.mode).toBe("delta");
    expect(json.rows.length).toBe(5);
  });

  it("verifies scientific bridge identities t_d = Σ(α_p/2 - β_p)ln(p) and Σ exp(z·t_d) = n^(-z/2) σ_z(n)", () => {
    const testZs = [
      { re: 0, im: 0 },
      { re: 1, im: 0 },
      { re: 0.5, im: 14.1347251417 },
      { re: -0.75, im: 3.2 },
    ];
    for (const n of BENCHMARKS) {
      for (const z of testZs) {
        const res = verifyDivisorHyperbolicBridge(n, z);
        expect(res.maxTResidual).toBeLessThan(1e-12);
        expect(res.residualAbs).toBeLessThan(1e-9);
      }
    }
  });
});
