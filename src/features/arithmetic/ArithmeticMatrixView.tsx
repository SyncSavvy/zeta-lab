import React, { useMemo, useRef, useState } from "react";
import {
  buildArithmeticMatrixRows,
  exportMatrixCSV,
  exportMatrixJSON,
  formatFactorizationEntries,
  getDefaultMatrixPrimes,
  type ArithmeticMatrixRow,
  type MatrixRowFilter,
} from "../../math/unifiedArithmeticGeometry";

interface ArithmeticMatrixViewProps {
  n: number;
  onSelectNatural: (k: number) => void;
  en?: boolean;
}

const ROW_HEIGHT = 28;
const VIEWPORT_HEIGHT = 360;
const OVERSCAN = 8;

function cellColorValues(v: number): string {
  if (v <= 0) return "bg-slate-950/60 text-slate-600";
  if (v === 1) return "bg-cyan-500/20 text-cyan-200";
  if (v === 2) return "bg-cyan-500/38 text-cyan-100 font-semibold";
  if (v === 3) return "bg-teal-500/45 text-white font-bold";
  return "bg-emerald-400/55 text-slate-950 font-bold";
}

function cellColorDelta(d: number): string {
  if (d === 0) return "bg-slate-950/60 text-slate-600";
  if (d > 0) {
    return d >= 2
      ? "bg-emerald-500/40 text-emerald-100 font-bold"
      : "bg-emerald-500/20 text-emerald-200";
  }
  return d <= -2
    ? "bg-rose-500/40 text-rose-100 font-bold"
    : "bg-rose-500/20 text-rose-200";
}

export const ArithmeticMatrixView: React.FC<ArithmeticMatrixViewProps> = ({
  n,
  onSelectNatural,
  en = false,
}) => {
  const [rangeStart, setRangeStart] = useState<number>(1);
  const [rangeEnd, setRangeEnd] = useState<number>(120);
  const [primeCount, setPrimeCount] = useState<number>(10);
  const [mode, setMode] = useState<"values" | "delta">("values");
  const [filter, setFilter] = useState<MatrixRowFilter>("all");
  const [scrollTop, setScrollTop] = useState<number>(0);
  const [hoveredRow, setHoveredRow] = useState<ArithmeticMatrixRow | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const primes = useMemo(() => getDefaultMatrixPrimes(primeCount), [primeCount]);
  const rows = useMemo(
    () => buildArithmeticMatrixRows(rangeStart, rangeEnd, primes, filter),
    [rangeStart, rangeEnd, primes, filter]
  );

  const omittedRowCount = useMemo(
    () => rows.filter((r) => !r.isComplete).length,
    [rows]
  );

  // Virtualized window calculation
  const totalHeight = rows.length * ROW_HEIGHT;
  const startIdx = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const visibleCount = Math.ceil(VIEWPORT_HEIGHT / ROW_HEIGHT) + OVERSCAN * 2;
  const endIdx = Math.min(rows.length, startIdx + visibleCount);
  const visibleRows = rows.slice(startIdx, endIdx);
  const padTop = startIdx * ROW_HEIGHT;
  const padBottom = Math.max(0, totalHeight - endIdx * ROW_HEIGHT);

  // Consecutive triple (n-1, n, n+1) comparison strip
  const consecutiveRows = useMemo(() => {
    const lo = Math.max(1, n - 1);
    return buildArithmeticMatrixRows(lo, n + 1, primes, "all");
  }, [n, primes]);

  const t = (pt: string, eng: string) => (en ? eng : pt);

  const downloadFile = (content: string, filename: string, mime: string) => {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      data-testid="arithmetic-matrix-view"
      className="bg-[#0e121b] border border-slate-800/90 rounded-xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-slate-100">
            {t("Matrizes Aritméticas M[n, p] = v_p(n)", "Arithmetic Matrices M[n, p] = v_p(n)")}
          </span>
          <span className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/35">
            {rows.length} {t("linhas", "rows")} × {primes.length} {t("primos", "primes")}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
          <div className="flex items-center p-0.5 rounded bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => setMode("values")}
              className={`px-2 py-0.5 rounded cursor-pointer ${
                mode === "values" ? "bg-cyan-500/25 text-cyan-200 font-semibold" : "text-slate-400"
              }`}
            >
              M[n, p]
            </button>
            <button
              type="button"
              onClick={() => setMode("delta")}
              className={`px-2 py-0.5 rounded cursor-pointer ${
                mode === "delta" ? "bg-amber-500/25 text-amber-200 font-semibold" : "text-slate-400"
              }`}
            >
              ΔM[n, p]
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              downloadFile(
                exportMatrixCSV(rows, primes, mode),
                `matrix-${mode}-${rangeStart}-${rangeEnd}.csv`,
                "text/csv;charset=utf-8"
              )
            }
            className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:text-cyan-300 cursor-pointer"
          >
            CSV
          </button>
          <button
            type="button"
            onClick={() =>
              downloadFile(
                exportMatrixJSON(rows, primes, mode),
                `matrix-${mode}-${rangeStart}-${rangeEnd}.json`,
                "application/json;charset=utf-8"
              )
            }
            className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:text-cyan-300 cursor-pointer"
          >
            JSON
          </button>
        </div>
      </div>

      {/* Controls: Range, Prime Columns & Trait Filters */}
      <div className="px-3.5 py-2 bg-slate-950/70 border-b border-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-400">[A, B]:</span>
          <input
            type="number"
            min={1}
            max={999000}
            value={rangeStart}
            onChange={(e) => {
              const v = Math.max(1, parseInt(e.target.value, 10) || 1);
              setRangeStart(v);
              if (rangeEnd < v) setRangeEnd(v + 60);
            }}
            className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300 outline-none"
          />
          <span className="text-slate-500">→</span>
          <input
            type="number"
            min={rangeStart}
            max={rangeStart + 2500}
            value={rangeEnd}
            onChange={(e) =>
              setRangeEnd(Math.max(rangeStart, Math.min(rangeStart + 2500, parseInt(e.target.value, 10) || rangeStart + 60)))
            }
            className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300 outline-none"
          />
          <button
            type="button"
            onClick={() => {
              const a = Math.max(1, n - 25);
              setRangeStart(a);
              setRangeEnd(a + 120);
            }}
            className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:border-cyan-400 cursor-pointer"
          >
            {t(`Centrar em ${n}`, `Center ${n}`)}
          </button>
          <label className="flex items-center gap-1 text-slate-400">
            <span>{t("Primos:", "Primes:")}</span>
            <select
              value={primeCount}
              onChange={(e) => setPrimeCount(Number(e.target.value))}
              className="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-cyan-200 outline-none"
            >
              {[5, 8, 10, 14, 20].map((cnt) => (
                <option key={cnt} value={cnt}>
                  {cnt} (até {getDefaultMatrixPrimes(cnt)[cnt - 1]})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              ["all", t("Todos", "All")],
              ["primes", t("Primos", "Primes")],
              ["composites", t("Compostos", "Composites")],
              ["squares", t("Quad.", "Squares")],
              ["cubes", t("Cubos", "Cubes")],
              ["pythagorean", "★ Pitag."],
            ] as [MatrixRowFilter, string][]
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`px-2 py-0.5 rounded border cursor-pointer ${
                filter === id
                  ? "bg-cyan-500/20 text-cyan-200 border-cyan-400/60 font-semibold"
                  : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Explicit Partial Projection Warning Banner */}
      {omittedRowCount > 0 && (
        <div className="px-3.5 py-1.5 bg-amber-950/45 border-b border-amber-500/35 text-[10.5px] font-mono text-amber-200 flex flex-wrap items-center justify-between gap-2">
          <span>
            ⚠ {omittedRowCount}/{rows.length}{" "}
            {t(
              `linhas possuem fatores primos > ${primes[primes.length - 1]} omitidos desta projeção (marcadas com +p).`,
              `rows have prime factors > ${primes[primes.length - 1]} omitted from this projection (flagged +p).`
            )}
          </span>
          <span className="text-slate-400">
            {mode === "delta" ? "ΔM[n, p] = M[n+1, p] − M[n, p]" : "M[n, p] = v_p(n)"}
          </span>
        </div>
      )}

      {/* Virtualized Scrollable Heatmap Table with Sticky Headers */}
      <div
        ref={scrollerRef}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        style={{ height: VIEWPORT_HEIGHT }}
        className="overflow-auto bg-[#060919] font-mono text-[11px]"
      >
        <table className="w-full border-collapse text-center">
          <thead className="sticky top-0 z-20 bg-[#0d1424] border-b border-slate-700/80 text-slate-300">
            <tr>
              <th className="sticky left-0 z-30 bg-[#0d1424] px-2.5 py-1.5 text-left border-r border-slate-800 min-w-[82px]">
                {mode === "delta" ? "n → n+1" : "n"}
              </th>
              {primes.map((p) => (
                <th key={p} className="px-2 py-1.5 min-w-[38px] text-cyan-300">
                  p={p}
                </th>
              ))}
              <th className="px-2 py-1.5 text-right text-slate-400 min-w-[110px]">
                {t("Status / Omitidos", "Status / Omitted")}
              </th>
            </tr>
          </thead>
          <tbody>
            {padTop > 0 && (
              <tr style={{ height: padTop }} aria-hidden="true">
                <td colSpan={primes.length + 2} />
              </tr>
            )}
            {visibleRows.map((row) => {
              const isSel = row.n === n;
              const vals = mode === "delta" ? row.deltas : row.valuations;
              return (
                <tr
                  key={row.n}
                  style={{ height: ROW_HEIGHT }}
                  onClick={() => onSelectNatural(row.n)}
                  onMouseEnter={() => setHoveredRow(row)}
                  onMouseLeave={() => setHoveredRow(null)}
                  className={`cursor-pointer border-b border-slate-900/80 transition ${
                    isSel ? "ring-1 ring-inset ring-cyan-400 bg-cyan-500/15" : "hover:bg-slate-900/60"
                  }`}
                >
                  <td
                    className={`sticky left-0 z-10 px-2.5 text-left border-r border-slate-800/80 whitespace-nowrap ${
                      isSel ? "bg-[#0e2a3a] text-white font-bold" : "bg-[#090e1b] text-slate-200"
                    }`}
                  >
                    {mode === "delta" ? `${row.n}→${row.n + 1}` : row.n}
                    {row.traits.flags.pythagorean && <span className="text-yellow-300 ml-1">★</span>}
                    {row.traits.flags.prime && <span className="text-rose-400 ml-1 text-[9px]">P</span>}
                  </td>
                  {vals.map((v, idx) => (
                    <td
                      key={`${row.n}-${primes[idx]}`}
                      className={`px-1 border-r border-slate-900/70 ${
                        mode === "delta" ? cellColorDelta(v) : cellColorValues(v)
                      }`}
                    >
                      {mode === "delta" && v > 0 ? `+${v}` : v}
                    </td>
                  ))}
                  <td className="px-2 text-right text-[10px] whitespace-nowrap">
                    {row.isComplete ? (
                      <span className="text-emerald-400/80">✓ completa</span>
                    ) : (
                      <span className="text-amber-300" title={formatFactorizationEntries(row.omittedPrimes)}>
                        +p: {formatFactorizationEntries(row.omittedPrimes)}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
            {padBottom > 0 && (
              <tr style={{ height: padBottom }} aria-hidden="true">
                <td colSpan={primes.length + 2} />
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Consecutive Comparison Strip (n-1, n, n+1) + Hover Detail */}
      <div className="px-3.5 py-2.5 border-t border-slate-800/70 bg-[#0a0d14] space-y-1.5 font-mono text-[11px]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-slate-300">
          <span className="text-cyan-300 font-semibold">
            {t(`Comparação consecutiva (${Math.max(1, n - 1)}, ${n}, ${n + 1}):`, `Consecutive comparison (${Math.max(1, n - 1)}, ${n}, ${n + 1}):`)}
          </span>
          {hoveredRow && (
            <span className="text-slate-400">
              Hover n={hoveredRow.n} · Ω={hoveredRow.bigOmega} · ω={hoveredRow.smallOmega} · τ={hoveredRow.tau}
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {consecutiveRows.map((cr) => (
            <button
              key={`con-${cr.n}`}
              type="button"
              onClick={() => onSelectNatural(cr.n)}
              className={`px-2.5 py-1.5 rounded border text-left cursor-pointer transition ${
                cr.n === n
                  ? "bg-cyan-500/15 border-cyan-400/60 text-white"
                  : "bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold">n = {cr.n}</span>
                <span className="text-[10px] text-slate-400">Ω={cr.bigOmega} · τ={cr.tau}</span>
              </div>
              <div className="text-[10px] text-cyan-200 truncate">
                ({cr.valuations.slice(0, 6).join(", ")})
                {!cr.isComplete ? ` + ${formatFactorizationEntries(cr.omittedPrimes)}` : ""}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
