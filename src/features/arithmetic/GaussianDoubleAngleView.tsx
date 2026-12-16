import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  getCanonicalDivisorPairs,
  type CanonicalDivisorPair,
} from "../../math/arithmeticGeometry";
import {
  formatFractionBigInt,
  formatFractionLatex,
} from "../../math/arithmeticTransformations";
import { MathView } from "../../components/MathView";
import type { TrianglePoint2D } from "./DivisorGeometry2D";

interface GaussianDoubleAngleViewProps {
  n: number;
  selectedPairIndex: number;
  onSelectPairIndex: (idx: number) => void;
  onTrianglePointChange: (pt: TrianglePoint2D) => void;
}

type GaussianSubMode = "homotopy" | "dual";

export const GaussianDoubleAngleView: React.FC<GaussianDoubleAngleViewProps> = ({
  n,
  selectedPairIndex,
  onSelectPairIndex,
  onTrianglePointChange,
}) => {
  const pairs = useMemo(() => getCanonicalDivisorPairs(n), [n]);
  const activePair: CanonicalDivisorPair | undefined =
    pairs[selectedPairIndex] ?? pairs[0];

  const [subMode, setSubMode] = useState<GaussianSubMode>("homotopy");
  // Continuous mathematical homotopy τ ∈ [0, 2]:
  //   τ = 0: z = a + bi  (hyperbola xy = n)
  //   τ = 1: z² = (a² - b²) + 2ni  (horizontal line Im(z²) = 2n)
  //   τ = 2: w = z² / |z|² = e^{2iθ}  (rational unit circle S¹)
  const [tau, setTau] = useState(2);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [hoveredPair, setHoveredPair] = useState<CanonicalDivisorPair | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const startTime = performance.now();
    const duration = 3600;
    const tick = (now: number) => {
      const p = Math.min(1, (now - startTime) / duration);
      // Pause briefly around τ = 1 so the user appreciates the horizontal line Im(z²) = 2n
      let nextTau = 0;
      if (p < 0.44) {
        const u = p / 0.44;
        nextTau = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      } else if (p < 0.56) {
        nextTau = 1;
      } else {
        const u = (p - 0.56) / 0.44;
        const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        nextTau = 1 + eased;
      }
      setTau(nextTau);
      if (p < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setIsPlaying(false);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  // Compute maximum coordinate extent for z and z² so stage normalization stays visually smooth
  const maxR = useMemo(() => Math.max(...pairs.map((p) => p.r), 1), [pairs]);
  const maxR2 = useMemo(() => Math.max(...pairs.map((p) => p.R), 2 * n, 1), [pairs, n]);

  // Map a point (a, b) on the hyperbola ab = n through the exact homotopy τ ∈ [0, 2]
  // Output is in normalized viewport coordinates where unit circle S¹ has radius 1.
  const mapPointHomotopy = useMemo(() => {
    // At τ = 0: scale by 1 / (maxR * 0.92) so hyperbola & pairs fit in [-1.1, 1.1]
    // At τ = 1: scale by 1 / (maxR2 * 0.92) so Im(z²) = 2n and all z² fit cleanly
    // At τ = 2: exact unit circle w = e^{2iθ} with |w| = 1
    const scale0 = 1 / Math.max(maxR * 0.92, 1);
    const scale1 = 1 / Math.max(maxR2 * 0.92, 1);

    return (x: number, y: number, tauVal: number): { vx: number; vy: number } => {
      const r = Math.hypot(x, y);
      const theta = Math.atan2(y, x);
      const r2 = r * r;
      const z2x = x * x - y * y;
      const z2y = 2 * x * y;

      if (tauVal <= 1) {
        // Exact complex power angle doubling: arg(z^{1+τ}) = (1 + τ)θ
        const p = tauVal;
        const p1 = Math.pow(Math.max(r, 1e-6), 1 + p);
        // Log-interpolate scale so visual radius transitions smoothly from stage 0 to stage 1
        const s = Math.exp(Math.log(scale0) * (1 - p) + Math.log(scale1) * p);
        const rad = p1 * s;
        const ang = (1 + p) * theta;
        return { vx: rad * Math.cos(ang), vy: rad * Math.sin(ang) };
      } else {
        // Exact radial projection from z² (scaled by scale1) onto w = z² / |z|² = e^{2iθ}
        const s = tauVal - 1;
        const wx = z2x / Math.max(r2, 1e-9);
        const wy = z2y / Math.max(r2, 1e-9);
        const sx1 = z2x * scale1;
        const sy1 = z2y * scale1;
        return {
          vx: sx1 + (wx - sx1) * s,
          vy: sy1 + (wy - sy1) * s,
        };
      }
    };
  }, [maxR, maxR2]);

  // Continuous curve samples of the hyperbola ab = n under the homotopy
  const homotopyCurvePath = useMemo(() => {
    const width = 560;
    const height = 400;
    const cx = width * 0.5;
    const cy = height * 0.72;
    const unitPx = 152;

    const tMax = Math.max(Math.log(Math.max(n, 2)) * 1.05, 1.3);
    const samples = 110;
    let d = "";
    for (let i = 0; i <= samples; i++) {
      const t = -tMax + (2 * tMax * i) / samples;
      const x = Math.sqrt(n) * Math.exp(-t / 2);
      const y = Math.sqrt(n) * Math.exp(t / 2);
      const { vx, vy } = mapPointHomotopy(x, y, tau);
      const sx = cx + vx * unitPx;
      const sy = cy - vy * unitPx;
      if (sx > -120 && sx < width + 120 && sy > -120 && sy < height + 120) {
        d += (d === "" ? "M " : " L ") + `${sx.toFixed(1)} ${sy.toFixed(1)}`;
      }
    }
    return d;
  }, [n, tau, mapPointHomotopy]);

  const exportSVG = () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([xml], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gaussian-double-angle-n${n}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const width = 560;
  const height = 400;
  const cx = width * 0.5;
  const cy = height * 0.72;
  const unitPx = 152;
  const toSX = (vx: number) => cx + vx * unitPx;
  const toSY = (vy: number) => cy - vy * unitPx;

  const activeT = activePair?.transformations;

  const stageLabel =
    tau < 0.15
      ? "Estágio 0: Plano z = a + bi (Hipérbole xy = n)"
      : tau < 0.85
      ? `Transformação z ↦ z^(1+τ) (τ = ${tau.toFixed(2)})`
      : tau <= 1.15
      ? `Estágio 1: Plano z² = (a²−b²) + 2ni (Reta Im(z²) = ${2 * n})`
      : tau < 1.88
      ? `Normalização radial z² ↦ w = z²/|z|² (τ = ${tau.toFixed(2)})`
      : "Estágio 2: Círculo Racional w = e^(2iθ) = (a²−b²)/R + i(2n/R)";

  const renderContent = (expanded: boolean) => (
    <div
      className={`bg-[#0e121b] border border-slate-800/90 rounded-xl flex flex-col overflow-hidden ${
        expanded ? "w-full h-full" : ""
      }`}
    >
      {/* Header Controls */}
      <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/60">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-slate-200">
            Projeção Gaussiana & Ângulo Duplo
          </span>
          <span className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300 border border-violet-500/35">
            z² → w = e^(2iθ)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
          <div className="flex items-center p-0.5 rounded bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => setSubMode("homotopy")}
              className={`px-2 py-0.5 rounded cursor-pointer transition ${
                subMode === "homotopy"
                  ? "bg-violet-500/25 text-violet-200 font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Animação z→z²→w
            </button>
            <button
              type="button"
              onClick={() => setSubMode("dual")}
              className={`px-2 py-0.5 rounded cursor-pointer transition ${
                subMode === "dual"
                  ? "bg-violet-500/25 text-violet-200 font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Reta + S¹
            </button>
          </div>
          {subMode === "homotopy" && (
            <button
              type="button"
              onClick={() => {
                setTau(0);
                setIsPlaying(true);
              }}
              className="px-2 py-0.5 rounded bg-teal-500/20 border border-teal-400/50 text-teal-200 hover:bg-teal-500/30 cursor-pointer transition"
            >
              {isPlaying ? "Animando..." : "▶ Animar"}
            </button>
          )}
          <button
            type="button"
            onClick={exportSVG}
            className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-cyan-300 cursor-pointer"
          >
            SVG
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            {expanded ? "✕" : "⤢"}
          </button>
        </div>
      </div>

      {/* Homotopy Stage Controls */}
      {subMode === "homotopy" && (
        <div className="px-3.5 py-1.5 bg-slate-950/60 border-b border-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
          <div className="flex items-center gap-1">
            {(
              [
                [0, "z (Hipérbole)"],
                [1, `z² (Im=${2 * n})`],
                [2, "w = e^(2iθ)"],
              ] as [number, string][]
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setTau(val);
                }}
                className={`px-2 py-0.5 rounded border cursor-pointer transition ${
                  Math.abs(tau - val) < 0.08
                    ? "bg-violet-500/25 text-violet-200 border-violet-400/60 font-semibold"
                    : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 flex-1 min-w-[160px] max-w-xs">
            <input
              type="range"
              min={0}
              max={2}
              step={0.01}
              value={tau}
              onChange={(e) => {
                setIsPlaying(false);
                setTau(parseFloat(e.target.value));
              }}
              className="flex-1 accent-violet-400 cursor-pointer"
            />
            <span className="text-violet-300 w-11 text-right">τ={tau.toFixed(2)}</span>
          </div>
        </div>
      )}

      {/* Main Visualization Canvas */}
      {subMode === "homotopy" ? (
        <div className={`relative bg-[#060919] select-none overflow-hidden ${expanded ? "flex-1" : "aspect-[560/390] w-full"}`}>
          <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} className="w-full h-full block">
            <rect width={width} height={height} fill="#060919" />

            {/* Axes */}
            <line x1={0} y1={cy} x2={width} y2={cy} stroke="rgba(148,163,184,0.4)" strokeWidth={1.2} />
            <line x1={cx} y1={0} x2={cx} y2={height} stroke="rgba(148,163,184,0.4)" strokeWidth={1.2} />
            <text x={width - 12} y={cy - 7} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="'JetBrains Mono', monospace">
              Re
            </text>
            <text x={cx + 8} y={16} fill="#94a3b8" fontSize="10" fontFamily="'JetBrains Mono', monospace">
              Im
            </text>

            {/* Reference Unit Circle S¹ (brightens as τ -> 2) */}
            <circle
              cx={cx}
              cy={cy}
              r={unitPx}
              fill="none"
              stroke="#a78bfa"
              strokeWidth={tau > 1.3 ? 2 : 1.1}
              strokeDasharray={tau > 1.7 ? undefined : "4,4"}
              opacity={tau > 1 ? 0.3 + 0.65 * (tau - 1) : 0.14}
            />

            {/* Unit ticks when near S¹ */}
            {tau > 1.2 && (
              <g fontSize="9.5" fontFamily="'JetBrains Mono', monospace" fill="#94a3b8" opacity={(tau - 1.2) / 0.8}>
                <text x={toSX(1) + 6} y={cy + 13}>1</text>
                <text x={toSX(-1) - 6} y={cy + 13} textAnchor="end">−1</text>
                <text x={cx + 6} y={toSY(1) - 5}>i (2θ=90°)</text>
              </g>
            )}

            {/* Horizontal target line Im(z²) = 2n highlight near τ = 1 */}
            {tau > 0.65 && tau < 1.45 && (
              <g pointerEvents="none" opacity={1 - Math.abs(tau - 1) / 0.45}>
                {(() => {
                  const yLine = toSY((2 * n) / Math.max(maxR2 * 0.92, 1));
                  return (
                    <>
                      <line
                        x1={0}
                        y1={yLine}
                        x2={width}
                        y2={yLine}
                        stroke="#5eead4"
                        strokeWidth={1.2}
                        strokeDasharray="6,4"
                        opacity={0.75}
                      />
                      <text
                        x={width - 14}
                        y={yLine - 6}
                        textAnchor="end"
                        fill="#5eead4"
                        fontSize="10.5"
                        fontWeight="600"
                        fontFamily="'JetBrains Mono', monospace"
                      >
                        Im(z²) = 2n = {2 * n}
                      </text>
                    </>
                  );
                })()}
              </g>
            )}

            {/* Homotopy image of the hyperbola xy = n */}
            {homotopyCurvePath && (
              <path
                d={homotopyCurvePath}
                fill="none"
                stroke="#5eead4"
                strokeWidth={2}
                opacity={0.85}
              />
            )}

            {/* Active pair right triangle for Pythagorean identity (a²-b²)² + (2n)² = R² */}
            {activePair && (() => {
              const p = mapPointHomotopy(activePair.d, activePair.dBar, tau);
              const px = toSX(p.vx);
              const py = toSY(p.vy);
              return (
                <g pointerEvents="none">
                  <polygon
                    points={`${cx},${cy} ${px},${cy} ${px},${py}`}
                    fill="rgba(167, 139, 250, 0.2)"
                    stroke="#c084fc"
                    strokeWidth={1.7}
                  />
                  {/* Angle 2θ arc at stage >= 1 */}
                  {tau >= 0.9 && (() => {
                    const ang = (1 + Math.min(1, tau)) * activePair.thetaRad;
                    const ar = 34;
                    const ax = cx + ar * Math.cos(ang);
                    const ay = cy - ar * Math.sin(ang);
                    const largeArc = ang > Math.PI ? 1 : 0;
                    return (
                      <path
                        d={`M ${(cx + ar).toFixed(1)} ${cy.toFixed(1)} A ${ar} ${ar} 0 ${largeArc} 0 ${ax.toFixed(1)} ${ay.toFixed(1)}`}
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth={1.6}
                      />
                    );
                  })()}
                </g>
              );
            })()}

            {/* All canonical pairs (d, d̄) & mirrors (d̄, d) under homotopy */}
            {pairs.map((pair) => {
              const isSel = activePair?.index === pair.index;
              const col = pair.isPythagorean ? "#fde047" : pair.color;
              const pts: { x: number; y: number; canon: boolean }[] = [
                { x: pair.d, y: pair.dBar, canon: true },
              ];
              if (pair.d !== pair.dBar) {
                pts.push({ x: pair.dBar, y: pair.d, canon: false });
              }

              return (
                <g key={`gp-${pair.d}-${pair.dBar}`}>
                  {pts.map((pt, idx) => {
                    const mapped = mapPointHomotopy(pt.x, pt.y, tau);
                    const sx = toSX(mapped.vx);
                    const sy = toSY(mapped.vy);
                    return (
                      <g key={`gp-${pair.index}-${idx}`}>
                        {pt.canon && (
                          <line
                            x1={cx}
                            y1={cy}
                            x2={sx}
                            y2={sy}
                            stroke={col}
                            strokeWidth={isSel ? 1.5 : 0.8}
                            opacity={isSel ? 0.8 : 0.32}
                            pointerEvents="none"
                          />
                        )}
                        <circle
                          cx={sx}
                          cy={sy}
                          r={pt.canon ? (isSel ? 6 : 4.8) : 3.6}
                          fill={col}
                          stroke={isSel && pt.canon ? "#ffffff" : "#060919"}
                          strokeWidth={isSel && pt.canon ? 1.6 : 1}
                          className="cursor-pointer"
                          onClick={() => {
                            onSelectPairIndex(pair.index);
                            onTrianglePointChange({ x: pt.x, y: pt.y });
                          }}
                          onMouseEnter={() => setHoveredPair(pair)}
                          onMouseLeave={() => setHoveredPair(null)}
                        />
                        {pt.canon && (
                          <text
                            x={sx + (mapped.vx >= 0 ? 9 : -9)}
                            y={sy - 8}
                            textAnchor={mapped.vx >= 0 ? "start" : "end"}
                            fill={col}
                            fontSize="10"
                            fontWeight={isSel ? "700" : "500"}
                            fontFamily="'JetBrains Mono', monospace"
                            pointerEvents="none"
                            style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
                          >
                            {tau < 0.5
                              ? `${pair.d}+${pair.dBar}i`
                              : tau < 1.5
                              ? `${pair.transformations.z2ReBig.toString()}+${pair.transformations.z2ImBig.toString()}i`
                              : `(${formatFractionBigInt(pair.transformations.wReFraction)}, ${formatFractionBigInt(pair.transformations.wImFraction)})`}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}

            <circle cx={cx} cy={cy} r={3.5} fill="#f8fafc" pointerEvents="none" />
          </svg>

          {/* Top-left Stage Label */}
          <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded bg-slate-950/90 border border-slate-800 text-[10.5px] font-mono text-violet-200 pointer-events-none">
            {stageLabel}
          </div>

          {/* Hover Tooltip */}
          {hoveredPair && (
            <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded bg-slate-950/92 border border-violet-500/45 text-[10.5px] font-mono text-slate-200 pointer-events-none">
              z = {hoveredPair.d}+{hoveredPair.dBar}i → z² ={" "}
              {hoveredPair.transformations.z2ReBig.toString()}+
              {hoveredPair.transformations.z2ImBig.toString()}i · w = (
              {formatFractionBigInt(hoveredPair.transformations.wReFraction)},{" "}
              {formatFractionBigInt(hoveredPair.transformations.wImFraction)})
            </div>
          )}
        </div>
      ) : (
        /* Dual Static Comparison: Left = Horizontal Line Im(z²) = 2n, Right = Rational Unit Circle w = e^{2iθ} */
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-800/80 bg-[#060919]">
          {/* Left: z² plane */}
          <div className="p-2">
            <div className="text-[10.5px] font-mono text-teal-300 px-1 pb-1">
              Plano z² — Reta horizontal Im(z²) = 2n = {2 * n}
            </div>
            <svg viewBox="0 0 320 240" className="w-full h-56 block">
              <rect width={320} height={240} fill="#060919" />
              <line x1={0} y1={195} x2={320} y2={195} stroke="rgba(148,163,184,0.4)" />
              <line x1={160} y1={0} x2={160} y2={240} stroke="rgba(148,163,184,0.4)" />
              {(() => {
                const maxAbsX = Math.max(...pairs.map((p) => Math.abs(p.transformations.z2Re)), 2 * n, 1);
                const sxFn = (re: number) => 160 + (re / (maxAbsX * 1.18)) * 135;
                const yLine = 195 - Math.min(135, Math.max(48, ((2 * n) / (maxAbsX * 1.18)) * 135));
                return (
                  <>
                    <line x1={8} y1={yLine} x2={312} y2={yLine} stroke="#5eead4" strokeWidth={2} />
                    <text x={310} y={yLine - 6} textAnchor="end" fill="#5eead4" fontSize="9.5" fontFamily="'JetBrains Mono', monospace">
                      Im = {2 * n}
                    </text>
                    {pairs.map((p) => {
                      const isSel = activePair?.index === p.index;
                      const col = p.isPythagorean ? "#fde047" : p.color;
                      const x1 = sxFn(p.transformations.z2Re);
                      const x2 = sxFn(-p.transformations.z2Re);
                      return (
                        <g key={`d-z2-${p.index}`}>
                          <line x1={160} y1={195} x2={x1} y2={yLine} stroke={col} strokeWidth={isSel ? 1.5 : 0.8} opacity={0.65} />
                          <circle
                            cx={x1}
                            cy={yLine}
                            r={isSel ? 5.5 : 4.2}
                            fill={col}
                            stroke={isSel ? "#fff" : "#060919"}
                            className="cursor-pointer"
                            onClick={() => {
                              onSelectPairIndex(p.index);
                              onTrianglePointChange({ x: p.d, y: p.dBar });
                            }}
                          />
                          {p.d !== p.dBar && (
                            <circle cx={x2} cy={yLine} r={3.2} fill={col} opacity={0.65} />
                          )}
                          <text
                            x={x1}
                            y={yLine - 9}
                            textAnchor="middle"
                            fill={col}
                            fontSize="8.8"
                            fontFamily="'JetBrains Mono', monospace"
                          >
                            {p.transformations.z2ReBig.toString()}
                          </text>
                        </g>
                      );
                    })}
                  </>
                );
              })()}
            </svg>
          </div>

          {/* Right: Rational Unit Circle w = e^{2iθ} */}
          <div className="p-2">
            <div className="text-[10.5px] font-mono text-violet-300 px-1 pb-1">
              Círculo Racional w = z²/|z|² = e^(2iθ)
            </div>
            <svg viewBox="0 0 320 240" className="w-full h-56 block">
              <rect width={320} height={240} fill="#060919" />
              <line x1={0} y1={185} x2={320} y2={185} stroke="rgba(148,163,184,0.4)" />
              <line x1={160} y1={0} x2={160} y2={240} stroke="rgba(148,163,184,0.4)" />
              <circle cx={160} cy={185} r={120} fill="none" stroke="#a78bfa" strokeWidth={1.8} />
              {pairs.map((p) => {
                const isSel = activePair?.index === p.index;
                const col = p.isPythagorean ? "#fde047" : p.color;
                const px = 160 + p.transformations.wRe * 120;
                const py = 185 - p.transformations.wIm * 120;
                return (
                  <g key={`d-w-${p.index}`}>
                    {isSel && (
                      <polygon
                        points={`160,185 ${px},185 ${px},${py}`}
                        fill="rgba(167, 139, 250, 0.22)"
                        stroke="#c084fc"
                        strokeWidth={1.3}
                      />
                    )}
                    <circle
                      cx={px}
                      cy={py}
                      r={isSel ? 5.5 : 4.2}
                      fill={col}
                      stroke={isSel ? "#fff" : "#060919"}
                      className="cursor-pointer"
                      onClick={() => {
                        onSelectPairIndex(p.index);
                        onTrianglePointChange({ x: p.d, y: p.dBar });
                      }}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}

      {/* Exact Rational Coordinates & Induced Pythagorean Identity Panel */}
      {activePair && activeT && (
        <div className="p-3.5 border-t border-slate-800/70 bg-[#0a0d14] space-y-2.5 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-slate-950/75 border border-slate-800 rounded-lg p-2.5 space-y-1.5">
              <div className="text-[10.5px] uppercase tracking-wider font-mono text-violet-300 font-semibold">
                Ponto Racional Exato em S¹ (Par ({activePair.d}, {activePair.dBar}))
              </div>
              <MathView
                math={`z^2 = (${activeT.z2ReBig.toString()}) + ${activeT.z2ImBig.toString()}i`}
                className="text-slate-100 text-xs"
              />
              <MathView
                math={`w = \\frac{z^2}{|z|^2} = ${formatFractionLatex(activeT.wReFraction)} + ${formatFractionLatex(activeT.wImFraction)}i = e^{i\\cdot ${(2 * activeT.thetaDeg).toFixed(2)}^\\circ}`}
                className="text-violet-200 text-xs"
              />
            </div>

            <div className="bg-slate-950/75 border border-slate-800 rounded-lg p-2.5 space-y-1.5">
              <div className="text-[10.5px] uppercase tracking-wider font-mono text-amber-300 font-semibold">
                Identidade Pitagórica Induzida: (a²−b²)² + (2n)² = R²
              </div>
              <MathView
                math={`${activeT.gaussianTriple.legA.toString()}^2 + ${activeT.gaussianTriple.legB.toString()}^2 = ${activeT.gaussianTriple.hypC.toString()}^2`}
                className="text-amber-100 text-xs"
              />
              <div className="font-mono text-[11px] text-slate-300">
                {activeT.gaussianTriple.isDegenerate ? (
                  <span className="text-lime-300">
                    Caso degenerado (a = b): w = i (eixo imaginário puro, E = 1).
                  </span>
                ) : (
                  <>
                    Terna:{" "}
                    <strong className="text-amber-200">
                      ({activeT.gaussianTriple.legA.toString()},{" "}
                      {activeT.gaussianTriple.legB.toString()},{" "}
                      {activeT.gaussianTriple.hypC.toString()})
                    </strong>
                    {activeT.gaussianTriple.gcdFactor > 1n ? (
                      <span className="text-teal-300 ml-1.5">
                        → Primitiva (÷{activeT.gaussianTriple.gcdFactor.toString()}): (
                        {activeT.gaussianTriple.primitiveLegA.toString()},{" "}
                        {activeT.gaussianTriple.primitiveLegB.toString()},{" "}
                        {activeT.gaussianTriple.primitiveHypC.toString()})
                      </span>
                    ) : (
                      <span className="text-emerald-300 ml-1.5">★ Já é primitiva!</span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (isExpanded) {
    return (
      <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md p-4">
        {renderContent(true)}
      </div>
    );
  }
  return renderContent(false);
};
