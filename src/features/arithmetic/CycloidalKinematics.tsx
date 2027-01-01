import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getLayerColor } from "../../math/arithmeticLayers";
import {
  classifyArithmeticNumber,
  compareLayerPair,
  evaluateLayerRow,
  evaluateRollingPoint,
  findSpatialIntersections,
  getCycloidArchMetrics,
  MAX_DYADIC_LAYER,
  NON_ROLLING_LAWS_NOTES,
  rollingPoint,
  type CycloidLaw,
  type CycloidViewMode,
  type TrailWindowMode,
  type TrajectoryType,
} from "../../math/cycloidalKinematics";
import { advanceTime } from "../../math/pendulumZeta";
import {
  CycloidalCanvas,
  type CycloidalCamera,
  type CycloidEventsConfig,
} from "./CycloidalCanvas";

export { rollingPoint };

export interface CycloidalKinematicsProps {
  en: boolean;
  globalN: number;
  initialLayer?: number | null;
  onSelectGlobalN?: (n: number, layer?: number) => void;
  onJumpToTable?: (n: number, layer?: number) => void;
}

const SPEED_OPTIONS = [0.25, 0.5, 1, 2, 4, 8];
const BOUND_OPTIONS = [16, 32, 64, 128, 256, 1000];
const TRAIL_LEN_OPTIONS = [8, 16, 32, 64, 128, 256];
const LANDMARK_PRESETS = [-12, -9, -4, 0, 1, 4, 7, 9, 12, 16, 25, 29, 30];

export function CycloidalKinematics({
  en,
  globalN,
  initialLayer = null,
  onSelectGlobalN,
  onJumpToTable,
}: CycloidalKinematicsProps) {
  const tr = (pt: string, eng: string) => (en ? eng : pt);
  const fmt = (v: number, digits = 3) => {
    if (!Number.isFinite(v)) return "—";
    const s = Math.abs(v) < 1e-12 ? "0" : v.toFixed(digits);
    return en ? s : s.replace(".", ",");
  };

  // Time & playback state
  const [t, setT] = useState<number>(() => Math.max(-1000, Math.min(1000, globalN)));
  const [draftT, setDraftT] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [speed, setSpeed] = useState(2);
  const [dynamics, setDynamics] = useState<"continuous" | "discrete">("continuous");
  const [bound, setBound] = useState(32);
  const [loop, setLoop] = useState(false);
  const [syncGlobal, setSyncGlobal] = useState(false);

  // Law, display & trajectory state
  const [law, setLaw] = useState<CycloidLaw>("multiplicative");
  const [viewMode, setViewMode] = useState<CycloidViewMode>("full");
  const [trajectoryType, setTrajectoryType] = useState<TrajectoryType>("cycloid");

  // Layers & collective/individual selection (start with all layers at full visibility)
  const [layerCount, setLayerCount] = useState(6);
  const [enabledLayers, setEnabledLayers] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [highlightedLayer, setHighlightedLayer] = useState<number | null>(null);
  const [compareLayerA, setCompareLayerA] = useState(2);
  const [compareLayerB, setCompareLayerB] = useState(3);

  // Trail appearance & reference frame
  const [trailMode, setTrailMode] = useState<TrailWindowMode>("traveled_future");
  const [trailLength, setTrailLength] = useState(32);
  const [trailOpacity, setTrailOpacity] = useState(0.9);
  const [trailWidth, setTrailWidth] = useState(2);
  const [showPrebirth, setShowPrebirth] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showRuler, setShowRuler] = useState(true);
  const [referenceFrame, setReferenceFrame] = useState<"fixed" | "moving">("moving");
  const [fullscreen, setFullscreen] = useState(false);

  // Special geometric event overlays
  const [events, setEvents] = useState<CycloidEventsConfig>({
    cusps: true,
    maxHeights: false,
    alignments: false,
    collapses: true,
    synchronizations: false,
    intersections: false,
  });

  // Compact investigation & non-rolling documentation accordions
  const [investigationOpen, setInvestigationOpen] = useState(false);
  const [lawNotesOpen, setLawNotesOpen] = useState(false);

  // Isotropic 1:1 Camera
  const [camera, setCamera] = useState<CycloidalCamera>({
    centerX: Math.max(-1000, Math.min(1000, globalN)),
    centerY: 2.5,
    pxPerUnit: 24,
  });

  // Sync from globalN when parent changes
  const prevGlobalRef = useRef(globalN);
  useEffect(() => {
    if (prevGlobalRef.current !== globalN) {
      prevGlobalRef.current = globalN;
      const clamped = Math.max(-1000, Math.min(1000, globalN));
      setT(clamped);
      setBound((old) => (Math.abs(clamped) > old ? BOUND_OPTIONS.find((b) => b >= Math.abs(clamped)) ?? 1000 : old));
      setCamera((prev) => ({ ...prev, centerX: clamped }));
    }
  }, [globalN]);

  // Optionally push integer changes back to globalN
  useEffect(() => {
    if (!syncGlobal || !onSelectGlobalN) return;
    const rounded = Math.trunc(Math.abs(t));
    if (rounded >= 1 && rounded !== globalN && Number.isInteger(t)) {
      prevGlobalRef.current = rounded;
      onSelectGlobalN(rounded, highlightedLayer ?? undefined);
    }
  }, [syncGlobal, t, globalN, highlightedLayer, onSelectGlobalN]);

  // Close fullscreen on Escape
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  // Cap layer count cleanly when switching to 2-adic law to prevent huge radii / overflow
  const maxAllowedLayers = law === "dyadic" ? Math.min(10, MAX_DYADIC_LAYER) : 16;
  const effectiveCount = Math.min(layerCount, maxAllowedLayers);

  const allLayers = useMemo(
    () => Array.from({ length: effectiveCount }, (_, i) => i + 1),
    [effectiveCount]
  );

  const activeLayers = useMemo(() => {
    const valid = enabledLayers.filter((a) => a >= 1 && a <= effectiveCount);
    return valid.length > 0 ? valid : allLayers;
  }, [enabledLayers, effectiveCount, allLayers]);

  // Playback animation loop (clean rAF cancellation, respects discrete vs continuous & direction & loop)
  useEffect(() => {
    if (!playing) return;
    let frameId = 0;
    let lastNow = performance.now();
    let discreteAccum = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastNow) / 1000);
      lastNow = now;

      if (dynamics === "discrete") {
        discreteAccum += dt * speed;
        if (discreteAccum >= 1) {
          const wholeSteps = Math.floor(discreteAccum);
          discreteAccum -= wholeSteps;
          setT((prev) => {
            const snapped = Math.round(prev);
            const next = advanceTime(snapped, direction * wholeSteps, bound, loop);
            if (!loop && next * direction >= bound) setPlaying(false);
            return Math.round(next);
          });
        }
      } else {
        setT((prev) => {
          const next = advanceTime(prev, direction * speed * dt, bound, loop);
          if (!loop && next * direction >= bound) setPlaying(false);
          return next;
        });
      }
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [playing, speed, direction, bound, loop, dynamics]);

  const jumpTo = useCallback(
    (nextVal: number) => {
      if (!Number.isFinite(nextVal)) return;
      setPlaying(false);
      setDraftT(null);
      const clamped = Math.max(-1000, Math.min(1000, nextVal));
      setBound((old) =>
        Math.abs(clamped) > old ? BOUND_OPTIONS.find((b) => b >= Math.abs(clamped)) ?? 1000 : old
      );
      setT(clamped);
      if (referenceFrame === "fixed") {
        setCamera((prev) => ({ ...prev, centerX: clamped }));
      }
    },
    [referenceFrame]
  );

  // Smart camera fit for all active circles & curves (including variable-length tips!)
  const handleFitAll = useCallback(() => {
    const layersToFit = activeLayers.length > 0 ? activeLayers : allLayers;
    const useVar = trajectoryType !== "cycloid";
    const localHalf =
      viewMode === "trails"
        ? Math.min(trailLength, 20)
        : useVar
        ? Math.min(trailLength, 8)
        : Math.min(trailLength, 14);
    const spanStart = Math.max(-bound, t - localHalf);
    const spanEnd = Math.min(bound, t + localHalf);
    let minX = t - 2;
    let maxX = t + 2;
    let minY = -0.6;
    let maxY = 2.5;

    for (const a of layersToFit) {
      const m = getCycloidArchMetrics(a, law);
      maxY = Math.max(maxY, m.maxHeight + 0.6);
      minX = Math.min(minX, t - m.radius - 1);
      maxX = Math.max(maxX, t + m.radius + 1);

      const sampleCount = 24;
      for (let i = 0; i <= sampleCount; i++) {
        const u = spanStart + ((spanEnd - spanStart) * i) / sampleCount;
        const pc = evaluateRollingPoint(u, a, law, false);
        minX = Math.min(minX, pc.x);
        maxX = Math.max(maxX, pc.x);
        minY = Math.min(minY, pc.y);
        maxY = Math.max(maxY, pc.y);
        if (useVar) {
          const pv = evaluateRollingPoint(u, a, law, true);
          minX = Math.min(minX, pv.x);
          maxX = Math.max(maxX, pv.x);
          minY = Math.min(minY, pv.y);
          maxY = Math.max(maxY, pv.y);
        }
      }
    }

    const wSpan = Math.max(6, (maxX - minX) * 1.12);
    const hSpan = Math.max(4, (maxY - minY) * 1.16);
    const estW = fullscreen ? Math.max(600, window.innerWidth - 80) : 920;
    const estH = fullscreen ? Math.max(360, window.innerHeight - 190) : 430;
    const nextScale = Math.max(2, Math.min(120, Math.min(estW / wSpan, estH / hSpan)));
    setCamera({
      centerX: (minX + maxX) / 2,
      centerY: (minY + maxY) / 2,
      pxPerUnit: nextScale,
    });
  }, [activeLayers, allLayers, trajectoryType, viewMode, bound, t, trailLength, law, fullscreen]);

  const handleCenterOrigin = useCallback(() => {
    setReferenceFrame("fixed");
    const maxA = Math.max(...activeLayers, 1);
    const maxH = getCycloidArchMetrics(maxA, law).maxHeight;
    setCamera((prev) => ({
      centerX: 0,
      centerY: Math.min(maxH * 0.48, 8),
      pxPerUnit: prev.pxPerUnit,
    }));
  }, [activeLayers, law]);

  const handleCenterCurrent = useCallback(() => {
    const maxA = Math.max(...activeLayers, 1);
    const maxH = getCycloidArchMetrics(maxA, law).maxHeight;
    setCamera((prev) => ({
      centerX: t,
      centerY: Math.min(maxH * 0.48, 8),
      pxPerUnit: prev.pxPerUnit,
    }));
  }, [activeLayers, law, t]);

  // Refit smoothly when toggling variable trajectory or switching law so user never gets lost
  const prevTrajRef = useRef(trajectoryType);
  const prevLawRef = useRef(law);
  useEffect(() => {
    if (prevTrajRef.current !== trajectoryType || prevLawRef.current !== law) {
      prevTrajRef.current = trajectoryType;
      prevLawRef.current = law;
      handleFitAll();
    }
  }, [trajectoryType, law, handleFitAll]);

  // Exact arithmetic & Prime Rigidity classification (ALWAYS over ALL mathematically required layers!)
  const classification = useMemo(() => classifyArithmeticNumber(t), [t]);
  const hiddenDivisors = useMemo(
    () => classification.divisorsUpToSqrt.filter((d) => d > effectiveCount),
    [classification.divisorsUpToSqrt, effectiveCount]
  );

  // Synchronized arithmetic kinematics rows for all displayed layers
  const rows = useMemo(
    () =>
      allLayers.map((a) =>
        evaluateLayerRow(t, a, law, trajectoryType === "variable")
      ),
    [allLayers, t, law, trajectoryType]
  );

  // Spatial vs simultaneous intersections for the compared pair (computed only when panel or overlay active)
  const intersections = useMemo(() => {
    if (!events.intersections && !investigationOpen) return [];
    const a1 = Math.min(compareLayerA, effectiveCount);
    const a2 = Math.min(compareLayerB, effectiveCount);
    if (a1 === a2) return [];
    const halfWin = Math.min(bound, Math.max(12, trailLength * 0.5));
    return findSpatialIntersections(
      a1,
      a2,
      Math.max(-bound, t - halfWin),
      Math.min(bound, t + halfWin),
      law,
      trajectoryType === "variable",
      240,
      32
    );
  }, [
    events.intersections,
    investigationOpen,
    compareLayerA,
    compareLayerB,
    effectiveCount,
    bound,
    trailLength,
    t,
    law,
    trajectoryType,
  ]);

  const pairComparison = useMemo(() => {
    const a1 = Math.min(compareLayerA, effectiveCount);
    const a2 = Math.min(compareLayerB, effectiveCount);
    return compareLayerPair(t, a1, a2, law, trajectoryType === "variable");
  }, [t, compareLayerA, compareLayerB, effectiveCount, law, trajectoryType]);

  const focusedRow = useMemo(
    () => rows.find((r) => r.a === (highlightedLayer ?? 1)) ?? rows[0],
    [rows, highlightedLayer]
  );

  const toggleLayerEnabled = (a: number) => {
    setEnabledLayers((prev) =>
      prev.includes(a) ? (prev.length > 1 ? prev.filter((x) => x !== a) : prev) : [...prev, a].sort((x, y) => x - y)
    );
  };

  const handleLayerCountChange = (raw: number) => {
    const next = Math.max(1, Math.min(maxAllowedLayers, Math.floor(raw) || 1));
    setLayerCount(next);
    setEnabledLayers((prev) => {
      const kept = prev.filter((a) => a <= next);
      const added = Array.from({ length: next }, (_, i) => i + 1).filter(
        (a) => a > prev.reduce((m, v) => Math.max(m, v), 0)
      );
      const merged = [...kept, ...added];
      return merged.length > 0 ? merged : Array.from({ length: next }, (_, i) => i + 1);
    });
    if (highlightedLayer && highlightedLayer > next) setHighlightedLayer(null);
  };

  // Badge styling for exact classification
  const classBadge = (() => {
    switch (classification.kind) {
      case "zero":
        return {
          label: tr("Zero · origem comum", "Zero · common origin"),
          cls: "bg-sky-500/15 border-sky-400/50 text-sky-200",
        };
      case "unit":
        return {
          label: tr("Unidade (±1)", "Unit (±1)"),
          cls: "bg-amber-500/15 border-amber-400/50 text-amber-200",
        };
      case "prime":
        return {
          label: tr(`Primo · rigidez M(|n|) = 0`, `Prime · rigidity M(|n|) = 0`),
          cls: "bg-emerald-500/15 border-emerald-400/50 text-emerald-200",
        };
      case "composite":
        return {
          label: tr(
            `Composto · M(|n|) = ${classification.rigidityM}`,
            `Composite · M(|n|) = ${classification.rigidityM}`
          ),
          cls: "bg-indigo-500/15 border-indigo-400/50 text-indigo-200",
        };
      default:
        return {
          label: tr("Parâmetro contínuo (t ∉ ℤ)", "Continuous parameter (t ∉ ℤ)"),
          cls: "bg-slate-800/80 border-slate-700 text-slate-300",
        };
    }
  })();

  const ctrl =
    "bg-slate-950 border border-slate-700/80 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-cyan-400";
  const pillBtn = (active: boolean) =>
    `px-2 py-1 rounded border text-[11px] font-mono cursor-pointer transition-colors ${
      active
        ? "bg-cyan-500/20 border-cyan-400/70 text-cyan-200"
        : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700"
    }`;

  return (
    <section
      className={
        fullscreen
          ? "fixed inset-0 z-50 bg-[#080e19] p-3 overflow-y-auto space-y-3 text-slate-200"
          : "bg-[#0e1521] border border-[#233044] rounded-xl p-3 space-y-3 text-slate-200"
      }
      data-testid="cycloidal-kinematics-root"
    >
      {/* Header with counter & exact arithmetic classification OUTSIDE the chart */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold text-slate-100">
            {tr("Cinemática multiplicativa · rastros cicloidais", "Multiplicative kinematics · cycloidal trails")}
          </h3>
          <span
            className="px-2 py-0.5 rounded bg-slate-950 border border-cyan-500/40 text-xs font-mono text-cyan-300"
            data-testid="cycloidal-t-readout"
          >
            t = {fmt(t, Number.isInteger(t) ? 0 : 3)}
          </span>
          <span
            className={`px-2 py-0.5 rounded border text-[11px] font-mono ${classBadge.cls}`}
            data-testid="cycloidal-classification-badge"
          >
            {classBadge.label}
          </span>
          {classification.isInteger && classification.isPerfectSquare && classification.absN !== null && classification.absN >= 1 && (
            <span className="px-2 py-0.5 rounded border bg-amber-500/15 border-amber-400/60 text-amber-200 text-[11px] font-mono">
              {tr(`Quadrado perfeito (±${classification.sqrtFloor}²)`, `Perfect square (±${classification.sqrtFloor}²)`)}
            </span>
          )}
          {hiddenDivisors.length > 0 && (
            <span
              className="px-2 py-0.5 rounded border bg-rose-500/15 border-rose-400/50 text-rose-200 text-[11px] font-mono"
              title={tr(
                "A classificação considera todas as camadas até ⌊√|n|⌋, mesmo além das camadas renderizadas.",
                "Classification evaluates all layers up to ⌊√|n|⌋ regardless of rendered layer cap."
              )}
            >
              {tr(
                `Divisores não renderizados (a>${effectiveCount}): ${hiddenDivisors.slice(0, 4).join(", ")}${hiddenDivisors.length > 4 ? "…" : ""}`,
                `Unrendered divisors (a>${effectiveCount}): ${hiddenDivisors.slice(0, 4).join(", ")}${hiddenDivisors.length > 4 ? "…" : ""}`
              )}
            </span>
          )}
        </div>
        {onJumpToTable && (
          <button
            type="button"
            className={pillBtn(false)}
            onClick={() => onJumpToTable(Math.round(t), highlightedLayer ?? initialLayer ?? 1)}
          >
            {tr("Abrir na tabela aritmética →", "Open in arithmetic table →")}
          </button>
        )}
      </div>

      {/* Row 1: Playback, step, direction, continuous/discrete, interval & landmark presets */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            className={pillBtn(playing)}
            onClick={() => {
              if (!playing && !loop && t * direction >= bound) setT(-direction * bound);
              setPlaying((v) => !v);
            }}
          >
            {playing ? tr("⏸ Pausar", "⏸ Pause") : tr("▶ Reproduzir", "▶ Play")}
          </button>
          <button
            type="button"
            className={ctrl}
            onClick={() => jumpTo(Math.max(-1000, Math.ceil(t) - 1))}
            aria-label={tr("Recuar uma unidade", "Step back 1")}
          >
            −1
          </button>
          <button
            type="button"
            className={ctrl}
            onClick={() => jumpTo(Math.min(1000, Math.floor(t) + 1))}
            aria-label={tr("Avançar uma unidade", "Step forward 1")}
          >
            +1
          </button>
          <button
            type="button"
            className={pillBtn(direction < 0)}
            onClick={() => setDirection((d) => (d === 1 ? -1 : 1))}
            title={tr("Alternar sentido de reprodução", "Toggle playback direction")}
          >
            {direction === 1 ? tr("→ Positivo", "→ Forward") : tr("← Negativo", "← Reverse")}
          </button>
          <button type="button" className={ctrl} onClick={() => jumpTo(0)}>
            {tr("Origem (0)", "Origin (0)")}
          </button>
          <label className="flex items-center gap-1 font-mono text-[11px] text-slate-300">
            t =
            <input
              type="number"
              aria-label={tr("Parâmetro t", "Parameter t")}
              className={`${ctrl} w-20 font-mono`}
              min={-1000}
              max={1000}
              step={dynamics === "discrete" ? 1 : "any"}
              value={draftT ?? Number(t.toFixed(4))}
              onChange={(e) => {
                setPlaying(false);
                setDraftT(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  jumpTo(Number(draftT ?? t));
                }
              }}
              onBlur={() => {
                if (draftT !== null) jumpTo(draftT.trim() === "" ? t : Number(draftT));
              }}
            />
          </label>

          <select
            aria-label={tr("Velocidade", "Speed")}
            className={ctrl}
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
          >
            {SPEED_OPTIONS.map((v) => (
              <option key={v} value={v}>
                {v}×
              </option>
            ))}
          </select>

          <div className="inline-flex rounded border border-slate-800 overflow-hidden">
            <button
              type="button"
              className={`px-2 py-1 text-[11px] font-mono cursor-pointer ${
                dynamics === "continuous" ? "bg-cyan-500/20 text-cyan-200" : "bg-slate-950 text-slate-400"
              }`}
              onClick={() => setDynamics("continuous")}
            >
              {tr("Contínua", "Continuous")}
            </button>
            <button
              type="button"
              className={`px-2 py-1 text-[11px] font-mono cursor-pointer ${
                dynamics === "discrete" ? "bg-cyan-500/20 text-cyan-200" : "bg-slate-950 text-slate-400"
              }`}
              onClick={() => {
                setDynamics("discrete");
                setT((v) => Math.round(v));
              }}
            >
              {tr("Discreta", "Discrete")}
            </button>
          </div>

          <label className="flex items-center gap-1 text-[11px] text-slate-400">
            {tr("Intervalo", "Range")}
            <select
              className={ctrl}
              value={bound}
              onChange={(e) => {
                const nextB = Number(e.target.value);
                setBound(nextB);
                setT((v) => Math.max(-nextB, Math.min(nextB, v)));
              }}
            >
              {BOUND_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  ±{b}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1 text-[11px] text-slate-300 cursor-pointer">
            <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />
            {tr("Repetir", "Loop")}
          </label>

          {onSelectGlobalN && (
            <label className="flex items-center gap-1 text-[11px] text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={syncGlobal}
                onChange={(e) => setSyncGlobal(e.target.checked)}
              />
              {tr("Sincronizar n", "Sync n")}
            </label>
          )}
        </div>

        {/* Time slider + quick landmark jumps */}
        <div className="space-y-1">
          <input
            aria-label="n"
            type="range"
            min={-bound}
            max={bound}
            step={dynamics === "discrete" ? 1 : 0.025}
            value={Math.max(-bound, Math.min(bound, t))}
            onChange={(e) => {
              setPlaying(false);
              setDraftT(null);
              const val = Number(e.target.value);
              setT(dynamics === "discrete" ? Math.round(val) : val);
            }}
            className="w-full accent-cyan-400"
          />
          <div className="flex flex-wrap items-center gap-1 text-[11px] font-mono">
            <span className="text-slate-500 mr-1">{tr("Marcos:", "Landmarks:")}</span>
            {LANDMARK_PRESETS.map((val) => (
              <button
                key={val}
                type="button"
                className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                  t === val
                    ? "bg-cyan-500/20 border-cyan-400/70 text-cyan-200"
                    : "bg-slate-950/80 border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
                onClick={() => jumpTo(val)}
              >
                {val}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Law, 7 View Modes, 3 Trajectory Types, Layer Selection */}
      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/70 text-xs">
        <label className="flex items-center gap-1 text-[11px] text-slate-400">
          {tr("Lei", "Law")}
          <select
            aria-label={tr("Lei", "Law")}
            className={ctrl}
            value={law}
            onChange={(e) => setLaw(e.target.value as CycloidLaw)}
          >
            <option value="multiplicative">{tr("Multiplicativa (Rₐ = 2a/π)", "Multiplicative (Rₐ = 2a/π)")}</option>
            <option value="dyadic">{tr("2-ádica (Rₐ = 2ᵃ/π)", "2-adic (Rₐ = 2ᵃ/π)")}</option>
            <option value="table_birth">
              {tr("Tabela original (fase em a²)", "Original table (birth at a²)")}
            </option>
          </select>
        </label>

        <label className="flex items-center gap-1 text-[11px] text-slate-400">
          {tr("Visualização", "View")}
          <select
            aria-label={tr("Visualização", "View")}
            className={ctrl}
            value={viewMode}
            onChange={(e) => setViewMode(e.target.value as CycloidViewMode)}
          >
            <option value="full">{tr("Visualização completa", "Full view")}</option>
            <option value="circles">{tr("Somente circunferências", "Circles only")}</option>
            <option value="pointers">{tr("Somente ponteiros", "Pointers only")}</option>
            <option value="trails">{tr("Somente rastros", "Trails only")}</option>
            <option value="circles_pointers">{tr("Circunferências e ponteiros", "Circles & pointers")}</option>
            <option value="circles_trails">{tr("Circunferências e rastros", "Circles & trails")}</option>
            <option value="pointers_trails">{tr("Ponteiros e rastros", "Pointers & trails")}</option>
          </select>
        </label>

        <div className="inline-flex rounded border border-slate-800 overflow-hidden" role="group" aria-label={tr("Tipo de trajetória", "Trajectory type")}>
          {(
            [
              ["cycloid", tr("Cicloide clássica", "Classical cycloid")],
              ["variable", tr("Pêndulo multiplicativo", "Multiplicative pendulum")],
              ["compare", tr("Comparar ambas", "Compare both")],
            ] as [TrajectoryType, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`traj-type-${id}`}
              className={`px-2 py-1 text-[11px] font-mono cursor-pointer ${
                trajectoryType === id
                  ? "bg-cyan-500/20 text-cyan-200"
                  : "bg-slate-950 text-slate-400 hover:text-slate-200"
              }`}
              onClick={() => setTrajectoryType(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-1 text-[11px] text-slate-400">
          {tr("Camadas", "Layers")}
          <input
            type="number"
            className={`${ctrl} w-14 font-mono`}
            min={1}
            max={maxAllowedLayers}
            value={effectiveCount}
            onChange={(e) => handleLayerCountChange(Number(e.target.value))}
          />
        </label>

        <div className="inline-flex rounded border border-slate-800 overflow-hidden">
          <button
            type="button"
            className={`px-2 py-1 text-[11px] font-mono cursor-pointer ${
              referenceFrame === "moving" ? "bg-cyan-500/20 text-cyan-200" : "bg-slate-950 text-slate-400"
            }`}
            onClick={() => setReferenceFrame("moving")}
          >
            {tr("Ref. móvel", "Moving frame")}
          </button>
          <button
            type="button"
            className={`px-2 py-1 text-[11px] font-mono cursor-pointer ${
              referenceFrame === "fixed" ? "bg-cyan-500/20 text-cyan-200" : "bg-slate-950 text-slate-400"
            }`}
            onClick={() => setReferenceFrame("fixed")}
          >
            {tr("Ref. fixo", "Fixed frame")}
          </button>
        </div>
      </div>

      {/* Individual & collective layer selection + Trail & Event controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1 font-mono">
          <span className="text-slate-500 mr-1">{tr("Selecionar camadas:", "Select layers:")}</span>
          {allLayers.map((a) => {
            const on = activeLayers.includes(a);
            const hl = highlightedLayer === a;
            return (
              <button
                key={a}
                type="button"
                onClick={() => toggleLayerEnabled(a)}
                onDoubleClick={() => setHighlightedLayer((prev) => (prev === a ? null : a))}
                style={{
                  borderColor: on ? getLayerColor(a) : undefined,
                  color: on ? getLayerColor(a) : undefined,
                }}
                className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                  hl ? "ring-1 ring-white bg-slate-800" : on ? "bg-slate-950" : "bg-slate-950/40 border-slate-800 text-slate-600"
                }`}
                title={tr("Clique: alternar camada · Duplo clique: destacar", "Click: toggle layer · Double-click: highlight")}
              >
                a={a}
              </button>
            );
          })}
          <button
            type="button"
            className={pillBtn(activeLayers.length === allLayers.length)}
            onClick={() => {
              setEnabledLayers(allLayers);
              setHighlightedLayer(null);
            }}
          >
            {tr("Todas", "All")}
          </button>
          <button
            type="button"
            className={pillBtn(false)}
            onClick={() => {
              const primes = allLayers.filter((a) => classifyArithmeticNumber(a).isPrime);
              if (primes.length > 0) setEnabledLayers(primes);
            }}
          >
            {tr("Primos", "Primes")}
          </button>
          {highlightedLayer !== null && (
            <button
              type="button"
              className={pillBtn(true)}
              onClick={() => setHighlightedLayer(null)}
            >
              {tr(`Limpar foco (a=${highlightedLayer})`, `Clear focus (a=${highlightedLayer})`)}
            </button>
          )}
        </div>

        {/* Trail & Canvas overlays */}
        <div className="flex flex-wrap items-center gap-2 text-slate-300">
          <label className="flex items-center gap-1">
            {tr("Rastro", "Trail")}
            <select
              className={ctrl}
              value={trailMode}
              onChange={(e) => setTrailMode(e.target.value as TrailWindowMode)}
            >
              <option value="traveled_future">{tr("Percorrido + futuro", "Traveled + future")}</option>
              <option value="traveled">{tr("Somente percorrido", "Traveled only")}</option>
              <option value="full">{tr("Intervalo completo", "Full range")}</option>
            </select>
          </label>
          <label className="flex items-center gap-1">
            {tr("Comp.", "Len.")}
            <select
              className={ctrl}
              value={trailLength}
              onChange={(e) => setTrailLength(Number(e.target.value))}
            >
              {TRAIL_LEN_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
              <option value={bound * 2}>{tr("Tudo", "All")}</option>
            </select>
          </label>
          <label className="flex items-center gap-1">
            {tr("Opac.", "Opac.")}
            <input
              type="range"
              min={0.2}
              max={1}
              step={0.05}
              value={trailOpacity}
              onChange={(e) => setTrailOpacity(Number(e.target.value))}
              className="w-16 accent-cyan-400"
            />
          </label>
          <select
            aria-label={tr("Espessura do rastro", "Trail thickness")}
            className={ctrl}
            value={trailWidth}
            onChange={(e) => setTrailWidth(Number(e.target.value))}
          >
            <option value={1.2}>{tr("Fina", "Thin")}</option>
            <option value={2}>{tr("Média", "Medium")}</option>
            <option value={3}>{tr("Espessa", "Thick")}</option>
          </select>
          <label className="flex items-center gap-1 cursor-pointer">
            <input type="checkbox" checked={showPrebirth} onChange={(e) => setShowPrebirth(e.target.checked)} />
            {tr("Pré-nascimento", "Pre-birth")}
          </label>
          <label className="flex items-center gap-1 cursor-pointer">
            <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} />
            {tr("Grade", "Grid")}
          </label>
          <label className="flex items-center gap-1 cursor-pointer">
            <input type="checkbox" checked={showRuler} onChange={(e) => setShowRuler(e.target.checked)} />
            {tr("Régua", "Ruler")}
          </label>
        </div>
      </div>

      {/* Special geometric events toggles */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
        <span className="text-slate-500">{tr("Eventos:", "Events:")}</span>
        {(
          [
            ["cusps", tr("▲ Cúspides (4ka)", "▲ Cusps (4ka)")],
            ["maxHeights", tr("○ Alturas máx.", "○ Max heights")],
            ["alignments", tr("• Alinhamentos", "• Alignments")],
            ["collapses", tr("◇ Colapsos (±a²)", "◇ Collapses (±a²)")],
            ["synchronizations", tr("┆ Sincronizações (mmc)", "┆ Syncs (lcm)")],
            ["intersections", tr("✕/◎ Interseções", "✕/◎ Intersections")],
          ] as [keyof CycloidEventsConfig, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={pillBtn(Boolean(events[key]))}
            onClick={() => setEvents((prev) => ({ ...prev, [key]: !prev[key] }))}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Isotropic 1:1 Rolling Circles & Cycloids Canvas */}
      <CycloidalCanvas
        en={en}
        t={t}
        law={law}
        viewMode={viewMode}
        trajectoryType={trajectoryType}
        activeLayers={activeLayers}
        highlightedLayer={highlightedLayer}
        bound={bound}
        trailMode={trailMode}
        direction={direction}
        trailLength={trailLength}
        trailOpacity={trailOpacity}
        trailWidth={trailWidth}
        showPrebirth={showPrebirth}
        showGrid={showGrid}
        showRuler={showRuler}
        referenceFrame={referenceFrame}
        events={events}
        intersections={intersections}
        camera={camera}
        onCameraChange={setCamera}
        onFitAll={handleFitAll}
        onCenterOrigin={handleCenterOrigin}
        onCenterCurrent={handleCenterCurrent}
        onSelectLayer={(a) => setHighlightedLayer((prev) => (prev === a ? null : a))}
        fullscreen={fullscreen}
        onToggleFullscreen={() => setFullscreen((v) => !v)}
      />

      {/* Active equations & honest geometric distinctions */}
      <div className="space-y-1 text-xs">
        <p className="font-mono text-cyan-300">
          {law === "dyadic"
            ? "Rₐ = 2ᵃ/π · θₐ(t) = πt/2ᵃ · Cₐ = 2ᵃ⁺¹"
            : law === "table_birth"
            ? "Rₐ = 2a/π · θₐ(t) = π(t − a²)/(2a) · Cₐ = 4a"
            : "Rₐ = 2a/π · θₐ(t) = πt/(2a) · Cₐ = 4a · θₐ(n) ∈ (π/2)ℤ ⟺ a | n"}
          {trajectoryType !== "cycloid"
            ? "   |   Lₐ(t) = √2·||t|/a − a| · Xₐ = t − Lₐ sin θₐ · Yₐ = Rₐ − Lₐ cos θₐ"
            : "   |   Xₐ = t − Rₐ sin θₐ · Yₐ = Rₐ(1 − cos θₐ)"}
        </p>
        {trajectoryType !== "cycloid" && (
          <p className="text-amber-300">
            {tr(
              "Trajetória generalizada (pêndulo multiplicativo): não é uma cicloide clássica. O raio Rₐ da circunferência permanece fixo e distinto de Lₐ(t). O colapso radial Lₐ = 0 ocorre em t = ±a² no centro (t, Rₐ) — distinto das cúspides clássicas em y = 0.",
              "Generalized trajectory (multiplicative pendulum): not a classical cycloid. Circle radius Rₐ stays fixed and distinct from Lₐ(t). Radial collapse Lₐ = 0 occurs at t = ±a² at wheel center (t, Rₐ) — distinct from classical cusps at y = 0."
            )}
          </p>
        )}
        <p className="text-slate-400">
          {tr(
            "Convenção angular: no rolamento físico para a direita, o ponteiro inferior parte de ↓ e gira no sentido horário (↓ ← ↑ →). A tabela aritmética original usa sentido anti-horário a partir de → (→ ↑ ← ↓); ambas as direções aparecem na tabela abaixo por aritmética modular exata.",
            "Angular convention: physical rightward rolling starts the bottom pointer at ↓ and rotates clockwise (↓ ← ↑ →). The original arithmetic table uses counter-clockwise phases from → (→ ↑ ← ↓); both directions are listed below via exact modular arithmetic."
          )}
        </p>
      </div>

      {/* Synchronized Arithmetic Kinematics Table (all 14 requested columns) */}
      <div className="overflow-x-auto rounded-lg border border-slate-800/80 bg-slate-950/60">
        <table className="w-full text-[11px] font-mono text-left whitespace-nowrap">
          <thead className="bg-slate-900/80 text-slate-400 border-b border-slate-800">
            <tr>
              {[
                tr("Camada", "Layer"),
                "Rₐ",
                "Lₐ",
                tr("Fase acum.", "Accum. phase"),
                tr("Fase red.", "Reduced"),
                tr("Voltas", "Turns"),
                tr("Dir. rol.", "Roll dir."),
                tr("Dir. tab.", "Table dir."),
                tr("Alinhamento", "Alignment"),
                tr("Admissib.", "Admissibility"),
                "(Xₐ, Yₐ)",
                tr("Altura Yₐ", "Height Yₐ"),
                tr("Próx. alinh.", "Next align."),
                tr("Próx. cúsp.", "Next cusp"),
              ].map((h) => (
                <th key={h} className="px-2 py-1.5 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const color = getLayerColor(row.a);
              const isSelected = highlightedLayer === row.a;
              const admLabel =
                row.admissibility === "origin"
                  ? tr("Origem", "Origin")
                  : row.admissibility === "collapse"
                  ? tr("Colapso L=0", "Collapse L=0")
                  : row.admissibility === "admissible"
                  ? tr("Admissível", "Admissible")
                  : tr(`Pré-nasc. (<${row.birthN})`, `Pre-birth (<${row.birthN})`);
              const admCls =
                row.admissibility === "collapse"
                  ? "text-amber-300"
                  : row.admissibility === "prebirth"
                  ? "text-slate-500"
                  : row.admissibility === "origin"
                  ? "text-sky-300"
                  : "text-emerald-300";

              return (
                <tr
                  key={row.a}
                  onClick={() => setHighlightedLayer((prev) => (prev === row.a ? null : row.a))}
                  className={`border-t border-slate-800/70 cursor-pointer transition-colors ${
                    isSelected ? "bg-cyan-500/15" : "hover:bg-slate-900/70"
                  } ${!row.admissible && t !== 0 ? "opacity-75" : ""}`}
                >
                  <td className="px-2 py-1.5 font-semibold" style={{ color }}>
                    ● a={row.a}
                  </td>
                  <td className="px-2 py-1.5 text-slate-300">{fmt(row.radius, 3)}</td>
                  <td className="px-2 py-1.5 text-amber-200">{fmt(row.pendulumLength, 3)}</td>
                  <td className="px-2 py-1.5 text-slate-300">{fmt(row.accumulatedPhaseDeg, 1)}°</td>
                  <td className="px-2 py-1.5 text-slate-200">{fmt(row.reducedPhaseDeg, 1)}°</td>
                  <td className="px-2 py-1.5 text-slate-300">{fmt(row.turns, 3)}</td>
                  <td className="px-2 py-1.5 text-cyan-200 font-semibold">{row.rollingCardinal}</td>
                  <td className="px-2 py-1.5 text-indigo-200 font-semibold">{row.tableCardinal}</td>
                  <td className="px-2 py-1.5">
                    {row.aligned ? (
                      <span className="text-emerald-300">✓ {tr("Alinhada", "Aligned")}</span>
                    ) : (
                      <span className="text-slate-500">— {tr("Desalinh.", "Misaligned")}</span>
                    )}
                  </td>
                  <td className={`px-2 py-1.5 ${admCls}`}>{admLabel}</td>
                  <td className="px-2 py-1.5 text-slate-300">
                    ({fmt(row.tipX, 2)}; {fmt(row.tipY, 2)})
                  </td>
                  <td className="px-2 py-1.5 text-slate-300">{fmt(row.height, 3)}</td>
                  <td className="px-2 py-1.5 text-slate-300">
                    {fmt(row.distanceToNextAlignment, row.isIntegerTime ? 0 : 2)}
                  </td>
                  <td className="px-2 py-1.5 text-slate-300">
                    {fmt(row.distanceToNextCusp, row.isIntegerTime ? 0 : 2)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Collapsible Compact Geometric Investigation Panel + Non-rolling Laws Documentation */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={pillBtn(investigationOpen)}
          onClick={() => setInvestigationOpen((v) => !v)}
          data-testid="toggle-investigation-panel"
        >
          {investigationOpen ? "▾" : "▸"} {tr("Painel de investigação geométrica", "Geometric investigation panel")}
        </button>
        <button
          type="button"
          className={pillBtn(lawNotesOpen)}
          onClick={() => setLawNotesOpen((v) => !v)}
        >
          {lawNotesOpen ? "▾" : "▸"} {tr("Leis não rolantes (limitações)", "Non-rolling laws (limitations)")}
        </button>
      </div>

      {investigationOpen && (
        <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-3 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 font-mono">
              <span className="text-slate-400">{tr("Comparar camadas:", "Compare layers:")}</span>
              <select
                className={ctrl}
                value={Math.min(compareLayerA, effectiveCount)}
                onChange={(e) => setCompareLayerA(Number(e.target.value))}
              >
                {allLayers.map((a) => (
                  <option key={a} value={a}>
                    a₁ = {a}
                  </option>
                ))}
              </select>
              <select
                className={ctrl}
                value={Math.min(compareLayerB, effectiveCount)}
                onChange={(e) => setCompareLayerB(Number(e.target.value))}
              >
                {allLayers.map((a) => (
                  <option key={a} value={a}>
                    a₂ = {a}
                  </option>
                ))}
              </select>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              {tr("Foco arco clássico", "Classical arch focus")} (a={focusedRow.a}): Hₐ={fmt(focusedRow.archMetrics.maxHeight, 3)} · Sₐ={fmt(focusedRow.archMetrics.arcLength, 3)} · Aₐ={fmt(focusedRow.archMetrics.archArea, 3)}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
            <div className="bg-slate-900/70 rounded p-2 border border-slate-800/80">
              <div className="text-slate-400">{tr("Dist. angular (a₁ / a₂)", "Angular dist. (a₁ / a₂)")}</div>
              <div className="text-cyan-200 mt-0.5">
                {fmt((pairComparison.rowA.angularDistanceToAlignmentRad * 180) / Math.PI, 2)}° /{" "}
                {fmt((pairComparison.rowB.angularDistanceToAlignmentRad * 180) / Math.PI, 2)}°
              </div>
            </div>
            <div className="bg-slate-900/70 rounded p-2 border border-slate-800/80">
              <div className="text-slate-400">{tr("Dist. extremidades |ΔP|", "Tip distance |ΔP|")}</div>
              <div className="text-slate-100 mt-0.5">{fmt(pairComparison.tipDistance, 4)}</div>
            </div>
            <div className="bg-slate-900/70 rounded p-2 border border-slate-800/80">
              <div className="text-slate-400">{tr("Dif. de fase Δθ", "Phase diff Δθ")}</div>
              <div className="text-slate-100 mt-0.5">{fmt(pairComparison.reducedPhaseDiffDeg, 2)}°</div>
            </div>
            <div className="bg-slate-900/70 rounded p-2 border border-slate-800/80">
              <div className="text-slate-400">{tr("Sincronização (card. / retorno)", "Sync (card. / full)")}</div>
              <div className="text-amber-200 mt-0.5">
                {pairComparison.cardinalSyncPeriod} / {pairComparison.fullReturnSyncPeriod}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-300">
            <span>
              {tr("Interseções na janela:", "Intersections in window:")}{" "}
              <strong className="text-emerald-300">
                {intersections.filter((i) => i.isSimultaneous).length} {tr("simultâneas (t₁≈t₂)", "simultaneous (t₁≈t₂)")}
              </strong>{" "}
              ·{" "}
              <strong className="text-rose-300">
                {intersections.filter((i) => !i.isSimultaneous).length} {tr("espaciais (t₁≠t₂)", "spatial-only (t₁≠t₂)")}
              </strong>
            </span>
            <span>
              {tr("Rigidez prima exata:", "Exact prime rigidity:")}{" "}
              {classification.rigidityM !== null
                ? `M(${classification.absN}) = ${classification.rigidityM} (${
                    classification.isPrime ? tr("primo", "prime") : tr("composto", "composite")
                  })`
                : classBadge.label}
            </span>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            {tr(
              "Nota metodológica: a equivalência θₐ(n) ∈ (π/2)ℤ ⟺ a | n e a condição de rigidez prima M(n) = 0 recodificam geometricamente a divisibilidade clássica. Elas oferecem leitura visual contínua dos restos e sincronizações por mmc, mas não constituem um algoritmo independente de previsão do próximo primo.",
              "Methodological note: the equivalence θₐ(n) ∈ (π/2)ℤ ⟺ a | n and prime rigidity condition M(n) = 0 geometrically recode classical divisibility. They provide a continuous visual view of remainders and lcm synchronizations, not an independent next-prime prediction algorithm."
            )}
          </p>
        </div>
      )}

      {lawNotesOpen && (
        <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-3 space-y-2 text-xs">
          <p className="text-slate-300 font-medium">
            {tr(
              "Leis do Zeta Lab que não admitem rolamento uniforme sem deslizamento com alinhamento em a | n:",
              "Zeta Lab rotation laws that do not admit uniform no-slip rolling with a | n alignment:"
            )}
          </p>
          <ul className="space-y-1.5 text-[11px] text-slate-400">
            {NON_ROLLING_LAWS_NOTES.map((note) => (
              <li key={note.id} className="border-l-2 border-slate-700 pl-2">
                <strong className="text-slate-200">{en ? note.en : note.pt}:</strong>{" "}
                {en ? note.reasonEn : note.reasonPt}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
