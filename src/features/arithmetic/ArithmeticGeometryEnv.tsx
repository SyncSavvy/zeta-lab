import { EfficiencyCircle } from "./EfficiencyCircle";
import { PairLattice } from "./PairLattice";
import React, { useEffect, useMemo, useState } from "react";
import { useObservatory } from "../../state/ObservatoryContext";
import {
  formatSqrtLatex,
  getDivisores,
  getParesDivisores,
  simplifySqrt,
} from "../../math/divisor";
import { getNumberTraits } from "../../math/numberTraits";
import { NumberIndicators } from "./NumberIndicators";
import { eulerTotient } from "../../math/engine";
import {
  getCanonicalDivisorPairs,
} from "../../math/arithmeticGeometry";
import {
  formatFractionBigInt,
  type ArithmeticRepresentation,
} from "../../math/arithmeticTransformations";
import { DivisorGeometry2D, type TrianglePoint2D } from "./DivisorGeometry2D";
import { MultiplicativeSpaceView } from "./MultiplicativeSpaceView";
import { ArithmeticMatrixView } from "./ArithmeticMatrixView";
import { ChordInterferenceView } from "./ChordInterferenceView";
import { ArithmeticLayersView } from "./ArithmeticLayersView";
import { TrigonometricCircleView } from "./TrigonometricCircleView";
import { GaussianDoubleAngleView } from "./GaussianDoubleAngleView";
import { HyperbolicLogView } from "./HyperbolicLogView";
import { OrbitalModel3D } from "./OrbitalModel3D";
import { SharedCirclesExplorer } from "./SharedCirclesExplorer";
import { PairTriangleVisualizer } from "../../components/PairTriangleVisualizer";
import { extractDivisorPairPointers } from "../../math/trigonometryLab";
import { RiemannZetaCard } from "../../components/RiemannZetaCard";
import { SolutionsCards } from "../../components/SolutionsCards";
import { PrimeFactorTree } from "../../components/PrimeFactorTree";
import { Icon, NaturalInput, Tool } from "./GeometryControls";
import { RadiusExplorer } from "./RadiusExplorer";
import { SymmetricTrianglesView } from "./SymmetricTrianglesView";
import "./geometry.css";
import { MathView } from "../../components/MathView";

type ArithTab = "geometry2d" | "zeta" | "shared" | "complete";
type FilterType = "all" | "primes" | "squares" | "cubes" | "interprimes" | "twins" | "pythagorean";

export const ArithmeticGeometryEnv: React.FC = () => {
  const {
    lang,
    selectedPoint,
    selectedNatural: n,
    setSelectedNatural,
    selectedPairIndex,
    setSelectedPairIndex,
    arithmeticRep,
    setArithmeticRep,
    arithmeticCompareRep,
    setArithmeticCompareRep,
    sendGaussianToObservatory,
    openPhasesFromArithmetic,
    openTrigonometryFromPointer,
    continuousDynamics,
    patchContinuousDynamics,
  } = useObservatory();

  const [activeTab, setActiveTab] = useState<ArithTab>("geometry2d");
  const [browserOpen, setBrowserOpen] = useState(false);
  const [properties, setProperties] = useState(false);
  // Open the original plane by default; explicit #raios, #camadas, #eficiencia or #triangulos links opt in.
  const [euclideanSubMode, setEuclideanSubMode] = useState<"plane" | "radii" | "layers" | "triangles" | "efficiency">(() => {
    if (typeof window === "undefined") return "plane";
    const h = window.location.hash.split("?")[0];
    if (h === "#eficiencia") return "efficiency";
    if (h === "#raios") return "radii";
    if (h === "#camadas") return "layers";
    if (h === "#triangulos") return "triangles";
    return "plane";
  });
  const en = lang === "en";
  const tabs: [ArithTab, string][] = [
    ["geometry2d", en ? "2D geometry" : "Geometria 2D"],
    ["zeta", "Zeta"],
    ["shared", en ? "Shared circles" : "Circunferências compartilhadas"],
    ["complete", en ? "Full view" : "Visão completa"],
  ];
  useEffect(() => {
    const openGeometry = () => {
      const section = window.location.hash.split("?")[0];
      if (
        section === "#raios" ||
        section === "#plano" ||
        section === "#camadas" ||
        section === "#triangulos" || section === "#eficiencia" || section === "#semiprimos"
      ) {
        setActiveTab("geometry2d");
        setEuclideanSubMode(
          section === "#raios"
            ? "radii"
            : section === "#camadas"
            ? "layers"
            : section === "#eficiencia"
            ? "efficiency"
            : section === "#triangulos"
            ? "triangles"
            : "plane"
        );
      }
    };
    window.addEventListener("hashchange", openGeometry);
    return () => window.removeEventListener("hashchange", openGeometry);
  }, []);
  useEffect(() => {
    const section = window.location.hash.split("?")[0];
    if (
      section === "#raios" ||
      section === "#plano" ||
      section === "#camadas" ||
      section === "#triangulos" || section === "#eficiencia"
    ) {
      const target =
        euclideanSubMode === "radii"
          ? "raios"
          : euclideanSubMode === "layers"
          ? "camadas"
          : euclideanSubMode === "efficiency"
          ? "eficiencia"
          : euclideanSubMode === "triangles"
          ? "triangulos"
          : "plano";
      const params = new URLSearchParams(window.location.hash.split("?")[1]);
      const mode = target === "camadas" && params.get("mode");
      const path = target === "camadas" && params.get("path");
      const view = target === "raios" && params.get("view");
      const hash =
        `#${target}?n=${n}` +
        (mode ? `&mode=${encodeURIComponent(mode)}` : "") +
        (path === "natural" || path === "continuous" || path === "integers" || path === "pendulum" ? "&path=" + path : "") +
        (view === "escada" || view === "staircase" || view === "zeta" || view === "trapezios" ? `&view=${view}` : "");
      if (window.location.hash !== hash) window.history.replaceState(window.history.state, "", hash);
    }
  }, [n, euclideanSubMode]);
  useEffect(() => {
    if (arithmeticRep !== "multiplicative" && window.location.hash.split("?")[0] === "#semiprimos") {
      window.history.replaceState(window.history.state, "", `#plano?n=${n}`);
    }
  }, [arithmeticRep, n]);
  useEffect(() => {
    if (!browserOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setBrowserOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [browserOpen]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [visibleLimit, setVisibleLimit] = useState(120);

  const divisores = useMemo(() => getDivisores(n), [n]);
  const pares = useMemo(() => getParesDivisores(n), [n]);
  const canonicalPairs = useMemo(() => getCanonicalDivisorPairs(n), [n]);
  const [previewIndex, preview] = useState<number | null>(null);
  const activePair = canonicalPairs[previewIndex ?? selectedPairIndex] ?? canonicalPairs[0];

  // Freely movable triangle vertex synced to activePair when n or pair changes
  const [storedPoint, setTrianglePoint] = useState<TrianglePoint2D>(() => ({
    x: activePair?.d ?? 1,
    y: activePair?.dBar ?? n,
  }));

  useEffect(() => {
    preview(null);
    const pair = canonicalPairs[selectedPairIndex] ?? canonicalPairs[0];
    if (pair) {
      setTrianglePoint({ x: pair.d, y: pair.dBar });
    }
  }, [n, selectedPairIndex]);

  const trianglePoint = previewIndex !== null && activePair ? {x: activePair.d, y: activePair.dBar} : storedPoint;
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
  const traits = useMemo(() => getNumberTraits(n), [n]);
  const { interprime, twinInfo } = traits;
  const indicators = <NumberIndicators traits={traits} en={en} />;

  // Fast list for left number browser (1..1000) with rich arithmetic classification
  const browserItems = useMemo(() => {
    if (!browserOpen) return [];
    const out: {
      num: number;
      tau: number;
      isP: boolean;
      isSq: boolean;
      isCb: boolean;
      isInter: boolean;
      isTwin: boolean;
      pythCount: number;
    }[] = [];
    const q = search.trim();
    for (let k = 1; k <= 1000; k++) {
      if (q && !String(k).includes(q)) continue;
      const { flags, triples } = getNumberTraits(k);
      const { prime: isP, square: isSq, cubic: isCb, interprime: isInter, twin: isTwin } = flags;
      const pythCount = triples.length;
      if (filter === "primes" && !isP) continue;
      if (filter === "squares" && !isSq) continue;
      if (filter === "cubes" && !isCb) continue;
      if (filter === "interprimes" && !isInter) continue;
      if (filter === "twins" && !isTwin) continue;
      if (filter === "pythagorean" && pythCount === 0) continue;
      out.push({ num: k, tau: getDivisores(k).length, isP, isSq, isCb, isInter, isTwin, pythCount });
      if (out.length >= visibleLimit) break;
    }
    return out;
  }, [browserOpen, search, filter, visibleLimit]);

  return (
    <div className="geo-env flex-1 min-w-0 flex overflow-hidden bg-[#080a10] text-slate-100">
      {browserOpen && <button type="button" className="geo-scrim" aria-label="Fechar lista" onClick={() => setBrowserOpen(false)} />}
      {/* Collapsible Left Natural Number Browser */}
      {browserOpen && (
        <aside className="geo-browser w-60 shrink-0 bg-[#0d1018] border-r border-slate-800/90 flex flex-col overflow-hidden">
          <div className="p-3 border-b border-slate-800/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Naturais n ∈ ℕ⁺
              </span>
              <button
                type="button"
                onClick={() => setBrowserOpen(false)}
                className="text-slate-300 p-2 hover:text-white cursor-pointer"
                title="Recolher lista"
              >
                <Icon name="close" />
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
                  ["all", "Todos", "bg-cyan-500/25 text-cyan-200 border-cyan-400/70"],
                  ["pythagorean", "★ Pitag.", "bg-yellow-500/25 text-yellow-200 border-yellow-400/80"],
                  ["primes", "Primos", "bg-rose-500/25 text-rose-200 border-rose-400/70"],
                  ["twins", "Gêmeos", "bg-fuchsia-500/25 text-fuchsia-200 border-fuchsia-400/70"],
                  ["squares", "Quad.", "bg-lime-500/25 text-lime-200 border-lime-400/70"],
                  ["cubes", "Cubos", "bg-violet-500/25 text-violet-200 border-violet-400/70"],
                  ["interprimes", "Inter.", "bg-amber-500/25 text-amber-200 border-amber-400/70"],
                ] as [FilterType, string, string][]
              ).map(([f, lbl, activeCls]) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`px-1.5 py-0.5 rounded border cursor-pointer transition font-semibold ${
                    filter === f
                      ? activeCls
                      : "bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            {/* High-visibility color legend */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-[9.5px] font-mono text-slate-300">
              <span className="inline-flex items-center gap-1 text-yellow-300">
                <span className="text-[10px] leading-none">★</span>
                Pitag
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-rose-400 shadow-[0_0_6px_rgba(251,113,133,0.9)]" />
                Primo
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-fuchsia-400 shadow-[0_0_6px_rgba(232,121,249,0.9)]" />
                Gêmeo
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-lime-400 shadow-[0_0_6px_rgba(163,230,53,0.9)]" />
                Quad
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-violet-400 shadow-[0_0_6px_rgba(167,139,250,0.9)]" />
                Cubo
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]" />
                Inter
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.8)]" />
                Comp
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-1.5 space-y-1 font-mono text-xs">
            {browserItems.map((item) => {
              const isSelected = item.num === n;
              const style = item.isTwin
                ? {
                    dot: "bg-fuchsia-400 shadow-[0_0_8px_rgba(232,121,249,0.95)]",
                    row: "border-l-fuchsia-400 bg-fuchsia-500/12 text-fuchsia-100 hover:bg-fuchsia-500/20",
                    badge: "bg-fuchsia-500/25 text-fuchsia-200 border-fuchsia-400/50",
                    tag: "G",
                  }
                : item.isP
                ? {
                    dot: "bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.95)]",
                    row: "border-l-rose-400 bg-rose-500/12 text-rose-100 hover:bg-rose-500/20",
                    badge: "bg-rose-500/25 text-rose-200 border-rose-400/50",
                    tag: "P",
                  }
                : item.isSq
                ? {
                    dot: "bg-lime-400 shadow-[0_0_8px_rgba(163,230,53,0.95)]",
                    row: "border-l-lime-400 bg-lime-500/12 text-lime-100 hover:bg-lime-500/20",
                    badge: "bg-lime-500/25 text-lime-200 border-lime-400/50",
                    tag: item.isCb ? "⁶" : "²",
                  }
                : item.isCb
                ? {
                    dot: "bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.95)]",
                    row: "border-l-violet-400 bg-violet-500/12 text-violet-100 hover:bg-violet-500/20",
                    badge: "bg-violet-500/25 text-violet-200 border-violet-400/50",
                    tag: "³",
                  }
                : item.isInter
                ? {
                    dot: "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.95)]",
                    row: "border-l-amber-400 bg-amber-500/12 text-amber-100 hover:bg-amber-500/20",
                    badge: "bg-amber-500/25 text-amber-200 border-amber-400/50",
                    tag: "I",
                  }
                : {
                    dot: "bg-sky-400 shadow-[0_0_7px_rgba(56,189,248,0.85)]",
                    row: "border-l-sky-500/75 bg-sky-500/6 text-slate-200 hover:bg-sky-500/14",
                    badge: "bg-sky-500/20 text-sky-200 border-sky-400/40",
                    tag: "",
                  };

              return (
                <button
                  key={item.num}
                  type="button"
                  onClick={() => {
                    setSelectedNatural(item.num);
                    if (window.innerWidth < 1120) setBrowserOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md border border-l-[3px] cursor-pointer transition ${
                    isSelected
                      ? "bg-cyan-500/25 text-white border-cyan-400 border-l-cyan-300 font-bold shadow-[0_0_12px_rgba(34,211,238,0.22)]"
                      : `${style.row} border-slate-800/60`
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${style.dot}`} />
                    <span>n = {item.num}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {item.pythCount > 0 && (
                      <span
                        title={`${item.pythCount} terno(s) pitagórico(s)`}
                        className="px-1 py-0 rounded border border-yellow-400/60 bg-yellow-400/20 text-yellow-200 text-[9px] font-bold leading-tight shadow-[0_0_6px_rgba(250,204,21,0.35)]"
                      >
                        ★{item.pythCount > 1 ? item.pythCount : ""}
                      </span>
                    )}
                    {style.tag && (
                      <span
                        className={`px-1 py-0 rounded border text-[9px] font-bold leading-tight ${style.badge}`}
                      >
                        {style.tag}
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400">|D|={item.tau}</span>
                  </span>
                </button>
              );
            })}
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

      <div className="geo-scroll">
        <div className="geo-layout">
          <div className="geo-head">
            <Tool icon="list" label={en ? "Natural numbers" : "Lista de naturais"}
              pressed={browserOpen} onClick={() => setBrowserOpen(!browserOpen)} />
            <NaturalInput key={n} n={n} select={setSelectedNatural} en={en} />
            <div className="geo-presets">
              {[10, 16, 60, 360].map(k =>
                <button key={k} type="button" aria-pressed={n === k} onClick={() => setSelectedNatural(k)}>{k}</button>
              )}
            </div>
            <div className="geo-stats">
              <span>{en ? "Divisors" : "Divisores"} <b>{divisores.length}</b></span>
              <span>{en ? "Pairs" : "Pares"} <b>{pares.length}</b></span>
              <span>φ(n) <b>{totient}</b></span>
              <span>σ₁(n) <b>{sigma1}</b></span>
            </div>
            <button type="button" className="geo-more" aria-expanded={properties} onClick={() => setProperties(!properties)}>
              {en ? "Properties" : "Propriedades"} <Icon name="down" size={14} />
            </button>
          </div>
          {properties && <div className="geo-properties">
            <div className="geo-stats">
              <span>{en ? "Divisors" : "Divisores"} <b>{divisores.length}</b></span>
              <span>{en ? "Pairs" : "Pares"} <b>{pares.length}</b></span>
              <span>φ(n) <b>{totient}</b></span>
              <span>σ₁(n) <b>{sigma1}</b></span>
            </div>
            <p>{n === 1 && (en ? "Unit · " : "Unidade · ")}D({n}) = {"{"}{divisores.join(", ")}{"}"}</p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openPhasesFromArithmetic(n)}
                className="px-3 py-1.5 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 text-teal-300 border border-teal-500/35 text-xs font-mono cursor-pointer transition"
              >
                {lang === "pt" ? "Ver fatores em fase →" : "View factors in phase →"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const pts = extractDivisorPairPointers(n);
                  const target = pts[selectedPairIndex] ?? pts[0];
                  if (!target) return;
                  openTrigonometryFromPointer(
                    target,
                    {
                      fromEnv: "arithmetic",
                      hash: window.location.hash || `#plano?n=${n}`,
                      arithmeticRep,
                      euclideanSubMode,
                      selectedNatural: n,
                      continuousX: continuousDynamics.x,
                      layerA: target.layerA,
                      labelPt: `Geometria Aritmética (n = ${n})`,
                      labelEn: `Arithmetic Geometry (n = ${n})`,
                    },
                    "triangle"
                  );
                }}
                className="px-3 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/35 text-xs font-mono cursor-pointer transition"
              >
                {lang === "pt" ? "Analisar trigonometria →" : "Analyze trigonometry →"}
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
          </div>}
          <nav className="geo-tabs" aria-label={en ? "Arithmetic views" : "Vistas aritméticas"}>
            {tabs.map(([tab, label]) => (
              <button key={tab} type="button" onClick={() => setActiveTab(tab)} aria-pressed={activeTab === tab}>
                {label}
              </button>
            ))}
          </nav>
          <label className="geo-mobile-nav">
            <span>{tabs.find(([key]) => key === activeTab)?.[1]}</span>
            <Icon name="down" size={14} />
            <select value={activeTab} aria-label={en ? "Arithmetic views" : "Vistas aritméticas"}
              onChange={e => setActiveTab(e.target.value as ArithTab)}>
              {tabs.map(([tab, label]) => <option key={tab} value={tab}>{label}</option>)}
            </select>
          </label>
          <div className="geo-body">
            {activeTab !== "geometry2d" && indicators}
            {activeTab === "geometry2d" && (() => {
              const repOptions: { id: ArithmeticRepresentation; label: string; short: string }[] = [
                { id: "euclidean", label: en ? "Euclidean geometry" : "Geometria euclidiana", short: en ? "Plane & 3D" : "Plano e 3D" },
                { id: "hyperbolic", label: en ? "Hyperbolic & log" : "Hiperbólica e logarítmica", short: en ? "Hyperbolas" : "Hipérboles" },
                { id: "multiplicative", label: en ? "Multiplicative space Φ(n)" : "Espaço multiplicativo Φ(n)", short: "Espaço Φ(n)" },
                { id: "matrices", label: en ? "Arithmetic matrices M[n,p]" : "Matrizes aritméticas M[n,p]", short: en ? "Matrices" : "Matrizes" },
                { id: "interference", label: en ? "Chord interference (experimental)" : "Interferência das cordas (experimental)", short: en ? "Interference" : "Interferência" },
                { id: "trigonometric", label: en ? "Unit circle" : "Círculo trigonométrico", short: "Círculo S¹" },
                { id: "gaussian", label: en ? "Gaussian projection" : "Projeção gaussiana", short: "Gaussiana z²" },
              ];

              const renderRepresentation = (rep: ArithmeticRepresentation) => {
                if (rep === "euclidean") {
                  return (
                    <DivisorGeometry2D
                      n={n}
                      selectedPairIndex={activePair?.index ?? 0}
                      onSelectPairIndex={setSelectedPairIndex}
                      trianglePoint={trianglePoint}
                      onTrianglePointChange={setTrianglePoint}
                    />
                  );
                }
                if (rep === "multiplicative") {
                  return (
                    <MultiplicativeSpaceView
                      primary={arithmeticRep === "multiplicative"}
                      n={n}
                      selectedPairIndex={activePair?.index ?? 0}
                      onSelectPairIndex={setSelectedPairIndex}
                      onTrianglePointChange={setTrianglePoint}
                      onSelectNatural={setSelectedNatural}
                      observatoryPoint={selectedPoint}
                      en={en}
                    />
                  );
                }
                if (rep === "matrices") {
                  return (
                    <ArithmeticMatrixView
                      n={n}
                      onSelectNatural={setSelectedNatural}
                      en={en}
                    />
                  );
                }
                if (rep === "interference") {
                  return <ChordInterferenceView n={n} en={en} />;
                }
                if (rep === "trigonometric") {
                  return (
                    <TrigonometricCircleView
                      n={n}
                      selectedPairIndex={activePair?.index ?? 0}
                      onSelectPairIndex={setSelectedPairIndex}
                      trianglePoint={trianglePoint}
                      onTrianglePointChange={setTrianglePoint}
                    />
                  );
                }
                if (rep === "gaussian") {
                  return (
                    <GaussianDoubleAngleView
                      n={n}
                      selectedPairIndex={activePair?.index ?? 0}
                      onSelectPairIndex={setSelectedPairIndex}
                      onTrianglePointChange={setTrianglePoint}
                    />
                  );
                }
                return (
                  <HyperbolicLogView
                    n={n}
                    selectedPairIndex={activePair?.index ?? 0}
                    onSelectPairIndex={setSelectedPairIndex}
                    onTrianglePointChange={setTrianglePoint}
                    onSelectNatural={setSelectedNatural}
                  />
                );
              };

              const isComparing = arithmeticCompareRep !== null;

              const sideInspectorColumn = (
                <div
                  className={
                    isComparing
                      ? "grid grid-cols-1 lg:grid-cols-2 gap-4 items-start"
                      : "space-y-4"
                  }
                >
                  <OrbitalModel3D n={n} selectedPairIndex={activePair?.index ?? 0} en={en} />

                  {/* Selected Divisor Pair & Live Movable Triangle Card (Reference Layout + Unified Invariants) */}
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

                      {/* Color-synchronized Pair Pills (Pythagorean pairs highlighted in gold ★) */}
                      <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                        {canonicalPairs.map((pair) => {
                          const isSelected = pair.index === activePair.index;
                          return (
                            <button
                              key={`${pair.d}-${pair.dBar}`}
                              onMouseEnter={() => preview(pair.index)}
                              onMouseLeave={() => preview(null)}
                              onFocus={() => preview(pair.index)}
                              onBlur={() => preview(null)}
                              type="button"
                              onClick={() => {
                                setSelectedPairIndex(pair.index);
                                setTrianglePoint({ x: pair.d, y: pair.dBar });
                              }}
                              className={`px-2.5 py-1 rounded-md border cursor-pointer transition flex items-center gap-1.5 ${
                                pair.isPythagorean
                                  ? isSelected
                                    ? "bg-yellow-500/25 text-yellow-100 border-yellow-400 font-bold shadow-[0_0_12px_rgba(250,204,21,0.28)]"
                                    : "bg-yellow-500/12 text-yellow-200 border-yellow-500/55 hover:border-yellow-300 font-semibold"
                                  : isSelected
                                  ? "bg-cyan-500/20 text-cyan-200 border-cyan-400/60 font-semibold"
                                  : "bg-slate-900/80 text-slate-300 border-slate-700/80 hover:border-slate-500"
                              }`}
                            >
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{
                                  backgroundColor: pair.isPythagorean ? "#fde047" : pair.color,
                                }}
                              />
                              <span>
                                ({pair.d}, {pair.dBar})
                              </span>
                              {pair.isPythagorean && pair.pythagoreanC !== null && (
                                <span className="text-[10px] text-yellow-300 font-bold">
                                  ★ r={pair.pythagoreanC}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <PairLattice n={n} pairs={canonicalPairs} active={activePair} en={en}
                        preview={preview} select={pair => {
                          setSelectedPairIndex(pair.index);
                          setTrianglePoint({ x: pair.d, y: pair.dBar });
                        }} />

                      {/* Prominent Pythagorean Triple Callout Banner when active pair is Pythagorean */}
                      {isExactActivePair && activePair.isPythagorean && activePair.pythagoreanC !== null && (
                        <div className="rounded-lg bg-gradient-to-r from-yellow-500/18 via-amber-500/12 to-yellow-500/10 border border-yellow-400/55 px-3 py-2 font-mono text-xs space-y-0.5 shadow-[0_0_14px_rgba(250,204,21,0.14)]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-yellow-300 font-bold">
                              ★ Terno Pitagórico{" "}
                              {activePair.isPrimitivePythagorean
                                ? "Primitivo"
                                : `(${activePair.pythagoreanScale} × primitivo)`}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-yellow-400/20 border border-yellow-300/40 text-yellow-100 text-[10px] font-bold">
                              ({activePair.d}, {activePair.dBar}, {activePair.pythagoreanC})
                            </span>
                          </div>
                          <div className="text-[11px] text-amber-100/90">
                            {activePair.d}² + {activePair.dBar}² = {activePair.R} ={" "}
                            <strong className="text-yellow-300">{activePair.pythagoreanC}²</strong>
                            {!activePair.isPrimitivePythagorean && activePair.pythagoreanScale && (
                              <span className="text-amber-300/80 ml-1.5">
                                · {activePair.pythagoreanScale}·({activePair.d / activePair.pythagoreanScale},{" "}
                                {activePair.dBar / activePair.pythagoreanScale},{" "}
                                {activePair.pythagoreanC / activePair.pythagoreanScale})
                              </span>
                            )}
                          </div>
                        </div>
                      )}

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

                      {/* Key-Value Geometric & Unified Transformation Metrics */}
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
                        <MetricRow
                          label="Equilíbrio E = sin(2θ)"
                          value={
                            isExactActivePair
                              ? `${activePair.transformations.equilibrium.toFixed(4)} (${formatFractionBigInt(activePair.transformations.equilibriumFraction)})`
                              : Math.abs(Math.sin(2 * liveTri.thetaRad)).toFixed(4)
                          }
                        />
                        <MetricRow
                          label="Desproporção t = ln(b/a)"
                          value={
                            isExactActivePair
                              ? `${activePair.transformations.t.toFixed(4)} · cosh t = ${activePair.transformations.coshT.toFixed(3)}`
                              : Math.abs(liveTri.x) > 1e-6 && Math.abs(liveTri.y) > 1e-6
                              ? `${Math.log(Math.abs(liveTri.y / liveTri.x)).toFixed(4)}`
                              : "—"
                          }
                        />
                        {isExactActivePair && (
                          <MetricRow
                            label="Ponto racional w = e^(2iθ)"
                            value={`(${formatFractionBigInt(activePair.transformations.wReFraction)}, ${formatFractionBigInt(activePair.transformations.wImFraction)})`}
                          />
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );

              return (
                <div className="space-y-4">
                  <div className="geo-rep">
                    <label className="geo-picker">
                      <Icon name="plot" size={22} />
                      <span>{repOptions.find(o => o.id === arithmeticRep)?.label}</span>
                      <Icon name="down" />
                      <select aria-label={en ? "Representation" : "Representação"} value={arithmeticRep}
                        onChange={e => {
                          const rep = e.target.value as ArithmeticRepresentation;
                          if (arithmeticCompareRep === rep) setArithmeticCompareRep(arithmeticRep);
                          setArithmeticRep(rep);
                        }}>
                        {repOptions.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
                      </select>
                    </label>
                    <div className="geo-switch flex-wrap">
                      <button
                        type="button"
                        aria-pressed={arithmeticRep === "euclidean" && euclideanSubMode === "plane"}
                        onClick={() => {
                          setArithmeticRep("euclidean");
                          setEuclideanSubMode("plane");
                        }}
                      >
                        {en ? "Plane & 3D" : "Plano e 3D"}
                      </button>
                      <button
                        type="button"
                        aria-pressed={arithmeticRep === "euclidean" && euclideanSubMode === "radii" && !isComparing}
                        onClick={() => {
                          setArithmeticRep("euclidean");
                          setArithmeticCompareRep(null);
                          setEuclideanSubMode("radii");
                        }}
                      >
                        {en ? "Radii" : "Raios"}
                      </button>
                      <button
                        type="button"
                        aria-pressed={arithmeticRep === "euclidean" && euclideanSubMode === "layers" && !isComparing}
                        onClick={() => {
                          setArithmeticRep("euclidean");
                          setArithmeticCompareRep(null);
                          setEuclideanSubMode("layers");
                        }}
                      >
                        {en ? "Arithmetic Layers" : "Camadas Aritméticas"}
                      </button>
                      <button
                        type="button"
                        aria-pressed={arithmeticRep === "euclidean" && euclideanSubMode === "triangles" && !isComparing}
                        onClick={() => {
                          setArithmeticRep("euclidean");
                          setArithmeticCompareRep(null);
                          setEuclideanSubMode("triangles");
                          if (typeof window !== "undefined") {
                            window.history.replaceState(window.history.state, "", `#triangulos?n=${n}`);
                          }
                        }}
                      >
                        {en ? "Symmetric Triangles" : "Triângulos simétricos"}
                      </button>
                      <button
                        type="button"
                        aria-pressed={arithmeticRep === "euclidean" && euclideanSubMode === "efficiency" && !isComparing}
                        onClick={() => {
                          setArithmeticRep("euclidean");
                          setArithmeticCompareRep(null);
                          setEuclideanSubMode("efficiency");
                          if (typeof window !== "undefined") {
                            window.history.replaceState(window.history.state, "", `#eficiencia?n=${n}`);
                          }
                        }}
                      >
                        {en ? "Multiplicative efficiency" : "Eficiência multiplicativa"}
                      </button>
                      <button
                        type="button"
                        aria-pressed={arithmeticRep === "hyperbolic"}
                        onClick={() => {
                          setEuclideanSubMode("plane");
                          if (arithmeticCompareRep === "hyperbolic") setArithmeticCompareRep(arithmeticRep);
                          setArithmeticRep("hyperbolic");
                        }}
                      >
                        {en ? "Hyperbolas" : "Hipérboles"}
                      </button>
                      <button
                        type="button"
                        aria-pressed={arithmeticRep === "multiplicative"}
                        onClick={() => {
                          setEuclideanSubMode("plane");
                          if (arithmeticCompareRep === "multiplicative") setArithmeticCompareRep(arithmeticRep);
                          setArithmeticRep("multiplicative");
                        }}
                      >
                        {en ? "Φ(n) Space" : "Espaço Φ(n)"}
                      </button>
                      <button
                        type="button"
                        aria-pressed={arithmeticRep === "matrices"}
                        onClick={() => {
                          setEuclideanSubMode("plane");
                          if (arithmeticCompareRep === "matrices") setArithmeticCompareRep(arithmeticRep);
                          setArithmeticRep("matrices");
                        }}
                      >
                        {en ? "Matrices" : "Matrizes"}
                      </button>
                      <button
                        type="button"
                        aria-pressed={arithmeticRep === "interference"}
                        onClick={() => {
                          setEuclideanSubMode("plane");
                          if (arithmeticCompareRep === "interference") setArithmeticCompareRep(arithmeticRep);
                          setArithmeticRep("interference");
                        }}
                      >
                        {en ? "Interference" : "Interferência"}
                      </button>
                    </div>
                    {arithmeticRep === "euclidean" && !isComparing && <div className="geo-presets geo-mobile-examples">
                      {[10, 16, 60].map(k =>
                        <button key={k} type="button" aria-pressed={n === k} onClick={() => setSelectedNatural(k)}>{k}</button>
                      )}
                    </div>}
                    <div className="geo-compare">
                      <Tool icon="compare" label={en ? "Compare two views" : "Comparar duas vistas"}
                        pressed={isComparing} onClick={() => setArithmeticCompareRep(isComparing ? null :
                          (arithmeticRep === "euclidean" ? "hyperbolic" : "euclidean"))}>
                        <span>{en ? "Compare views" : "Comparar vistas"}</span>
                      </Tool>
                      {isComparing && <select value={arithmeticCompareRep}
                        onChange={e => setArithmeticCompareRep(e.target.value as ArithmeticRepresentation)}
                        aria-label={en ? "Second view" : "Segunda representação para comparação"}>
                        {repOptions.filter(o => o.id !== arithmeticRep).map(o =>
                          <option key={o.id} value={o.id}>{o.label}</option>
                        )}
                      </select>}
                    </div>
                  </div>
                  {indicators}
                  {arithmeticRep === "euclidean" && euclideanSubMode === "radii" && !isComparing ? (
                    <RadiusExplorer
                      n={n}
                      pairs={canonicalPairs}
                      selectNatural={setSelectedNatural}
                      en={en}
                      onOpenInterference={() => {
                        setEuclideanSubMode("plane");
                        setArithmeticRep("interference");
                      }}
                      onOpenPendulumZeta={(targetN) => {
                        setSelectedNatural(targetN);
                        if (typeof window !== "undefined") {
                          window.history.replaceState(
                            window.history.state,
                            "",
                            `#camadas?n=${targetN}&path=pendulum`
                          );
                        }
                        setEuclideanSubMode("layers");
                      }}
                    />
                  ) : arithmeticRep === "euclidean" && euclideanSubMode === "efficiency" && !isComparing ? (
                    <EfficiencyCircle pairs={canonicalPairs} selected={selectedPairIndex}
                      onSelect={setSelectedPairIndex} en={en} />
                  ) : arithmeticRep === "euclidean" && euclideanSubMode === "triangles" && !isComparing ? (
                    <SymmetricTrianglesView
                      n={n}
                      selectedPairIndex={selectedPairIndex}
                      onSelectNatural={setSelectedNatural}
                      onSelectPairIndex={setSelectedPairIndex}
                      onOpenInPendulums={(lengthMode, layerA) => {
                        patchContinuousDynamics({
                          x: Math.max(1, Math.min(1000, n)),
                          playing: false,
                          grid: "integer",
                          lengthMode,
                          focusLayer: layerA,
                        });
                        if (typeof window !== "undefined") {
                          window.history.replaceState(
                            window.history.state,
                            "",
                            `#camadas?n=${n}&path=continuous`
                          );
                        }
                        setEuclideanSubMode("layers");
                      }}
                      onOpenInLayers={(displayMode, layerA) => {
                        const pair = getCanonicalDivisorPairs(n).find((p) => p.d === layerA);
                        if (pair) setSelectedPairIndex(pair.index);
                        if (typeof window !== "undefined") {
                          window.history.replaceState(
                            window.history.state,
                            "",
                            `#camadas?n=${n}&mode=${encodeURIComponent(displayMode)}`
                          );
                        }
                        setEuclideanSubMode("layers");
                      }}
                      onOpenInRadii={() => {
                        if (typeof window !== "undefined") {
                          window.history.replaceState(window.history.state, "", `#raios?n=${n}`);
                        }
                        setEuclideanSubMode("radii");
                      }}
                      en={en}
                    />
                  ) : arithmeticRep === "euclidean" && euclideanSubMode === "layers" && !isComparing ? (
                    <ArithmeticLayersView
                      globalN={n}
                      initialLayer={canonicalPairs[selectedPairIndex]?.d ?? 1}
                      onSelectGlobalN={(value, layer) => {
                        setSelectedNatural(value);
                        if (layer) {
                          const pair = getCanonicalDivisorPairs(value).find(p => p.d === layer);
                          if (pair) setSelectedPairIndex(pair.index);
                        }
                      }}
                      en={en}
                    />
                  ) : isComparing ? (
                    /* Synchronized Dual Comparison Layout: Two Representations Side by Side + Inspector Below */
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
                        {renderRepresentation(arithmeticRep)}
                        {renderRepresentation(arithmeticCompareRep)}
                      </div>
                      {sideInspectorColumn}
                    </div>
                  ) : (
                    /* Default Single Representation Layout preserving exact Reference proportions */
                    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.32fr)_minmax(310px,0.88fr)] gap-4 items-start">
                      {renderRepresentation(arithmeticRep)}
                      {sideInspectorColumn}
                    </div>
                  )}
                </div>
              );
            })()}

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
                    selectedPairIndex={activePair?.index ?? 0}
                    onSelectPairIndex={setSelectedPairIndex}
                    trianglePoint={trianglePoint}
                    onTrianglePointChange={setTrianglePoint}
                  />
                  <div className="space-y-4">
                    <OrbitalModel3D n={n} selectedPairIndex={activePair?.index ?? 0} en={en} />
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

          </div>

        </div>
      </div>
    </div>
  );
};

const MetricRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex items-center justify-between gap-2">
    <span className="text-slate-400">{label}</span>
    <span className="font-mono font-semibold text-slate-100">{value}</span>
  </div>
);
