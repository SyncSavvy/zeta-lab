import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CameraFramingMode, ColorStyle, Complex, FunctionId } from "../../types/math";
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
import { ZeroPanoramaStrip } from "./ZeroPanoramaStrip";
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
    camera,
    setCamera,
    cameraMode,
    setCameraMode,
    reportSurfaceMetrics,
    fitRegion,
    resetCameraToDefault,
    canGoBackView,
    canGoForwardView,
    goBackView,
    goForwardView,
    showCalibrationCircle,
    setShowCalibrationCircle,
    showPanoramaDock,
    setShowPanoramaDock,
    viewport,
    setViewport,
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
    openPhasesFromObservatory,
    inspectorOpen,
    setInspectorOpen,
    inspectorWidth,
    setInspectorWidth,
    setComputeMetrics,
  } = useObservatory();

  const [viewMode, setViewMode] = useState<ObservatoryViewMode>("2d");
  const [isCompactViewport, setIsCompactViewport] = useState<boolean>(
    () => typeof window !== "undefined" && window.innerWidth < 1024
  );
  const [leftSidebarOpen, setLeftSidebarOpen] = useState<boolean>(
    () => typeof window === "undefined" || window.innerWidth >= 1024
  );
  const [hoverPoint, setHoverPoint] = useState<Complex | null>(null);
  const [chartHoverT, setChartHoverT] = useState<number | null>(null);
  const [latestField, setLatestField] = useState<ComplexFieldGrid | null>(null);
  const [zeroFilter, setZeroFilter] = useState("");
  const [showFnInfo, setShowFnInfo] = useState(false);
  const [critChartExpanded, setCritChartExpanded] = useState(false);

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

  useEffect(() => {
    const onResize = () => {
      const narrow = window.innerWidth < 1024;
      setIsCompactViewport(narrow);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const shading = useMemo(
    () => ({ colorStyle, modContours, phaseRays, reliefLighting, contrast }),
    [colorStyle, modContours, phaseRays, reliefLighting, contrast]
  );

  // Draw Phase & Modulus Legend Wheel
  useEffect(() => {
    if (legendCanvasRef.current) {
      drawPhaseLegendWheel(legendCanvasRef.current, colorStyle, 112);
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
    // Give comfortable vertical context around the detailed 1:1 viewport so multiple zeros can be inspected/dragged
    const rawMin = Math.max(-350, viewport.imMin);
    const rawMax = Math.min(350, viewport.imMax);
    const minSpan = critChartExpanded ? 42 : 24;
    const mid = 0.5 * (rawMin + rawMax);
    const tMin = rawMax - rawMin < minSpan ? Math.max(-350, mid - 0.5 * minSpan) : rawMin;
    const tMax = rawMax - rawMin < minSpan ? Math.min(350, mid + 0.5 * minSpan) : rawMax;
    if (tMax <= tMin) return { series: [] as ChartSeries[], isCriticalLine: true, sigmaEval: 0.5 };

    const steps = Math.min(520, Math.max(240, Math.round((tMax - tMin) * 9)));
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
        color: "#38bdf8",
        xs: ts,
        ys: absPos,
        lineWidth: 1.6,
      });
      if (isZeta) {
        series.push({
          id: "abs-neg",
          label: "−|ζ(½+it)|",
          color: "#38bdf8",
          xs: ts,
          ys: absNeg,
          lineWidth: 1.2,
          opacity: 0.55,
        });
      }
    }
    if (isZeta && traceHardyZ) {
      series.push({
        id: "hardy-z",
        label: "Hardy Z(t) ∈ ℝ",
        color: "#2dd4bf",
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
          lineWidth: 1.4,
        },
        {
          id: "im-line",
          label: `Im ${fnMeta.symbol}`,
          color: "#a78bfa",
          xs: ts,
          ys: imVals,
          lineWidth: 1.4,
        }
      );
    }

    if (isZeta) {
      const zeros = findZerosInRange(tMin, tMax);
      if (zeros.length > 0) {
        series.push({
          id: "zeros-pts",
          label: "Zeros ρₙ",
          color: "#38bdf8",
          xs: zeros,
          ys: zeros.map(() => 0),
          mode: "markers",
          markerRadius: 4.3,
        });
      }
      if (traceGram) {
        const grams = findGramPointsInRange(tMin, tMax);
        if (grams.length > 0) {
          series.push({
            id: "gram-pts",
            label: lang === "pt" ? "Pts de Gram" : "Gram pts",
            color: "#fbbf24",
            xs: grams.map((g) => g.t),
            ys: grams.map((g) => (traceHardyZ ? hardyZ(g.t) : 0)),
            mode: "markers",
            markerShape: "diamond",
            markerRadius: 4.1,
          });
        }
      }
    }

    return { series, isCriticalLine: isZeta, sigmaEval };
  }, [
    viewport.imMin,
    viewport.imMax,
    critChartExpanded,
    activeFunction,
    selectedPoint.re,
    traceAbs,
    traceHardyZ,
    traceReIm,
    traceGram,
    fnMeta.symbol,
    lang,
  ]);

  // Output Trajectory f(σ + it)
  const trajectoryData = useMemo(() => {
    const sigma = selectedPoint.re;
    const isCritical = Math.abs(sigma - 0.5) < 1e-4;
    const tMid = selectedPoint.im;
    const halfSpan = Math.max(8, Math.min(20, 0.5 * (viewport.imMax - viewport.imMin)));
    const lo = Math.max(-200, tMid - halfSpan);
    const hi = Math.min(200, tMid + halfSpan);

    const steps = 360;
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
          color: isCritical ? "#2dd4bf" : "#38bdf8",
          xs,
          ys,
          lineWidth: 1.6,
        },
        {
          id: "orig",
          label: lang === "pt" ? "Origem (0, 0)" : "Origin (0, 0)",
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
  }, [activeFunction, selectedPoint, viewport.imMin, viewport.imMax, fnMeta.symbol, lang]);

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
          color: "rgba(45, 212, 191, 0.28)",
          xs: us,
          ys: wy,
          lineWidth: 1,
        });
      }
    }
    out.push({
      id: "w-sum",
      label: `Σ W(u, γ) (N=${nActual})`,
      color: "#2dd4bf",
      xs: us,
      ys: Array.from(sum),
      lineWidth: 2.0,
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

  const showPanorama =
    fnMeta.supportsZetaZerosOverlay &&
    (cameraMode === "panorama" || (cameraMode === "explore_1to1" && showPanoramaDock && !isCompactViewport));

  const sidebarContent = (
    <div className="p-3 space-y-4 text-xs">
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
                fitRegion(p.viewport, {
                  margin: p.focusKind === "local" ? 1.05 : 1.08,
                  pushHistory: true,
                });
                if (p.id === "rho1-explore" || p.id === "rho1") {
                  setSelectedPoint({ re: 0.5, im: KNOWN_ZEROS[0] });
                } else if (p.id === "pole") {
                  setSelectedPoint({ re: 1, im: 0 });
                }
                if (isCompactViewport) setLeftSidebarOpen(false);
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
          <div className="flex justify-between text-[11px] text-slate-400 font-mono tabular-nums">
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
          <div className="flex justify-between text-[11px] font-mono text-slate-400 tabular-nums">
            <span>{lang === "pt" ? "Resolução" : "Resolution"}</span>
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

        <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px] tabular-nums">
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
              <strong className="text-slate-200">{lang === "pt" ? "Matiz:" : "Hue:"}</strong> arg(f) ∈ (−π, π]
            </div>
            <div>
              <strong className="text-slate-200">{lang === "pt" ? "Poços:" : "Dark wells:"}</strong> zeros
            </div>
            <div>
              <strong className="text-slate-200">{lang === "pt" ? "Brilho:" : "White glow:"}</strong>{" "}
              {lang === "pt" ? "polos" : "poles"}
            </div>
            <div>
              <strong className="text-slate-200">{lang === "pt" ? "Isolinhas:" : "Contours:"}</strong> |f|=2ᵏ & kπ/6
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
            <span className="text-[10px] font-mono text-slate-500">
              {lang === "pt" ? "50 verificados" : "50 verified"}
            </span>
          </div>
          <input
            type="text"
            value={zeroFilter}
            onChange={(e) => setZeroFilter(e.target.value)}
            placeholder={lang === "pt" ? "Filtrar #n ou γ..." : "Filter #n or γ..."}
            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-200 outline-none focus:border-cyan-500"
          />
          <div className="max-h-48 overflow-y-auto space-y-1 font-mono text-[11px] pr-0.5 tabular-nums">
            {filteredZeros.map(({ num, gamma }) => (
              <button
                key={num}
                type="button"
                onClick={() => {
                  if (cameraMode === "free") setCameraMode("explore_1to1");
                  flyToComplex(0.5, gamma, 1.4, 2.1);
                  if (isCompactViewport) setLeftSidebarOpen(false);
                }}
                className="w-full flex items-center justify-between px-2 py-1 rounded bg-slate-950/50 hover:bg-cyan-500/10 border border-transparent hover:border-cyan-500/30 text-slate-300 cursor-pointer transition"
              >
                <span>
                  <span className="text-cyan-400 font-semibold">#{num}</span> ½ +{" "}
                  {gamma.toFixed(6)}i
                </span>
                <span className="text-[10px] text-teal-400">{lang === "pt" ? "Ir →" : "Go →"}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#080a10] text-slate-100">
      {/* Sub-toolbar: Function Registry + View Mode + Persistent Camera Framing Modes */}
      <div className="px-3 py-1.5 border-b border-slate-800/80 bg-[#0d1018] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setLeftSidebarOpen((v) => !v)}
            className="px-2 py-1 rounded-md bg-slate-900 border border-slate-800 text-slate-300 hover:border-cyan-500/50 text-xs font-mono cursor-pointer"
            title={lang === "pt" ? "Alternar painel lateral" : "Toggle side panel"}
          >
            {leftSidebarOpen ? "◧" : "☰"}
          </button>

          {/* Function Selector */}
          <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 max-w-full">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 font-mono">
              f(s)
            </span>
            <select
              value={activeFunction}
              onChange={(e) => setActiveFunction(e.target.value as FunctionId, false)}
              className="bg-transparent text-xs font-mono font-semibold text-cyan-300 outline-none cursor-pointer max-w-[170px] sm:max-w-none"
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
              title={lang === "pt" ? "Metadados da função ativa" : "Active function metadata"}
            >
              ⓘ
            </button>
          </div>

          {/* View Mode Segmented Switcher */}
          <div className="flex items-center p-0.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono overflow-x-auto max-w-full">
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
                className={`px-2 py-1 rounded-md cursor-pointer whitespace-nowrap transition ${
                  viewMode === m
                    ? "bg-cyan-500/20 text-cyan-300 font-semibold border border-cyan-500/35"
                    : "text-slate-400 hover:text-slate-200 border border-transparent"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Right Camera Mode & Actions */}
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

          {/* Persistent Camera Framing Mode Switcher: Explorar 1:1 | Panorama dos zeros | Livre */}
          <div
            role="group"
            aria-label={lang === "pt" ? "Modo de enquadramento da câmera" : "Camera framing mode"}
            className="flex items-center p-0.5 rounded-lg bg-slate-950 border border-slate-800"
          >
            {(
              [
                ["explore_1to1", tr(lang, "cameraExplore1to1")],
                ["panorama", tr(lang, "cameraPanorama")],
                ["free", tr(lang, "cameraFree")],
              ] as [CameraFramingMode, string][]
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                data-camera-mode-btn={m}
                onClick={() => setCameraMode(m)}
                className={`px-2 py-0.5 rounded text-[11px] whitespace-nowrap cursor-pointer transition ${
                  cameraMode === m
                    ? m === "free"
                      ? "bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/40"
                      : "bg-teal-500/20 text-teal-300 font-semibold border border-teal-500/40"
                    : "text-slate-400 hover:text-slate-200 border border-transparent"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {cameraMode === "explore_1to1" && fnMeta.supportsZetaZerosOverlay && (
            <button
              type="button"
              onClick={() => setShowPanoramaDock(!showPanoramaDock)}
              className={`px-2 py-1 rounded-md border text-[11px] cursor-pointer transition ${
                showPanoramaDock
                  ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300"
                  : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"
              }`}
              title={
                lang === "pt"
                  ? "Mostrar/ocultar faixa lateral do Panorama dos zeros"
                  : "Show/hide side Zero Panorama strip"
              }
            >
              {lang === "pt" ? "Faixa zeros" : "Zeros strip"}
            </button>
          )}

          {fnMeta.supportsFunctionalMirror && (
            <button
              type="button"
              onClick={() => setShowMirror(!showMirror)}
              className={`px-2 py-1 rounded-md border text-[11px] cursor-pointer transition ${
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
            onClick={openPhasesFromObservatory}
            className="px-2 py-1 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-[11px] font-semibold cursor-pointer transition"
          >
            {tr(lang, "viewPhasesOfPoint")}
          </button>

          <button
            type="button"
            onClick={resetCameraToDefault}
            className="px-2 py-1 rounded-md bg-slate-900 border border-slate-800 text-slate-300 hover:border-cyan-500/50 text-[11px] cursor-pointer"
          >
            {tr(lang, "reset")}
          </button>

          <button
            type="button"
            onClick={() => setInspectorOpen(!inspectorOpen)}
            className={`px-2 py-1 rounded-md border text-[11px] cursor-pointer transition ${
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
            <div className="text-slate-400 text-[10px] uppercase font-mono">
              {lang === "pt" ? "Expressão & Domínio" : "Expression & Domain"}
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <MathView math={fnMeta.latex} className="text-cyan-300 text-sm" />
              <span className="font-mono text-slate-300">{fnMeta.domainDescription}</span>
            </div>
            <p className="text-slate-400 text-[11px] mt-1">
              {lang === "pt" ? fnMeta.descriptionPt : fnMeta.descriptionEn}
            </p>
          </div>
          <div>
            <div className="text-slate-400 text-[10px] uppercase font-mono">
              {lang === "pt" ? "Zeros & Polos" : "Zeros & Poles"}
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">{fnMeta.zerosDescription}</p>
            <p className="text-[11px] text-rose-300/90 mt-1">{fnMeta.polesDescription}</p>
          </div>
          <div>
            <div className="text-slate-400 text-[10px] uppercase font-mono">
              {lang === "pt" ? "Simetrias & Método" : "Symmetries & Method"}
            </div>
            <p className="text-[11px] font-mono text-teal-300 mt-0.5">{fnMeta.symmetries.join(" · ")}</p>
            <p className="text-[11px] text-slate-400 mt-1">{fnMeta.methodDescription}</p>
          </div>
          <div>
            <div className="text-slate-400 text-[10px] uppercase font-mono">
              {lang === "pt" ? "Limitações & Referências" : "Limitations & References"}
            </div>
            <p className="text-[11px] text-amber-300/90 mt-0.5">{fnMeta.numericalLimitations}</p>
            <p className="text-[10.5px] text-slate-500 mt-1">{fnMeta.references.join(" · ")}</p>
          </div>
        </div>
      )}

      {/* Main 3-Pane Workspace (responsive drawers on mobile/tablet!) */}
      <div className="relative flex-1 flex overflow-hidden">
        {/* Left Contextual Sidebar (docked on desktop, overlay drawer on narrow viewports) */}
        {leftSidebarOpen &&
          (isCompactViewport ? (
            <div className="fixed inset-0 z-40 flex bg-black/60" onClick={() => setLeftSidebarOpen(false)}>
              <aside
                className="w-[min(86vw,300px)] h-full bg-[#0e111a] border-r border-slate-800 overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-mono font-semibold text-cyan-300">
                    {lang === "pt" ? "Controles" : "Controls"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLeftSidebarOpen(false)}
                    className="px-2 py-0.5 rounded bg-slate-900 text-slate-300 text-xs cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                {sidebarContent}
              </aside>
            </div>
          ) : (
            <aside className="w-68 shrink-0 bg-[#0e111a] border-r border-slate-800/90 overflow-y-auto">
              {sidebarContent}
            </aside>
          ))}

        {/* Center Main Visualization Area */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3 min-w-0">
          {viewMode === "2d" && (
            <div className="space-y-1.5">
              <div className="flex flex-col md:flex-row gap-2.5 items-stretch">
                {/* Main Detailed Complex Plane (1:1 conformal by default) */}
                <div className="flex-1 min-w-0">
                  <DomainCanvas2D
                    functionId={activeFunction}
                    camera={camera}
                    onCameraChange={setCamera}
                    onMetricsChange={reportSurfaceMetrics}
                    onResetView={resetCameraToDefault}
                    onFitSelection={() => flyToComplex(selectedPoint.re, selectedPoint.im, 1.4, 2.1)}
                    canGoBackView={canGoBackView}
                    canGoForwardView={canGoForwardView}
                    onGoBackView={goBackView}
                    onGoForwardView={goForwardView}
                    showCalibrationCircle={showCalibrationCircle}
                    onToggleCalibrationCircle={() => setShowCalibrationCircle(!showCalibrationCircle)}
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
                    lang={lang}
                    showRemovableEtaMarkers={activeFunction === "zeta" || activeFunction === "eta"}
                  />
                </div>

                {/* Dedicated Vertical Panorama of Zeros Strip */}
                {showPanorama && (
                  <ZeroPanoramaStrip
                    lang={lang}
                    camera={camera}
                    detailedViewport={viewport}
                    selectedPoint={selectedPoint}
                    pinnedPoints={pinnedPoints}
                    onCameraChange={(next, push) => setCamera(next, { pushHistory: push })}
                    onSelectPoint={setSelectedPoint}
                    onJumpToPoint={(pt) => flyToComplex(pt.re, pt.im, 1.4, 2.1)}
                    expanded={cameraMode === "panorama"}
                    className="h-[clamp(360px,54vh,600px)]"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-500 px-1 font-mono">
                <span>{tr(lang, "hint")}</span>
                <span>
                  {lang === "pt"
                    ? "Duplo clique: fixar · Setas / +− / Home / Alt+[]"
                    : "Double-click: pin · Arrows / +− / Home / Alt+[]"}
                </span>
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
                camera={camera}
                onCameraChange={setCamera}
                showMirror={showMirror}
                shading={shading}
                resolution={Math.min(resolution, 340)}
                overlays={overlays}
                selectedPoint={selectedPoint}
                onSelectPoint={setSelectedPoint}
                onHoverPoint={setHoverPoint}
                pinnedPoints={pinnedPoints}
                lang={lang}
                compact
                label={`f(s) = ${fnMeta.symbol}`}
              />
              <DomainCanvas2D
                functionId={compareFunction}
                camera={camera}
                onCameraChange={setCamera}
                showMirror={showMirror}
                shading={shading}
                resolution={Math.min(resolution, 340)}
                overlays={overlays}
                selectedPoint={selectedPoint}
                onSelectPoint={setSelectedPoint}
                onHoverPoint={setHoverPoint}
                pinnedPoints={pinnedPoints}
                lang={lang}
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
            <div
              className={`grid gap-3 ${
                critChartExpanded
                  ? "grid-cols-1"
                  : "grid-cols-1 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]"
              }`}
            >
              {/* Critical Line & Hardy Z / Wave Superposition */}
              <div className="bg-[#0f131e] border border-slate-800/90 rounded-lg p-3 space-y-2.5 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <h4 className="text-xs font-semibold tracking-wide text-slate-200 truncate">
                      {criticalLineData.isCriticalLine
                        ? tr(lang, "critLineTitle")
                        : `${lang === "pt" ? "Corte Vertical" : "Vertical Cut"} ${fnMeta.symbol} (σ = ${selectedPoint.re.toFixed(3)})`}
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
                    <button
                      type="button"
                      onClick={() => setCritChartExpanded((v) => !v)}
                      className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:border-cyan-400 text-[10px] cursor-pointer"
                    >
                      {critChartExpanded
                        ? lang === "pt"
                          ? "Recolher"
                          : "Collapse"
                        : lang === "pt"
                        ? "Expandir"
                        : "Expand"}
                    </button>
                  </div>
                </div>

                <ScientificChart
                  height={critChartExpanded ? 310 : 210}
                  xLabel={
                    lang === "pt"
                      ? "t = Im(s) · Clique para selecionar · Arraste faixa para navegar"
                      : "t = Im(s) · Click to select · Drag range to navigate"
                  }
                  yLabel={lang === "pt" ? "Valor" : "Value"}
                  series={criticalLineData.series}
                  highlightX={selectedPoint.im}
                  onHoverX={setChartHoverT}
                  onClickPoint={(tClicked) => {
                    const nextS = {
                      re: activeFunction === "zeta" ? 0.5 : selectedPoint.re,
                      im: tClicked,
                    };
                    setSelectedPoint(nextS);
                  }}
                  onDragRangeX={(tLo, tHi) => {
                    const sigma = activeFunction === "zeta" ? 0.5 : selectedPoint.re;
                    fitRegion(
                      {
                        reMin: sigma - 1.5,
                        reMax: sigma + 1.5,
                        imMin: tLo,
                        imMax: tHi,
                      },
                      { margin: 1.05, pushHistory: true }
                    );
                    setSelectedPoint({ re: sigma, im: 0.5 * (tLo + tHi) });
                  }}
                />

                {activeFunction === "zeta" && traceWaves && (
                  <div className="pt-2.5 border-t border-slate-800/80 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="text-teal-300 font-semibold">
                        {lang === "pt"
                          ? "Superposição de Ondas · u = ln(x)"
                          : "Wave Superposition · u = ln(x)"}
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
                          <span>{lang === "pt" ? "Individuais" : "Individual"}</span>
                        </label>
                      </div>
                    </div>
                    <ScientificChart
                      height={160}
                      xLabel="u = ln(x)"
                      yLabel="W(u)"
                      series={waveSeries}
                    />
                  </div>
                )}
              </div>

              {/* Output Trajectory f(σ + it) */}
              <div className="bg-[#0f131e] border border-slate-800/90 rounded-lg p-3 space-y-2.5 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold tracking-wide text-slate-200">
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
                      ? lang === "pt"
                        ? "Linha Crítica (σ = 0.500)"
                        : "Critical Line (σ = 0.500)"
                      : `σ = ${trajectoryData.sigma.toFixed(3)} ≠ ½`}
                  </span>
                </div>

                <ScientificChart
                  height={210}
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

        {/* Resizable Right Advanced Complex Inspector (drawer on narrow viewports) */}
        {inspectorOpen &&
          (isCompactViewport ? (
            <div className="fixed inset-0 z-40 flex justify-end bg-black/60" onClick={() => setInspectorOpen(false)}>
              <div
                className="w-[min(90vw,360px)] h-full bg-[#0e111a] border-l border-slate-800 overflow-hidden flex flex-col"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-3 py-1.5 border-b border-slate-800 flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => setInspectorOpen(false)}
                    className="px-2 py-0.5 rounded bg-slate-900 text-slate-300 text-xs font-mono cursor-pointer"
                  >
                    ✕ {lang === "pt" ? "Fechar" : "Close"}
                  </button>
                </div>
                <div className="flex-1 overflow-hidden">
                  <ComplexInspectorPanel hoverPoint={hoverPoint} />
                </div>
              </div>
            </div>
          ) : (
            <>
              <div
                onMouseDown={startResizeInspector}
                className="w-1 cursor-col-resize bg-slate-800/60 hover:bg-cyan-500/50 transition shrink-0"
                title={lang === "pt" ? "Arraste para redimensionar o inspetor" : "Drag to resize inspector"}
              />
              <div style={{ width: inspectorWidth }} className="shrink-0 h-full overflow-hidden">
                <ComplexInspectorPanel hoverPoint={hoverPoint} />
              </div>
            </>
          ))}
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
