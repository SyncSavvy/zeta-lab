/**
 * Multiplicative Helical Field (Campo Helicoidal Multiplicativo) — Pure Mathematical Core
 *
 * Single source of truth shared across all 3D and 2D synchronized views.
 * Zero React or Three.js dependencies.
 *
 * Explicit mathematical conventions for real x >= 1 and integer layer a >= 1:
 *   - Coordinate difference:     k_a(x) = x / a - a
 *   - Natural layer birth:       x = a²  (k_a(a²) = 0)
 *   - Helical phase:             θ_a(x) = π · k_a(x) / 2
 *   - Vertical height (turns):   z_a(x) = k_a(x) / 4 = θ_a(x) / (2π)
 *   - Rolling phase:             φ_a(x) = π · x / (2a)
 *   - Constant phase offset:     φ_a(x) - θ_a(x) = π · a / 2  (exact ∀ x)
 *   - Physical rolling radius:   R_a^{roll} = 2a / π  (circumference C_a = 4a)
 *   - Continuous misalignment:   D_a(x) = sin²(π · x / a)
 *
 * Exact integer divisibility & primality classification uses BigInt modulo
 * (`BigInt(n) % BigInt(a) === 0n`), NEVER trigonometric tolerances on D_a(x).
 *
 * Visual presentation radius conventions (distinct from intrinsic arithmetic values):
 *   - "visual_separation" (default): R_a = 1 / √a
 *   - "unit":                        R_a = 1
 *   - "rolling":                     R_a = 2a / π
 */

import {
  classifyArithmeticNumber,
  evaluateRollingPoint,
  getCycloidArchMetrics,
  layerSynchronizationPeriods,
  variablePendulumLength,
  type CycloidLaw,
} from "./cycloidalKinematics";

export {
  classifyArithmeticNumber,
  evaluateRollingPoint,
  getCycloidArchMetrics,
  layerSynchronizationPeriods,
  variablePendulumLength,
  type CycloidLaw,
};

export type HelicalRadiusConvention = "visual_separation" | "unit" | "rolling";

export type HelicalLayerStatus = "divisor" | "intermediate" | "unborn";

export type HelicalViewMode =
  | "helices3d"
  | "cycloidal_field"
  | "projections"
  | "staircase"
  | "unrolling"
  | "rolling"
  | "surfaces"
  | "misalignment"
  | "compare";

export type CycloidalCardinalKind =
  | "cusp"
  | "lateral_asc"
  | "max_height"
  | "lateral_desc"
  | "none";

export interface HelicalPoint3D {
  x: number;
  y: number;
  z: number;
}

export interface HelicalLayerState {
  a: number;
  /** Real parameter x */
  x: number;
  /** Quotient x / a */
  quotient: number;
  /** Coordinate difference k_a(x) = x / a - a */
  k: number;
  /** Accumulated helical phase θ_a(x) = π k_a(x) / 2 (radians) */
  thetaRad: number;
  /** Accumulated helical phase in degrees */
  thetaDeg: number;
  /** Modular phase θ_a(x) mod 2π in [0, 360) degrees */
  thetaModDeg: number;
  /** Rolling phase φ_a(x) = π x / (2a) (radians) */
  phiRad: number;
  /** Constant phase offset φ_a - θ_a = π a / 2 (radians) */
  phaseOffsetRad: number;
  /** Vertical height z_a(x) = k_a(x) / 4 (equals number of full helical turns) */
  z: number;
  /** Number of full turns (= z_a(x)) */
  turns: number;
  /** Presentation radius under selected convention */
  radius: number;
  /** Physical rolling radius R_a^{roll} = 2a / π (always independent of presentation radius) */
  rollingRadius: number;
  /** Angular velocity dθ_a/dx = dφ_a/dx = π / (2a) (rad per unit x) */
  angularVelocity: number;
  /** Exact 3D helix arc length from birth (u=0) to u=max(0, k_a(x)) */
  helixArcLength: number;
  /** Unrolled cylindrical horizontal coordinate s = R_a · max(0, θ_a(x)) */
  unrolledS: number;
  /** Exact unrolled straight-line length √(s² + z²) (equals helixArcLength!) */
  unrolledLength: number;
  /** Continuous misalignment D_a(x) = sin²(π x / a) ∈ [0, 1] */
  misalignment: number;
  /** Exact arithmetic status ("divisor" | "intermediate" | "unborn") */
  status: HelicalLayerStatus;
  /** True iff x >= a² */
  born: boolean;
  /** True iff integer x === a² */
  isBirth: boolean;
  /** 3D tip coordinates (math convention: X = R cos θ, Y = R sin θ, Z = z) */
  tip: HelicalPoint3D;
  /** Unit radial vector at tip (cos θ, sin θ, 0) */
  radialDir: HelicalPoint3D;
  /** Unit tangent vector along helix at tip */
  tangentDir: HelicalPoint3D;
  /** Rolling circle / classical cycloid tip (X_cyc, Y_cyc) using R_a^{roll} = 2a/π */
  cycloidTip: { x: number; y: number; centerX: number; centerY: number };
  /** Exact cardinal state on the cycloid (cusp, lateral_asc, max_height, lateral_desc, or none) */
  cardinalKind: CycloidalCardinalKind;
  /** Local displacement from birth s_a(x) = x - a² (so θ_a = s_a / R_a^{roll}) */
  localDisplacement: number;
  /** Layer color adhering to mandatory palette (#38BDF8, #A78BFA, #FBBF24, ...) */
  color: string;
}

export interface ArithmeticStateSummary {
  x: number;
  isInteger: boolean;
  n: number | null;
  kind: "one" | "prime" | "composite" | "continuous";
  isPerfectSquare: boolean;
  sqrtFloor: number;
  /** Exact count of born divisor layers a ∈ [1, ⌊√n⌋] with a | n (BigInt) */
  divisorLayerCount: number;
  /** Exact count of internal divisor layers a ∈ [2, ⌊√n⌋] (prime rigidity M(n)) */
  internalDivisorCount: number;
  /** Maximum height z_1(x) = (x - 1) / 4 */
  maxHeight: number;
  /** Quarter turns of layer 1: k_1(x) = x - 1 */
  maxQuarterTurns: number;
  /** Total misalignment Σ_{a=2}^{⌊√x⌋} sin²(πx/a) */
  totalInternalMisalignment: number;
  /** All born layers a = 1 .. ⌊√x⌋ (capped for rendering when needed) */
  bornLayerCount: number;
}

export const HELICAL_PALETTE = [
  "#38BDF8", // Layer 1 — mandatory cyan-blue
  "#A78BFA", // Layer 2 — mandatory violet
  "#FBBF24", // Layer 3 — mandatory amber-yellow
  "#34D399", // Layer 4 — emerald
  "#FB7185", // Layer 5 — rose
  "#60A5FA", // Layer 6 — sky
  "#F472B6", // Layer 7 — pink
  "#2DD4BF", // Layer 8 — teal
  "#FB923C", // Layer 9 — orange
  "#C084FC", // Layer 10 — lavender
] as const;

export const MAX_RENDERED_HELICES = 24;

export function getHelicalLayerColor(a: number): string {
  const idx = Math.max(1, Math.floor(a)) - 1;
  return HELICAL_PALETTE[idx % HELICAL_PALETTE.length];
}

export function positiveMod(val: number, mod: number): number {
  const r = val % mod;
  return r < 0 ? r + mod : r || 0;
}

/**
 * Exact BigInt divisibility check for positive integers (a | n).
 * NEVER uses floating-point or trigonometric tolerances.
 */
export function isExactDivisorBigInt(n: number, a: number): boolean {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(a) || n < 1 || a < 1) {
    return false;
  }
  return BigInt(n) % BigInt(a) === 0n;
}

/**
 * Exact BigInt primality classification for positive integers n >= 1.
 * Computes M(n) = #{a ∈ [2, ⌊√n⌋] : a | n} using BigInt modulo.
 */
export function classifyPositiveIntegerBigInt(n: number): {
  kind: "one" | "prime" | "composite";
  isPerfectSquare: boolean;
  sqrtFloor: number;
  divisorLayers: number[];
  internalDivisors: number[];
} {
  const safeN = Math.max(1, Math.trunc(n));
  const bigN = BigInt(safeN);
  const sqrtFloor = Math.floor(Math.sqrt(safeN));
  const isPerfectSquare = BigInt(sqrtFloor) * BigInt(sqrtFloor) === bigN;
  const divisorLayers: number[] = [];
  for (let a = 1; a <= sqrtFloor; a++) {
    if (bigN % BigInt(a) === 0n) divisorLayers.push(a);
  }
  const internalDivisors = divisorLayers.filter((a) => a >= 2);
  const kind = safeN === 1 ? "one" : internalDivisors.length === 0 ? "prime" : "composite";
  return { kind, isPerfectSquare, sqrtFloor, divisorLayers, internalDivisors };
}

/**
 * Presentation radius R_a for the chosen convention.
 *   - "visual_separation": 1 / √a  (default, reproduces concentric helices)
 *   - "unit":              1
 *   - "rolling":           2a / π  (physical rolling radius)
 */
export function getHelicalRadius(a: number, convention: HelicalRadiusConvention): number {
  const safeA = Math.max(1, Math.floor(a));
  if (convention === "unit") return 1;
  if (convention === "rolling") return (2 * safeA) / Math.PI;
  return 1 / Math.sqrt(safeA);
}

/** Physical no-slip rolling radius R_a^{roll} = 2a / π. */
export function getRollingRadius(a: number): number {
  return (2 * Math.max(1, Math.floor(a))) / Math.PI;
}

/**
 * Evaluates a point along layer a's 3D helix for parameter u >= 0 (where u = 0 is birth at z = 0):
 *   γ_a(u) = (R_a cos(πu/2), R_a sin(πu/2), u / 4).
 */
export function evaluateHelixPoint(
  u: number,
  radius: number
): HelicalPoint3D {
  const theta = (Math.PI * u) / 2;
  const x = radius * Math.cos(theta);
  const y = radius * Math.sin(theta);
  const z = u / 4;
  return {
    x: Object.is(x, -0) ? 0 : x,
    y: Object.is(y, -0) ? 0 : y,
    z: Object.is(z, -0) ? 0 : z,
  };
}

/**
 * Continuous misalignment D_a(x) = sin²(π x / a).
 * For exact integer multiples a | x, returns exact 0 to avoid Float64 sine residue.
 */
export function computeMisalignment(x: number, a: number): number {
  const safeA = Math.max(1, Math.floor(a));
  if (Number.isSafeInteger(x) && x >= 1 && isExactDivisorBigInt(x, safeA)) {
    return 0;
  }
  const s = Math.sin((Math.PI * x) / safeA);
  return s * s;
}

/**
 * Evaluates complete mathematical state of layer a at real parameter x >= 1.
 */
export function evaluateHelicalLayer(
  xInput: number,
  aInput: number,
  radiusConvention: HelicalRadiusConvention = "visual_separation"
): HelicalLayerState {
  const x = Number.isFinite(xInput) ? Math.max(1, xInput) : 1;
  const a = Math.max(1, Math.floor(Number.isFinite(aInput) ? aInput : 1));
  const quotient = x / a;
  const k = quotient - a;
  const born = x >= a * a - 1e-12;
  const isInteger = Number.isSafeInteger(x);
  const isBirth = isInteger ? BigInt(x) === BigInt(a) * BigInt(a) : Math.abs(x - a * a) < 1e-9;

  let status: HelicalLayerStatus;
  if (!born) {
    status = "unborn";
  } else if (isInteger && isExactDivisorBigInt(x, a)) {
    status = "divisor";
  } else {
    status = "intermediate";
  }

  const thetaRad = (Math.PI * k) / 2;
  const thetaDeg = 90 * k;
  const thetaModDeg = positiveMod(thetaDeg, 360);
  const phiRad = (Math.PI * x) / (2 * a);
  const phaseOffsetRad = (Math.PI * a) / 2;
  const z = k / 4;
  const radius = getHelicalRadius(a, radiusConvention);
  const rollingRadius = getRollingRadius(a);
  const angularVelocity = Math.PI / (2 * a);

  const clampedK = Math.max(0, k);
  const clampedTheta = Math.max(0, thetaRad);
  const clampedZ = Math.max(0, z);
  const unrolledS = radius * clampedTheta;
  const speedPerU = Math.hypot((Math.PI * radius) / 2, 0.25);
  const helixArcLength = clampedK * speedPerU;
  const unrolledLength = Math.hypot(unrolledS, clampedZ);

  const tip = evaluateHelixPoint(clampedK, radius);
  const cosT = Math.cos(thetaRad);
  const sinT = Math.sin(thetaRad);
  const radialDir: HelicalPoint3D = { x: cosT, y: sinT, z: 0 };
  const tx = -((Math.PI * radius) / 2) * sinT;
  const ty = ((Math.PI * radius) / 2) * cosT;
  const tz = 0.25;
  const tNorm = Math.hypot(tx, ty, tz) || 1;
  const tangentDir: HelicalPoint3D = { x: tx / tNorm, y: ty / tNorm, z: tz / tNorm };

  // Reuse canonical rolling point from PR #40 cycloidalKinematics (no duplicate cycloid formula!)
  const rollPt = evaluateRollingPoint(x, a, "multiplicative", false);
  const cycloidTip = {
    x: rollPt.x,
    y: rollPt.y,
    centerX: rollPt.centerX,
    centerY: rollPt.centerY,
  };

  // Exact modular 4-cardinal state classification on the cycloid (for integer x and a | x)
  let cardinalKind: CycloidalCardinalKind = "none";
  if (isInteger && isExactDivisorBigInt(x, a)) {
    const qMod = ((Math.trunc(x / a) % 4) + 4) % 4;
    cardinalKind =
      qMod === 0
        ? "cusp"
        : qMod === 1
        ? "lateral_asc"
        : qMod === 2
        ? "max_height"
        : "lateral_desc";
  }

  return {
    a,
    x,
    quotient,
    k,
    thetaRad,
    thetaDeg,
    thetaModDeg,
    phiRad,
    phaseOffsetRad,
    z,
    turns: z,
    radius,
    rollingRadius,
    angularVelocity,
    helixArcLength,
    unrolledS,
    unrolledLength,
    misalignment: computeMisalignment(x, a),
    status,
    born,
    isBirth,
    tip,
    radialDir,
    tangentDir,
    cycloidTip,
    cardinalKind,
    localDisplacement: x - a * a,
    color: getHelicalLayerColor(a),
  };
}

/**
 * Evaluates full arithmetic & helical summary at parameter x >= 1.
 * Exact classification always inspects ALL layers up to ⌊√n⌋ independently of rendering cap.
 */
export function evaluateHelicalFieldState(
  xInput: number,
  radiusConvention: HelicalRadiusConvention = "visual_separation",
  options?: {
    includeUnbornExtra?: number;
    maxLayers?: number;
  }
): {
  summary: ArithmeticStateSummary;
  layers: HelicalLayerState[];
} {
  const x = Number.isFinite(xInput) ? Math.max(1, xInput) : 1;
  const isInteger = Number.isSafeInteger(x);
  const sqrtFloor = Math.floor(Math.sqrt(x));
  const extra = Math.max(0, Math.floor(options?.includeUnbornExtra ?? 0));
  const cap = Math.max(1, Math.min(MAX_RENDERED_HELICES, options?.maxLayers ?? MAX_RENDERED_HELICES));
  const renderCount = Math.min(cap, Math.max(1, sqrtFloor + extra));

  const layers: HelicalLayerState[] = [];
  for (let a = 1; a <= renderCount; a++) {
    layers.push(evaluateHelicalLayer(x, a, radiusConvention));
  }

  let totalInternalMisalignment = 0;
  for (let a = 2; a <= sqrtFloor; a++) {
    totalInternalMisalignment += computeMisalignment(x, a);
  }

  if (isInteger) {
    const cls = classifyPositiveIntegerBigInt(x);
    return {
      summary: {
        x,
        isInteger: true,
        n: x,
        kind: cls.kind,
        isPerfectSquare: cls.isPerfectSquare,
        sqrtFloor: cls.sqrtFloor,
        divisorLayerCount: cls.divisorLayers.length,
        internalDivisorCount: cls.internalDivisors.length,
        maxHeight: (x - 1) / 4,
        maxQuarterTurns: x - 1,
        totalInternalMisalignment,
        bornLayerCount: cls.sqrtFloor,
      },
      layers,
    };
  }

  return {
    summary: {
      x,
      isInteger: false,
      n: null,
      kind: "continuous",
      isPerfectSquare: false,
      sqrtFloor,
      divisorLayerCount: 0,
      internalDivisorCount: 0,
      maxHeight: (x - 1) / 4,
      maxQuarterTurns: x - 1,
      totalInternalMisalignment,
      bornLayerCount: sqrtFloor,
    },
    layers,
  };
}

/**
 * Generates adaptive smooth 3D points along layer a's helix from u = 0 to u = k_a(x).
 */
export function sampleHelixCurve(
  layer: HelicalLayerState,
  segmentsPerQuarterTurn = 18
): HelicalPoint3D[] {
  if (!layer.born || layer.k <= 0) {
    return [evaluateHelixPoint(0, layer.radius)];
  }
  const steps = Math.max(
    12,
    Math.min(1200, Math.ceil(layer.k * segmentsPerQuarterTurn))
  );
  const pts: HelicalPoint3D[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = (layer.k * i) / steps;
    pts.push(evaluateHelixPoint(u, layer.radius));
  }
  return pts;
}

/**
 * Generates discrete 90° helical staircase vertices for layer a:
 * at each integer quarter-turn j = 0, 1, ..., floor(k), steps horizontally (arc chord)
 * and vertically (riser Δz = 1/4), preserving exact quarter-turn stops.
 */
export function sampleHelicalStaircase(layer: HelicalLayerState): HelicalPoint3D[] {
  if (!layer.born || layer.k <= 0) {
    return [evaluateHelixPoint(0, layer.radius)];
  }
  const pts: HelicalPoint3D[] = [];
  const fullSteps = Math.floor(layer.k);
  const start = evaluateHelixPoint(0, layer.radius);
  pts.push(start);

  for (let j = 1; j <= fullSteps; j++) {
    const prev = evaluateHelixPoint(j - 1, layer.radius);
    const next = evaluateHelixPoint(j, layer.radius);
    // Horizontal step at height z = (j-1)/4 toward next angle, then vertical riser Δz = 1/4
    pts.push({ x: next.x, y: next.y, z: prev.z });
    pts.push(next);
  }

  if (layer.k - fullSteps > 1e-9) {
    const prev = evaluateHelixPoint(fullSteps, layer.radius);
    const finalPt = evaluateHelixPoint(layer.k, layer.radius);
    pts.push({ x: finalPt.x, y: finalPt.y, z: prev.z });
    pts.push(finalPt);
  }
  return pts;
}

/**
 * Samples the temporal evolution trail of layer a's tip as x runs over [xStart, xEnd],
 * keeping it strictly distinct from the fixed-x helix parametrization γ_a(u).
 */
export function sampleEvolutionTrail(
  a: number,
  xStart: number,
  xEnd: number,
  radiusConvention: HelicalRadiusConvention,
  maxSamples = 240
): HelicalPoint3D[] {
  const birth = a * a;
  const lo = Math.max(birth, Math.min(xStart, xEnd));
  const hi = Math.max(birth, Math.max(xStart, xEnd));
  if (hi <= lo + 1e-9) return [];
  const radius = getHelicalRadius(a, radiusConvention);
  const steps = Math.max(12, Math.min(maxSamples, Math.ceil((hi - lo) * 8)));
  const pts: HelicalPoint3D[] = [];
  for (let i = 0; i <= steps; i++) {
    const xv = lo + ((hi - lo) * i) / steps;
    pts.push(evaluateHelixPoint(xv / a - a, radius));
  }
  return pts;
}

/**
 * Exact isometric cylinder-to-plane unrolling deformation!
 * As alpha runs from 0 (rolled cylinder of radius rho) to 1 (flat plane),
 * the bend radius expands as R(alpha) = rho / (1 - alpha) while angle scales as
 * beta(alpha) = (1 - alpha) * theta, keeping the seam at (rho, 0, z) fixed and
 * preserving intrinsic arc length R(alpha) * beta(alpha) === rho * theta EXACTLY
 * at every single frame!
 */
export function evaluateIsometricUnrollPoint(
  u: number,
  rho: number,
  alphaInput: number
): HelicalPoint3D {
  const alpha = Math.max(0, Math.min(1, Number.isFinite(alphaInput) ? alphaInput : 0));
  const theta = (Math.PI * u) / 2;
  const z = u / 4;
  if (alpha >= 0.9999) {
    return { x: rho, y: rho * theta, z };
  }
  const oneMinus = 1 - alpha;
  const bendR = rho / oneMinus;
  const beta = oneMinus * theta;
  const cx = rho - bendR; // circle center shifts so seam stays at (rho, 0)
  return {
    x: cx + bendR * Math.cos(beta),
    y: bendR * Math.sin(beta),
    z,
  };
}

/**
 * Exports current layer table to CSV for scientific papers.
 */
export function buildHelicalFieldCsv(layers: readonly HelicalLayerState[]): string {
  const header = [
    "a",
    "x",
    "x_over_a",
    "k_a",
    "theta_deg",
    "theta_mod_deg",
    "phi_deg",
    "phi_minus_theta_deg",
    "turns_z",
    "radius_display",
    "radius_rolling",
    "omega_rad_per_x",
    "helix_arc_length",
    "unrolled_length",
    "misalignment_D",
    "status",
  ].join(",");

  const rows = layers.map((l) =>
    [
      l.a,
      l.x.toFixed(6),
      l.quotient.toFixed(6),
      l.k.toFixed(6),
      l.thetaDeg.toFixed(4),
      l.thetaModDeg.toFixed(4),
      ((l.phiRad * 180) / Math.PI).toFixed(4),
      ((l.phaseOffsetRad * 180) / Math.PI).toFixed(4),
      l.z.toFixed(6),
      l.radius.toFixed(6),
      l.rollingRadius.toFixed(6),
      l.angularVelocity.toFixed(6),
      l.helixArcLength.toFixed(6),
      l.unrolledLength.toFixed(6),
      l.misalignment.toFixed(8),
      l.status,
    ].join(",")
  );
  return [header, ...rows].join("\n");
}
