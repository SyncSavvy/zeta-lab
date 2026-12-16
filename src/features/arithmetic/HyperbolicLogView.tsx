import React, { useMemo, useState } from "react";
import {
  getCanonicalDivisorPairs,
  type CanonicalDivisorPair,
} from "../../math/arithmeticGeometry";
import {
  computeEquilibriumInterval,
  computeMultiplicativeEquilibrium,
  formatFractionBigInt,
  formatFractionLatex,
} from "../../math/arithmeticTransformations";
import { MathView } from "../../components/MathView";
import type { TrianglePoint2D } from "./DivisorGeometry2D";

interface HyperbolicLogViewProps {
  n: number;
  selectedPairIndex: number;
  onSelectPairIndex: (idx: number) => void;
  onTrianglePointChange: (pt: TrianglePoint2D) => void;
  onSelectNatural: (k: number) => void;
}

type HypTab = "log_plane" | "cosh_sech" | "equilibrium";

export const HyperbolicLogView: React.FC<HyperbolicLogViewProps> = ({
  n,
  selectedPairIndex,
  onSelectPairIndex,
  onTrianglePointChange,
  onSelectNatural,
}) => {
  const pairs = useMemo(() => getCanonicalDivisorPairs(n), [n]);
  const activePair: CanonicalDivisorPair | undefined =
    pairs[selectedPairIndex] ?? pairs[0];
  const eqInfo = useMemo(() => computeMultiplicativeEquilibrium(n), [n]);

  const [subTab, setSubTab] = useState<HypTab>("log_plane");
  const [rangeStart, setRangeStart] = useState(2);
  const [rangeEnd, setRangeEnd] = useState(120);
  const [hoveredPair, setHoveredPair] = useState<CanonicalDivisorPair | null>(null);
  const [hoveredInt, setHoveredInt] = useState<number | null>(null);

  const intervalData = useMemo(
    () =>
      subTab === "equilibrium"
        ? computeEquilibriumInterval(rangeStart, Math.min(rangeEnd, rangeStart + 400))
        : null,
    [subTab, rangeStart, rangeEnd]
  );

  const lnN = Math.log(Math.max(n, 1));
  const lnCenter = lnN / 2;

  const activeT = activePair?.transformations;

  return (
    <div className="bg-[#0e121b] border border-slate-800/90 rounded-xl flex flex-col overflow-hidden">
      {/* Header & Sub-mode Selector */}
      <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/60">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-slate-200">
            Geometria Hiperbólica, Logarítmica & Equilíbrio
          </span>
          <span className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
            t = ln(b/a)
          </span>
        </div>

        <div className="flex items-center p-0.5 rounded bg-slate-950 border border-slate-800 text-[11px] font-mono">
          {(
            [
              ["log_plane", "Plano (ln a, ln b)"],
              ["cosh_sech", "cosh(t) & E(t)"],
              ["equilibrium", "Equilíbrio E(n)"],
            ] as [HypTab, string][]
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-2 py-0.5 rounded cursor-pointer transition ${
                subTab === id
                  ? "bg-emerald-500/20 text-emerald-200 font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Sub-view 1: Logarithmic Plane (ln a, ln b) where ab = n becomes ln a + ln b = ln n */}
      {subTab === "log_plane" && (
        <div className="p-3 bg-[#060919] space-y-2">
          <div className="relative">
            <svg viewBox="0 0 560 360" className="w-full h-[340px] block">
              <rect width={560} height={360} fill="#060919" />
              {(() => {
                const padL = 52;
                const padR = 26;
                const padT = 26;
                const padB = 42;
                const plotW = 560 - padL - padR;
                const plotH = 360 - padT - padB;
                const maxCoord = Math.max(lnN * 1.12, 1.2);
                const sx = (v: number) => padL + (v / maxCoord) * plotW;
                const sy = (v: number) => padT + plotH - (v / maxCoord) * plotH;

                const tickCount = 5;
                const ticks = Array.from({ length: tickCount + 1 }, (_, i) => (maxCoord * i) / tickCount);

                return (
                  <>
                    {/* Grid & numeric axis ticks */}
                    {ticks.map((tv, idx) => (
                      <g key={`lt-${idx}`} fontSize="9.5" fontFamily="'JetBrains Mono', monospace" fill="#94a3b8">
                        <line x1={sx(tv)} y1={padT} x2={sx(tv)} y2={padT + plotH} stroke="rgba(148,163,184,0.1)" />
                        <text x={sx(tv)} y={padT + plotH + 15} textAnchor="middle">
                          {tv.toFixed(1)}
                        </text>
                        <line x1={padL} y1={sy(tv)} x2={padL + plotW} y2={sy(tv)} stroke="rgba(148,163,184,0.1)" />
                        <text x={padL - 8} y={sy(tv) + 3} textAnchor="end">
                          {tv.toFixed(1)}
                        </text>
                      </g>
                    ))}

                    {/* Axes */}
                    <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="rgba(148,163,184,0.5)" strokeWidth={1.3} />
                    <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="rgba(148,163,184,0.5)" strokeWidth={1.3} />
                    <text x={padL + plotW} y={padT + plotH + 30} textAnchor="end" fill="#cbd5e1" fontSize="10.5" fontFamily="'JetBrains Mono', monospace">
                      ln(a)
                    </text>
                    <text x={padL + 6} y={padT - 8} fill="#cbd5e1" fontSize="10.5" fontFamily="'JetBrains Mono', monospace">
                      ln(b)
                    </text>

                    {/* Symmetry bisector ln(a) = ln(b) */}
                    <line
                      x1={sx(0)}
                      y1={sy(0)}
                      x2={sx(maxCoord)}
                      y2={sy(maxCoord)}
                      stroke="#a3e635"
                      strokeWidth={1.2}
                      strokeDasharray="5,4"
                      opacity={0.55}
                    />

                    {/* Straight line ln(a) + ln(b) = ln(n) — image of hyperbola ab = n */}
                    <line
                      x1={sx(0)}
                      y1={sy(lnN)}
                      x2={sx(lnN)}
                      y2={sy(0)}
                      stroke="#5eead4"
                      strokeWidth={2.2}
                      opacity={0.9}
                    />
                    <text
                      x={sx(lnN * 0.24) + 12}
                      y={sy(lnN * 0.76) - 8}
                      fill="#5eead4"
                      fontSize="10.5"
                      fontWeight="600"
                      fontFamily="'JetBrains Mono', monospace"
                      style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
                    >
                      ln(a) + ln(b) = ln({n}) ≈ {lnN.toFixed(3)}
                    </text>

                    {/* Equilibrium center M = (ln(n)/2, ln(n)/2) */}
                    <circle
                      cx={sx(lnCenter)}
                      cy={sy(lnCenter)}
                      r={5.5}
                      fill="rgba(163, 230, 53, 0.25)"
                      stroke="#bef264"
                      strokeWidth={1.6}
                    />
                    <text
                      x={sx(lnCenter) + 10}
                      y={sy(lnCenter) - 8}
                      fill="#bef264"
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="'JetBrains Mono', monospace"
                      style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
                    >
                      M = (½ln n, ½ln n) = ({lnCenter.toFixed(2)}, {lnCenter.toFixed(2)})
                    </text>

                    {/* Selected pair symmetric segment connecting (ln d, ln d̄) and (ln d̄, ln d) */}
                    {activePair && activePair.d !== activePair.dBar && (
                      <line
                        x1={sx(activePair.transformations.lnA)}
                        y1={sy(activePair.transformations.lnB)}
                        x2={sx(activePair.transformations.lnB)}
                        y2={sy(activePair.transformations.lnA)}
                        stroke="#fbbf24"
                        strokeWidth={2}
                        strokeDasharray="3,3"
                        opacity={0.75}
                      />
                    )}

                    {/* All divisor pairs & symmetric mirrors along the exact line */}
                    {pairs.map((p) => {
                      const isSel = activePair?.index === p.index;
                      const col = p.isPythagorean ? "#fde047" : p.color;
                      const x1 = sx(p.transformations.lnA);
                      const y1 = sy(p.transformations.lnB);
                      const x2 = sx(p.transformations.lnB);
                      const y2 = sy(p.transformations.lnA);
                      const showTag = pairs.length <= 10 || isSel || p.index === 0 || p.index === pairs.length - 1;

                      return (
                        <g key={`log-pt-${p.d}-${p.dBar}`}>
                          {p.d !== p.dBar && (
                            <circle
                              cx={x2}
                              cy={y2}
                              r={isSel ? 4.8 : 3.6}
                              fill={col}
                              opacity={0.55}
                              className="cursor-pointer"
                              onClick={() => {
                                onSelectPairIndex(p.index);
                                onTrianglePointChange({ x: p.dBar, y: p.d });
                              }}
                            />
                          )}
                          <circle
                            cx={x1}
                            cy={y1}
                            r={isSel ? 6.2 : 4.6}
                            fill={col}
                            stroke={isSel ? "#ffffff" : "#060919"}
                            strokeWidth={isSel ? 1.6 : 1}
                            className="cursor-pointer"
                            onClick={() => {
                              onSelectPairIndex(p.index);
                              onTrianglePointChange({ x: p.d, y: p.dBar });
                            }}
                            onMouseEnter={() => setHoveredPair(p)}
                            onMouseLeave={() => setHoveredPair(null)}
                          />
                          {showTag && (
                            <text
                              x={x1 - 8}
                              y={y1 + 4}
                              textAnchor="end"
                              fill={col}
                              fontSize="9.8"
                              fontWeight={isSel ? "700" : "500"}
                              fontFamily="'JetBrains Mono', monospace"
                              pointerEvents="none"
                              style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
                            >
                              ({p.d},{p.dBar})
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </>
                );
              })()}
            </svg>

            {hoveredPair && (
              <div className="absolute top-2 right-2 px-2.5 py-1 rounded bg-slate-950/92 border border-emerald-500/45 text-[10.5px] font-mono text-slate-200 pointer-events-none">
                ({hoveredPair.d}, {hoveredPair.dBar}) · (ln a, ln b) = (
                {hoveredPair.transformations.lnA.toFixed(3)},{" "}
                {hoveredPair.transformations.lnB.toFixed(3)}) · t ={" "}
                {hoveredPair.transformations.t.toFixed(3)}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-view 2: Hyperbolic Curves R/(2n) = cosh(t) and E(a,b) = sech(t) */}
      {subTab === "cosh_sech" && (
        <div className="p-3 bg-[#060919] space-y-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Left: E(t) = 1 / cosh(t) = sech(t) */}
            <div className="bg-[#0a0f1d] border border-slate-800/80 rounded-lg p-2">
              <div className="text-[10.5px] font-mono text-emerald-300 px-1 pb-1">
                Equilíbrio E(a,b) = 1 / cosh(t) = sin(2θ)
              </div>
              <svg viewBox="0 0 300 220" className="w-full h-52 block">
                <rect width={300} height={220} fill="#060919" />
                {(() => {
                  const padL = 38;
                  const padR = 14;
                  const padT = 16;
                  const padB = 30;
                  const pW = 300 - padL - padR;
                  const pH = 220 - padT - padB;
                  const tMax = Math.max(lnN * 1.08, 1.5);
                  const sx = (t: number) => padL + (t / tMax) * pW;
                  const sy = (e: number) => padT + pH - e * pH;

                  let pathD = "";
                  for (let i = 0; i <= 90; i++) {
                    const t = (tMax * i) / 90;
                    const val = 1 / Math.cosh(t);
                    pathD += (i === 0 ? "M " : " L ") + `${sx(t).toFixed(1)} ${sy(val).toFixed(1)}`;
                  }

                  return (
                    <>
                      {[0, 0.25, 0.5, 0.75, 1].map((yVal) => (
                        <g key={`ey-${yVal}`} fontSize="8.5" fontFamily="'JetBrains Mono', monospace" fill="#94a3b8">
                          <line x1={padL} y1={sy(yVal)} x2={padL + pW} y2={sy(yVal)} stroke="rgba(148,163,184,0.12)" />
                          <text x={padL - 5} y={sy(yVal) + 3} textAnchor="end">{yVal.toFixed(2)}</text>
                        </g>
                      ))}
                      <line x1={padL} y1={padT + pH} x2={padL + pW} y2={padT + pH} stroke="rgba(148,163,184,0.45)" />
                      <line x1={padL} y1={padT} x2={padL} y2={padT + pH} stroke="rgba(148,163,184,0.45)" />
                      <path d={pathD} fill="none" stroke="#34d399" strokeWidth={2} />
                      {pairs.map((p) => {
                        const isSel = activePair?.index === p.index;
                        const col = p.isPythagorean ? "#fde047" : p.color;
                        return (
                          <circle
                            key={`sech-${p.index}`}
                            cx={sx(p.transformations.t)}
                            cy={sy(p.transformations.equilibrium)}
                            r={isSel ? 5.5 : 4}
                            fill={col}
                            stroke={isSel ? "#fff" : "#060919"}
                            className="cursor-pointer"
                            onClick={() => {
                              onSelectPairIndex(p.index);
                              onTrianglePointChange({ x: p.d, y: p.dBar });
                            }}
                          />
                        );
                      })}
                      <text x={padL + pW} y={padT + pH + 20} textAnchor="end" fill="#94a3b8" fontSize="9" fontFamily="'JetBrains Mono', monospace">
                        t = ln(b/a) [0 → {tMax.toFixed(2)}]
                      </text>
                    </>
                  );
                })()}
              </svg>
            </div>

            {/* Right: R / (2n) = cosh(t) (log-scaled Y when large so pairs stay clearly separated) */}
            <div className="bg-[#0a0f1d] border border-slate-800/80 rounded-lg p-2">
              <div className="text-[10.5px] font-mono text-sky-300 px-1 pb-1">
                Razão Radial R / (2n) = cosh(t)
              </div>
              <svg viewBox="0 0 300 220" className="w-full h-52 block">
                <rect width={300} height={220} fill="#060919" />
                {(() => {
                  const padL = 42;
                  const padR = 14;
                  const padT = 16;
                  const padB = 30;
                  const pW = 300 - padL - padR;
                  const pH = 220 - padT - padB;
                  const tMax = Math.max(lnN * 1.08, 1.5);
                  const maxCosh = Math.cosh(tMax);
                  const useLogY = maxCosh > 15;
                  const mapYVal = (c: number) => (useLogY ? Math.log10(c) / Math.log10(maxCosh) : (c - 1) / Math.max(maxCosh - 1, 1));
                  const sx = (t: number) => padL + (t / tMax) * pW;
                  const sy = (c: number) => padT + pH - mapYVal(c) * pH;

                  let pathD = "";
                  for (let i = 0; i <= 90; i++) {
                    const t = (tMax * i) / 90;
                    pathD += (i === 0 ? "M " : " L ") + `${sx(t).toFixed(1)} ${sy(Math.cosh(t)).toFixed(1)}`;
                  }

                  return (
                    <>
                      <line x1={padL} y1={padT + pH} x2={padL + pW} y2={padT + pH} stroke="rgba(148,163,184,0.45)" />
                      <line x1={padL} y1={padT} x2={padL} y2={padT + pH} stroke="rgba(148,163,184,0.45)" />
                      <text x={padL - 5} y={padT + pH + 3} textAnchor="end" fill="#94a3b8" fontSize="8.5" fontFamily="'JetBrains Mono', monospace">1</text>
                      <text x={padL - 5} y={padT + 4} textAnchor="end" fill="#94a3b8" fontSize="8.5" fontFamily="'JetBrains Mono', monospace">
                        {maxCosh > 999 ? maxCosh.toExponential(1) : maxCosh.toFixed(1)}
                      </text>
                      <path d={pathD} fill="none" stroke="#38bdf8" strokeWidth={2} />
                      {pairs.map((p) => {
                        const isSel = activePair?.index === p.index;
                        const col = p.isPythagorean ? "#fde047" : p.color;
                        return (
                          <circle
                            key={`cosh-${p.index}`}
                            cx={sx(p.transformations.t)}
                            cy={sy(p.transformations.coshT)}
                            r={isSel ? 5.5 : 4}
                            fill={col}
                            stroke={isSel ? "#fff" : "#060919"}
                            className="cursor-pointer"
                            onClick={() => {
                              onSelectPairIndex(p.index);
                              onTrianglePointChange({ x: p.d, y: p.dBar });
                            }}
                          />
                        );
                      })}
                      <text x={padL + pW} y={padT + pH + 20} textAnchor="end" fill="#94a3b8" fontSize="9" fontFamily="'JetBrains Mono', monospace">
                        {useLogY ? "Escala Y log₁₀ · " : ""}t = ln(b/a)
                      </text>
                    </>
                  );
                })()}
              </svg>
            </div>
          </div>
        </div>
      )}

      {/* Sub-view 3: Multiplicative Equilibrium E(n) & Interval Distribution */}
      {subTab === "equilibrium" && intervalData && (
        <div className="p-3.5 bg-[#060919] space-y-3">
          {/* Summary KPI Banner for Active n */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs font-mono">
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-400 uppercase">Equilíbrio Máximo E({n})</div>
              <div className="text-base font-bold text-emerald-300 mt-0.5">
                {eqInfo.equilibrium.toFixed(5)}
                <span className="text-[11px] text-slate-400 font-normal ml-1.5">
                  ({formatFractionBigInt(eqInfo.equilibriumFraction)})
                </span>
              </div>
              <div className="text-[10.5px] text-slate-400">
                Par ótimo: ({eqInfo.optimalA}, {eqInfo.optimalB}) · R_min = {eqInfo.optimalR}
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-400 uppercase">Critério Quadrado Perfeito</div>
              <div className={`text-sm font-bold mt-0.5 ${eqInfo.isPerfectSquare ? "text-lime-300" : "text-slate-300"}`}>
                {eqInfo.isPerfectSquare ? "✓ E(n) = 1 (Quadrado Perfeito)" : `E(n) < 1 (t_min = ${eqInfo.optimalT.toFixed(3)})`}
              </div>
              <div className="text-[10.5px] text-slate-500">
                a = b = √n ⟺ E(n) = 1
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-400 uppercase">Caracterização de Primos</div>
              <div className={`text-sm font-bold mt-0.5 ${eqInfo.matchesPrimeCharacterization ? "text-rose-300" : "text-slate-300"}`}>
                {n === 1
                  ? "Unidade (n = 1)"
                  : eqInfo.matchesPrimeCharacterization
                  ? `✓ Primo: E(n) = 2n/(1+n²)`
                  : `Composto: E(n) > 2n/(1+n²)`}
              </div>
              <div className="text-[10px] text-slate-500">
                2n/(1+n²) = {eqInfo.primeEnvelope.toFixed(5)} (equivalência estrutural)
              </div>
            </div>
          </div>

          {/* Interval Range Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Intervalo [A, B]:</span>
              <input
                type="number"
                min={2}
                max={999000}
                value={rangeStart}
                onChange={(e) => {
                  const v = Math.max(2, parseInt(e.target.value, 10) || 2);
                  setRangeStart(v);
                  if (rangeEnd < v + 10) setRangeEnd(v + 60);
                }}
                className="w-16 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-cyan-300 outline-none"
              />
              <span className="text-slate-500">→</span>
              <input
                type="number"
                min={rangeStart + 5}
                max={rangeStart + 400}
                value={rangeEnd}
                onChange={(e) =>
                  setRangeEnd(Math.max(rangeStart + 5, Math.min(rangeStart + 400, parseInt(e.target.value, 10) || rangeStart + 60)))
                }
                className="w-16 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-cyan-300 outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const a = Math.max(2, n - 40);
                  setRangeStart(a);
                  setRangeEnd(a + 100);
                }}
                className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:border-cyan-400 cursor-pointer"
              >
                Centralizar em n={n}
              </button>
            </div>
            <div className="flex items-center gap-2.5 text-[10px] text-slate-400">
              <span><span className="text-lime-400">●</span> Quadrados ({intervalData.squareCount})</span>
              <span><span className="text-rose-400">●</span> Primos ({intervalData.primeCount})</span>
              <span><span className="text-sky-400">●</span> Compostos ({intervalData.compositeCount})</span>
              <span>Média: <strong className="text-emerald-300">{intervalData.meanEquilibrium.toFixed(3)}</strong></span>
            </div>
          </div>

          {/* Interactive Scatter Plot of E(k) over [A, B] + Prime Lower Envelope 2k/(1+k²) */}
          <div className="relative">
            <svg viewBox="0 0 560 225" className="w-full h-56 block">
              <rect width={560} height={225} fill="#080c19" rx={8} />
              {(() => {
                const padL = 42;
                const padR = 16;
                const padT = 16;
                const padB = 30;
                const pW = 560 - padL - padR;
                const pH = 225 - padT - padB;
                const items = intervalData.items;
                const minK = items[0]?.n ?? 2;
                const maxK = items[items.length - 1]?.n ?? 120;
                const sx = (k: number) => padL + ((k - minK) / Math.max(maxK - minK, 1)) * pW;
                const sy = (e: number) => padT + pH - e * pH;

                let envPath = "";
                for (let i = 0; i <= 100; i++) {
                  const k = minK + ((maxK - minK) * i) / 100;
                  const env = (2 * k) / (1 + k * k);
                  envPath += (i === 0 ? "M " : " L ") + `${sx(k).toFixed(1)} ${sy(env).toFixed(1)}`;
                }

                return (
                  <>
                    {[0, 0.25, 0.5, 0.75, 1].map((yVal) => (
                      <g key={`eq-y-${yVal}`} fontSize="8.5" fontFamily="'JetBrains Mono', monospace" fill="#94a3b8">
                        <line x1={padL} y1={sy(yVal)} x2={padL + pW} y2={sy(yVal)} stroke="rgba(148,163,184,0.12)" />
                        <text x={padL - 5} y={sy(yVal) + 3} textAnchor="end">{yVal.toFixed(2)}</text>
                      </g>
                    ))}
                    {/* Upper bound E=1 (perfect squares) */}
                    <line x1={padL} y1={sy(1)} x2={padL + pW} y2={sy(1)} stroke="#a3e635" strokeDasharray="4,4" opacity={0.45} />
                    {/* Prime envelope curve y = 2k / (1 + k²) */}
                    <path d={envPath} fill="none" stroke="#fb7185" strokeWidth={1.5} strokeDasharray="4,3" opacity={0.75} />

                    {items.map((item) => {
                      const isCur = item.n === n;
                      const col =
                        item.classification === "square"
                          ? "#a3e635"
                          : item.classification === "prime"
                          ? "#fb7185"
                          : "#38bdf8";
                      return (
                        <circle
                          key={`eq-pt-${item.n}`}
                          cx={sx(item.n)}
                          cy={sy(item.equilibrium)}
                          r={isCur ? 5.5 : hoveredInt === item.n ? 4.8 : 3.2}
                          fill={isCur ? "#ffffff" : col}
                          stroke={isCur ? "#22d3ee" : "none"}
                          strokeWidth={isCur ? 2 : 0}
                          className="cursor-pointer"
                          onClick={() => onSelectNatural(item.n)}
                          onMouseEnter={() => setHoveredInt(item.n)}
                          onMouseLeave={() => setHoveredInt(null)}
                        />
                      );
                    })}

                    <text x={padL} y={padT + pH + 20} fill="#94a3b8" fontSize="9" fontFamily="'JetBrains Mono', monospace">
                      k = {minK}
                    </text>
                    <text x={padL + pW} y={padT + pH + 20} textAnchor="end" fill="#94a3b8" fontSize="9" fontFamily="'JetBrains Mono', monospace">
                      Clique em qualquer ponto para investigar k · k = {maxK}
                    </text>
                  </>
                );
              })()}
            </svg>

            {hoveredInt !== null && (() => {
              const info = intervalData.items.find((x) => x.n === hoveredInt);
              if (!info) return null;
              return (
                <div className="absolute top-2 right-2 px-2.5 py-1 rounded bg-slate-950/92 border border-slate-700 text-[10.5px] font-mono text-slate-200 pointer-events-none">
                  k = {info.n} · Par ótimo ({info.optimalA}, {info.optimalB}) · E({info.n}) ={" "}
                  {info.equilibrium.toFixed(4)} ({formatFractionBigInt(info.equilibriumFraction)})
                </div>
              );
            })()}
          </div>

          {/* Per-pair Equilibrium Breakdown for Active n */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 space-y-1.5">
            <div className="text-[10.5px] font-mono text-slate-400 uppercase flex items-center justify-between">
              <span>Equilíbrio E(a, b) dos pares divisores de n = {n}</span>
              <span className="text-slate-500">Nota: n ∈ ℙ ⇔ E(n) = 2n/(1+n²) é caracterização estrutural</span>
            </div>
            <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
              {pairs.map((p) => {
                const isSel = activePair?.index === p.index;
                const isOpt = p.d === eqInfo.optimalA && p.dBar === eqInfo.optimalB;
                const pct = Math.max(2, p.transformations.equilibrium * 100);
                return (
                  <button
                    key={`eq-bar-${p.d}-${p.dBar}`}
                    type="button"
                    onClick={() => {
                      onSelectPairIndex(p.index);
                      onTrianglePointChange({ x: p.d, y: p.dBar });
                    }}
                    className={`w-full flex items-center gap-2 px-2 py-1 rounded text-[11px] font-mono cursor-pointer transition ${
                      isSel ? "bg-cyan-500/15 border border-cyan-500/40" : "hover:bg-slate-900 border border-transparent"
                    }`}
                  >
                    <span className="w-20 text-left text-slate-200 shrink-0">
                      ({p.d}, {p.dBar}){isOpt ? " ★" : ""}
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: p.isPythagorean ? "#fde047" : p.color,
                        }}
                      />
                    </div>
                    <span className="w-14 text-right text-emerald-300 shrink-0">
                      {p.transformations.equilibrium.toFixed(4)}
                    </span>
                    <span className="w-16 text-right text-slate-400 shrink-0">
                      t={p.transformations.t.toFixed(2)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Unified Hyperbolic Identities Footer for Selected Pair */}
      {activePair && activeT && (
        <div className="px-4 py-2.5 border-t border-slate-800/70 bg-[#0a0d14] flex flex-wrap items-center justify-between gap-3 text-xs">
          <MathView
            math={`t = \\ln\\left(\\frac{${activePair.dBar}}{${activePair.d}}\\right) \\approx ${activeT.t.toFixed(4)},\\quad \\frac{R}{2n} = \\cosh t \\approx ${activeT.coshT.toFixed(4)},\\quad E = \\frac{1}{\\cosh t} = ${formatFractionLatex(activeT.equilibriumFraction)}`}
            className="text-emerald-200 text-xs"
          />
          <div className="font-mono text-[11px] text-slate-400">
            tan θ = eᵗ = <strong className="text-amber-300">{activeT.tanTheta.toFixed(4)}</strong>
          </div>
        </div>
      )}
    </div>
  );
};
