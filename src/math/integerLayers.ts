import { evaluateLayerCell, type LayerDisplayMode } from "./arithmeticLayers";
import { phase } from "./layerRotation";
import { formatKRoot2 } from "./symmetricChords";

// Every displayed layer must have both of its zeros within reach.
export const INTEGER_LIMIT = 100_000;
export const INTEGER_LAYERS = Math.floor(Math.sqrt(INTEGER_LIMIT));

/**
 * Each positive a marks every integer multiple, including zero.
 * The coordinate k mirrors across n=0. The clock instead advances one
 * quarter turn per multiple, including through zero, from j=0 at n=a².
 */
export function evaluateIntegerLayerCell(n: number, a: number) {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(a) || a < 1)
    throw new RangeError("Expected integer n and positive integer layer a");
  const r = n % a;
  const remainder = r < 0 ? r + a : r || 0;
  const base = { n, a, birthN: a * a, remainder };
  if (remainder !== 0) {
    return {
      ...base, state: "empty" as const, isBirth: false, b: null, k: null,
      turns: null, d: null, exactLabel: "", pairLabel: "",
    };
  }
  const b = n / a;
  const k = Math.abs(b) - a;
  return {
    ...base, state: "occupied" as const, isBirth: k === 0, b, k,
    turns: b - a, d: k * Math.SQRT2,
    exactLabel: (k < 0 ? "−" : "") + formatKRoot2(Math.abs(k)),
    pairLabel: b < 0 ? `${a}×(−${-b})` : `${a}×${b}`,
  };
}

export type IntegerLayerCell = ReturnType<typeof evaluateIntegerLayerCell>;

/** Mirror the original table, keeping zero and optionally both factor orders. */
export function integerTableCell(n: number, a: number, inverted: boolean, origin: number | null) {
  if (n !== 0 && Math.abs(n) < a * a) {
    if (!inverted) return { ...evaluateLayerCell(Math.abs(n), a), n };
  } else if (n > 0 && origin === null) {
    return evaluateLayerCell(n, a);
  }
  return evaluateIntegerLayerCell(n, a);
}

export function integerLayerFormula(mode: LayerDisplayMode, origin: number | null = null): string {
  if (origin !== null && ["degrees", "rotation", "complex", "spiral", "arc"].includes(mode)) {
    const angle = `θ = ${origin}° + 90° n/a`;
    return mode === "spiral" ? angle + " · z = Dₐ(n) eⁱᶿ" : angle;
  }
  switch (mode) {
    case "degrees": case "rotation": case "complex":
      return "j = n/a − a · θ = 90°j · z = iʲ";
    case "spiral": return "j = n/a − a · z = Dₐ(n) iʲ";
    case "logRatio": return "u = ln(|n|/a²) · n ≠ 0";
    case "arc": return "Lₐ(n) = (|n|/a − a)π/2";
    case "pair": return "n = a × b · b ∈ ℤ";
    case "coeff": return "k = |n|/a − a";
    default: return "Dₐ(n) = (|n|/a − a)√2";
  }
}

export function formatIntegerLayerCell(cell: IntegerLayerCell, mode: LayerDisplayMode, en: boolean, origin: number | null = null): string {
  if (cell.state === "empty") return "";
  const { a, b, k, d } = cell;
  const degrees = origin === null ? cell.turns * 90 : Number((origin + 90 * b).toFixed(8));
  const turns = degrees / 90;
  const decimal = (x: number) => {
    const label = x === 0 ? "0" : x.toFixed(4);
    return en ? label : label.replace(".", ",");
  };
  if (!Number.isInteger(turns)) {
    const angle = Number((((degrees % 360) + 360) % 360).toFixed(8));
    if (mode === "rotation") return `∠${angle}°`;
    if (mode === "complex") return `e^(i·${angle}°)`;
    if (mode === "spiral") return k === 0 ? "0" : `${cell.exactLabel}·e^(i·${angle}°)`;
    if (mode === "arc") return `${decimal(degrees / 180)}π`;
  }
  switch (mode) {
    case "radical": case "heatmap": return cell.exactLabel;
    case "coeff": return String(k);
    case "decimal": return Math.abs(k) < 100 ? decimal(d) : d.toFixed(2).replace(".", en ? "." : ",");
    case "pair": return cell.pairLabel;
    case "binary": return "■";
    case "dots": return "•";
    case "logRatio": return b === 0 ? (en ? "undef." : "indef.") : decimal(Math.log(Math.abs(b) / a));
    case "arc": {
      const units = origin === null ? k : turns;
      if (units === 0) return "0";
      const m = Math.abs(units);
      const num = m % 2 ? m : m / 2;
      return (units < 0 ? "−" : "") + (num === 1 ? "" : num) + "π" + (m % 2 ? "/2" : "");
    }
    case "degrees": return `${degrees}°`;
    case "complex": case "rotation": return phase(((turns % 4) + 4) % 4)[mode];
    case "spiral": {
      if (k === 0) return "0";
      const q = ((turns % 4) + 4 + (k < 0 ? 2 : 0)) % 4;
      return (q >= 2 ? "−" : "") + formatKRoot2(Math.abs(k)) + (q % 2 ? "i" : "");
    }
  }
}

/** One row per integer, as in the original CSV. Blank and occupied zero stay distinct. */
export function buildIntegerLayersCsv(limit: number, layers: number, mode: LayerDisplayMode, en: boolean, origin: number | null = null, inverted = true, include?: (n: number) => boolean) {
  const lines = [["n", ...Array.from({length: layers}, (_, i) => `layer_${i + 1}`)].join(",")];
  for (let n = -limit; n <= limit; n++) {
    if (include && !include(n)) continue;
    const row = new Array<string>(layers + 1).fill("");
    row[0] = String(n);
    for (let a = 1; a <= layers; a++) {
      if (n % a !== 0 || (!inverted && n !== 0 && a * a > Math.abs(n))) continue;
      const cell = evaluateIntegerLayerCell(n, a);
      if (cell.state === "empty") continue;
      const value = mode === "binary" ? "1" : mode === "decimal" ? cell.d.toFixed(6)
        : formatIntegerLayerCell(cell, mode === "dots" ? "radical" : mode, en, origin);
      row[a] = value.includes(",") ? `"${value}"` : value;
    }
    lines.push(row.join(","));
  }
  return lines.join("\n");
}
