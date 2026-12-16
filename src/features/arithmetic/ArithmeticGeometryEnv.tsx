import React, { useEffect, useMemo, useState } from "react";
import { useObservatory } from "../../state/ObservatoryContext";
import {
  formatSqrtLatex,
  getDivisores,
  getInterprimeInfo,
  getParesDivisores,
  getTwinPrimeInfo,
  isCubic,
  isSquare,
  simplifySqrt,
} from "../../math/divisor";
import { eulerTotient, isPrime } from "../../math/engine";
import { getCanonicalDivisorPairs } from "../../math/arithmeticGeometry";
import { DivisorGeometry2D, type TrianglePoint2D } from "./DivisorGeometry2D";
import { OrbitalModel3D } from "./OrbitalModel3D";
import { SharedCirclesExplorer } from "./SharedCirclesExplorer";
import { PairTriangleVisualizer } from "../../components/PairTriangleVisualizer";
import { RiemannZetaCard } from "../../components/RiemannZetaCard";
import { SolutionsCards } from "../../components/SolutionsCards";
import { PrimeFactorTree } from "../../components/PrimeFactorTree";
import { VonNeumannMode } from "../../components/VonNeumannMode";
import { MathView } from "../../components/MathView";

type ArithTab = "geometry2d" | "trigonometry" | "zeta" | "shared" | "complete" | "von_neumann";
type FilterType = "all" | "primes" | "squares" | "cubes" | "interprimes" | "twins";

export const ArithmeticGeometryEnv: React.FC = () => {
  const {
    lang,
    selectedNatural: n,
    setSelectedNatural,
    selectedPairIndex,
    setSelectedPairIndex,
    sendGaussianToObservatory,
    openPhasesFromArithmetic,
  } = useObservatory();

  const [activeTab, setActiveTab] = useState<ArithTab>("geometry2d");
  const [browserOpen, setBrowserOpen] = useState(
    () => typeof window === "undefined" || window.innerWidth >= 900
  );
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [visibleLimit, setVisibleLimit] = useState(120);

  const divisores = useMemo(() => getDivisores(n), [n]);
  const pares = useMemo(() => getParesDivisores(n), [n]);
  const canonicalPairs = useMemo(() => getCanonicalDivisorPairs(n), [n]);
  const activePair = canonicalPairs[selectedPairIndex] ?? canonicalPairs[0];

  // Freely movable triangle vertex synced to activePair when n or pair changes
  const [trianglePoint, setTrianglePoint] = useState<TrianglePoint2D>(() => ({
    x: activePair?.d ?? 1,
    y: activePair?.dBar ?? n,
  }));

  useEffect(() => {
    if (activePair) {
      setTrianglePoint({ x: activePair.d, y: activePair.dBar });
    }
  }, [n, activePair?.d, activePair?.dBar]);

  const isExactActivePair =
    !!activePair &&
    Math.abs(trianglePoint.x - activePair.d) < 1e-4 &&
    Math.abs(trianglePoint.y - activePair.dBar) < 1e-4;

  const liveTri = useMemo(() => {
    const x = trianglePoint.x;
    const y = trianglePoint.y;
    const R = x * x + y * y;
    const r = Math.sqrt(R);
    const thetaRad = r > 1e-9 ? Math.atan2(y, x) : 0;
    const thetaDeg = (thetaRad * 180) / Math.PI;
    const sinT = r > 1e-9 ? y / r : 0;
    const cosT = r > 1e-9 ? x / r : 0;
    const tanT = Math.abs(x) > 1e-9 ? y / x : null;
    const rectArea = Math.abs(x * y);
    return {
      x,
      y,
      R,
      r,
      thetaRad,
      thetaDeg,
      sinT,
      cosT,
      tanT,
      rectArea,
      triArea: rectArea / 2,
      unitX: r > 1e-9 ? x / r : 0,
      unitY: r > 1e-9 ? y / r : 0,
    };
  }, [trianglePoint]);

  const totient = useMemo(() => eulerTotient(n), [n]);
  const sigma1 = useMemo(() => divisores.reduce((s, d) => s + d, 0), [divisores]);
  const prime = useMemo(() => isPrime(n), [n]);
  const square = useMemo(() => isSquare(n), [n]);
  const cubic = useMemo(() => isCubic(n), [n]);
  const interprime = useMemo(() => getInterprimeInfo(n), [n]);
  const twinInfo = useMemo(() => getTwinPrimeInfo(n), [n]);

  const classification = useMemo(() => {
    if (n === 1) return "Unidade";
    if (prime) return "Número primo";
    if (square && cubic) return "6ª potência";
    if (square) return "Quadrado perfeito";
    if (cubic) return "Cubo perfeito";
    if (interprime.isInterprime) return "Interprimo";
    return "Número composto";
  }, [n, prime, square, cubic, interprime.isInterprime]);

  // Fast list for left number browser (1..1000)
  const browserItems = useMemo(() => {
    const out: { num: number; tau: number; isP: boolean; isSq: boolean }[] = [];
    const q = search.trim();
    for (let k = 1; k <= 1000; k++) {
      if (q && !String(k).includes(q)) continue;
      const isP = isPrime(k);
      const isSq = isSquare(k);
      if (filter === "primes" && !isP) continue;
      if (filter === "squares" && !isSq) continue;
      if (filter === "cubes" && !isCubic(k)) continue;
      if (filter === "interprimes" && !getInterprimeInfo(k).isInterprime) continue;
      if (filter === "twins" && !getTwinPrimeInfo(k).isTwinPrime) continue;
      out.push({ num: k, tau: getDivisores(k).length, isP, isSq });
      if (out.length >= visibleLimit) break;
    }
    return out;
  }, [search, filter, visibleLimit]);

  return (
    <div className="flex-1 flex overflow-hidden bg-[#080a10] text-slate-100">
      {/* Collapsible Left Natural Number Browser */}
      {browserOpen && (
        <aside className="w-60 shrink-0 bg-[#0d1018] border-r border-slate-800/90 flex flex-col overflow-hidden">
          <div className="p-3 border-b border-slate-800/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Naturais n ∈ ℕ⁺
              </span>
              <button
                type="button"
                onClick={() => setBrowserOpen(false)}
                className="text-slate-500 hover:text-slate-200 text-xs cursor-pointer"
                title="Recolher lista"
              >
                ◧
              </button>
            </div>
            <input
              type="number"
              min={1}
              max={1000000}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                const parsed = parseInt(e.target.value, 10);
                if (parsed >= 1 && parsed <= 1000000) setSelectedNatural(parsed);
              }}
              placeholder="Ir para n..."
              className="w-full px-2.5 py-1.5 rounded-md bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 outline-none focus:border-cyan-500"
            />
            <div className="flex flex-wrap gap-1 text-[10px] font-mono">
              {(
                [
                  ["all", "Todos"],
                  ["primes", "Primos"],
                  ["squares", "Quad."],
                  ["cubes", "Cubos"],
                  ["interprimes", "Inter."],
                  ["twins", "Gêmeos"],
                ] as [FilterType, string][]
              ).map(([f, lbl]) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`px-1.5 py-0.5 rounded border cursor-pointer transition ${
                    filter === f
                      ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/40"
                      : "bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5 font-mono text-xs">
            {browserItems.map((item) => (
              <button
                key={item.num}
                type="button"
                onClick={() => setSelectedNatural(item.num)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md cursor-pointer transition ${
                  item.num === n
                    ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/35 font-semibold"
                    : "text-slate-300 hover:bg-slate-900 border border-transparent"
                }`}
              >
                <span>
                  <span
                    className={`inline-block w-1.5 h-1.5 rounded-full mr-2 ${
                      item.isP
                        ? "bg-rose-400"
                        : item.isSq
                        ? "bg-lime-400"
                        : "bg-slate-600"
                    }`}
                  />
                  n = {item.num}
                </span>
                <span className="text-[10px] text-slate-500">|D|={item.tau}</span>
              </button>
            ))}
            {browserItems.length >= visibleLimit && visibleLimit < 1000 && (
              <button
                type="button"
                onClick={() => setVisibleLimit((v) => Math.min(1000, v + 200))}
                className="w-full py-1.5 text-[11px] text-cyan-400 hover:text-cyan-300 cursor-pointer"
              >
                Carregar mais...
              </button>
            )}
          </div>
        </aside>
      )}

      {/* Main Content Workspace (Faithful to Reference Layout) */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5">
        <div className="max-w-6xl mx-auto bg-[#0c0f17] border border-slate-800/80 rounded-2xl overflow-hidden flex flex-col">
          {/* Reference Header */}
          <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/70">
            <div className="flex items-center gap-3">
              {!browserOpen && (
                <button
                  type="button"
                  onClick={() => setBrowserOpen(true)}
                  className="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:border-cyan-500 text-xs cursor-pointer"
                  title="Mostrar lista de naturais"
                >
                  ☰
                </button>
              )}
              <div className="w-9 h-9 rounded-lg bg-cyan-500/20 border border-cyan-500/35 text-cyan-300 font-mono font-bold text-base flex items-center justify-center">
                n
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-white font-mono">n = {n}</h2>
                  <div className="flex items-center gap-1 ml-1">
                    <button
                      type="button"
                      onClick={() => setSelectedNatural(Math.max(1, n - 1))}
                      className="w-6 h-6 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-white text-xs cursor-pointer"
                      title="Anterior"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedNatural(n + 1)}
                      className="w-6 h-6 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-white text-xs cursor-pointer"
                      title="Próximo"
                    >
                      +
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-400">Explorador de propriedades numéricas</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openPhasesFromArithmetic(n)}
                className="px-3 py-1.5 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 text-teal-300 border border-teal-500/35 text-xs font-mono cursor-pointer transition"
              >
                {lang === "pt" ? "Ver fatores em fase →" : "View factors in phase →"}
              </button>
              {activePair && (
                <button
                  type="button"
                  onClick={() =>
                    sendGaussianToObservatory(
                      Number(trianglePoint.x.toFixed(4)),
                      Number(trianglePoint.y.toFixed(4)),
                      "zeta"
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/35 text-xs font-mono cursor-pointer transition"
                >
                  {lang === "pt" ? "Avaliar" : "Evaluate"} z = {Number(trianglePoint.x.toFixed(2))}{" "}
                  {trianglePoint.y >= 0 ? "+" : "−"} {Math.abs(Number(trianglePoint.y.toFixed(2)))}i{" "}
                  {lang === "pt" ? "no Observatory →" : "in Observatory →"}
                </button>
              )}
            </div>
          </div>

          {/* 4-Column KPI Strip (Reference Layout) */}
          <div className="px-5 pt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <KpiCard label="Divisores" value={divisores.length} />
            <KpiCard label="Pares" value={pares.length} />
            <KpiCard label="φ(n)" value={totient} />
            <KpiCard label="σ₁(n)" value={sigma1} />
          </div>

          {/* Clean Minimal Text Tabs (Reference Layout) */}
          <div className="px-5 pt-4 pb-3 border-b border-slate-800/60 flex flex-wrap items-center gap-5 text-sm">
            {(
              [
                ["geometry2d", "Geometria 2D"],
                ["trigonometry", "Trigonometria"],
                ["zeta", "Zeta"],
                ["shared", "Circunferências compartilhadas"],
                ["complete", "Visão completa"],
                ["von_neumann", "Ordinais (Von Neumann)"],
              ] as [ArithTab, string][]
            ).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`pb-1 cursor-pointer transition font-medium ${
                  activeTab === tab
                    ? "text-cyan-300 border-b-2 border-cyan-400"
                    : "text-slate-400 hover:text-slate-200 border-b-2 border-transparent"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Active Tab Body */}
          <div className="p-5 space-y-5">
            {activeTab === "geometry2d" && (
              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.32fr)_minmax(310px,0.88fr)] gap-4 items-start">
                {/* Left: 2D Divisor Geometry */}
                <DivisorGeometry2D
                  n={n}
                  selectedPairIndex={selectedPairIndex}
                  onSelectPairIndex={setSelectedPairIndex}
                  trianglePoint={trianglePoint}
                  onTrianglePointChange={setTrianglePoint}
                />

                {/* Right: 3D Orbital Representation + Selected Divisor Pair / Live Movable Triangle Panel */}
                <div className="space-y-4">
                  <OrbitalModel3D n={n} selectedPairIndex={selectedPairIndex} />

                  {/* Selected Divisor Pair & Live Movable Triangle Card (Reference Layout) */}
                  {activePair && (
                    <div className="bg-[#0e121b] border border-slate-800/90 rounded-xl p-4 space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm text-slate-300 font-medium">
                          {isExactActivePair ? "Par divisor selecionado" : "Triângulo móvel ativo"}
                        </span>
                        {!isExactActivePair && (
                          <button
                            type="button"
                            onClick={() =>
                              setTrianglePoint({ x: activePair.d, y: activePair.dBar })
                            }
                            className="text-[11px] font-mono text-cyan-400 hover:text-cyan-300 cursor-pointer"
                          >
                            Voltar a ({activePair.d}, {activePair.dBar})
                          </button>
                        )}
                      </div>

                      {/* Color-synchronized Pair Pills */}
                      <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                        {canonicalPairs.map((pair) => {
                          const isSelected = pair.index === activePair.index;
                          return (
                            <button
                              key={`${pair.d}-${pair.dBar}`}
                              type="button"
                              onClick={() => {
                                setSelectedPairIndex(pair.index);
                                setTrianglePoint({ x: pair.d, y: pair.dBar });
                              }}
                              className={`px-2.5 py-1 rounded-md border cursor-pointer transition flex items-center gap-1.5 ${
                                isSelected
                                  ? "bg-cyan-500/20 text-cyan-200 border-cyan-400/60 font-semibold"
                                  : "bg-slate-900/80 text-slate-300 border-slate-700/80 hover:border-slate-500"
                              }`}
                            >
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: pair.color }}
                              />
                              <span>
                                ({pair.d}, {pair.dBar})
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* KaTeX Core Formulas (simplified exact radicals whenever R is an integer!) */}
                      <div className="space-y-1.5 py-1">
                        <div>
                          <MathView
                            math={(() => {
                              const roundedR = Math.round(liveTri.R);
                              const isIntR =
                                isExactActivePair ||
                                (roundedR >= 1 && Math.abs(liveTri.R - roundedR) < 1e-4);
                              if (!isIntR) {
                                return `r = \\sqrt{${liveTri.R.toFixed(2)}} \\approx ${liveTri.r.toFixed(4)}`;
                              }
                              const intR = isExactActivePair ? activePair.R : roundedR;
                              const rNum = isExactActivePair ? activePair.r : Math.sqrt(intR);
                              const { coefficient, radicand } = simplifySqrt(intR);
                              const simplified = formatSqrtLatex(intR);
                              if (radicand === 1) {
                                return `r = \\sqrt{${intR}} = ${simplified}`;
                              }
                              if (coefficient > 1) {
                                return `r = \\sqrt{${intR}} = ${simplified} \\approx ${rNum.toFixed(4)}`;
                              }
                              return `r = ${simplified} \\approx ${rNum.toFixed(4)}`;
                            })()}
                            className="text-white text-base"
                          />
                        </div>
                        <div>
                          <MathView
                            math={
                              isExactActivePair
                                ? `\\theta = \\arctan\\left(${activePair.dBar}/${activePair.d}\\right) \\approx ${activePair.thetaDeg.toFixed(2)}^\\circ`
                                : `\\theta = \\operatorname{atan2}(${liveTri.y.toFixed(2)},\\, ${liveTri.x.toFixed(2)}) \\approx ${liveTri.thetaDeg.toFixed(2)}^\\circ`
                            }
                            className="text-slate-100 text-base"
                          />
                        </div>
                      </div>

                      {/* Live Trigonometric Ratios Grid */}
                      <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px]">
                        <div className="bg-slate-950/70 border border-slate-800 rounded-md px-2 py-1.5 text-center">
                          <div className="text-[10px] text-slate-500">sen(θ)</div>
                          <div className="text-cyan-300 font-semibold">{liveTri.sinT.toFixed(4)}</div>
                        </div>
                        <div className="bg-slate-950/70 border border-slate-800 rounded-md px-2 py-1.5 text-center">
                          <div className="text-[10px] text-slate-500">cos(θ)</div>
                          <div className="text-sky-300 font-semibold">{liveTri.cosT.toFixed(4)}</div>
                        </div>
                        <div className="bg-slate-950/70 border border-slate-800 rounded-md px-2 py-1.5 text-center">
                          <div className="text-[10px] text-slate-500">tan(θ)</div>
                          <div className="text-amber-300 font-semibold">
                            {liveTri.tanT === null ? "∞" : liveTri.tanT.toFixed(4)}
                          </div>
                        </div>
                      </div>

                      {/* Key-Value Geometric Metrics */}
                      <div className="pt-2 border-t border-slate-800/80 space-y-2 text-xs">
                        <MetricRow
                          label="Vértice P(x, y)"
                          value={`(${Number(liveTri.x.toFixed(2))}, ${Number(liveTri.y.toFixed(2))})`}
                        />
                        <MetricRow
                          label="Área retangular (|x·y|)"
                          value={
                            isExactActivePair
                              ? `${activePair.rectangleArea}`
                              : liveTri.rectArea.toFixed(2)
                          }
                        />
                        <MetricRow
                          label="Área triangular (|x·y| / 2)"
                          value={
                            isExactActivePair
                              ? Number.isInteger(activePair.triangleArea)
                                ? `${activePair.triangleArea}`
                                : activePair.triangleArea.toFixed(1)
                              : liveTri.triArea.toFixed(2)
                          }
                        />
                        <MetricRow
                          label="Norma R = x² + y²"
                          value={isExactActivePair ? `${activePair.R}` : liveTri.R.toFixed(2)}
                        />
                        <MetricRow
                          label="Normalização u = z / |z|"
                          value={`(${liveTri.unitX.toFixed(4)}, ${liveTri.unitY.toFixed(4)})`}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "trigonometry" && (
              <PairTriangleVisualizer
                key={n}
                n={n}
                pares={pares}
                initialPairIndex={selectedPairIndex}
              />
            )}

            {activeTab === "zeta" && (
              <RiemannZetaCard
                n={n}
                onOpenFloatingWindow={() => sendGaussianToObservatory(n, 0, "zeta")}
              />
            )}

            {activeTab === "shared" && <SharedCirclesExplorer />}

            {activeTab === "complete" && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(310px,0.85fr)] gap-4 items-start">
                  <DivisorGeometry2D
                    n={n}
                    selectedPairIndex={selectedPairIndex}
                    onSelectPairIndex={setSelectedPairIndex}
                    trianglePoint={trianglePoint}
                    onTrianglePointChange={setTrianglePoint}
                  />
                  <div className="space-y-4">
                    <OrbitalModel3D n={n} selectedPairIndex={selectedPairIndex} />
                    <SolutionsCards pares={pares} />
                  </div>
                </div>
                <PairTriangleVisualizer key={n} n={n} pares={pares} initialPairIndex={selectedPairIndex} />
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <PrimeFactorTree n={n} />
                  <div className="bg-[#0e121b] border border-slate-800/90 rounded-xl p-4 space-y-2.5 text-xs font-mono">
                    <div className="text-slate-200 font-semibold uppercase tracking-wider text-[11px]">
                      Relações de Primalidade (Interprimos & Primos Gêmeos)
                    </div>
                    <div className="text-slate-300">
                      Interprimo:{" "}
                      {interprime.isInterprime ? (
                        <span className="text-cyan-300">
                          Sim — ({interprime.p1} + {interprime.p2}) / 2 = {n}
                        </span>
                      ) : (
                        <span className="text-slate-500">Não</span>
                      )}
                    </div>
                    <div className="text-slate-300">
                      Primos gêmeos:{" "}
                      {twinInfo.isTwinPrime ? (
                        <span className="text-rose-300">
                          Sim — {twinInfo.twinPairsOfN.map(([p, q]) => `(${p}, ${q})`).join(", ")}
                        </span>
                      ) : twinInfo.isBetweenTwins ? (
                        <span className="text-amber-300">
                          Separa ({twinInfo.surroundingTwins?.[0]}, {twinInfo.surroundingTwins?.[1]})
                        </span>
                      ) : (
                        <span className="text-slate-400">
                          Mais próximo: ({twinInfo.nearestTwinPair[0]}, {twinInfo.nearestTwinPair[1]})
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <RiemannZetaCard
                  n={n}
                  onOpenFloatingWindow={() => sendGaussianToObservatory(n, 0, "zeta")}
                />
              </div>
            )}

            {activeTab === "von_neumann" && <VonNeumannMode />}
          </div>

          {/* Clean Reference Footer */}
          <div className="px-5 py-3 border-t border-slate-800/70 bg-[#0a0d14] flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="text-slate-400 truncate max-w-2xl">
              D({n}) = {"{"}
              {divisores.slice(0, 24).join(", ")}
              {divisores.length > 24 ? ", …" : ""}
              {"}"}
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-500/35">
              {classification}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

const KpiCard: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div className="bg-[#111520] border border-slate-800/80 rounded-xl px-4 py-3">
    <div className="text-xs text-slate-400">{label}</div>
    <div className="text-xl font-semibold font-mono text-cyan-400 mt-1">{value}</div>
  </div>
);

const MetricRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex items-center justify-between gap-2">
    <span className="text-slate-400">{label}</span>
    <span className="font-mono font-semibold text-slate-100">{value}</span>
  </div>
);
