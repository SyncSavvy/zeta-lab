import React, { useMemo, useState } from "react";
import {
  computeEnergyCurve,
  type WeightedPendulumState,
} from "../../math/normalizedRadiusZeta";
import { maxTime } from "../../math/continuousLayers";
import { MathView } from "../../components/MathView";

interface NormalizedRadiusEnergyPanelProps {
  pendulum: WeightedPendulumState;
  en: boolean;
  onJumpX: (nextX: number) => void;
  onOpenZetaGraph: () => void;
}

const fmt = (v: number, en: boolean, digits = 6) => {
  if (!Number.isFinite(v)) return "∞ / NaN";
  const clean = Math.abs(v) < 1e-13 ? 0 : v;
  const s = clean.toFixed(digits);
  return en ? s : s.replace(".", ",");
};

const fmtCompact = (v: number, en: boolean, digits = 4) => {
  if (!Number.isFinite(v)) return "∞ / NaN";
  const clean = Math.abs(v) < 1e-12 ? 0 : v;
  const s = String(+clean.toFixed(digits));
  return en ? s : s.replace(".", ",");
};

const fmtPercent = (v: number, en: boolean) => {
  if (!Number.isFinite(v)) return "—";
  const pct = v * 100;
  const s = pct < 0.001 && pct > 0 ? pct.toExponential(2) : pct.toFixed(3);
  return `${en ? s : s.replace(".", ",")}%`;
};

type EnergyRangeMode = "local" | "from1" | "wide";

export const NormalizedRadiusEnergyPanel: React.FC<NormalizedRadiusEnergyPanelProps> = ({
  pendulum,
  en,
  onJumpX,
  onOpenZetaGraph,
}) => {
  const t = (pt: string, eng: string) => (en ? eng : pt);
  const [rangeMode, setRangeMode] = useState<EnergyRangeMode>("from1");

  const { x, sigma, energy } = pendulum;

  const { xMin, xMax } = useMemo(() => {
    if (rangeMode === "from1") {
      return {
        xMin: 1,
        xMax: Math.min(maxTime, Math.max(30, Math.ceil(x * 1.25))),
      };
    }
    if (rangeMode === "wide") {
      return {
        xMin: 1,
        xMax: Math.min(maxTime, Math.max(120, Math.ceil(x * 1.5))),
      };
    }
    const span = Math.max(12, Math.round(Math.sqrt(x) * 4));
    const lo = Math.max(1, Math.floor(x - span));
    const hi = Math.min(maxTime, Math.max(lo + 10, Math.ceil(x + span)));
    return { xMin: lo, xMax: hi };
  }, [rangeMode, x]);

  // Recomputes coherently whenever σ or range changes (zero stale history from previous σ!)
  const curve = useMemo(
    () => computeEnergyCurve(xMin, xMax, sigma),
    [xMin, xMax, sigma]
  );

  const chart = useMemo(() => {
    const W = 680;
    const H = 220;
    const padL = 56;
    const padR = 18;
    const padT = 18;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const rawMin = Math.min(curve.minE, curve.zetaRef, energy.valid ? energy.energyE : curve.zetaRef);
    const rawMax = Math.max(curve.maxE, curve.zetaRef, energy.valid ? energy.energyE : curve.zetaRef);
    const spanY = Math.max(0.08, rawMax - rawMin);
    const yLo = Math.max(0, rawMin - spanY * 0.12);
    const yHi = rawMax + spanY * 0.14;

    const toX = (xv: number) =>
      padL + ((xv - xMin) / Math.max(1e-6, xMax - xMin)) * plotW;
    const toY = (yv: number) =>
      padT + plotH - ((yv - yLo) / Math.max(1e-9, yHi - yLo)) * plotH;
    const fromSvgX = (svgX: number) =>
      Math.max(xMin, Math.min(xMax, xMin + ((svgX - padL) / plotW) * (xMax - xMin)));

    return { W, H, padL, padR, padT, padB, plotW, plotH, yLo, yHi, toX, toY, fromSvgX };
  }, [curve, energy, xMin, xMax]);

  const sigmaLabel = fmtCompact(sigma, en, 4);

  return (
    <section
      data-testid="normalized-radius-energy-panel"
      className="rounded-lg border border-cyan-500/35 bg-[#080d16] p-3 space-y-3"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="text-xs font-semibold tracking-wide text-cyan-100">
            {t(
              `Energia dos raios normalizados E_σ(x) → ζ(${sigmaLabel})`,
              `Normalized-radius energy E_σ(x) → ζ(${sigmaLabel})`
            )}
          </h4>
          <MathView
            math={`E_\\sigma(x)=\\sum_{a=1}^{\\lfloor\\sqrt{x}\\rfloor} q_a(x)^\\sigma,\\; q_a=\\operatorname{hypot}\\!\\left(\\tfrac{1}{a},\\tfrac{a}{x}\\right)`}
            className="text-[11px] text-cyan-300"
          />
        </div>
        <button
          type="button"
          onClick={onOpenZetaGraph}
          disabled={!energy.valid}
          data-testid="open-zeta-graph-btn"
          className="px-2.5 py-1 rounded-md bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-100 font-mono text-[11px] font-semibold cursor-pointer transition disabled:opacity-40"
        >
          ζ {t("Ver no gráfico de ζ", "View on ζ graph")} →
        </button>
      </div>

      {/* Overflow / Precision warnings */}
      {energy.warnings.length > 0 && (
        <div
          role="alert"
          className="rounded-md bg-amber-500/12 border border-amber-400/45 px-2.5 py-1.5 text-[11px] text-amber-200 font-mono space-y-0.5"
        >
          {energy.warnings.map((w, i) => (
            <div key={i}>⚠ {w}</div>
          ))}
        </div>
      )}

      {/* Telemetry Cards: E_σ vs ζ(σ), Error, Excess vs Tail, and SEPARATED Tip Squared Distance */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 font-mono text-[11px] tabular-nums">
        <div className="rounded-md bg-[#0c1422] border border-cyan-500/30 p-2.5 space-y-0.5">
          <div className="text-[10px] text-slate-400">
            E_{sigmaLabel}(x = {fmtCompact(x, en, 3)}) · {energy.layerCount} {t("camadas", "layers")}
          </div>
          <div className="text-sm font-semibold text-cyan-300" data-testid="energy-e-value">
            {fmt(energy.energyE, en, 8)}
          </div>
          <div className="text-[10px] text-slate-400">
            Σ L² = Σ q_a^{sigmaLabel} ({t("independe dos ângulos", "angle-independent")})
          </div>
        </div>

        <div className="rounded-md bg-[#0c1422] border border-teal-500/30 p-2.5 space-y-0.5">
          <div className="text-[10px] text-slate-400">
            ζ({sigmaLabel}) ({t("avaliador existente", "existing evaluator")})
          </div>
          <div className="text-sm font-semibold text-teal-300" data-testid="zeta-ref-value">
            {fmt(energy.zetaRef, en, 8)}
          </div>
          <div className="text-[10px] text-slate-400">
            {Math.abs(sigma - 2) < 1e-9
              ? "π²/6 ≈ 1,64493407"
              : Math.abs(sigma - 4) < 1e-9
              ? "π⁴/90 ≈ 1,08232323"
              : t("Eixo real s = σ + 0i (σ > 1)", "Real axis s = σ + 0i (σ > 1)")}
          </div>
        </div>

        <div className="rounded-md bg-[#0c1422] border border-slate-700/80 p-2.5 space-y-0.5">
          <div className="text-[10px] text-slate-400">
            {t("Erro |E_σ − ζ(σ)| e relativo", "Abs |E_σ − ζ(σ)| & rel. error")}
          </div>
          <div className="text-sm font-semibold text-amber-300">
            {fmt(energy.absError, en, 6)}{" "}
            <span className="text-[11px] text-amber-200/80">({fmtPercent(energy.relError, en)})</span>
          </div>
          <div className="text-[10px] text-slate-400">
            {t("Excesso", "Excess")}: +{fmtCompact(energy.geometricExcess, en, 5)} ·{" "}
            {t("Cauda", "Tail")}: −{fmtCompact(energy.missingTail, en, 5)}
          </div>
        </div>

        <div className="rounded-md bg-[#0c1422] border border-violet-500/35 p-2.5 space-y-0.5">
          <div className="text-[10px] text-violet-300">
            {t("Distância² da ponta |P_σ(x)|² (separada)", "Tip squared dist |P_σ(x)|² (separate)")}
          </div>
          <div className="text-sm font-semibold text-violet-200" data-testid="tip-dist-sq-value">
            {fmt(pendulum.tipDistanceSq, en, 6)}
          </div>
          <div className="text-[10px] text-slate-400">
            {t("Interferência", "Interference")}:{" "}
            {pendulum.interferenceTerm >= 0 ? "+" : "−"}
            {fmtCompact(Math.abs(pendulum.interferenceTerm), en, 4)} (≠ E_σ)
          </div>
        </div>
      </div>

      {/* E_σ(x) Chart with Horizontal ζ(σ) Reference & Square Birth Jumps */}
      <div className="rounded-lg border border-slate-800 bg-[#0b1220] p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
          <span className="text-slate-200">
            {t(
              `Curva E_${sigmaLabel}(x) com referência ζ(${sigmaLabel}) e saltos em k²`,
              `Curve E_${sigmaLabel}(x) with ζ(${sigmaLabel}) reference & k² jumps`
            )}
          </span>
          <div className="flex items-center gap-1">
            {(
              [
                ["from1", t("1 → atual", "1 → current")],
                ["local", t("Janela local", "Local window")],
                ["wide", t("Ampliada", "Wide")],
              ] as [EnergyRangeMode, string][]
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => setRangeMode(id)}
                className={`px-2 py-0.5 rounded border text-[10px] cursor-pointer transition ${
                  rangeMode === id
                    ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-200 font-semibold"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <svg
          viewBox={`0 0 ${chart.W} ${chart.H}`}
          className="w-full h-[210px] block rounded bg-[#070b13] border border-slate-800/80 cursor-crosshair"
          role="img"
          aria-label={`E_${sigmaLabel}(x) vs ζ(${sigmaLabel})`}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const svgX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * chart.W;
            onJumpX(Number(chart.fromSvgX(svgX).toFixed(3)));
          }}
        >
          {/* Horizontal grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const val = chart.yLo + frac * (chart.yHi - chart.yLo);
            const py = chart.toY(val);
            return (
              <g key={frac}>
                <line
                  x1={chart.padL}
                  y1={py}
                  x2={chart.W - chart.padR}
                  y2={py}
                  stroke="rgba(148,163,184,0.12)"
                />
                <text
                  x={chart.padL - 6}
                  y={py + 3}
                  textAnchor="end"
                  fontSize={9}
                  fontFamily="monospace"
                  fill="#64748b"
                >
                  {fmtCompact(val, en, 3)}
                </text>
              </g>
            );
          })}

          {/* Horizontal reference line ζ(σ) */}
          {Number.isFinite(curve.zetaRef) && (
            <g>
              <line
                x1={chart.padL}
                y1={chart.toY(curve.zetaRef)}
                x2={chart.W - chart.padR}
                y2={chart.toY(curve.zetaRef)}
                stroke="#2dd4bf"
                strokeWidth={1.5}
                strokeDasharray="6 4"
              />
              <text
                x={chart.W - chart.padR - 4}
                y={chart.toY(curve.zetaRef) - 5}
                textAnchor="end"
                fontSize={9.5}
                fontFamily="monospace"
                fill="#2dd4bf"
              >
                ζ({sigmaLabel}) = {fmt(curve.zetaRef, en, 5)}
              </text>
            </g>
          )}

          {/* Square-birth jump verticals (k²) with jump markers */}
          {curve.jumps.map((jp) => {
            const jx = chart.toX(jp.x);
            const y0 = chart.toY(jp.beforeE);
            const y1 = chart.toY(jp.afterE);
            return (
              <g key={jp.k}>
                <line
                  x1={jx}
                  y1={chart.padT}
                  x2={jx}
                  y2={chart.H - chart.padB}
                  stroke="rgba(251,191,36,0.28)"
                  strokeDasharray="2 3"
                />
                <line
                  x1={jx}
                  y1={y0}
                  x2={jx}
                  y2={y1}
                  stroke="#fbbf24"
                  strokeWidth={1.5}
                />
                <circle cx={jx} cy={y1} r={2.8} fill="#fbbf24" />
                {curve.jumps.length <= 16 && (
                  <text
                    x={jx + 2}
                    y={chart.padT + 9}
                    fontSize={8.5}
                    fontFamily="monospace"
                    fill="#fbbf24"
                  >
                    {jp.x}
                  </text>
                )}
              </g>
            );
          })}

          {/* Disjoint smooth decreasing segments of E_σ(x) between square births */}
          {curve.segments.map((seg, idx) => (
            <polyline
              key={idx}
              fill="none"
              stroke="#38bdf8"
              strokeWidth={1.9}
              points={seg.map((pt) => `${chart.toX(pt.x)},${chart.toY(pt.energyE)}`).join(" ")}
            />
          ))}

          {/* Current x vertical cursor & live point */}
          {x >= xMin && x <= xMax && energy.valid && (
            <g>
              <line
                x1={chart.toX(x)}
                y1={chart.padT}
                x2={chart.toX(x)}
                y2={chart.H - chart.padB}
                stroke="#38bdf8"
                strokeWidth={1.2}
                strokeDasharray="2 2"
              />
              <circle
                cx={chart.toX(x)}
                cy={chart.toY(energy.energyE)}
                r={4.5}
                fill="#38bdf8"
                stroke="#ffffff"
                strokeWidth={1.4}
              />
            </g>
          )}

          {/* X-axis ticks */}
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const xv = xMin + frac * (xMax - xMin);
            return (
              <text
                key={frac}
                x={chart.toX(xv)}
                y={chart.H - 8}
                textAnchor="middle"
                fontSize={9}
                fontFamily="monospace"
                fill="#94a3b8"
              >
                {fmtCompact(xv, en, 1)}
              </text>
            );
          })}
        </svg>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-400">
          <span>
            {t(
              "Em cada quadrado perfeito x = k² (k ≥ 2), E_σ salta +(√2/k)^σ e decresce entre nascimentos. O excesso geométrico e a cauda ausente podem se compensar (a curva pode cruzar ζ(σ)).",
              "At each perfect square x = k² (k ≥ 2), E_σ jumps by +(√2/k)^σ and decreases between births. Geometric excess and missing tail may cancel (the curve can cross ζ(σ))."
            )}
          </span>
          {curve.crossesZeta && (
            <span className="px-1.5 py-0.5 rounded bg-teal-500/15 border border-teal-500/35 font-mono text-[10px] text-teal-200">
              {t("Cruza ζ(σ) nesta janela", "Crosses ζ(σ) in this window")}
            </span>
          )}
        </div>
      </div>
    </section>
  );
};
