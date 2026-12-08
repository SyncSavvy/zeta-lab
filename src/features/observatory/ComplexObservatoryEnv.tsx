import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ColorStyle, Complex, FunctionId } from "../../types/math";
import { useObservatory } from "../../state/ObservatoryContext";
import {
  evaluateFunctionFast,
  FUNCTION_LIST,
  FUNCTION_REGISTRY,
} from "../../math/functionRegistry";
import {
  type ComplexFieldGrid,
  drawPhaseLegendWheel,
} from "../../math/domainColoring";
import {
  findGramPointsInRange,
  findZerosInRange,
  hardyZ,
  KNOWN_ZEROS,
  thetaRS,
  zetaRaw,
} from "../../math/specialFunctions";
import { waveContribLogU } from "../../math/numberTheory";
import { DomainCanvas2D } from "./DomainCanvas2D";
import { Landscape3D } from "./Landscape3D";
import { ComplexInspectorPanel } from "./ComplexInspectorPanel";
import { MappingAndArgTool } from "./MappingAndArgTool";
import { RiemannSphereView } from "./RiemannSphereView";
import { ScientificChart, type ChartSeries } from "../../components/ScientificChart";
import { MathView } from "../../components/MathView";
import { t as tr } from "../../i18n/translations";

type ObservatoryViewMode = "2d" | "3d" | "compare" | "mapping" | "sphere";

export const ComplexObservatoryEnv: React.FC = () => {
  const {
    lang,
    activeFunction,
    setActiveFunction,
    compareFunction,
    setCompareFunction,
    viewport,
    setViewport,
    aspectLock,
    setAspectLock,
    showMirror,
    setShowMirror,
    colorStyle,
    setColorStyle,
    modContours,
    setModContours,
    phaseRays,
    setPhaseRays,
    reliefLighting,
    setReliefLighting,
    contrast,
    setContrast,
    resolution,
    setResolution,
    overlays,
    toggleOverlay,
    selectedPoint,
    setSelectedPoint,
    pinnedPoints,
    pinPoint,
    flyToComplex,
    inspectorOpen,
    setInspectorOpen,
    inspectorWidth,
    setInspectorWidth,
    setComputeMetrics,
  } = useObservatory();

  const [viewMode, setViewMode] = useState<ObservatoryViewMode>("2d");
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(true);
  const [hoverPoint, setHoverPoint] = useState<Complex | null>(null);
  const [chartHoverT, setChartHoverT] = useState<number | null>(null);
  const [latestField, setLatestField] = useState<ComplexFieldGrid | null>(null);
  const [zeroFilter, setZeroFilter] = useState("");
  const [showFnInfo, setShowFnInfo] = useState(false);

  // Critical line chart toggles
  const [traceAbs, setTraceAbs] = useState(true);
  const [traceHardyZ, setTraceHardyZ] = useState(true);
  const [traceReIm, setTraceReIm] = useState(false);
  const [traceGram, setTraceGram] = useState(true);
  const [traceWaves, setTraceWaves] = useState(false);
  const [waveCount, setWaveCount] = useState(10);
  const [waveIndividual, setWaveIndividual] = useState(false);

  const legendCanvasRef = useRef<HTMLCanvasElement>(null);
  const fnMeta = FUNCTION_REGISTRY[activeFunction];

  const shading = useMemo(
    () => ({ colorStyle, modContours, phaseRays, reliefLighting, contrast }),
    [colorStyle, modContours, phaseRays, reliefLighting, contrast]
  );

  // Draw Phase & Modulus Legend Wheel
  useEffect(() => {
    if (legendCanvasRef.current) {
      drawPhaseLegendWheel(legendCanvasRef.current, colorStyle, 118);
    }
  }, [colorStyle, leftSidebarOpen]);

  const handleFieldReady = useCallback(
    (
      field: ComplexFieldGrid,
      meta: { elapsedMs: number; workersUsed: number; isPreview: boolean }
    ) => {
      setLatestField(field);
      setComputeMetrics({
        taskName: `${FUNCTION_REGISTRY[activeFunction].symbol} Domain`,
        status: meta.isPreview ? "preview" : "ready",
        elapsedMs: Math.round(meta.elapsedMs),
        resolution: `${field.resX}×${field.resY}`,
        workersUsed: meta.workersUsed,
        sampleCount: field.resX * field.resY,
        method: FUNCTION_REGISTRY[activeFunction].methodDescription,
        precisionNote: "Float64",
      });
    },
    [activeFunction, setComputeMetrics]
  );

  // Critical Line Series (explicitly Re(s) = 1/2 for ζ, or active function along Re(s) = selectedPoint.re)
  const criticalLineData = useMemo(() => {
    const tMin = Math.max(-350, viewport.imMin);
    const tMax = Math.min(350, viewport.imMax);
    if (tMax <= tMin) return { series: [] as ChartSeries[], isCriticalLine: true };

    const steps = Math.min(480, Math.max(220, Math.round((tMax - tMin) * 8)));
    const isZeta = activeFunction === "zeta";
    const sigmaEval = isZeta ? 0.5 : selectedPoint.re;

    const ts: number[] = [];
    const absPos: (number | null)[] = [];
    const absNeg: (number | null)[] = [];
    const hzVals: (number | null)[] = [];
    const reVals: (number | null)[] = [];
    const imVals: (number | null)[] = [];

    for (let i = 0; i <= steps; i++) {
      const tVal = tMin + ((tMax - tMin) * i) / steps;
      ts.push(tVal);
      const [zr, zi] = isZeta
        ? zetaRaw(0.5, tVal)
        : evaluateFunctionFast(activeFunction, sigmaEval, tVal);
      const mag = Math.hypot(zr, zi);
      const safeMag = Number.isFinite(mag) && mag < 20 ? mag : null;
      absPos.push(safeMag);
      absNeg.push(safeMag !== null ? -safeMag : null);
      reVals.push(Number.isFinite(zr) && Math.abs(zr) < 20 ? zr : null);
      imVals.push(Number.isFinite(zi) && Math.abs(zi) < 20 ? zi : null);
      if (isZeta) {
        const th = thetaRS(tVal);
        const hz = Math.cos(th) * zr - Math.sin(th) * zi;
        hzVals.push(Number.isFinite(hz) && Math.abs(hz) < 20 ? hz : null);
      }
    }

    const series: ChartSeries[] = [];
    if (traceAbs) {
      series.push({
        id: "abs-pos",
        label: isZeta ? "+|ζ(½+it)|" : `+|${fnMeta.symbol}|`,
        color: "#60a5fa",
        xs: ts,
        ys: absPos,
        lineWidth: 1.7,
      });
      if (isZeta) {
        series.push({
          id: "abs-neg",
          label: "−|ζ(½+it)|",
          color: "#60a5fa",
          xs: ts,
          ys: absNeg,
          lineWidth: 1.3,
          opacity: 0.6,
        });
      }
    }
    if (isZeta && traceHardyZ) {
      series.push({
        id: "hardy-z",
        label: "Hardy Z(t) ∈ ℝ",
        color: "#57f2c4",
        xs: ts,
        ys: hzVals,
        lineWidth: 1.8,
      });
    }
    if (traceReIm || !isZeta) {
      series.push(
        {
          id: "re-line",
          label: `Re ${fnMeta.symbol}`,
          color: "#fb7185",
          xs: ts,
          ys: reVals,
          lineWidth: 1.5,
        },
        {
          id: "im-line",
          label: `Im ${fnMeta.symbol}`,
          color: "#818cf8",
          xs: ts,
          ys: imVals,
          lineWidth: 1.5,
        }
      );
    }

    if (isZeta) {
      const zeros = findZerosInRange(tMin, tMax);
      if (zeros.length > 0) {
        series.push({
          id: "zeros-pts",
          label: "Zeros ρₙ",
          color: "#57f2c4",
          xs: zeros,
          ys: zeros.map(() => 0),
          mode: "markers",
          markerRadius: 4.5,
        });
      }
      if (traceGram) {
        const grams = findGramPointsInRange(tMin, tMax);
        if (grams.length > 0) {
          series.push({
            id: "gram-pts",
            label: "Pts de Gram",
            color: "#fbbf24",
            xs: grams.map((g) => g.t),
            ys: grams.map((g) => (traceHardyZ ? hardyZ(g.t) : 0)),
            mode: "markers",
            markerShape: "diamond",
            markerRadius: 4.2,
          });
        }
      }
    }

    return { series, isCriticalLine: isZeta, sigmaEval };
  }, [
    viewport.imMin,
    viewport.imMax,
    activeFunction,
    selectedPoint.re,
    traceAbs,
    traceHardyZ,
    traceReIm,
    traceGram,
    fnMeta.symbol,
  ]);

  // Output Trajectory f(σ + it) (Explicitly distinguishes critical line σ = 0.5 vs arbitrary σ!)
  const trajectoryData = useMemo(() => {
    const sigma = selectedPoint.re;
    const isCritical = Math.abs(sigma - 0.5) < 1e-4;
    const tMin = Math.max(-200, viewport.imMin);
    const tMax = Math.min(200, viewport.imMax);
    const tMid = 0.5 * (tMin + tMax);
    const lo = tMax - tMin > 46 ? tMid - 23 : tMin;
    const hi = tMax - tMin > 46 ? tMid + 23 : tMax;

    const steps = 380;
    const xs: number[] = [];
    const ys: (number | null)[] = [];
    for (let i = 0; i <= steps; i++) {
      const tVal = lo + ((hi - lo) * i) / steps;
      const [wr, wi] = evaluateFunctionFast(activeFunction, sigma, tVal);
      if (Number.isFinite(wr) && Number.isFinite(wi) && Math.hypot(wr, wi) < 25) {
        xs.push(wr);
        ys.push(wi);
      } else {
        xs.push(0);
        ys.push(null);
      }
    }
    const [selWr, selWi] = evaluateFunctionFast(activeFunction, selectedPoint.re, selectedPoint.im);
    return {
      sigma,
      isCritical,
      series: [
        {
          id: "traj",
          label: `${fnMeta.symbol} (σ = ${sigma.toFixed(3)})`,
          color: isCritical ? "#57f2c4" : "#38bdf8",
          xs,
          ys,
          lineWidth: 1.6,
        },
        {
          id: "orig",
          label: "Origem (0, 0)",
          color: "#fb7185",
          xs: [0],
          ys: [0],
          mode: "markers" as const,
          markerShape: "cross" as const,
          markerRadius: 5.5,
        },
      ],
      selectedImage:
        Number.isFinite(selWr) && Math.hypot(selWr, selWi) < 25
          ? { x: selWr, y: selWi, color: "#fbbf24" }
          : null,
    };
  }, [activeFunction, selectedPoint, viewport.imMin, viewport.imMax, fnMeta.symbol]);

  // Wave superposition series W(u, γ)
  const waveSeries = useMemo(() => {
    if (!traceWaves) return [] as ChartSeries[];
    const nSamples = 520;
    const uMin = -12;
    const uMax = 12;
    const us: number[] = [];
    const sum = new Float64Array(nSamples);
    for (let i = 0; i < nSamples; i++) us.push(uMin + ((uMax - uMin) * i) / (nSamples - 1));

    const out: ChartSeries[] = [];
    const nActual = Math.min(waveCount, KNOWN_ZEROS.length);
    for (let zi = 0; zi < nActual; zi++) {
      const gamma = KNOWN_ZEROS[zi];
      const wy: number[] = [];
      for (let i = 0; i < nSamples; i++) {
        const w = waveContribLogU(us[i], gamma);
        sum[i] += w;
        if (waveIndividual) wy.push(w);
      }
      if (waveIndividual && zi < 12) {
        out.push({
          id: `w-${zi}`,
          label: `γ${zi + 1}`,
          color: "rgba(87, 242, 196, 0.28)",
          xs: us,
          ys: wy,
          lineWidth: 1,
        });
      }
    }
    out.push({
      id: "w-sum",
      label: `Σ W(u, γ) (N=${nActual})`,
      color: "#57f2c4",
      xs: us,
      ys: Array.from(sum),
      lineWidth: 2.1,
    });
    return out;
  }, [traceWaves, waveCount, waveIndividual]);

  // Resizable Inspector drag handle
  const startResizeInspector = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = inspectorWidth;
    const onMove = (ev: MouseEvent) => {
      const next = Math.max(260, Math.min(540, startW + (startX - ev.clientX)));
      setInspectorWidth(next);
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const filteredZeros = useMemo(() => {
    const q = zeroFilter.trim().toLowerCase();
    return KNOWN_ZEROS.map((gamma, idx) => ({ num: idx + 1, gamma })).filter(
      ({ num, gamma }) => !q || `#${num} ${gamma.toFixed(6)}`.toLowerCase().includes(q)
    );
  }, [zeroFilter]);

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#080a10] text-slate-100">
      {/* Sub-toolbar: Function Registry Selector + View Mode + Quick Actions */}
      <div className="px-3.5 py-2 border-b border-slate-800/80 bg-[#0d1018] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLeftSidebarOpen((v) => !v)}
            className="px-2 py-1 rounded-md bg-slate-900 border border-slate-800 text-slate-300 hover:border-cyan-500/50 text-xs font-mono cursor-pointer"
            title="Alternar painel lateral"
          >
            {leftSidebarOpen ? "◧" : "☰"}
          </button>

          {/* Function Selector */}
          <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 font-mono">
              f(s)
            </span>
            <select
              value={activeFunction}
              onChange={(e) => setActiveFunction(e.target.value as FunctionId, false)}
              className="bg-transparent text-xs font-mono font-semibold text-cyan-300 outline-none cursor-pointer"
            >
              {FUNCTION_LIST.map((fn) => (
                <option key={fn.id} value={fn.id} className="bg-slate-950 text-slate-200">
                  {fn.symbol} — {lang === "pt" ? fn.namePt : fn.nameEn}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowFnInfo((v) => !v)}
              className="text-[11px] text-slate-400 hover:text-cyan-300 px-1 cursor-pointer"
              title="Metadados da função ativa"
            >
              ⓘ
            </button>
          </div>

          {/* View Mode Segmented Switcher */}
          <div className="flex items-center p-0.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono">
            {(
              [
                ["2d", tr(lang, "view2d")],
                ["3d", tr(lang, "view3d")],
                ["compare", tr(lang, "viewCompare")],
                ["mapping", tr(lang, "viewMapping")],
                ["sphere", tr(lang, "viewSphere")],
              ] as [ObservatoryViewMode, string][]
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setViewMode(m);
                  if (m === "compare" && !compareFunction) {
                    setCompareFunction(activeFunction === "zeta" ? "eta" : "zeta");
                  }
                }}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
                  viewMode === m
                    ? "bg-cyan-500/20 text-cyan-300 font-semibold border border-cyan-500/35"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Right Quick Controls */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
          {viewMode === "compare" && (
            <select
              value={compareFunction ?? "eta"}
              onChange={(e) => setCompareFunction(e.target.value as FunctionId)}
              className="bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-xs text-teal-300 outline-none"
            >
              {FUNCTION_LIST.map((fn) => (
                <option key={fn.id} value={fn.id} className="bg-slate-950">
                  vs {fn.symbol}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setAspectLock(!aspectLock)}
            className={`px-2 py-1 rounded-md border cursor-pointer transition ${
              aspectLock
                ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300"
                : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"
            }`}
          >
            {tr(lang, "conformal")}
          </button>

          {fnMeta.supportsFunctionalMirror && (
            <button
              type="button"
              onClick={() => setShowMirror(!showMirror)}
              className={`px-2 py-1 rounded-md border cursor-pointer transition ${
                showMirror
                  ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                  : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"
              }`}
            >
              {tr(lang, "mirrorBtn")}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const p = fnMeta.presets[0];
              if (p) {
                setViewport(p.viewport);
                setAspectLock(p.aspectLock);
              }
            }}
            className="px-2 py-1 rounded-md bg-slate-900 border border-slate-800 text-slate-300 hover:border-cyan-500/50 cursor-pointer"
          >
            {tr(lang, "reset")}
          </button>

          <button
            type="button"
            onClick={() => setInspectorOpen(!inspectorOpen)}
            className={`px-2 py-1 rounded-md border cursor-pointer transition ${
              inspectorOpen
                ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300"
                : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"
            }`}
          >
            {inspectorOpen ? tr(lang, "collapseInspector") : tr(lang, "showInspector")}
          </button>
        </div>
      </div>

      {/* Collapsible Function Metadata Banner */}
      {showFnInfo && (
        <div className="px-4 py-2.5 bg-[#101522] border-b border-slate-800 text-xs grid grid-cols-1 md:grid-cols-4 gap-3 shrink-0">
          <div>
            <div className="text-slate-400 text-[10px] uppercase font-mono">Expressão & Domínio</div>
            <div className="flex items-center gap-2 mt-0.5">
              <MathView math={fnMeta.latex} className="text-cyan-300 text-sm" />
              <span className="font-mono text-slate-300">em {fnMeta.domainDescription}</span>
            </div>
            <p className="text-slate-400 text-[11px] mt-1">
              {lang === "pt" ? fnMeta.descriptionPt : fnMeta.descriptionEn}
            </p>
          </div>
          <div>
            <div className="text-slate-400 text-[10px] uppercase font-mono">Zeros & Polos</div>
            <p className="text-[11px] text-slate-300 mt-0.5">{fnMeta.zerosDescription}</p>
            <p className="text-[11px] text-rose-300/90 mt-1">{fnMeta.polesDescription}</p>
          </div>
          <div>
            <div className="text-slate-400 text-[10px] uppercase font-mono">Simetrias & Método</div>
            <p className="text-[11px] font-mono text-teal-300 mt-0.5">{fnMeta.symmetries.join(" · ")}</p>
            <p className="text-[11px] text-slate-400 mt-1">{fnMeta.methodDescription}</p>
          </div>
          <div>
            <div className="text-slate-400 text-[10px] uppercase font-mono">Limitações & Referências</div>
            <p className="text-[11px] text-amber-300/90 mt-0.5">{fnMeta.numericalLimitations}</p>
            <p className="text-[10.5px] text-slate-500 mt-1">{fnMeta.references.join(" · ")}</p>
          </div>
        </div>
      )}

      {/* Main 3-Pane Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Contextual Sidebar */}
        {leftSidebarOpen && (
          <aside className="w-72 shrink-0 bg-[#0e111a] border-r border-slate-800/90 overflow-y-auto p-3 space-y-4 text-xs">
            {/* Presets */}
            <section className="space-y-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {tr(lang, "presetsTitle")}
              </h4>
              <div className="grid grid-cols-2 gap-1.5">
                {fnMeta.presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setViewport(p.viewport);
                      setAspectLock(p.aspectLock);
                    }}
                    className="p-2 rounded-md bg-slate-950/70 border border-slate-800 hover:border-cyan-500/50 text-left cursor-pointer transition"
                  >
                    <div className="text-[11px] font-medium text-slate-200 truncate">
                      {lang === "pt" ? p.labelPt : p.labelEn}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 truncate">{p.subtitle}</div>
                  </button>
                ))}
              </div>
            </section>

            {/* Shading Styles & Overlays */}
            <section className="space-y-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {tr(lang, "shadingTitle")}
              </h4>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ["wegert", tr(lang, "styleWegert")],
                    ["relief", tr(lang, "styleRelief")],
                    ["spectrum", tr(lang, "styleSpectrum")],
                    ["phase", tr(lang, "stylePhase")],
                    ["magma", tr(lang, "styleMagma")],
                  ] as [ColorStyle, string][]
                ).map(([st, label]) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setColorStyle(st)}
                    className={`px-2 py-1 rounded-md text-[11px] font-mono border cursor-pointer transition ${
                      colorStyle === st
                        ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/40"
                        : "bg-slate-950/60 text-slate-400 border-slate-800 hover:text-slate-200"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-1 pt-1">
                <ToggleChip active={modContours} onClick={() => setModContours(!modContours)}>
                  {tr(lang, "modContours")}
                </ToggleChip>
                <ToggleChip active={phaseRays} onClick={() => setPhaseRays(!phaseRays)}>
                  {tr(lang, "phaseRays")}
                </ToggleChip>
                <ToggleChip active={reliefLighting} onClick={() => setReliefLighting(!reliefLighting)}>
                  {tr(lang, "hillShade")}
                </ToggleChip>
              </div>

              <div className="space-y-1 pt-1">
                <div className="flex justify-between text-[11px] text-slate-400 font-mono">
                  <span>{tr(lang, "contrast")}</span>
                  <span className="text-slate-200">{contrast.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0.4"
                  max="2.2"
                  step="0.05"
                  value={contrast}
                  onChange={(e) => setContrast(parseFloat(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>

              {/* Function-Aware Overlays */}
              <div className="flex flex-wrap gap-1 pt-1">
                <ToggleChip active={overlays.grid} onClick={() => toggleOverlay("grid")}>
                  {tr(lang, "ovGrid")}
                </ToggleChip>
                {fnMeta.supportsCriticalStripOverlay && (
                  <ToggleChip active={overlays.strip} onClick={() => toggleOverlay("strip")}>
                    {tr(lang, "ovStrip")}
                  </ToggleChip>
                )}
                {fnMeta.supportsZetaZerosOverlay && (
                  <ToggleChip active={overlays.zeros} onClick={() => toggleOverlay("zeros")} tone="teal">
                    {tr(lang, "ovZeros")}
                  </ToggleChip>
                )}
                {fnMeta.supportsTrivialZerosOverlay && (
                  <ToggleChip active={overlays.trivial} onClick={() => toggleOverlay("trivial")} tone="amber">
                    {tr(lang, "ovTrivial")}
                  </ToggleChip>
                )}
                {fnMeta.supportsGramPointsOverlay && (
                  <ToggleChip active={overlays.gram} onClick={() => toggleOverlay("gram")} tone="amber">
                    {tr(lang, "ovGram")}
                  </ToggleChip>
                )}
              </div>
            </section>

            {/* Viewport & Resolution */}
            <section className="space-y-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {tr(lang, "viewportTitle")}
              </h4>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>Resolução</span>
                  <span className="text-slate-200">{resolution}px</span>
                </div>
                <input
                  type="range"
                  min="140"
                  max="840"
                  step="20"
                  value={resolution}
                  onChange={(e) => setResolution(parseInt(e.target.value, 10))}
                  className="w-full accent-cyan-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                {(
                  [
                    ["Re min", "reMin"],
                    ["Re max", "reMax"],
                    ["Im min", "imMin"],
                    ["Im max", "imMax"],
                  ] as const
                ).map(([lbl, key]) => (
                  <label
                    key={key}
                    className="bg-slate-950/70 border border-slate-800 rounded px-2 py-1 flex items-center justify-between gap-1"
                  >
                    <span className="text-slate-500">{lbl}</span>
                    <input
                      type="number"
                      step="0.25"
                      value={Number(viewport[key].toFixed(3))}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!Number.isFinite(v)) return;
                        setViewport((prev) => {
                          const next = { ...prev, [key]: v };
                          if (next.reMax <= next.reMin + 0.01 || next.imMax <= next.imMin + 0.01) {
                            return prev;
                          }
                          return next;
                        });
                      }}
                      className="w-16 bg-transparent text-right text-slate-200 outline-none"
                    />
                  </label>
                ))}
              </div>
            </section>

            {/* Phase & Modulus Legend Wheel */}
            <section className="space-y-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {tr(lang, "legendTitle")}
              </h4>
              <div className="flex items-center gap-2.5 bg-slate-950/50 border border-slate-800/70 rounded-lg p-2">
                <canvas ref={legendCanvasRef} className="shrink-0 rounded-full" />
                <div className="text-[10.5px] text-slate-400 space-y-1 leading-snug">
                  <div>
                    <strong className="text-slate-200">Matiz:</strong> arg(f) ∈ (−π, π]
                  </div>
                  <div>
                    <strong className="text-slate-200">Poços escuros:</strong> zeros
                  </div>
                  <div>
                    <strong className="text-slate-200">Brilho branco:</strong> polos
                  </div>
                  <div>
                    <strong className="text-slate-200">Isolinhas:</strong> |f|=2ᵏ & kπ/6
                  </div>
                </div>
              </div>
            </section>

            {/* Non-Trivial Zeros Catalogue */}
            {fnMeta.supportsZetaZerosOverlay && (
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {tr(lang, "zerosTitle")}
                  </h4>
                  <span className="text-[10px] font-mono text-slate-500">50 verificados</span>
                </div>
                <input
                  type="text"
                  value={zeroFilter}
                  onChange={(e) => setZeroFilter(e.target.value)}
                  placeholder="Filtrar #n ou γ..."
                  className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-200 outline-none focus:border-cyan-500"
                />
                <div className="max-h-48 overflow-y-auto space-y-1 font-mono text-[11px] pr-0.5">
                  {filteredZeros.map(({ num, gamma }) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => {
                        setAspectLock(true);
                        flyToComplex(0.5, gamma, 0.55, 0.55);
                      }}
                      className="w-full flex items-center justify-between px-2 py-1 rounded bg-slate-950/50 hover:bg-teal-500/10 border border-transparent hover:border-teal-500/30 text-slate-300 cursor-pointer transition"
                    >
                      <span>
                        <span className="text-teal-400 font-semibold">#{num}</span> ½ +{" "}
                        {gamma.toFixed(6)}i
                      </span>
                      <span className="text-[10px] text-cyan-400">Ir →</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </aside>
        )}

        {/* Center Main Visualization Area */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 min-w-0">
          {viewMode === "2d" && (
            <div className="space-y-1.5">
              <DomainCanvas2D
                functionId={activeFunction}
                viewport={viewport}
                onViewportChange={setViewport}
                aspectLock={aspectLock}
                showMirror={showMirror}
                shading={shading}
                resolution={resolution}
                overlays={overlays}
                selectedPoint={selectedPoint}
                onSelectPoint={setSelectedPoint}
                onHoverPoint={setHoverPoint}
                onPinPoint={(s) => pinPoint(s)}
                pinnedPoints={pinnedPoints}
                chartHoverT={chartHoverT}
                onFieldReady={handleFieldReady}
              />
              <div className="flex items-center justify-between text-[11px] text-slate-500 px-1 font-mono">
                <span>{tr(lang, "hint")}</span>
                <span>Duplo-clique: fixar ponto</span>
              </div>
            </div>
          )}

          {viewMode === "3d" && (
            <Landscape3D
              field={latestField}
              functionId={activeFunction}
              shading={shading}
              selectedPoint={selectedPoint}
              showZeros={overlays.zeros}
              showWaveRibbon={traceWaves}
              waveCount={waveCount}
            />
          )}

          {viewMode === "compare" && compareFunction && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              <DomainCanvas2D
                functionId={activeFunction}
                viewport={viewport}
                onViewportChange={setViewport}
                aspectLock={aspectLock}
                showMirror={showMirror}
                shading={shading}
                resolution={Math.min(resolution, 340)}
                overlays={overlays}
                selectedPoint={selectedPoint}
                onSelectPoint={setSelectedPoint}
                onHoverPoint={setHoverPoint}
                pinnedPoints={pinnedPoints}
                compact
                label={`f(s) = ${fnMeta.symbol}`}
              />
              <DomainCanvas2D
                functionId={compareFunction}
                viewport={viewport}
                onViewportChange={setViewport}
                aspectLock={aspectLock}
                showMirror={showMirror}
                shading={shading}
                resolution={Math.min(resolution, 340)}
                overlays={overlays}
                selectedPoint={selectedPoint}
                onSelectPoint={setSelectedPoint}
                onHoverPoint={setHoverPoint}
                pinnedPoints={pinnedPoints}
                compact
                label={`g(s) = ${FUNCTION_REGISTRY[compareFunction].symbol}`}
              />
            </div>
          )}

          {viewMode === "mapping" && (
            <MappingAndArgTool
              functionId={activeFunction}
              selectedPoint={selectedPoint}
              onSelectPoint={setSelectedPoint}
            />
          )}

          {viewMode === "sphere" && (
            <RiemannSphereView functionId={activeFunction} selectedPoint={selectedPoint} />
          )}

          {/* Bottom Synchronized Analytical Twin Charts (visible in 2D / 3D / Compare) */}
          {(viewMode === "2d" || viewMode === "3d" || viewMode === "compare") && (
            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-3.5">
              {/* Critical Line & Hardy Z / Wave Superposition */}
              <div className="bg-[#0f131e] border border-slate-800/90 rounded-lg p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                      {criticalLineData.isCriticalLine
                        ? tr(lang, "critLineTitle")
                        : `Corte Vertical ${fnMeta.symbol} (σ = ${selectedPoint.re.toFixed(3)})`}
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 font-mono text-[11px]">
                    <ToggleChip active={traceAbs} onClick={() => setTraceAbs((v) => !v)}>
                      |f|
                    </ToggleChip>
                    {activeFunction === "zeta" && (
                      <>
                        <ToggleChip
                          active={traceHardyZ}
                          onClick={() => setTraceHardyZ((v) => !v)}
                          tone="teal"
                        >
                          Hardy Z(t)
                        </ToggleChip>
                        <ToggleChip active={traceReIm} onClick={() => setTraceReIm((v) => !v)}>
                          Re & Im
                        </ToggleChip>
                        <ToggleChip
                          active={traceGram}
                          onClick={() => setTraceGram((v) => !v)}
                          tone="amber"
                        >
                          Gram
                        </ToggleChip>
                        <ToggleChip
                          active={traceWaves}
                          onClick={() => setTraceWaves((v) => !v)}
                          tone="teal"
                        >
                          ∼ Waves
                        </ToggleChip>
                      </>
                    )}
                  </div>
                </div>

                <ScientificChart
                  height={220}
                  xLabel="t = Im(s)"
                  yLabel="Valor"
                  series={criticalLineData.series}
                  highlightX={selectedPoint.im}
                  onHoverX={setChartHoverT}
                  onClickPoint={(tClicked) => {
                    setSelectedPoint({
                      re: activeFunction === "zeta" ? 0.5 : selectedPoint.re,
                      im: tClicked,
                    });
                  }}
                />

                {activeFunction === "zeta" && traceWaves && (
                  <div className="pt-2.5 border-t border-slate-800/80 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="text-teal-300 font-semibold">
                        Superposição de Ondas · u = ln(x)
                      </span>
                      <div className="flex items-center gap-2.5">
                        <span className="text-slate-400">N zeros: {waveCount}</span>
                        <input
                          type="range"
                          min="1"
                          max="50"
                          value={waveCount}
                          onChange={(e) => setWaveCount(parseInt(e.target.value, 10))}
                          className="w-24 accent-teal-400"
                        />
                        <label className="flex items-center gap-1 text-slate-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={waveIndividual}
                            onChange={(e) => setWaveIndividual(e.target.checked)}
                            className="accent-teal-400"
                          />
                          <span>Individuais</span>
                        </label>
                      </div>
                    </div>
                    <ScientificChart
                      height={170}
                      xLabel="u = ln(x)"
                      yLabel="W(u)"
                      series={waveSeries}
                    />
                  </div>
                )}
              </div>

              {/* Output Trajectory f(σ + it) */}
              <div className="bg-[#0f131e] border border-slate-800/90 rounded-lg p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                    {tr(lang, "outputTrajectory")} {fnMeta.symbol}
                  </h4>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                      trajectoryData.isCritical
                        ? "bg-teal-500/15 text-teal-300 border-teal-500/35"
                        : "bg-sky-500/15 text-sky-300 border-sky-500/35"
                    }`}
                  >
                    {trajectoryData.isCritical
                      ? "Linha Crítica (σ = 0.500)"
                      : `Reta Vertical (σ = ${trajectoryData.sigma.toFixed(3)} ≠ ½)`}
                  </span>
                </div>

                <ScientificChart
                  height={220}
                  equalAspect
                  xLabel={`Re ${fnMeta.symbol}`}
                  yLabel={`Im ${fnMeta.symbol}`}
                  series={trajectoryData.series}
                  highlightPoint={trajectoryData.selectedImage}
                />
              </div>
            </div>
          )}
        </div>

        {/* Resizable Right Advanced Complex Inspector */}
        {inspectorOpen && (
          <>
            <div
              onMouseDown={startResizeInspector}
              className="w-1 cursor-col-resize bg-slate-800/60 hover:bg-cyan-500/50 transition shrink-0"
              title="Arraste para redimensionar o inspetor"
            />
            <div style={{ width: inspectorWidth }} className="shrink-0 h-full overflow-hidden">
              <ComplexInspectorPanel hoverPoint={hoverPoint} />
            </div>
          </>
        )}
      </div>
    </div>
  );
};

const ToggleChip: React.FC<{
  active: boolean;
  onClick: () => void;
  tone?: "cyan" | "teal" | "amber";
  children: React.ReactNode;
}> = ({ active, onClick, tone = "cyan", children }) => {
  const activeCls =
    tone === "teal"
      ? "bg-teal-500/15 text-teal-300 border-teal-500/40"
      : tone === "amber"
      ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
      : "bg-cyan-500/15 text-cyan-300 border-cyan-500/40";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-2 py-0.5 rounded-full text-[11px] font-mono border cursor-pointer transition ${
        active
          ? activeCls
          : "bg-slate-950/60 text-slate-400 border-slate-800 hover:text-slate-200"
      }`}
    >
      {children}
    </button>
  );
};
