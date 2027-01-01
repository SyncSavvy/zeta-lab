import { useMemo, useState } from "react";
import { MathView } from "../../components/MathView";
import {
  evaluateFixedPairEvolution,
  evaluateZeta2FromCutoff,
  getRankSwapCounterexample,
} from "../../math/radiusZetaDifferences";
import { formatFrac, lcmBig } from "../../math/staircaseHelix";
import "./RadiusZetaPanel.css";

export interface RadiusZetaPanelProps {
  n: number;
  en: boolean;
  back?: () => void;
  onOpenStaircase?: () => void;
  onOpenPendulumZeta?: (n: number, count?: number) => void;
}

const PAIR_PRESETS: [number, number][] = [
  [1, 2],
  [2, 3],
  [2, 4],
  [3, 4],
  [3, 5],
];

export function RadiusZetaPanel({
  n,
  en,
  back,
  onOpenStaircase,
  onOpenPendulumZeta,
}: RadiusZetaPanelProps) {
  const t = (pt: string, english: string) => (en ? english : pt);
  const fmt4 = useMemo(
    () =>
      new Intl.NumberFormat(en ? "en-US" : "pt-BR", {
        useGrouping: false,
        maximumFractionDigits: 4,
      }),
    [en]
  );
  const fmt6 = useMemo(
    () =>
      new Intl.NumberFormat(en ? "en-US" : "pt-BR", {
        useGrouping: false,
        maximumFractionDigits: 6,
      }),
    [en]
  );
  const show4 = (v: number) => fmt4.format(v);
  const show6 = (v: number) => fmt6.format(v);

  const [layerA, setLayerA] = useState(2);
  const [layerB, setLayerB] = useState(4);
  const [stepMode, setStepMode] = useState<"unit" | "lcm">("unit");
  const [xBase, setXBase] = useState<number>(() => Math.max(16, n));
  const [showFirstDiffOverlay, setShowFirstDiffOverlay] = useState(true);
  const [cutoffM, setCutoffM] = useState(10);

  const safeA = Math.max(1, Math.min(layerA, layerB - 1));
  const safeB = Math.max(safeA + 1, layerB);
  const lcmStep = Number(lcmBig(BigInt(safeA), BigInt(safeB)));
  const effectiveStep = stepMode === "lcm" ? lcmStep : 1;
  const alignedStart =
    stepMode === "lcm"
      ? Math.ceil(Math.max(safeB * safeB, xBase) / lcmStep) * lcmStep
      : Math.max(safeB * safeB, xBase);

  const evolution = useMemo(
    () => evaluateFixedPairEvolution(safeA, safeB, alignedStart, effectiveStep, 9),
    [safeA, safeB, alignedStart, effectiveStep]
  );

  const zetaReport = useMemo(() => evaluateZeta2FromCutoff(cutoffM, 0.05), [cutoffM]);
  const rankCounterexample = useMemo(() => getRankSwapCounterexample(), []);

  // SVG Chart 1: Evolution of R²(x) for fixed pair (a, b)
  const r2Chart = useMemo(() => {
    const pts = evolution.points;
    const minX = pts[0].x;
    const maxX = pts[pts.length - 1].x;
    const minR2 = Math.min(...pts.map((p) => p.r2));
    const maxR2 = Math.max(...pts.map((p) => p.r2));
    const r2Span = Math.max(1e-6, maxR2 - minR2);
    const xSpan = Math.max(1e-6, maxX - minX);

    const W = 540;
    const H = 250;
    const padL = 56;
    const padR = 24;
    const padT = 22;
    const padB = 34;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const sx = (xv: number) => padL + ((xv - minX) / xSpan) * innerW;
    const sy = (yv: number) => padT + innerH - ((yv - minR2) / r2Span) * innerH;

    const curvePath = pts
      .map((p, i) => `${i === 0 ? "M" : "L"}${sx(p.x).toFixed(1)},${sy(p.r2).toFixed(1)}`)
      .join(" ");

    // Optional first difference line normalized to secondary height
    const d1Pts = pts.filter((p) => p.firstDiff !== null);
    const minD1 = d1Pts.length ? Math.min(...d1Pts.map((p) => p.firstDiff!)) : 0;
    const maxD1 = d1Pts.length ? Math.max(...d1Pts.map((p) => p.firstDiff!)) : 1;
    const d1Span = Math.max(1e-6, maxD1 - minD1);
    const syD1 = (dv: number) =>
      padT + innerH * 0.85 - ((dv - minD1) / d1Span) * (innerH * 0.52);
    const d1Path = d1Pts
      .map((p, i) => `${i === 0 ? "M" : "L"}${sx(p.x).toFixed(1)},${syD1(p.firstDiff!).toFixed(1)}`)
      .join(" ");

    return { W, H, padL, padR, padT, padB, innerW, innerH, sx, sy, curvePath, d1Path, syD1, minR2, maxR2 };
  }, [evolution]);

  // SVG Chart 2: Individual layer 1/a² & convergence to ζ(2)
  const zetaChart = useMemo(() => {
    const W = 540;
    const H = 240;
    const padL = 52;
    const padR = 22;
    const padT = 22;
    const padB = 34;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const maxY = zetaReport.zeta2 * 1.07;

    const sx = (a: number) =>
      padL + ((a - 0.5) / zetaReport.m) * innerW;
    const sy = (yv: number) => padT + innerH - (yv / maxY) * innerH;
    const barW = Math.max(3, Math.min(26, (innerW / zetaReport.m) * 0.58));

    const sumPath = zetaReport.layers
      .map((l, i) => `${i === 0 ? "M" : "L"}${sx(l.a).toFixed(1)},${sy(l.partialSum).toFixed(1)}`)
      .join(" ");

    return { W, H, padL, padR, padT, padB, innerW, innerH, sx, sy, barW, sumPath, maxY };
  }, [zetaReport]);

  return (
    <section
      className="rz-lab"
      data-testid="radius-zeta-panel"
      aria-label={t("Raios diagonais, segunda diferença e ζ(2)", "Diagonal radii, second difference and ζ(2)")}
    >
      {/* Header */}
      <header className="rz-head">
        {back && (
          <button type="button" className="rz-btn" onClick={back}>
            ← {t("Raios", "Radii")}
          </button>
        )}
        <h3>
          {t("Raios e ζ(2) · Segunda diferença de R² (experimental)", "Radii & ζ(2) · Second difference of R² (experimental)")}
          <span className="rz-badge-int">✓ BigInt</span>
        </h3>
        {onOpenStaircase && (
          <button type="button" className="rz-btn" onClick={onOpenStaircase}>
            {t("Escada e camadas", "Staircase & layers")}
          </button>
        )}
        {onOpenPendulumZeta && (
          <button
            type="button"
            className="rz-btn rz-btn-amber"
            data-testid="jump-pendulum-zeta"
            onClick={() => onOpenPendulumZeta(n, cutoffM)}
          >
            {t("Comparar em Pêndulos e ζ →", "Compare in Pendulums & ζ →")}
          </button>
        )}
      </header>

      {/* Formula Banner */}
      <div className="rz-card space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <MathView
            math="F_{ab}(x) = R_{ab}(x)^2 = \frac{a^2 + b^2}{2} + \frac{x^2}{2}\left(\frac{1}{a^2} + \frac{1}{b^2}\right) \implies \Delta_h^2 F_{ab}(x) = Q_{ab} = \frac{1}{a^2} + \frac{1}{b^2}"
            className="text-cyan-100 text-sm"
          />
          <span className="font-mono text-[11px] text-emerald-300">
            {evolution.allSecondDiffsExact
              ? t("✓ Segunda diferença constante exata", "✓ Exact constant second difference")
              : "✗"}
          </span>
        </div>
        <p className="text-xs text-slate-400">
          {t(
            "Para camadas fixas 1 ≤ a < b e x ≥ b², R² cresce quadraticamente em x. A primeira diferença cresce linearmente e a segunda diferença recupera exatamente a⁻² + b⁻², conectando a família de circunferências diagonais ao momento de ordem 2 dos pêndulos e a ζ(2) = π²/6.",
            "For fixed layers 1 ≤ a < b and x ≥ b², R² grows quadratically in x. The first difference grows linearly and the second difference recovers a⁻² + b⁻² exactly, connecting diagonal circles to the order-2 pendulum moment and ζ(2) = π²/6."
          )}
        </p>
      </div>

      {/* Main 2-column grid: Left = Fixed Pair R² Evolution; Right = Cutoff m -> ζ(2) & Pendulum Comparison */}
      <div className="rz-grid-2">
        {/* PART A: Fixed Pair (a, b) Evolution of R² */}
        <div className="rz-card" data-testid="fixed-pair-r2-section">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h4 className="m-0 text-sm font-semibold text-white">
              {t("Evolução de R² para um par fixo de camadas (a, b)", "Evolution of R² for a fixed layer pair (a, b)")}
            </h4>
            <div className="flex flex-wrap gap-1">
              {PAIR_PRESETS.map(([pa, pb]) => (
                <button
                  key={`${pa}-${pb}`}
                  type="button"
                  className="rz-btn text-[11px]"
                  aria-pressed={safeA === pa && safeB === pb}
                  onClick={() => {
                    setLayerA(pa);
                    setLayerB(pb);
                    setXBase(Math.max(pb * pb, 16));
                  }}
                >
                  ({pa}, {pb})
                </button>
              ))}
            </div>
          </div>

          <div className="rz-controls">
            <label className="rz-field">
              a:
              <input
                type="number"
                min={1}
                max={20}
                value={safeA}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(19, Number(e.target.value) || 1));
                  setLayerA(val);
                  if (val >= layerB) setLayerB(val + 1);
                }}
              />
            </label>
            <label className="rz-field">
              b:
              <input
                type="number"
                min={safeA + 1}
                max={24}
                value={safeB}
                onChange={(e) => {
                  const val = Math.max(safeA + 1, Math.min(24, Number(e.target.value) || safeA + 1));
                  setLayerB(val);
                }}
              />
            </label>
            <label className="rz-field">
              x₀ ≥ {safeB * safeB}:
              <input
                type="number"
                min={safeB * safeB}
                max={5000}
                value={alignedStart}
                onChange={(e) => setXBase(Math.max(safeB * safeB, Number(e.target.value) || safeB * safeB))}
              />
            </label>

            <button
              type="button"
              className="rz-btn"
              aria-pressed={stepMode === "unit"}
              data-testid="step-mode-unit"
              onClick={() => setStepMode("unit")}
            >
              {t("Passo h = 1 (reais + interpoladas)", "Step h = 1 (real + interpolated)")}
            </button>
            <button
              type="button"
              className="rz-btn"
              aria-pressed={stepMode === "lcm"}
              data-testid="step-mode-lcm"
              onClick={() => setStepMode("lcm")}
            >
              {t(`Passo h = mmc(${safeA},${safeB}) = ${lcmStep} (só inteiras)`, `Step h = lcm(${safeA},${safeB}) = ${lcmStep} (integer only)`)}
            </button>
            <label className="rz-field cursor-pointer">
              <input
                type="checkbox"
                checked={showFirstDiffOverlay}
                onChange={(e) => setShowFirstDiffOverlay(e.target.checked)}
              />
              {t("Mostrar Δ_h R²", "Show Δ_h R²")}
            </label>
          </div>

          {/* Summary KPI strip */}
          <div className="rz-stats-row">
            <div className="rz-stat">
              <small>Q_({safeA},{safeB}) = Δ²_h R²</small>
              <strong>
                {formatFrac(evolution.expectedQFrac)} ≈ {show6(evolution.expectedQ)}
              </strong>
            </div>
            <div className="rz-stat">
              <small>{t("Contribuições individuais", "Individual contributions")}</small>
              <strong className="text-amber-300">
                {formatFrac(evolution.contribAFrac)} + {formatFrac(evolution.contribBFrac)}
              </strong>
            </div>
            <div className="rz-stat">
              <small>{t("Divisores inteiros", "Integer divisors")}</small>
              <strong className="text-sky-300">
                {evolution.integerCount} / {evolution.points.length}
              </strong>
            </div>
            <div className="rz-stat">
              <small>{t("Interpoladas (a ∤ x ou b ∤ x)", "Interpolated (a ∤ x or b ∤ x)")}</small>
              <strong className="text-amber-200">
                {evolution.interpolatedCount} / {evolution.points.length}
              </strong>
            </div>
          </div>

          {/* SVG Plot distinguishing solid cyan integer-divisor circles vs dashed hollow interpolated circles */}
          <div className="rz-chart-box">
            <svg
              viewBox={`0 0 ${r2Chart.W} ${r2Chart.H}`}
              className="w-full h-auto block"
              role="img"
              aria-label={t(
                `Evolução de R² para camadas ${safeA} e ${safeB}`,
                `Evolution of R² for layers ${safeA} and ${safeB}`
              )}
            >
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((fracY) => {
                const yv = r2Chart.minR2 + fracY * (r2Chart.maxR2 - r2Chart.minR2);
                const py = r2Chart.sy(yv);
                return (
                  <g key={fracY}>
                    <line
                      x1={r2Chart.padL}
                      y1={py}
                      x2={r2Chart.W - r2Chart.padR}
                      y2={py}
                      stroke="#18283e"
                      strokeWidth="1"
                    />
                    <text
                      x={r2Chart.padL - 6}
                      y={py + 3}
                      textAnchor="end"
                      fontSize="9.5"
                      fontFamily="monospace"
                      fill="#7f9ab8"
                    >
                      {show4(yv)}
                    </text>
                  </g>
                );
              })}

              {/* First difference linear overlay */}
              {showFirstDiffOverlay && r2Chart.d1Path && (
                <path
                  d={r2Chart.d1Path}
                  fill="none"
                  stroke="#a78bfa"
                  strokeWidth="1.6"
                  strokeDasharray="4 3"
                  opacity="0.85"
                />
              )}

              {/* Parabolic R² curve */}
              <path
                d={r2Chart.curvePath}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.1"
                strokeOpacity="0.8"
              />

              {/* Points: SOLID CYAN for real integer-divisor circles vs HOLLOW DASHED AMBER for interpolated */}
              {evolution.points.map((pt) => {
                const cx = r2Chart.sx(pt.x);
                const cy = r2Chart.sy(pt.r2);
                return (
                  <g key={pt.x}>
                    {pt.isIntegerDivisorCircle ? (
                      <circle
                        cx={cx}
                        cy={cy}
                        r="5.5"
                        fill="#38bdf8"
                        stroke="#ecfeff"
                        strokeWidth="1.6"
                      />
                    ) : (
                      <circle
                        cx={cx}
                        cy={cy}
                        r="5.5"
                        fill="#070e1a"
                        stroke="#fbbf24"
                        strokeWidth="1.8"
                        strokeDasharray="2.5 2"
                      />
                    )}
                    <text
                      x={cx}
                      y={r2Chart.H - 12}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontFamily="monospace"
                      fill={pt.isIntegerDivisorCircle ? "#7dd3fc" : "#fde68a"}
                    >
                      {pt.x}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="rz-legend">
              <span className="rz-badge-int">● {t("Divisor inteiro (a|x e b|x)", "Integer divisor (a|x & b|x)")}</span>
              <span className="rz-badge-interp">◌ {t("Interpolada (fora da malha inteira)", "Interpolated (off integer grid)")}</span>
              {showFirstDiffOverlay && (
                <span className="text-violet-300 font-mono text-[11px]">
                  ┄ {t("Primeira diferença Δ_h R² (linear)", "First difference Δ_h R² (linear)")}
                </span>
              )}
            </div>
          </div>

          {/* Exact Rational Differences Table */}
          <div className="rz-table-wrap">
            <table className="rz-table">
              <thead>
                <tr>
                  <th>x</th>
                  <th>{t("Origem", "Origin")}</th>
                  <th>R² (exato)</th>
                  <th>Δ_h R²</th>
                  <th>Δ²_h R² = Q_ab</th>
                </tr>
              </thead>
              <tbody>
                {evolution.points.map((pt) => (
                  <tr key={pt.x}>
                    <td className="font-bold text-slate-100">{pt.x}</td>
                    <td>
                      {pt.isIntegerDivisorCircle ? (
                        <span className="rz-badge-int">
                          {t("Inteira", "Integer")}
                          {pt.isBirthDegenerate ? " (b²)" : ""}
                        </span>
                      ) : (
                        <span className="rz-badge-interp">{t("Interpolada", "Interpolated")}</span>
                      )}
                    </td>
                    <td className="text-cyan-200">{formatFrac(pt.r2Frac)}</td>
                    <td className="text-violet-200">
                      {pt.firstDiffFrac ? formatFrac(pt.firstDiffFrac) : "—"}
                    </td>
                    <td className="text-emerald-300 font-bold">
                      {pt.secondDiffFrac ? formatFrac(pt.secondDiffFrac) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* PART B: Per-Layer Contribution & Convergence to ζ(2) + Comparison with Pêndulos e ζ */}
        <div className="space-y-4 min-w-0">
          <div className="rz-card" data-testid="zeta2-convergence-section">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h4 className="m-0 text-sm font-semibold text-white">
                {t("Contribuição das camadas e convergência para ζ(2)", "Per-layer contribution & convergence to ζ(2)")}
              </h4>
              <span className="font-mono text-xs text-amber-300">
                m = {cutoffM} · {t("corte de camadas", "layer cutoff")}
              </span>
            </div>

            <div className="flex items-center gap-3 mb-3">
              <span className="font-mono text-xs text-slate-400">m = 2</span>
              <input
                type="range"
                min={2}
                max={60}
                value={cutoffM}
                aria-label={t("Corte de camadas m", "Layer cutoff m")}
                className="flex-1 accent-cyan-400"
                onChange={(e) => setCutoffM(Number(e.target.value))}
              />
              <span className="font-mono text-xs text-slate-400">60</span>
              <div className="flex gap-1">
                {[4, 10, 25, 50].map((mv) => (
                  <button
                    key={mv}
                    type="button"
                    className="rz-btn text-[11px]"
                    aria-pressed={cutoffM === mv}
                    onClick={() => setCutoffM(mv)}
                  >
                    {mv}
                  </button>
                ))}
              </div>
            </div>

            {/* Convergence Chart */}
            <div className="rz-chart-box">
              <svg
                viewBox={`0 0 ${zetaChart.W} ${zetaChart.H}`}
                className="w-full h-auto block"
                role="img"
                aria-label={t("Convergência das somas parciais para ζ(2)", "Convergence of partial sums to ζ(2)")}
              >
                {/* Target ζ(2) line */}
                <line
                  x1={zetaChart.padL}
                  y1={zetaChart.sy(zetaReport.zeta2)}
                  x2={zetaChart.W - zetaChart.padR}
                  y2={zetaChart.sy(zetaReport.zeta2)}
                  stroke="#fbbf24"
                  strokeDasharray="6 4"
                  strokeWidth="1.5"
                />
                <text
                  x={zetaChart.W - zetaChart.padR}
                  y={zetaChart.sy(zetaReport.zeta2) - 5}
                  textAnchor="end"
                  fontSize="10"
                  fontFamily="monospace"
                  fill="#fde68a"
                >
                  ζ(2) = π²/6 ≈ {show6(zetaReport.zeta2)}
                </text>

                {/* Individual layer bars 1/a² */}
                {zetaReport.layers.map((l) => {
                  const cx = zetaChart.sx(l.a);
                  const topY = zetaChart.sy(l.term);
                  const baseY = zetaChart.sy(0);
                  return (
                    <rect
                      key={l.a}
                      x={cx - zetaChart.barW / 2}
                      y={topY}
                      width={zetaChart.barW}
                      height={Math.max(1, baseY - topY)}
                      fill="#38bdf8"
                      opacity="0.45"
                      rx="1.5"
                    />
                  );
                })}

                {/* Cumulative partial sum H_m^(2) */}
                <path
                  d={zetaChart.sumPath}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2.4"
                />
                {zetaReport.layers.length <= 20 &&
                  zetaReport.layers.map((l) => (
                    <circle
                      key={`pt-${l.a}`}
                      cx={zetaChart.sx(l.a)}
                      cy={zetaChart.sy(l.partialSum)}
                      r="3.2"
                      fill="#34d399"
                    />
                  ))}

                {/* Y ticks */}
                {[0, 0.5, 1.0, 1.5].map((yv) => (
                  <text
                    key={yv}
                    x={zetaChart.padL - 6}
                    y={zetaChart.sy(yv) + 3}
                    textAnchor="end"
                    fontSize="9.5"
                    fontFamily="monospace"
                    fill="#7f9ab8"
                  >
                    {show4(yv)}
                  </text>
                ))}
                <text
                  x={zetaChart.padL}
                  y={zetaChart.H - 10}
                  fontSize="9.5"
                  fontFamily="monospace"
                  fill="#7f9ab8"
                >
                  a = 1
                </text>
                <text
                  x={zetaChart.W - zetaChart.padR}
                  y={zetaChart.H - 10}
                  textAnchor="end"
                  fontSize="9.5"
                  fontFamily="monospace"
                  fill="#7f9ab8"
                >
                  a = {cutoffM}
                </text>
              </svg>
              <div className="rz-legend">
                <span className="text-sky-300">■ {t("Contribuição individual 1/a²", "Individual term 1/a²")}</span>
                <span className="text-emerald-300">━ {t("Soma acumulada H_m^(2)", "Cumulative sum H_m^(2)")}</span>
                <span className="text-amber-300">┄ ζ(2) = π²/6</span>
              </div>
            </div>

            {/* Direct Cross-Check with Pêndulos e ζ */}
            <div className="mt-3 p-3 rounded-lg bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
              <div className="font-semibold text-cyan-200">
                {t("Comparação direta com Pêndulos e ζ (pendulumZeta.ts)", "Direct comparison with Pendulums & ζ (pendulumZeta.ts)")}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
                <div className="p-2 rounded bg-[#0c1626] border border-slate-800">
                  <div className="text-slate-400">
                    {t("Média de todos os pares (1/(m−1)) Σ Q_ab", "All-pairs average (1/(m−1)) Σ Q_ab")}
                  </div>
                  <div className="text-emerald-300 font-bold mt-0.5">
                    {cutoffM <= 12 ? `${formatFrac(zetaReport.pairAverageFrac)} = ` : ""}
                    {show6(zetaReport.pairAverage)}
                  </div>
                </div>
                <div className="p-2 rounded bg-[#0c1626] border border-slate-800">
                  <div className="text-slate-400">
                    {t("Momento ordem 2 · Pêndulos e ζ", "Order-2 moment · Pendulums & ζ")}
                  </div>
                  <div className="text-amber-300 font-bold mt-0.5">
                    {show6(zetaReport.pendulumMoment)} (Δ = {zetaReport.pendulumDiscrepancy.toExponential(1)})
                  </div>
                </div>
                <div className="p-2 rounded bg-[#0c1626] border border-slate-800">
                  <div className="text-slate-400">
                    {t("Soma linear exterior 1 + Σ(Q_1b − 1)", "Linear outer sum 1 + Σ(Q_1b − 1)")}
                  </div>
                  <div className="text-sky-300 font-bold mt-0.5">
                    {show6(zetaReport.linearOuter)}{" "}
                    {zetaReport.exactAgreementAllPairsAndLinear ? "✓" : "✗"}
                  </div>
                </div>
                <div className="p-2 rounded bg-[#0c1626] border border-slate-800">
                  <div className="text-slate-400">
                    {t("Cauda ζ(2) − H_m^(2) e cotas integrais", "Tail ζ(2) − H_m^(2) & integral bounds")}
                  </div>
                  <div className="text-slate-200 font-bold mt-0.5">
                    {show6(zetaReport.lowerBound)} &lt; {show6(zetaReport.tailError)} &lt;{" "}
                    {show6(zetaReport.upperBound)}
                  </div>
                </div>
              </div>
              <MathView
                math={`\\frac{1}{m-1}\\sum_{1\\le a<b\\le m} Q_{ab} = 1 + \\sum_{b=2}^{m}(Q_{1b}-1) = \\sum_{a=1}^{m}\\frac{1}{a^2} = \\sum_{a=1}^{m}\\left(\\frac{2\\omega_a}{\\pi}\\right)^2 \\xrightarrow{m\\to\\infty} \\zeta(2)`}
                className="text-slate-200 text-xs"
              />
            </div>
          </div>

          {/* Honest Limitation & Rank-Swap Counterexample Card */}
          <div className="rz-warning space-y-1.5" data-testid="rank-swap-counterexample">
            <div className="font-semibold text-rose-200">
              {t(
                "Contraexemplo de escopo: ordenar por raio quebra a segunda diferença!",
                "Scope counterexample: tracking sorted radius rank breaks the second difference!"
              )}
            </div>
            <p className="m-0 leading-relaxed">
              {t(
                `Em x = 16, 20, 24 (passo h = 4, corte fixo m = 4), o par fixo (2, 4) tem R² = ${formatFrac(rankCounterexample.r2Fixed[0])}, ${formatFrac(rankCounterexample.r2Fixed[1])}, ${formatFrac(rankCounterexample.r2Fixed[2])} e segunda diferença exata Q = ${formatFrac(rankCounterexample.qFixedFrac)}. Mas o menor círculo inteiro salta de (2, 4) para (3, 4) em x = 24 (R² = ${formatFrac(rankCounterexample.r2RankSwapped[2])}), produzindo segunda diferença negativa ${formatFrac(rankCounterexample.qRankSwapFrac)}!`,
                `At x = 16, 20, 24 (step h = 4, fixed cutoff m = 4), fixed pair (2, 4) has R² = ${formatFrac(rankCounterexample.r2Fixed[0])}, ${formatFrac(rankCounterexample.r2Fixed[1])}, ${formatFrac(rankCounterexample.r2Fixed[2])} with exact Q = ${formatFrac(rankCounterexample.qFixedFrac)}. Yet the smallest integer circle swaps from (2, 4) to (3, 4) at x = 24 (R² = ${formatFrac(rankCounterexample.r2RankSwapped[2])}), giving negative second difference ${formatFrac(rankCounterexample.qRankSwapFrac)}!`
              )}
            </p>
            <p className="m-0 text-[11px] text-rose-200/80">
              {t(
                "Esclarecimento científico: a recuperação de ζ(2) decorre da estrutura quadrática das camadas indexadas (a, b) e da série de Basileia (Σ a⁻²), sem implicar afirmações sobre zeros não triviais de ζ(s).",
                "Scientific note: recovering ζ(2) follows from the quadratic structure of fixed layer indices (a, b) and the Basel series (Σ a⁻²), and makes no claim about nontrivial zeros of ζ(s)."
              )}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
