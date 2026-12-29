/**
 * Symmetric Triangles of Complementary Divisor Pairs (Triângulos Simétricos)
 *
 * For each natural number n >= 1 and each complementary divisor pair a·b = n (a <= b),
 * constructs the isosceles triangle with vertices:
 *   O = (0, 0),  A = (a, b),  B = (b, a)
 *
 * Exact geometric identities (standard elementary geometry):
 *   R = sqrt(a² + b²)           (equal sides OA = OB)
 *   D = (b − a)√2               (base AB)
 *   r = (b − a)/√2              (semibase)
 *   h = (a + b)/√2              (altitude OM)
 *   M = ((a+b)/2, (a+b)/2)      (midpoint of base on y = x)
 *   A = (b² − a²)/2 = h · r     (area)
 *   P = 2R + D                  (perimeter)
 *   θ = arccos(2n / (a² + b²))  (apex opening angle at O)
 *   u = ln(b / a)               (hyperbolic phase)
 *
 *   h² − r² = 2n,  h² + r² = R²,  R² = 2n + (b − a)²
 *   h = √(2n) cosh(u/2),  r = √(2n) sinh(u/2),  A = n sinh(u)
 */

import { getCanonicalDivisorPairs } from "./arithmeticGeometry";
import { getLayerColor } from "./arithmeticLayers";
import { diagonalCircles, type DiagonalCircle } from "./diagonalCircles";
import { formatKRoot2, formatKRoot2Latex } from "./symmetricChords";

export interface RadicalForm {
  /** Simplified text representation (e.g. "3√2", "5√2", "√65", "10", "0") */
  text: string;
  /** KaTeX LaTeX representation */
  latex: string;
}

/**
 * Simplifies sqrt(radicand) into m*sqrt(free) exactly for integer radicand >= 0.
 */
export function simplifySqrtInt(radicand: number): { coeff: number; free: number } {
  const n = Math.max(0, Math.round(radicand));
  if (n === 0) return { coeff: 0, free: 1 };
  let coeff = 1;
  let free = n;
  for (let p = 2; p * p <= free; p++) {
    while (free % (p * p) === 0) {
      coeff *= p;
      free /= p * p;
    }
  }
  return { coeff, free };
}

export function formatSqrtInt(radicand: number): RadicalForm {
  const { coeff, free } = simplifySqrtInt(radicand);
  if (coeff === 0) return { text: "0", latex: "0" };
  if (free === 1) return { text: String(coeff), latex: String(coeff) };
  if (coeff === 1) return { text: `√${free}`, latex: `\\sqrt{${free}}` };
  return { text: `${coeff}√${free}`, latex: `${coeff}\\sqrt{${free}}` };
}

/**
 * Formats integer / √2 = (m / 2) √2 in exact simplified form (e.g. 6/√2 = 3√2, 3/√2 = (3/2)√2).
 */
export function formatIntOverSqrt2(m: number): RadicalForm {
  const val = Math.round(m);
  if (val === 0) return { text: "0", latex: "0" };
  if (val % 2 === 0) {
    const half = val / 2;
    return {
      text: half === 1 ? "√2" : `${half}√2`,
      latex: half === 1 ? "\\sqrt{2}" : `${half}\\sqrt{2}`,
    };
  }
  return {
    text: `(${val}/2)√2`,
    latex: `\\frac{${val}\\sqrt{2}}{2}`,
  };
}

/**
 * Formats k * π / 2 as an exact reduced multiple of π.
 */
export function formatArcKPiOver2(k: number): RadicalForm {
  const v = Math.round(k);
  if (v === 0) return { text: "0", latex: "0" };
  if (v % 2 === 0) {
    const m = v / 2;
    return {
      text: m === 1 ? "π" : `${m}π`,
      latex: m === 1 ? "\\pi" : `${m}\\pi`,
    };
  }
  return {
    text: v === 1 ? "π/2" : `${v}π/2`,
    latex: v === 1 ? "\\frac{\\pi}{2}" : `\\frac{${v}\\pi}{2}`,
  };
}

export interface RightHalfDecomposition {
  /** Integer semibase factor p such that r = p√2 */
  p: number;
  /** Integer height factor q such that h = q√2 */
  q: number;
  /** Integer hypotenuse factor m such that R = m√2 */
  m: number;
  /** True when p² + q² = m² and q² - p² = n */
  verified: boolean;
}

export interface SymmetricTriangle {
  index: number;
  n: number;
  /** Smaller divisor a (also arithmetic layer index) */
  a: number;
  /** Complementary divisor b = n / a >= a */
  b: number;
  /** Exact integer difference k = b - a */
  k: number;
  /** Exact integer sum a + b */
  sumAB: number;
  /** Exact R² = a² + b² */
  rSquared: number;
  /** Equal side length R = sqrt(a² + b²) */
  sideR: number;
  sideRExact: RadicalForm;
  /** Base D = (b - a)√2 */
  baseD: number;
  baseExact: RadicalForm;
  /** Semibase r = (b - a)/√2 */
  semibaseR: number;
  semibaseExact: RadicalForm;
  /** Altitude h = (a + b)/√2 */
  heightH: number;
  heightExact: RadicalForm;
  /** Midpoint coordinate c = (a + b) / 2 so M = (c, c) */
  midpointC: number;
  /** Exact area A = (b² - a²) / 2 */
  area: number;
  /** Normalized area A / n */
  normalizedArea: number;
  /** Perimeter P = 2R + D */
  perimeter: number;
  /** Apex opening angle θ = arccos(2n / (a² + b²)) in radians */
  openingAngleRad: number;
  /** Apex opening angle in degrees */
  openingAngleDeg: number;
  /** Hyperbolic phase u = ln(b / a) */
  hyperbolicU: number;
  /** Inscribed circle radius r_in = 2A / P (null when degenerate a = b) */
  inradius: number | null;
  /** Circumscribed circle radius R_circ = R² / (2h) (null when degenerate a = b) */
  circumradius: number | null;
  /** Arc length kπ/2 */
  arcExact: RadicalForm;
  /** Number of quarter-turns divided by 4: k / 4 */
  rotations: number;
  /** Modular angle ((k % 4) * 90)° */
  modularDeg: number;
  /** Modular unit orientation i^k */
  modularUnit: "1" | "i" | "−1" | "−i";
  /** Arithmetic layer color */
  color: string;
  /** Vertices O, A, B, M */
  vertices: {
    O: { x: number; y: number };
    A: { x: number; y: number };
    B: { x: number; y: number };
    M: { x: number; y: number };
  };
  /** Special classifications */
  isDegenerate: boolean;
  isPythagorean: boolean;
  pythagoreanHypotenuse: number | null;
  /** General condition a² + b² = 2m² with integer m (sides are integer multiples of √2) */
  isRoot2MultipleSides: boolean;
  root2SideFactor: number | null;
  /** Specific negative Pell equation case: a = 1 AND n² − 2m² = −1 */
  isNegativePell: boolean;
  /** Exact half-triangle integer decomposition (p√2, q√2, m√2) when a²+b²=2m² & same parity */
  rightHalfDecomposition: RightHalfDecomposition | null;
  /** Identity verification residuals (all should be < 1e-9) */
  identities: {
    h2MinusR2Eq2n: number;
    h2PlusR2EqRSq: number;
    areaEqHR: number;
    rSqEq2nPlusK2: number;
    hEqSqrt2nCosh: number;
    rEqSqrt2nSinh: number;
    areaEqNSinhU: number;
  };
}

export interface TriangleAreaRow {
  index: number;
  a: number;
  b: number;
  area: number;
  cumulativeArea: number;
  /** Difference ΔA_i = A_i − A_{i+1} (for last triangle, ΔA_last = A_last) */
  deltaNextArea: number;
  /** Ratio A_i / A_{i+1} when A_{i+1} > 0, else null (never Infinity/NaN) */
  ratioNextArea: number | null;
  normalizedArea: number;
}

export interface SymmetricTrianglesAnalysis {
  n: number;
  /** Total divisor count τ(n) */
  tau: number;
  /** All triangles ordered by increasing a (includes degenerate triangle when n is a square) */
  triangles: SymmetricTriangle[];
  /** Strictly non-degenerate triangles (count === floor(τ(n)/2)) */
  nonDegenerateCount: number;
  hasDegenerate: boolean;
  /** Area table rows */
  areaRows: TriangleAreaRow[];
  /** Overlapping sum of individual areas S(n) = Σ A_i */
  totalIndividualAreaSum: number;
  /** Exact area of the geometric union ⋃ T_i (= outermost triangle A_0 because T_0 ⊃ T_1 ⊃ ...) */
  geometricUnionArea: number;
  /** Sum of normalized areas Σ (A_i / n) */
  totalNormalizedAreaSum: number;
  /** Strict nesting check T_0 ⊃ T_1 ⊃ ... */
  strictlyNested: boolean;
  /** Reused diagonal circles from Raios tab */
  diagonalCircles: DiagonalCircle[];
  /** Special classification flags across all pairs of n */
  pythagoreanPairs: SymmetricTriangle[];
  root2MultiplePairs: SymmetricTriangle[];
  negativePellPairs: SymmetricTriangle[];
}

const MOD_UNITS: readonly ("1" | "i" | "−1" | "−i")[] = ["1", "i", "−1", "−i"];

export function analyzeSymmetricTriangles(nInput: number): SymmetricTrianglesAnalysis {
  const n = Math.max(1, Math.min(1_000_000, Math.floor(nInput)));
  const pairs = getCanonicalDivisorPairs(n);

  // Count total divisors τ(n)
  let tau = 0;
  for (const p of pairs) {
    tau += p.d === p.dBar ? 1 : 2;
  }

  const triangles: SymmetricTriangle[] = pairs.map((pair, idx) => {
    const a = pair.d;
    const b = pair.dBar;
    const k = b - a;
    const sumAB = a + b;
    const rSquared = a * a + b * b;
    const sideR = Math.sqrt(rSquared);
    const baseD = k * Math.SQRT2;
    const semibaseR = k / Math.SQRT2;
    const heightH = sumAB / Math.SQRT2;
    const midpointC = sumAB / 2;
    const area = (b * b - a * a) / 2;
    const normalizedArea = area / n;
    const perimeter = 2 * sideR + baseD;

    const isDegenerate = a === b;
    const cosTheta = Math.max(-1, Math.min(1, (2 * n) / rSquared));
    const openingAngleRad = isDegenerate ? 0 : Math.acos(cosTheta);
    const openingAngleDeg = (openingAngleRad * 180) / Math.PI;
    const hyperbolicU = isDegenerate ? 0 : Math.log(b / a);

    const inradius = isDegenerate || perimeter <= 0 ? null : (2 * area) / perimeter;
    const circumradius = isDegenerate || heightH <= 0 ? null : rSquared / (2 * heightH);

    // Pythagorean check: a² + b² = c² with integer c
    const cInt = Math.round(sideR);
    const isPythagorean = !isDegenerate && cInt * cInt === rSquared;

    // General √2-multiple sides check: a² + b² = 2m² with integer m
    const isEvenRSq = rSquared % 2 === 0;
    const halfRSq = isEvenRSq ? rSquared / 2 : -1;
    const mInt = isEvenRSq ? Math.round(Math.sqrt(halfRSq)) : 0;
    const isRoot2MultipleSides =
      !isDegenerate && isEvenRSq && mInt * mInt === halfRSq;

    // Negative Pell special case: a = 1 AND n² - 2m² = -1
    const isNegativePell =
      isRoot2MultipleSides && a === 1 && n * n - 2 * mInt * mInt === -1;

    let rightHalfDecomposition: RightHalfDecomposition | null = null;
    if (isRoot2MultipleSides && (b - a) % 2 === 0 && (a + b) % 2 === 0) {
      const p = (b - a) / 2;
      const q = (a + b) / 2;
      rightHalfDecomposition = {
        p,
        q,
        m: mInt,
        verified: p * p + q * q === mInt * mInt && q * q - p * p === n,
      };
    }

    const sqrt2n = Math.sqrt(2 * n);
    const identities = {
      h2MinusR2Eq2n: Math.abs(heightH * heightH - semibaseR * semibaseR - 2 * n),
      h2PlusR2EqRSq: Math.abs(heightH * heightH + semibaseR * semibaseR - rSquared),
      areaEqHR: Math.abs(area - heightH * semibaseR),
      rSqEq2nPlusK2: Math.abs(rSquared - (2 * n + k * k)),
      hEqSqrt2nCosh: Math.abs(heightH - sqrt2n * Math.cosh(hyperbolicU / 2)),
      rEqSqrt2nSinh: Math.abs(semibaseR - sqrt2n * Math.sinh(hyperbolicU / 2)),
      areaEqNSinhU: Math.abs(area - n * Math.sinh(hyperbolicU)),
    };

    const modIdx = ((k % 4) + 4) % 4;

    return {
      index: idx,
      n,
      a,
      b,
      k,
      sumAB,
      rSquared,
      sideR,
      sideRExact: formatSqrtInt(rSquared),
      baseD,
      baseExact: { text: formatKRoot2(k), latex: formatKRoot2Latex(k) },
      semibaseR,
      semibaseExact: formatIntOverSqrt2(k),
      heightH,
      heightExact: formatIntOverSqrt2(sumAB),
      midpointC,
      area,
      normalizedArea,
      perimeter,
      openingAngleRad,
      openingAngleDeg,
      hyperbolicU,
      inradius,
      circumradius,
      arcExact: formatArcKPiOver2(k),
      rotations: k / 4,
      modularDeg: modIdx * 90,
      modularUnit: MOD_UNITS[modIdx],
      color: getLayerColor(a),
      vertices: {
        O: { x: 0, y: 0 },
        A: { x: a, y: b },
        B: { x: b, y: a },
        M: { x: midpointC, y: midpointC },
      },
      isDegenerate,
      isPythagorean,
      pythagoreanHypotenuse: isPythagorean ? cInt : null,
      isRoot2MultipleSides,
      root2SideFactor: isRoot2MultipleSides ? mInt : null,
      isNegativePell,
      rightHalfDecomposition,
      identities,
    };
  });

  // Area summary & strict nesting check
  let cum = 0;
  let normSum = 0;
  let strictlyNested = true;
  const areaRows: TriangleAreaRow[] = triangles.map((tri, i) => {
    cum += tri.area;
    normSum += tri.normalizedArea;
    const next = triangles[i + 1];
    if (next) {
      if (!(next.sumAB < tri.sumAB && next.openingAngleRad < tri.openingAngleRad)) {
        strictlyNested = false;
      }
    }
    const deltaNextArea = next ? tri.area - next.area : tri.area;
    const ratioNextArea = next && next.area > 0 ? tri.area / next.area : null;
    return {
      index: i,
      a: tri.a,
      b: tri.b,
      area: tri.area,
      cumulativeArea: cum,
      deltaNextArea,
      ratioNextArea,
      normalizedArea: tri.normalizedArea,
    };
  });

  const nonDegenerateCount = triangles.filter((t) => !t.isDegenerate).length;
  const hasDegenerate = triangles.some((t) => t.isDegenerate);
  const geometricUnionArea = triangles.length > 0 ? triangles[0].area : 0;

  return {
    n,
    tau,
    triangles,
    nonDegenerateCount,
    hasDegenerate,
    areaRows,
    totalIndividualAreaSum: cum,
    geometricUnionArea,
    totalNormalizedAreaSum: normSum,
    strictlyNested,
    diagonalCircles: diagonalCircles(pairs),
    pythagoreanPairs: triangles.filter((t) => t.isPythagorean),
    root2MultiplePairs: triangles.filter((t) => t.isRoot2MultipleSides),
    negativePellPairs: triangles.filter((t) => t.isNegativePell),
  };
}

export type SharedInvariantKind =
  | "same_base_k"
  | "same_radius"
  | "same_area"
  | "same_angle";

export interface SharedTriangleMatch {
  t1: SymmetricTriangle;
  t2: SymmetricTriangle;
  invariants: SharedInvariantKind[];
}

/**
 * Compares all symmetric triangles of two natural numbers n1 and n2 and detects
 * shared bases/radicals/k, radii R, areas A, and opening angles θ.
 */
export function compareSymmetricTriangles(
  n1: number,
  n2: number
): {
  a1: SymmetricTrianglesAnalysis;
  a2: SymmetricTrianglesAnalysis;
  matches: SharedTriangleMatch[];
} {
  const a1 = analyzeSymmetricTriangles(n1);
  const a2 = analyzeSymmetricTriangles(n2);
  const matches: SharedTriangleMatch[] = [];

  for (const t1 of a1.triangles) {
    if (t1.isDegenerate) continue;
    for (const t2 of a2.triangles) {
      if (t2.isDegenerate) continue;
      const invariants: SharedInvariantKind[] = [];
      if (t1.k === t2.k) invariants.push("same_base_k");
      if (t1.rSquared === t2.rSquared) invariants.push("same_radius");
      if (Math.abs(t1.area - t2.area) < 1e-9) invariants.push("same_area");
      if (Math.abs(t1.openingAngleRad - t2.openingAngleRad) < 1e-7) {
        invariants.push("same_angle");
      }
      if (invariants.length > 0) {
        matches.push({ t1, t2, invariants });
      }
    }
  }

  return { a1, a2, matches };
}
