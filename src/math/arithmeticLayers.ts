import { evaluateIntegerLayerCell, formatIntegerLayerCell } from "./integerLayers";
import { logRatio } from "./relativePhases";
import {phase, type RotationMode} from "./layerRotation";
/**
 * Arithmetic Layers (Camadas Aritméticas) — Pure Mathematical Core
 *
 * Organizes the symmetric factor-pair chord distances of natural numbers into
 * fixed horizontal layers indexed by the smaller factor a >= 1:
 *
 *   For positive integers n >= 1 and a >= 1:
 *     - If n < a²:          state = "before_birth" (layer a has not started yet)
 *     - Else if a ∤ n:      state = "empty"        (available slot, no integer pair; NEVER 0)
 *     - Else (a | n, a²≤n): state = "occupied"
 *         b = n / a,  k = b - a >= 0,  d = D_a(n) = (n/a - a)√2 = k√2
 *
 * Key exact properties (verified in BigInt):
 *   - Layer a is born at n = a² with D_a(a²) = 0 (a valid mathematical value, never empty).
 *   - Occupied positions in layer a form the arithmetic progression n = a² + a·k (k = 0, 1, 2, ...).
 *   - Step recurrence: D_a(n + a) = D_a(n) + √2 whenever n is occupied in layer a.
 *   - Fundamental chord identity: n = c² - d²/8  <=>  8n = 2(a+b)² - 2(b-a)², with c = (a+b)/2.
 *   - Number of occupied layers for n equals ceil(τ(n) / 2).
 *   - For n > 1, zero internal layers (a >= 2) is equivalent to primality of n.
 *
 * NOTE: Chord distance d = k√2 is strictly distinct from diagonal circle radii.
 */

import { formatKRoot2, formatKRoot2Latex } from "./symmetricChords";
import { bigintGcd } from "./arithmeticTransformations";

export type LayerCellState = "before_birth" | "empty" | "occupied";

export type LayerDisplayMode =
  | "radical"
  | "logRatio"
  | "arc"
  | RotationMode
  | "coeff"
  | "decimal"
  | "pair"
  | "binary"
  | "heatmap"
  | "dots";

export interface ArithmeticLayerCell {
  n: number;
  a: number;
  state: LayerCellState;
  /** Complementary factor b = n / a when occupied, else null */
  b: number | null;
  /** Integer difference k = b - a >= 0 when occupied, else null */
  k: number | null;
  /** Exact Euclidean chord distance d = k√2 when occupied, else null */
  d: number | null;
  /** Exact squared distance d² = 2k² in BigInt when occupied, else null */
  dSquaredBig: bigint | null;
  dSquared: number | null;
  /** Midpoint coordinate c = (a + b) / 2 so M = (c, c) when occupied, else null */
  c: number | null;
  cSquared: number | null;
  dSquaredOver8: number | null;
  /** Exact BigInt verification of n = a² + a·k (when occupied) */
  positionIdentityExact: boolean;
  /** Exact BigInt verification of 8n = 2(a+b)² - d² (when occupied) */
  chordIdentityExact: boolean;
  /** True iff n === a² (birth of layer a, d === 0) */
  isBirth: boolean;
  /** Exact radical text ("0", "√2", "k√2") when occupied, else "" */
  exactLabel: string;
  /** Exact LaTeX string when occupied, else "" */
  latexLabel: string;
  /** Pair text "a×b" when occupied, else "" */
  pairLabel: string;
  /** Exact quotient n / a (informative especially when state === "empty") */
  quotient: number;
  /** Exact remainder n mod a (0 when occupied, 1..a-1 when empty) */
  remainder: number;
  /** Birth position a² of layer a */
  birthN: number;
}

export interface ArithmeticColumnSummary {
  n: number;
  /** Maximum layer index a <= sqrt(n) */
  maxLayerA: number;
  /** Exact divisor count τ(n) */
  tau: number;
  /** Expected number of occupied layers ceil(τ(n) / 2) */
  expectedOccupiedCount: number;
  /** All occupied layer indices a >= 1 (sorted ascending) */
  occupiedLayers: number[];
  /** Internal occupied layer indices a >= 2 (sorted ascending) */
  internalLayers: number[];
  /** Total occupied layers (always equals ceil(τ(n)/2)) */
  occupiedCount: number;
  /** Internal occupied layers count (a >= 2) */
  internalCount: number;
  /** True iff n > 1 and no internal layer a >= 2 divides n */
  isPrime: boolean;
  /** True iff n is a perfect square (a² = n for a = maxLayerA) */
  isPerfectSquare: boolean;
  /** Layer born at this n (sqrt(n)) if perfect square, else null */
  birthLayer: number | null;
  /** Layer 1 (maximum chord) coefficient k = n - 1 */
  maxK: number;
  /** Layer 1 exact distance D_1(n) = (n - 1)√2 */
  maxDistance: number;
  maxExactLabel: string;
}

export interface ConstantKCellRef {
  a: number;
  b: number;
  n: number;
  k: number;
  d: number;
  exactLabel: string;
}

export interface LayerWavePulse {
  n: number;
  /** Which selected layers have an occupation pulse at n */
  activeLayers: number[];
  /** Count of active pulses S(n) = sum P_a(n) */
  sum: number;
  /** True iff >= 2 selected layers coincide at n */
  isCoincidence: boolean;
  /** True iff ALL selected layers coincide at n */
  isFullCoincidence: boolean;
}

/**
 * Evaluates a single cell (n, a) in the Arithmetic Layers table.
 * Strictly separates "before_birth" (n < a²), "empty" (n >= a², a ∤ n), and
 * "occupied" (a | n and a² <= n, including d = 0 when n = a²).
 */
export function evaluateLayerCell(n: number, a: number): ArithmeticLayerCell {
  const safeN = Math.max(1, Math.floor(n));
  const safeA = Math.max(1, Math.floor(a));
  const birthN = safeA * safeA;
  const quotient = safeN / safeA;
  const remainder = safeN % safeA;

  if (safeN < birthN) {
    return {
      n: safeN,
      a: safeA,
      state: "before_birth",
      b: null,
      k: null,
      d: null,
      dSquaredBig: null,
      dSquared: null,
      c: null,
      cSquared: null,
      dSquaredOver8: null,
      positionIdentityExact: false,
      chordIdentityExact: false,
      isBirth: false,
      exactLabel: "",
      latexLabel: "",
      pairLabel: "",
      quotient,
      remainder,
      birthN,
    };
  }

  if (remainder !== 0) {
    return {
      n: safeN,
      a: safeA,
      state: "empty",
      b: null,
      k: null,
      d: null,
      dSquaredBig: null,
      dSquared: null,
      c: null,
      cSquared: null,
      dSquaredOver8: null,
      positionIdentityExact: false,
      chordIdentityExact: false,
      isBirth: false,
      exactLabel: "",
      latexLabel: "",
      pairLabel: "",
      quotient,
      remainder,
      birthN,
    };
  }

  const b = safeN / safeA;
  const k = b - safeA;
  const d = k * Math.SQRT2;
  const c = (safeA + b) / 2;
  const dSquared = 2 * k * k;

  const nBig = BigInt(safeN);
  const aBig = BigInt(safeA);
  const bBig = BigInt(b);
  const kBig = bBig - aBig;
  const twoCBig = aBig + bBig;
  const dSquaredBig = 2n * kBig * kBig;

  const positionIdentityExact = nBig === aBig * aBig + aBig * kBig;
  const chordIdentityExact = 8n * nBig === 2n * twoCBig * twoCBig - dSquaredBig;

  return {
    n: safeN,
    a: safeA,
    state: "occupied",
    b,
    k,
    d,
    dSquaredBig,
    dSquared,
    c,
    cSquared: c * c,
    dSquaredOver8: dSquared / 8,
    positionIdentityExact,
    chordIdentityExact,
    isBirth: safeN === birthN,
    exactLabel: formatKRoot2(k),
    latexLabel: formatKRoot2Latex(k),
    pairLabel: `${safeA}×${b}`,
    quotient,
    remainder: 0,
    birthN,
  };
}

/**
 * Computes exact column summary for natural number n in O(√n) time.
 */
export function getColumnSummary(n: number): ArithmeticColumnSummary {
  const safeN = Math.max(1, Math.floor(n));
  const maxLayerA = Math.floor(Math.sqrt(safeN));
  const occupiedLayers: number[] = [];
  let tau = 0;

  for (let a = 1; a <= maxLayerA; a++) {
    if (safeN % a === 0) {
      occupiedLayers.push(a);
      tau += a * a === safeN ? 1 : 2;
    }
  }

  const internalLayers = occupiedLayers.filter((a) => a >= 2);
  const isPerfectSquare = maxLayerA * maxLayerA === safeN;
  const maxK = safeN - 1;

  return {
    n: safeN,
    maxLayerA,
    tau,
    expectedOccupiedCount: Math.ceil(tau / 2),
    occupiedLayers,
    internalLayers,
    occupiedCount: occupiedLayers.length,
    internalCount: internalLayers.length,
    isPrime: safeN > 1 && internalLayers.length === 0,
    isPerfectSquare,
    birthLayer: isPerfectSquare ? maxLayerA : null,
    maxK,
    maxDistance: maxK * Math.SQRT2,
    maxExactLabel: formatKRoot2(maxK),
  };
}

/**
 * Maximum layer index needed to cover every non-empty internal layer up to endN.
 * Ensures at least layer 5 is visible for small ranges (e.g. 1–30 shows a=2..5).
 */
export function getMaxLayerForRange(endN: number, minLayers = 5): number {
  const safeEnd = Math.max(1, Math.floor(endN));
  return Math.max(minLayers, Math.floor(Math.sqrt(safeEnd)));
}

/**
 * Returns all occupied cells (a, n) of constant chord length d = k√2
 * where n = a² + a·k, within [startN, endN] and 1 <= a <= maxLayer.
 */
export function getConstantKCells(
  k: number,
  startN: number,
  endN: number,
  maxLayer?: number
): ConstantKCellRef[] {
  const safeK = Math.max(0, Math.floor(k));
  const lo = Math.max(1, Math.floor(startN));
  const hi = Math.max(lo, Math.floor(endN));
  const capA = maxLayer ?? Math.floor(Math.sqrt(hi));
  const out: ConstantKCellRef[] = [];

  for (let a = 1; a <= capA; a++) {
    const n = a * a + a * safeK;
    if (n > hi) break;
    if (n >= lo) {
      out.push({
        a,
        b: a + safeK,
        n,
        k: safeK,
        d: safeK * Math.SQRT2,
        exactLabel: formatKRoot2(safeK),
      });
    }
  }
  return out;
}

/**
 * Returns the occupied positions n = a² + a·k of layer a inside [startN, endN].
 */
export function getLayerOccupiedPositions(
  a: number,
  startN: number,
  endN: number
): number[] {
  const safeA = Math.max(1, Math.floor(a));
  const lo = Math.max(1, Math.floor(startN));
  const hi = Math.max(lo, Math.floor(endN));
  const birth = safeA * safeA;
  if (hi < birth) return [];

  const first =
    lo <= birth ? birth : birth + Math.ceil((lo - birth) / safeA) * safeA;
  const positions: number[] = [];
  for (let n = first; n <= hi; n += safeA) {
    positions.push(n);
  }
  return positions;
}

/**
 * Finds the previous and next occupied positions in layer a relative to n.
 * Useful when explaining why an empty cell (n, a) has no integer factor pair.
 */
export function getNearestOccupiedInLayer(
  n: number,
  a: number
): { prev: number | null; next: number } {
  const safeN = Math.max(1, Math.floor(n));
  const safeA = Math.max(1, Math.floor(a));
  const birth = safeA * safeA;

  if (safeN < birth) {
    return { prev: null, next: birth };
  }
  const rem = safeN % safeA;
  if (rem === 0) {
    return {
      prev: safeN - safeA >= birth ? safeN - safeA : null,
      next: safeN + safeA,
    };
  }
  const prev = safeN - rem;
  return {
    prev: prev >= birth ? prev : null,
    next: prev + safeA,
  };
}

/**
 * Exact BigInt LCM for positive integers.
 */
export function bigintLcm(a: bigint, b: bigint): bigint {
  if (a === 0n || b === 0n) return 0n;
  const absA = a < 0n ? -a : a;
  const absB = b < 0n ? -b : b;
  return (absA / bigintGcd(absA, absB)) * absB;
}

/**
 * Exact BigInt LCM of a list of selected layers.
 */
export function computeLayersLcm(layers: readonly number[]): bigint {
  const valid = layers.filter((a) => Number.isInteger(a) && a >= 1);
  if (valid.length === 0) return 1n;
  return valid.reduce((acc, a) => bigintLcm(acc, BigInt(a)), 1n);
}

/**
 * Evaluates discrete occupation pulses P_a(n) for selected layers over [startN, endN].
 * P_a(n) = 1 iff n >= a² and a | n; 0 otherwise.
 */
export function evaluateLayerPulses(
  layers: readonly number[],
  startN: number,
  endN: number
): LayerWavePulse[] {
  const lo = Math.max(1, Math.floor(startN));
  const hi = Math.max(lo, Math.floor(endN));
  const cleanLayers = Array.from(
    new Set(layers.filter((a) => Number.isInteger(a) && a >= 1))
  ).sort((x, y) => x - y);

  const result: LayerWavePulse[] = [];
  const totalSelected = cleanLayers.length;

  for (let n = lo; n <= hi; n++) {
    const activeLayers: number[] = [];
    for (let i = 0; i < totalSelected; i++) {
      const a = cleanLayers[i];
      if (n >= a * a && n % a === 0) {
        activeLayers.push(a);
      }
    }
    result.push({
      n,
      activeLayers,
      sum: activeLayers.length,
      isCoincidence: activeLayers.length >= 2,
      isFullCoincidence: totalSelected >= 2 && activeLayers.length === totalSelected,
    });
  }
  return result;
}

/**
 * Formats an occupied cell according to the chosen representation mode.
 * Returns "" for unoccupied states so empty positions are never rendered as "0".
 */
export function formatLayerCellValue(
  cell: ArithmeticLayerCell,
  mode: LayerDisplayMode,
  en: boolean,
  origin: number | null = null
): string {
  if (cell.state !== "occupied" || cell.k === null || cell.d === null) {
    return "";
  }
  if (origin !== null && ["rotation", "degrees", "complex", "spiral", "arc"].includes(mode)) {
    return formatIntegerLayerCell(evaluateIntegerLayerCell(cell.n, cell.a), mode, en, origin);
  }
  switch (mode) {
    case "degrees":
    case "rotation":
    case "complex":
    case "spiral":
      return phase(cell.k)[mode];
    case "radical":
      return cell.exactLabel;
    case "logRatio": {
      const u = logRatio(cell.a, cell.a + cell.k);
      const label = u === 0 ? "0" : u.toFixed(4);
      return en ? label : label.replace(".", ",");
    }
    case "arc": {
      // Quarter circle centered at (a,a), radius k = b - a.
      const k = cell.k;
      if (k === 0) return "0";
      if (k % 2 === 0) return k === 2 ? "π" : `${k / 2}π`;
      return k === 1 ? "π/2" : `${k}π/2`;
    }
    case "coeff":
      return String(cell.k);
    case "decimal": {
      const s = cell.d === 0 ? "0" : cell.d.toFixed(cell.k < 100 ? 4 : 2);
      return en ? s : s.replace(".", ",");
    }
    case "pair":
      return cell.pairLabel;
    case "binary":
      return "■";
    case "heatmap":
      return cell.exactLabel;
    case "dots":
      return "";
  }
}

/**
 * Formats a high-precision decimal string (6 decimals) for inspector panels.
 */
export function formatDecimal6(val: number, en: boolean): string {
  const s = val.toFixed(6);
  return en ? s : s.replace(".", ",");
}

/**
 * Discrete layer color palette (scientific dark-instrument tones).
 * Layer 1 (maximum distance) is cyan; internal layers cycle through subtle,
 * distinct, legible hues so rows stay visually separable without clutter.
 */
const LAYER_PALETTE = [
  "#38bdf8", // a=1 cyan (maximum)
  "#818cf8", // a=2 indigo
  "#34d399", // a=3 emerald
  "#fb923c", // a=4 orange
  "#e879f9", // a=5 fuchsia
  "#60a5fa", // a=6 sky-blue
  "#a3e635", // a=7 lime
  "#f472b6", // a=8 pink
  "#2dd4bf", // a=9 teal
  "#c084fc", // a=10 violet
];

export function getLayerColor(a: number): string {
  if (a <= 1) return LAYER_PALETTE[0];
  return LAYER_PALETTE[((a - 2) % (LAYER_PALETTE.length - 1)) + 1];
}

/**
 * Exports the Arithmetic Layers table over [startN, endN] as clean CSV.
 * Preserves the distinction between empty slots (blank "") and zero distance ("0").
 */
export function buildArithmeticLayersCsv(
  startN: number,
  endN: number,
  maxLayer: number,
  mode: LayerDisplayMode,
  en: boolean,
  origin: number | null = null
): string {
  const lo = Math.max(1, Math.floor(startN));
  const hi = Math.max(lo, Math.floor(endN));
  const capA = Math.max(2, Math.floor(maxLayer));

  const header = [
    "n",
    "tau(n)",
    "occupied_layers",
    "is_prime",
    "is_square",
    "layer_1_max",
    ...Array.from({ length: capA - 1 }, (_, i) => `layer_${i + 2}`),
  ];

  const lines: string[] = [header.join(",")];
  const exportMode: LayerDisplayMode =
    mode === "dots" || mode === "heatmap" ? "radical" : mode;

  for (let n = lo; n <= hi; n++) {
    const col = getColumnSummary(n);
    const row: string[] = [
      String(n),
      String(col.tau),
      String(col.occupiedCount),
      col.isPrime ? "1" : "0",
      col.isPerfectSquare ? "1" : "0",
    ];
    for (let a = 1; a <= capA; a++) {
      const cell = evaluateLayerCell(n, a);
      if (cell.state === "occupied") {
        const txt =
          exportMode === "binary"
            ? "1"
            : exportMode === "decimal" && cell.d !== null
            ? cell.d.toFixed(6)
            : formatLayerCellValue(cell, exportMode, en, origin);
        row.push(txt.includes(",") ? `"${txt}"` : txt);
      } else {
        // Never emit "0" for empty or before_birth!
        row.push("");
      }
    }
    lines.push(row.join(","));
  }
  return lines.join("\n");
}
