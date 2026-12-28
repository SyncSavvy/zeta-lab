import React, { useMemo, useState } from "react";
import {
  computeTipTrajectory,
  evaluateTipAt,
  type TipEvalConfig,
  type TipSample,
} from "../../math/tipTrajectory";
import { maxTime, type Grid } from "../../math/continuousLayers";
import type { ContinuousMotionModel } from "../../state/ObservatoryContext";

interface TipTrajectoryPanelProps {
  x: number;
  continuousModel: ContinuousMotionModel;
  grid: Grid;
  resolution: number;
  movingChain: boolean;
  en: boolean;
  onJumpX: (nextX: number) => void;
}

const fmt = (v: number, en: boolean, digits = 3) => {
  const s = String(+v.toFixed(digits));
  return en ? s : s.replace(".", ",");
};

const KIND_COLOR: Record<TipSample["integerKind"], string> = {
  none: "#38bdf8",
  unit: "#94a3b8",
  prime: "#22c55e", // Green for primes
  composite: "#f8fafc", // White for composites
  square: "#fbbf24", // Gold for perfect squares
};

export const TipTrajectoryPanel: React.FC<TipTrajectoryPanelProps> = ({
  x,
  continuousModel,
  grid,
  resolution,
  movingChain,
  en,
  onJumpX,
}) => {
  const t = (pt: string, eng: string) => (en ? eng : pt);

  const [open, setOpen] = useState(true);
  const [halfSpan, setHalfSpan] = useState<number>(6);
  const [showTrail, setShowTrail] = useState(true);
  const [showIntMarkers, setShowIntMarkers] = useState(true);
  const [showCancellations, setShowCancellations] = useState(true);
  const [showExtrema, setShowExtrema] = useState(true);
  const [useSquaredDist, setUseSquaredDist] = useState(false);
  const [freezeLayers, setFreezeLayers] = useState(false);
  const [frozenCount, setFrozenCount] = useState<number>(3);
  const [compareBirth, setCompareBirth] = useState(false);
  const [birthAOverride, setBirthAOverride] = useState<number | null>(null);

  const naturalLayerCount = Math.max(1, Math.floor(Math.sqrt(Math.max(1, x))));
  const effectiveBirthA = useMemo(() => {
    if (birthAOverride !== null) return Math.max(2, Math.min(31, birthAOverride));
    return Math.max(2, Math.round(Math.sqrt(Math.max(4, x))));
  }, [birthAOverride, x]);

  const evalConfig: TipEvalConfig = useMemo(
    () => ({
      model: continuousModel,
      grid,
      resolution,
      movingChain,
      frozenLayerCount: freezeLayers ? Math.max(1, Math.min(25, frozenCount)) : null,
    }),
    [continuousModel, grid, resolution, movingChain, freezeLayers, frozenCount]
  );

  const xMin = Math.max(1, Math.floor(x - halfSpan));
  const xMax = Math.min(maxTime, Math.max(xMin + 2, Math.ceil(x + halfSpan)));

  const currentTip = useMemo(() => evaluateTipAt(x, evalConfig), [x, evalConfig]);

  const traj = useMemo(
    () =>
      open
        ? computeTipTrajectory(xMin, xMax, evalConfig, {
            compareBirthA: compareBirth ? effectiveBirthA : null,
          })
        : null,
    [open, xMin, xMax, evalConfig, compareBirth, effectiveBirthA]
  );

  // 1:1 Equal-aspect bounding box for the 2D tip trajectory plot
  const plot2D = useMemo(() => {
    const W = 380;
    const H = 260;
    const pad = 26;
    if (!traj) {
      return {
        W,
        H,
        toSvg: (re: number, im: number) => [W / 2 + re * 20, H / 2 - im * 20] as [number, number],
        rMax: 3,
      };
    }

    let minRe = 0;
    let maxRe = 0;
    let minIm = 0;
    let maxIm = 0;
    const expand = (s: TipSample) => {
      if (s.re < minRe) minRe = s.re;
      if (s.re > maxRe) maxRe = s.re;
      if (s.im < minIm) minIm = s.im;
      if (s.im > maxIm) maxIm = s.im;
    };
    expand(currentTip);
    for (const s of traj.allSamples) expand(s);
    if (traj.birthComparison) {
      for (const s of traj.birthComparison.beforeSamples) expand(s);
      for (const s of traj.birthComparison.afterSamples) expand(s);
    }

    const spanRe = Math.max(1.2, maxRe - minRe);
    const spanIm = Math.max(1.2, maxIm - minIm);
    const scale = Math.min((W - 2 * pad) / (spanRe * 1.15), (H - 2 * pad) / (spanIm * 1.15));
    const cx = 0.5 * (minRe + maxRe);
    const cy = 0.5 * (minIm + maxIm);
    const rMax = Math.max(1, Math.hypot(maxRe - cx, maxIm - cy));

    return {
      W,
      H,
      scale,
      rMax,
      toSvg: (re: number, im: number): [number, number] => [
        W / 2 + (re - cx) * scale,
        H / 2 - (im - cy) * scale,
      ],
    };
  }, [traj, currentTip]);

  // Distance chart metrics (|P(x)| or D(x) = |P(x)|²)
  const distChart = useMemo(() => {
    const W = 440;
    const H = 260;
    const padL = 42;
    const padR = 14;
    const padT = 18;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const yVal = (s: { dist: number; distSq: number }) => (useSquaredDist ? s.distSq : s.dist);
    let maxY = Math.max(1, yVal(currentTip));
    if (traj) {
      for (const s of traj.allSamples) maxY = Math.max(maxY, yVal(s));
      if (traj.birthComparison) {
        for (const s of traj.birthComparison.beforeSamples) maxY = Math.max(maxY, yVal(s));
        for (const s of traj.birthComparison.afterSamples) maxY = Math.max(maxY, yVal(s));
      }
    }
    maxY *= 1.1;

    const toX = (xv: number) =>
      padL + ((xv - xMin) / Math.max(1e-6, xMax - xMin)) * plotW;
    const toY = (yv: number) => padT + plotH - (yv / maxY) * plotH;
    const fromClientX = (svgX: number) =>
      Math.max(xMin, Math.min(xMax, xMin + ((svgX - padL) / plotW) * (xMax - xMin)));

    return { W, H, padL, padR, padT, padB, plotW, plotH, maxY, yVal, toX, toY, fromClientX };
  }, [traj, currentTip, useSquaredDist, xMin, xMax]);

  const activeModelLabel =
    continuousModel === "perpendicular"
      ? t("Referenciais perpendiculares", "Perpendicular frames")
      : continuousModel === "synced"
      ? t("Sincronizado com naturais", "Synced to integers")
      : t("Harmônico original", "Original harmonic");

  return (
    <section
      data-testid="tip-trajectory-panel"
      className="rounded-lg border border-slate-700/70 bg-[#080d16] overflow-hidden"
    >
      {/* Collapsible Header */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-3 py-2.5 bg-[#0e1624] hover:bg-[#111c2e] flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer transition"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono text-cyan-400">{open ? "▼" : "▶"}</span>
          <h4 className="text-xs font-semibold tracking-wide text-slate-100">
            {t("Trajetória da ponta", "Tip trajectory")}
          </h4>
          <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700/80 text-[10px] font-mono text-slate-300">
            {activeModelLabel}
          </span>
          {freezeLayers && (
            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-[10px] font-mono text-amber-300">
              {t(`Congelado: ${frozenCount} camadas`, `Frozen: ${frozenCount} layers`)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-300 tabular-nums">
          <span>
            P({fmt(x, en, 2)}) = ({fmt(currentTip.re, en, 3)}, {fmt(currentTip.im, en, 3)})
          </span>
          <span className="text-cyan-300">
            |P| = {fmt(currentTip.dist, en, 4)}
          </span>
          <span className="text-teal-300">
            D = {fmt(currentTip.distSq, en, 4)}
          </span>
        </div>
      </button>

      {open && traj && (
        <div className="p-3 space-y-3 border-t border-slate-800/90">
          {/* Controls bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            {/* Independent toggles */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-slate-300 font-sans">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  className="accent-cyan-400"
                  checked={showTrail}
                  onChange={(e) => setShowTrail(e.target.checked)}
                />
                <span>{t("Rastro contínuo", "Continuous trail")}</span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  className="accent-emerald-400"
                  checked={showIntMarkers}
                  onChange={(e) => setShowIntMarkers(e.target.checked)}
                />
                <span>{t("Primos / Compostos / Quadrados", "Primes / Composites / Squares")}</span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  className="accent-red-400"
                  checked={showCancellations}
                  onChange={(e) => setShowCancellations(e.target.checked)}
                />
                <span>{t("Cancelamentos", "Cancellations")}</span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  className="accent-amber-400"
                  checked={showExtrema}
                  onChange={(e) => setShowExtrema(e.target.checked)}
                />
                <span>{t("Mínimos e máximos", "Minima & maxima")}</span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  className="accent-teal-400"
                  checked={useSquaredDist}
                  onChange={(e) => setUseSquaredDist(e.target.checked)}
                />
                <span className="font-mono">D(x) = |P(x)|²</span>
              </label>
            </div>

            {/* Window span presets */}
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-slate-400 mr-0.5">{t("Janela:", "Window:")}</span>
              {[3, 6, 12, 24].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setHalfSpan(sp)}
                  className={`px-1.5 py-0.5 rounded border text-[10.5px] cursor-pointer transition ${
                    halfSpan === sp
                      ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-200 font-semibold"
                      : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  ±{sp}
                </button>
              ))}
            </div>
          </div>

          {/* Freeze Layers & Before/After Birth Comparison controls */}
          <div className="flex flex-wrap items-center gap-3 px-2.5 py-2 rounded-md bg-[#0b1220] border border-slate-800/80 text-[11px]">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  className="accent-amber-400"
                  checked={freezeLayers}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setFreezeLayers(checked);
                    if (checked) setFrozenCount(naturalLayerCount);
                  }}
                />
                <span>{t("Congelar camadas (ciclo completo)", "Freeze layer count (full cycle)")}</span>
              </label>
              {freezeLayers && (
                <div className="inline-flex items-center gap-1 font-mono">
                  <button
                    type="button"
                    onClick={() => setFrozenCount((c) => Math.max(1, c - 1))}
                    className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200 cursor-pointer"
                  >
                    −
                  </button>
                  <span className="px-1.5 text-amber-300 font-semibold">m = {frozenCount}</span>
                  <button
                    type="button"
                    onClick={() => setFrozenCount((c) => Math.min(25, c + 1))}
                    className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              )}
            </div>

            <div className="h-3.5 w-px bg-slate-800 hidden sm:block" />

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  className="accent-violet-400"
                  checked={compareBirth}
                  onChange={(e) => setCompareBirth(e.target.checked)}
                />
                <span>{t("Comparar antes/depois do nascimento", "Compare before/after birth")}</span>
              </label>
              {compareBirth && (
                <select
                  aria-label={t("Nascimento a² para comparar", "Birth square a² to compare")}
                  value={effectiveBirthA}
                  onChange={(e) => setBirthAOverride(Number(e.target.value))}
                  style={{ backgroundColor: "#090f1a", color: "#f1f5f9" }}
                  className="rounded border border-slate-700 px-2 py-0.5 font-mono text-[11px] text-violet-200 cursor-pointer"
                >
                  {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((aVal) => (
                    <option
                      key={aVal}
                      value={aVal}
                      style={{ backgroundColor: "#0b1220", color: "#f1f5f9" }}
                    >
                      a={aVal} (x={aVal * aVal}: {aVal - 1} vs {aVal} {t("camadas", "layers")})
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Synchronized 2D Tip Plane + Distance Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* LEFT: 1:1 2D Tip Trajectory */}
            <div className="rounded-lg border border-slate-800 bg-[#0b1220] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
                <span>{t("Plano 2D da ponta P(x) · 1:1", "2D Tip Plane P(x) · 1:1")}</span>
                <span className="text-[10px] text-slate-400">
                  x ∈ [{fmt(xMin, en, 1)}, {fmt(xMax, en, 1)}] · {traj.segments.length}{" "}
                  {t(
                    traj.segments.length === 1 ? "trecho contínuo" : "trechos contínuos",
                    traj.segments.length === 1 ? "continuous span" : "continuous spans"
                  )}
                </span>
              </div>

              <svg
                viewBox={`0 0 ${plot2D.W} ${plot2D.H}`}
                className="w-full h-[230px] block rounded bg-[#070b13] border border-slate-800/80"
                role="img"
                aria-label={t("Trajetória 2D da extremidade P(x)", "2D trajectory of tip P(x)")}
              >
                {/* Origin axes */}
                {(() => {
                  const [ox, oy] = plot2D.toSvg(0, 0);
                  return (
                    <g>
                      <line x1={0} y1={oy} x2={plot2D.W} y2={oy} stroke="rgba(148,163,184,0.22)" />
                      <line x1={ox} y1={0} x2={ox} y2={plot2D.H} stroke="rgba(148,163,184,0.22)" />
                      <circle cx={ox} cy={oy} r={3} fill="#94a3b8" />
                    </g>
                  );
                })()}

                {/* Before / After birth comparison overlays */}
                {traj.birthComparison && (
                  <g>
                    <polyline
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth={1.5}
                      strokeDasharray="4 3"
                      opacity={0.78}
                      points={traj.birthComparison.beforeSamples
                        .map((s) => plot2D.toSvg(s.re, s.im).join(","))
                        .join(" ")}
                    />
                    <polyline
                      fill="none"
                      stroke="#a855f7"
                      strokeWidth={1.6}
                      opacity={0.85}
                      points={traj.birthComparison.afterSamples
                        .map((s) => plot2D.toSvg(s.re, s.im).join(","))
                        .join(" ")}
                    />
                  </g>
                )}

                {/* Disjoint continuous segments (NEVER connects across birth jumps!) */}
                {showTrail &&
                  traj.segments.map((seg, idx) => (
                    <polyline
                      key={idx}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth={1.75}
                      opacity={0.88}
                      points={seg.map((s) => plot2D.toSvg(s.re, s.im).join(",")).join(" ")}
                    />
                  ))}

                {/* Extrema markers */}
                {showExtrema &&
                  traj.localMinima.map((ex, i) => {
                    const [sx, sy] = plot2D.toSvg(ex.re, ex.im);
                    return (
                      <circle
                        key={`min-${i}`}
                        cx={sx}
                        cy={sy}
                        r={3.6}
                        fill="none"
                        stroke="#2dd4bf"
                        strokeWidth={1.5}
                      />
                    );
                  })}
                {showExtrema &&
                  traj.localMaxima.map((ex, i) => {
                    const [sx, sy] = plot2D.toSvg(ex.re, ex.im);
                    return (
                      <circle
                        key={`max-${i}`}
                        cx={sx}
                        cy={sy}
                        r={3.6}
                        fill="none"
                        stroke="#fb923c"
                        strokeWidth={1.5}
                      />
                    );
                  })}

                {/* Integer markers: prime = green, composite = white, square = gold */}
                {showIntMarkers &&
                  traj.integers.map((pt) => {
                    const [sx, sy] = plot2D.toSvg(pt.re, pt.im);
                    const col = KIND_COLOR[pt.integerKind];
                    const isCurrentInt = Math.abs(pt.x - x) < 1e-4;
                    return (
                      <g
                        key={pt.x}
                        onClick={() => onJumpX(pt.x)}
                        style={{ cursor: "pointer" }}
                      >
                        <title>
                          {`x=${pt.x} (${pt.integerKind}) · |P|=${fmt(pt.dist, en, 4)}`}
                        </title>
                        <circle
                          cx={sx}
                          cy={sy}
                          r={pt.integerKind === "square" ? 4.8 : isCurrentInt ? 4.4 : 3.4}
                          fill={col}
                          stroke="#070b13"
                          strokeWidth={1}
                        />
                        {(traj.integers.length <= 16 || pt.integerKind === "square" || isCurrentInt) && (
                          <text
                            x={sx + 5}
                            y={sy - 4}
                            fontSize={9}
                            fontFamily="monospace"
                            fill={col}
                          >
                            {pt.x}
                          </text>
                        )}
                      </g>
                    );
                  })}

                {/* Exact consecutive-layer cancellations in RED */}
                {showCancellations &&
                  traj.cancellations.map((cPt, i) => {
                    const [sx, sy] = plot2D.toSvg(cPt.re, cPt.im);
                    return (
                      <g
                        key={`cancel-${i}`}
                        onClick={() => onJumpX(cPt.x)}
                        style={{ cursor: "pointer" }}
                      >
                        <title>
                          {t(
                            `Cancelamento exato em x=${fmt(cPt.x, en, 3)} (${cPt.cancellationPairs.map(([a, b]) => `${a}+${b}`).join(", ")})`,
                            `Exact cancellation at x=${fmt(cPt.x, en, 3)} (${cPt.cancellationPairs.map(([a, b]) => `${a}+${b}`).join(", ")})`
                          )}
                        </title>
                        <circle
                          cx={sx}
                          cy={sy}
                          r={5.5}
                          fill="rgba(239,68,68,0.22)"
                          stroke="#ef4444"
                          strokeWidth={1.6}
                        />
                      </g>
                    );
                  })}

                {/* Live current tip P(x) */}
                {(() => {
                  const [tx, ty] = plot2D.toSvg(currentTip.re, currentTip.im);
                  return (
                    <g>
                      <line x1={tx - 8} y1={ty} x2={tx + 8} y2={ty} stroke="#38bdf8" strokeWidth={1.2} />
                      <line x1={tx} y1={ty - 8} x2={tx} y2={ty + 8} stroke="#38bdf8" strokeWidth={1.2} />
                      <circle cx={tx} cy={ty} r={4.5} fill="#38bdf8" stroke="#ffffff" strokeWidth={1.4} />
                    </g>
                  );
                })()}
              </svg>

              {/* Color legend */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-mono text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#22c55e]" />
                  {t("Primos", "Primes")}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#f8fafc]" />
                  {t("Compostos", "Composites")}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#fbbf24]" />
                  {t("Quadrados", "Squares")}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full border border-[#ef4444] bg-[#ef4444]/25" />
                  {t("Cancelamento", "Cancellation")}
                </span>
                {traj.birthComparison && (
                  <>
                    <span className="text-amber-300">
                      --- {traj.birthComparison.birthA - 1} {t("cam.", "lay.")}
                    </span>
                    <span className="text-violet-300">
                      ━━ {traj.birthComparison.birthA} {t("cam.", "lay.")}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* RIGHT: Synchronized |P(x)| or D(x) = |P(x)|² chart */}
            <div className="rounded-lg border border-slate-800 bg-[#0b1220] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
                <span>
                  {useSquaredDist
                    ? t("Distância quadrática D(x) = |P(x)|²", "Squared distance D(x) = |P(x)|²")
                    : t("Distância à origem |P(x)|", "Distance to origin |P(x)|")}
                </span>
                <span className="text-[10px] text-slate-400">
                  {t("Clique no gráfico para mover x", "Click chart to seek x")}
                </span>
              </div>

              <svg
                viewBox={`0 0 ${distChart.W} ${distChart.H}`}
                className="w-full h-[230px] block rounded bg-[#070b13] border border-slate-800/80 cursor-crosshair"
                role="img"
                aria-label={useSquaredDist ? "D(x) = |P(x)|^2" : "|P(x)|"}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const svgX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * distChart.W;
                  const clickedX = distChart.fromClientX(svgX);
                  onJumpX(Number(clickedX.toFixed(3)));
                }}
              >
                {/* Horizontal reference grid lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const val = frac * distChart.maxY;
                  const yPos = distChart.toY(val);
                  return (
                    <g key={frac}>
                      <line
                        x1={distChart.padL}
                        y1={yPos}
                        x2={distChart.W - distChart.padR}
                        y2={yPos}
                        stroke="rgba(148,163,184,0.12)"
                      />
                      <text
                        x={distChart.padL - 5}
                        y={yPos + 3}
                        textAnchor="end"
                        fontSize={9}
                        fontFamily="monospace"
                        fill="#64748b"
                      >
                        {fmt(val, en, 1)}
                      </text>
                    </g>
                  );
                })}

                {/* Birth jump vertical markers (a²) */}
                {!freezeLayers &&
                  traj.birthMarks.map((bm) => {
                    const bx = distChart.toX(bm.x);
                    return (
                      <g key={bm.a}>
                        <line
                          x1={bx}
                          y1={distChart.padT}
                          x2={bx}
                          y2={distChart.H - distChart.padB}
                          stroke="rgba(251,191,36,0.45)"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={bx + 2}
                          y={distChart.padT + 9}
                          fontSize={8.5}
                          fontFamily="monospace"
                          fill="#fbbf24"
                        >
                          a={bm.a}
                        </text>
                      </g>
                    );
                  })}

                {/* Before / After birth comparison curves */}
                {traj.birthComparison && (
                  <g>
                    <polyline
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth={1.4}
                      strokeDasharray="4 3"
                      opacity={0.78}
                      points={traj.birthComparison.beforeSamples
                        .filter((s) => s.x >= xMin && s.x <= xMax)
                        .map((s) => `${distChart.toX(s.x)},${distChart.toY(distChart.yVal(s))}`)
                        .join(" ")}
                    />
                    <polyline
                      fill="none"
                      stroke="#a855f7"
                      strokeWidth={1.5}
                      opacity={0.85}
                      points={traj.birthComparison.afterSamples
                        .filter((s) => s.x >= xMin && s.x <= xMax)
                        .map((s) => `${distChart.toX(s.x)},${distChart.toY(distChart.yVal(s))}`)
                        .join(" ")}
                    />
                  </g>
                )}

                {/* Disjoint |P(x)| / D(x) curves (never bridges birth jumps!) */}
                {traj.segments.map((seg, idx) => (
                  <polyline
                    key={idx}
                    fill="none"
                    stroke={useSquaredDist ? "#2dd4bf" : "#38bdf8"}
                    strokeWidth={1.85}
                    points={seg
                      .map((s) => `${distChart.toX(s.x)},${distChart.toY(distChart.yVal(s))}`)
                      .join(" ")}
                  />
                ))}

                {/* Integer points along distance curve */}
                {showIntMarkers &&
                  traj.integers.map((pt) => (
                    <circle
                      key={`dc-${pt.x}`}
                      cx={distChart.toX(pt.x)}
                      cy={distChart.toY(distChart.yVal(pt))}
                      r={pt.integerKind === "square" ? 3.8 : 2.8}
                      fill={KIND_COLOR[pt.integerKind]}
                      stroke="#070b13"
                      strokeWidth={0.9}
                    />
                  ))}

                {/* Red cancellation points */}
                {showCancellations &&
                  traj.cancellations.map((cPt, i) => (
                    <circle
                      key={`dc-c-${i}`}
                      cx={distChart.toX(cPt.x)}
                      cy={distChart.toY(distChart.yVal(cPt))}
                      r={4.5}
                      fill="rgba(239,68,68,0.25)"
                      stroke="#ef4444"
                      strokeWidth={1.4}
                    />
                  ))}

                {/* Numerical Minima & Maxima markers (including sub-integer extrema!) */}
                {showExtrema &&
                  traj.localMinima.map((ex, i) => {
                    const exX = distChart.toX(ex.x);
                    const exY = distChart.toY(distChart.yVal(ex));
                    return (
                      <polygon
                        key={`dmin-${i}`}
                        points={`${exX},${exY + 5} ${exX - 3.5},${exY - 2} ${exX + 3.5},${exY - 2}`}
                        fill="#2dd4bf"
                      />
                    );
                  })}
                {showExtrema &&
                  traj.localMaxima.map((ex, i) => {
                    const exX = distChart.toX(ex.x);
                    const exY = distChart.toY(distChart.yVal(ex));
                    return (
                      <polygon
                        key={`dmax-${i}`}
                        points={`${exX},${exY - 5} ${exX - 3.5},${exY + 2} ${exX + 3.5},${exY + 2}`}
                        fill="#fb923c"
                      />
                    );
                  })}

                {/* Current x vertical cursor */}
                <line
                  x1={distChart.toX(x)}
                  y1={distChart.padT}
                  x2={distChart.toX(x)}
                  y2={distChart.H - distChart.padB}
                  stroke="#38bdf8"
                  strokeWidth={1.3}
                  strokeDasharray="2 2"
                />
                <circle
                  cx={distChart.toX(x)}
                  cy={distChart.toY(distChart.yVal(currentTip))}
                  r={4.2}
                  fill="#38bdf8"
                  stroke="#ffffff"
                  strokeWidth={1.3}
                />

                {/* X-axis tick labels */}
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const xv = xMin + frac * (xMax - xMin);
                  return (
                    <text
                      key={frac}
                      x={distChart.toX(xv)}
                      y={distChart.H - 8}
                      textAnchor="middle"
                      fontSize={9}
                      fontFamily="monospace"
                      fill="#94a3b8"
                    >
                      {fmt(xv, en, 1)}
                    </text>
                  );
                })}
              </svg>

              {/* Extrema & Cancellation quick jump chips */}
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                {traj.globalMin && (
                  <button
                    type="button"
                    onClick={() => onJumpX(Number(traj.globalMin!.x.toFixed(4)))}
                    className="px-1.5 py-0.5 rounded bg-teal-500/15 border border-teal-500/40 text-teal-200 hover:bg-teal-500/25 cursor-pointer"
                  >
                    ▼ min x={fmt(traj.globalMin.x, en, 3)}
                    {!traj.globalMin.isInteger ? " (frac)" : ""} ·{" "}
                    {useSquaredDist
                      ? `D=${fmt(traj.globalMin.distSq, en, 3)}`
                      : `|P|=${fmt(traj.globalMin.dist, en, 3)}`}
                  </button>
                )}
                {traj.globalMax && (
                  <button
                    type="button"
                    onClick={() => onJumpX(Number(traj.globalMax!.x.toFixed(4)))}
                    className="px-1.5 py-0.5 rounded bg-orange-500/15 border border-orange-500/40 text-orange-200 hover:bg-orange-500/25 cursor-pointer"
                  >
                    ▲ max x={fmt(traj.globalMax.x, en, 3)}
                    {!traj.globalMax.isInteger ? " (frac)" : ""} ·{" "}
                    {useSquaredDist
                      ? `D=${fmt(traj.globalMax.distSq, en, 3)}`
                      : `|P|=${fmt(traj.globalMax.dist, en, 3)}`}
                  </button>
                )}
                {traj.localMinima
                  .filter((m) => !m.isInteger)
                  .slice(0, 2)
                  .map((ex, i) => (
                    <button
                      key={`fmin-${i}`}
                      type="button"
                      onClick={() => onJumpX(Number(ex.x.toFixed(4)))}
                      className="px-1.5 py-0.5 rounded bg-slate-900 border border-teal-500/30 text-teal-300 hover:border-teal-400 cursor-pointer"
                    >
                      ▼ x={fmt(ex.x, en, 3)}
                    </button>
                  ))}
                {traj.cancellations.slice(0, 2).map((cPt, i) => (
                  <button
                    key={`cchip-${i}`}
                    type="button"
                    onClick={() => onJumpX(Number(cPt.x.toFixed(4)))}
                    className="px-1.5 py-0.5 rounded bg-red-500/15 border border-red-500/40 text-red-200 hover:bg-red-500/25 cursor-pointer"
                  >
                    ✕ {t("Canc.", "Cancel")} x={fmt(cPt.x, en, 2)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
