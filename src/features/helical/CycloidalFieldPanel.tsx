import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CycloidalCanvas,
  type CycloidalCamera,
  type CycloidEventsConfig,
} from "../arithmetic/CycloidalCanvas";
import {
  classifyArithmeticNumber,
  evaluateRollingPoint,
  getCycloidArchMetrics,
  layerSynchronizationPeriods,
  type CycloidLaw,
  type CycloidViewMode,
  type TrailWindowMode,
  type TrajectoryType,
} from "../../math/cycloidalKinematics";
import {
  computeMisalignment,
  evaluateHelicalLayer,
  getHelicalLayerColor,
  type HelicalLayerState,
  type HelicalRadiusConvention,
} from "../../math/helicalField";
import { HelicalField3D, type CameraProjection } from "./HelicalField3D";

export type CycloidalSubMode =
  | "overlapping"
  | "rolling_circles"
  | "pointers"
  | "circles_trails"
  | "variable_trails"
  | "compare_helix"
  | "integrated_3d";

export type CycloidalPresetId = "A" | "B" | "C" | "D" | "E";

export interface CycloidalFieldPanelProps {
  en: boolean;
  x: number;
  layers: HelicalLayerState[];
  radiusConvention: HelicalRadiusConvention;
  projection: CameraProjection;
  highlightedLayer: number | null;
  onSelectLayer: (a: number | null) => void;
  onJumpX: (nextX: number) => void;
  onSetRadiusConvention: (conv: HelicalRadiusConvention) => void;
  activePreset?: CycloidalPresetId | null;
  onApplyPreset?: (id: CycloidalPresetId) => void;
}

const fmt = (v: number, digits: number, en: boolean) => {
  if (!Number.isFinite(v)) return "—";
  const s = Math.abs(v) < 1e-12 ? "0" : Number(v.toFixed(digits)).toString();
  return en ? s : s.replace(".", ",");
};

export const CycloidalFieldPanel: React.FC<CycloidalFieldPanelProps> = ({
  en,
  x,
  layers,
  radiusConvention,
  projection,
  highlightedLayer,
  onSelectLayer,
  onJumpX,
  onSetRadiusConvention,
  activePreset,
  onApplyPreset,
}) => {
  const tr = (pt: string, eng: string) => (en ? eng : pt);

  const [subMode, setSubMode] = useState<CycloidalSubMode>("compare_helix");
  const [law, setLaw] = useState<CycloidLaw>("multiplicative");
  const [layerCount, setLayerCount] = useState(3);
  const [referenceOrigin, setReferenceOrigin] = useState<"universal" | "local">("universal");
  const [cycloidPlane, setCycloidPlane] = useState<"horizontal" | "vertical">("horizontal");
  const [unrollProgress, setUnrollProgress] = useState(0);
  const [unrollAnimating, setUnrollAnimating] = useState(false);
  const [bound, setBound] = useState(16);
  const [trailMode, setTrailMode] = useState<TrailWindowMode>("full");
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showPrimeRigidity, setShowPrimeRigidity] = useState(true);
  const [fullscreenCanvas, setFullscreenCanvas] = useState(false);

  const [events, setEvents] = useState<CycloidEventsConfig>({
    cusps: true,
    maxHeights: true,
    lateralPoints: true,
    alignments: false,
    collapses: true,
    synchronizations: false,
    intersections: false,
  });

  const [camera, setCamera] = useState<CycloidalCamera>({
    centerX: 8,
    centerY: 2.2,
    pxPerUnit: 42,
  });

  // Animated isometric cylinder unrolling loop
  useEffect(() => {
    if (!unrollAnimating) return;
    let rafId = 0;
    let last = performance.now();
    let dir = unrollProgress >= 0.99 ? -1 : 1;
    const step = (now: number) => {
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      setUnrollProgress((prev) => {
        const next = prev + dir * dt * 0.45;
        if (next >= 1) {
          setUnrollAnimating(false);
          return 1;
        }
        if (next <= 0) {
          setUnrollAnimating(false);
          return 0;
        }
        return next;
      });
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [unrollAnimating]);

  // React to Preset A–E triggers cleanly
  useEffect(() => {
    if (!activePreset) return;
    if (activePreset === "A") {
      // Preset A — Referência cicloidal: 2-adic, 3 layers (1:2:4), full trail [0, 16], circles hidden
      setLaw("dyadic");
      setLayerCount(3);
      setSubMode("overlapping");
      setBound(16);
      setTrailMode("full");
      setShowHeatmap(false);
      setCamera({ centerX: 8, centerY: 2.6, pxPerUnit: 46 });
    } else if (activePreset === "B") {
      // Preset B — Geometria multiplicativa: multiplicative law, 4 cardinal events
      setLaw("multiplicative");
      setLayerCount(4);
      setSubMode("circles_trails");
      setBound(24);
      setTrailMode("traveled_future");
      setEvents((e) => ({ ...e, cusps: true, lateralPoints: true, maxHeights: true, alignments: true }));
      setCamera({ centerX: x, centerY: 2.2, pxPerUnit: 30 });
    } else if (activePreset === "C") {
      // Preset C — Campo helicoidal integrado at n = 12
      setLaw("multiplicative");
      setLayerCount(3);
      setSubMode("compare_helix");
      setReferenceOrigin("universal");
      onSetRadiusConvention("rolling");
      setBound(16);
      setTrailMode("traveled_future");
    } else if (activePreset === "D") {
      // Preset D — Rigidez prima & misalignment heatmap
      setLaw("multiplicative");
      setLayerCount(5);
      setSubMode("circles_trails");
      setShowHeatmap(true);
      setShowPrimeRigidity(true);
      setBound(32);
    } else if (activePreset === "E") {
      // Preset E — Origem e extensão em Z ([-16, 16], radial collapses ±a²)
      setLaw("multiplicative");
      setLayerCount(4);
      setSubMode("variable_trails");
      setBound(16);
      setTrailMode("full");
      setEvents((e) => ({ ...e, collapses: true, cusps: true }));
      setCamera({ centerX: 0, centerY: 1.5, pxPerUnit: 14 });
    }
  }, [activePreset]);

  const activeLayerIndices = useMemo(
    () => Array.from({ length: Math.max(1, Math.min(8, layerCount)) }, (_, i) => i + 1),
    [layerCount]
  );

  const effectiveLaw: CycloidLaw =
    law === "multiplicative" && referenceOrigin === "local" ? "table_birth" : law;

  const canvasViewMode: CycloidViewMode = useMemo(() => {
    switch (subMode) {
      case "overlapping":
        return "trails";
      case "rolling_circles":
        return "circles_pointers";
      case "pointers":
        return "pointers";
      case "circles_trails":
      case "variable_trails":
      default:
        return "full";
    }
  }, [subMode]);

  const canvasTrajectoryType: TrajectoryType =
    subMode === "variable_trails" ? "compare" : "cycloid";

  const handleFitCanvas = useCallback(() => {
    const maxA = Math.max(...activeLayerIndices, 1);
    const maxH = getCycloidArchMetrics(maxA, effectiveLaw).maxHeight;
    if (subMode === "overlapping" && effectiveLaw === "dyadic") {
      setCamera({ centerX: 8, centerY: maxH * 0.52, pxPerUnit: 46 });
      return;
    }
    const span = subMode === "variable_trails" ? 28 : Math.min(bound * 2, 24);
    setCamera({
      centerX: subMode === "overlapping" ? bound / 2 : x,
      centerY: maxH * 0.52,
      pxPerUnit: Math.max(6, Math.min(60, 820 / Math.max(8, span))),
    });
  }, [activeLayerIndices, effectiveLaw, subMode, bound, x]);

  // Classification over all mathematically required layers (independent of layerCount!)
  const exactClass = useMemo(() => classifyArithmeticNumber(x), [x]);
  const isPrimeState = showPrimeRigidity && exactClass.isPrime;

  // Focused layer for phase-offset & 4-panel helix-cycloid bridge
  const focusA = highlightedLayer && highlightedLayer <= layerCount ? highlightedLayer : Math.min(2, layerCount);
  const focusLayer = useMemo(
    () => evaluateHelicalLayer(Math.max(1, Math.abs(x)), focusA, radiusConvention),
    [x, focusA, radiusConvention]
  );
  const focusRoll = useMemo(
    () => evaluateRollingPoint(x, focusA, effectiveLaw, false),
    [x, focusA, effectiveLaw]
  );

  // Sync periods between first two layers (or focused + neighbor)
  const syncPair = useMemo(() => {
    const a1 = focusA;
    const a2 = a1 === 1 ? 2 : 1;
    return { a1, a2, ...layerSynchronizationPeriods(a1, a2, effectiveLaw) };
  }, [focusA, effectiveLaw]);

  // Invariance check D_a(x) = sin²(πx/a) = sin²(2φ_a) = sin²(2θ_a)
  const misD = computeMisalignment(x, focusA);
  const misPhi = Math.sin(2 * focusLayer.phiRad) ** 2;
  const misTheta = Math.sin(2 * focusLayer.thetaRad) ** 2;

  const pill = (active: boolean) =>
    `px-2.5 py-1 rounded-md border text-[11.5px] font-mono transition cursor-pointer whitespace-nowrap ${
      active
        ? "bg-[#241F48] border-[#7C6CE0]/70 text-[#E9E5FF] font-semibold"
        : "bg-[#11192B] border-[#263449] text-slate-300 hover:text-white"
    }`;

  const subModes: { id: CycloidalSubMode; pt: string; en: string }[] = [
    { id: "overlapping", pt: "Cicloides sobrepostas", en: "Overlapping cycloids" },
    { id: "rolling_circles", pt: "Circunferências rolantes", en: "Rolling circles" },
    { id: "pointers", pt: "Ponteiros", en: "Pointers" },
    { id: "circles_trails", pt: "Circunferências e rastros", en: "Circles & trails" },
    { id: "variable_trails", pt: "Comprimento variável", en: "Variable length" },
    { id: "compare_helix", pt: "Cicloides ↔ Hélices", en: "Cycloids ↔ Helices" },
    { id: "integrated_3d", pt: "3D Integrado", en: "Integrated 3D" },
  ];

  const presets: { id: CycloidalPresetId; pt: string; en: string }[] = [
    { id: "A", pt: "Preset A · 2-ádica (1:2:4)", en: "Preset A · 2-adic (1:2:4)" },
    { id: "B", pt: "Preset B · Multiplicativa", en: "Preset B · Multiplicative" },
    { id: "C", pt: "Preset C · Integrado (n=12)", en: "Preset C · Integrated (n=12)" },
    { id: "D", pt: "Preset D · Rigidez prima", en: "Preset D · Prime rigidity" },
    { id: "E", pt: "Preset E · Origem e ℤ (±a²)", en: "Preset E · Origin & ℤ (±a²)" },
  ];

  return (
    <div className="space-y-3" data-testid="cycloidal-field-panel">
      {/* Presets A–E bar */}
      <div className="flex flex-wrap items-center gap-1.5 bg-[#151E30] border border-[#263449] rounded-xl px-3 py-2">
        <span className="text-[11px] font-mono text-slate-400 mr-1">
          {tr("Presets científicos:", "Scientific presets:")}
        </span>
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            data-testid={`cycloidal-preset-${p.id}`}
            onClick={() => onApplyPreset?.(p.id)}
            className={pill(activePreset === p.id)}
          >
            {en ? p.en : p.pt}
          </button>
        ))}
      </div>

      {/* Sub-mode tabs + Law & Reference controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#151E30] border border-[#263449] rounded-xl px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {subModes.map((m) => (
            <button
              key={m.id}
              type="button"
              data-testid={`cycloidal-submode-${m.id}`}
              onClick={() => setSubMode(m.id)}
              className={pill(subMode === m.id)}
            >
              {en ? m.en : m.pt}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <div className="inline-flex rounded-md border border-[#263449] overflow-hidden">
            <button
              type="button"
              data-testid="cycloidal-law-multiplicative"
              className={`px-2 py-1 cursor-pointer ${
                law === "multiplicative" ? "bg-[#241F48] text-white" : "bg-[#0B1222] text-slate-400"
              }`}
              onClick={() => setLaw("multiplicative")}
            >
              {tr("Multiplicativa (2a/π)", "Multiplicative (2a/π)")}
            </button>
            <button
              type="button"
              data-testid="cycloidal-law-dyadic"
              className={`px-2 py-1 cursor-pointer ${
                law === "dyadic" ? "bg-[#241F48] text-white" : "bg-[#0B1222] text-slate-400"
              }`}
              onClick={() => setLaw("dyadic")}
            >
              {tr("Hierarquia 2-ádica (2ᵃ/π)", "2-adic hierarchy (2ᵃ/π)")}
            </button>
          </div>

          {law === "multiplicative" && (
            <div className="inline-flex rounded-md border border-[#263449] overflow-hidden">
              <button
                type="button"
                className={`px-2 py-1 cursor-pointer ${
                  referenceOrigin === "universal" ? "bg-cyan-500/20 text-cyan-200" : "bg-[#0B1222] text-slate-400"
                }`}
                onClick={() => setReferenceOrigin("universal")}
              >
                {tr("Origem x=0", "Origin x=0")}
              </button>
              <button
                type="button"
                className={`px-2 py-1 cursor-pointer ${
                  referenceOrigin === "local" ? "bg-cyan-500/20 text-cyan-200" : "bg-[#0B1222] text-slate-400"
                }`}
                onClick={() => setReferenceOrigin("local")}
              >
                {tr("Local x=a²", "Local x=a²")}
              </button>
            </div>
          )}

          <label className="flex items-center gap-1 text-slate-400">
            {tr("Camadas", "Layers")}
            <input
              type="number"
              min={1}
              max={8}
              value={layerCount}
              onChange={(e) => setLayerCount(Math.max(1, Math.min(8, Number(e.target.value) || 3)))}
              className="w-12 bg-[#060B16] border border-[#263449] rounded px-1.5 py-0.5 text-slate-100"
            />
          </label>
        </div>
      </div>

      {/* Main Content Area by Sub-mode */}
      {subMode === "compare_helix" ? (
        /* Exact visual reproduction of uploaded reference image (stacked Helix 3D + Rolling Circle & Cycloid)
           plus synchronized 4-panel tracker & Phase-Offset panel (Sections 6 & 7) */
        <div className="space-y-3">
          {/* Layer quick selector matching reference top-right (1 | 2 | 3) */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#060B16] border border-[#263449] rounded-xl px-4 py-2.5 text-xs font-mono">
            <div className="flex items-center gap-3">
              <span className="text-slate-400">{tr("Parâmetro aritmético:", "Arithmetic parameter:")}</span>
              <span className="text-base font-bold text-white">x = {fmt(x, 2, en)}</span>
              {isPrimeState && (
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/60 text-emerald-200 text-[11px]">
                  {tr("Rigidez prima · Dₐ(n) > 0 ∀ 2 ≤ a ≤ √n", "Prime rigidity · Dₐ(n) > 0 ∀ 2 ≤ a ≤ √n")}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">{tr("Camada foco:", "Focus layer:")}</span>
              {activeLayerIndices.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => onSelectLayer(highlightedLayer === a ? null : a)}
                  style={{ borderColor: focusA === a ? getHelicalLayerColor(a) : undefined }}
                  className={`w-7 h-7 rounded-full border text-xs font-semibold cursor-pointer ${
                    focusA === a ? "bg-[#241F48] text-white" : "bg-[#11192B] border-[#263449] text-slate-400"
                  }`}
                >
                  {a}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onSelectLayer(null)}
                className={pill(highlightedLayer === null)}
              >
                {tr("Todas", "All")}
              </button>
            </div>
          </div>

          {/* Stacked Reference Composition: 1) Real 3D Helix, 2) Synchronized Rolling Circle & Cycloid */}
          <div className="rounded-xl bg-[#060B16] border border-[#263449] p-3 space-y-3">
            <div className="flex items-center justify-between text-xs font-mono text-slate-300 px-1">
              <span>{tr("Hélice multiplicativa · motor 3D real", "Multiplicative helix · real 3D engine")}</span>
              <span className="text-cyan-300">
                θ_{focusA}(x) = {fmt(focusLayer.thetaDeg, 1, en)}° · z_{focusA} = {fmt(focusLayer.z, 2, en)}
              </span>
            </div>
            <HelicalField3D
              en={en}
              x={Math.max(1, Math.abs(x))}
              layers={layers}
              radiusConvention={radiusConvention}
              sceneStyle="helices"
              projection={projection}
              highlightedLayer={highlightedLayer}
              opacity={1}
              showAxes={true}
              showAuxRings={true}
              showCylinders={false}
              showCoordPlanes={false}
              showVectors={false}
              showEvolutionTrail={false}
              trailWindow={12}
              sliceEnabled={false}
              sliceZ={1}
              isPrimeRigidity={isPrimeState}
              heightPx={310}
              onSelectLayer={onSelectLayer}
            />

            <div className="border-t border-[#263449] pt-3 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-300 px-1">
                <span>{tr("Circunferência rolante e rastro cicloidal (1:1 · PR #40)", "Rolling circle & cycloidal trail (1:1 · PR #40)")}</span>
                <span className="text-amber-300">
                  φ_{focusA}(x) = {fmt((focusLayer.phiRad * 180) / Math.PI, 1, en)}° · X = {fmt(focusRoll.x, 2, en)} · Y = {fmt(focusRoll.y, 2, en)}
                </span>
              </div>
              <CycloidalCanvas
                en={en}
                t={x}
                law={effectiveLaw}
                viewMode="full"
                trajectoryType="cycloid"
                activeLayers={activeLayerIndices}
                highlightedLayer={highlightedLayer}
                bound={Math.max(bound, Math.ceil(Math.abs(x)) + 8)}
                trailMode="traveled_future"
                direction={1}
                trailLength={Math.max(16, bound)}
                trailOpacity={0.92}
                trailWidth={2.2}
                showPrebirth={true}
                showGrid={false}
                showRuler={true}
                referenceFrame="fixed"
                events={events}
                intersections={[]}
                camera={camera}
                onCameraChange={setCamera}
                onFitAll={handleFitCanvas}
                onCenterOrigin={() => setCamera((c) => ({ ...c, centerX: 0 }))}
                onCenterCurrent={() => setCamera((c) => ({ ...c, centerX: x }))}
                onSelectLayer={(a) => onSelectLayer(highlightedLayer === a ? null : a)}
                fullscreen={fullscreenCanvas}
                onToggleFullscreen={() => setFullscreenCanvas((v) => !v)}
              />
            </div>
          </div>

          {/* Phase-Offset & Cylindrical Unrolling Identity Panel (Sections 6 & 7) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
            <div className="rounded-xl bg-[#151E30] border border-[#263449] p-3 space-y-1.5">
              <div className="text-slate-200 font-semibold">
                {tr(`Conexão de fases (camada a = ${focusA})`, `Phase bridge (layer a = ${focusA})`)}
              </div>
              <div className="text-cyan-300">
                φ_{focusA}(x) − θ_{focusA}(x) = {fmt((focusLayer.phiRad * 180) / Math.PI, 1, en)}° −{" "}
                {fmt(focusLayer.thetaDeg, 1, en)}° = <strong>{focusA * 90}°</strong> (= π·{focusA}/2)
              </div>
              <div className="text-slate-300">
                {tr("Deslocamento local:", "Local birth shift:")} s_{focusA}(x) = x − a² ={" "}
                <strong>{fmt(focusLayer.localDisplacement, 2, en)}</strong> · s_{focusA}/R_{focusA} ={" "}
                {fmt((focusLayer.localDisplacement / focusLayer.rollingRadius) * (180 / Math.PI), 1, en)}° = θ_{focusA}
              </div>
              <div className="text-[11px] text-slate-400">
                {tr(
                  "Nota: esta equivalência vale no modelo multiplicativo geral (não estendida automaticamente ao modelo 2-ádico). A cicloide e a hélice são trajetórias distintas unidas pela fase compartilhada.",
                  "Note: this equivalence holds for the multiplicative law (not extended automatically to 2-adic). The cycloid and helix are distinct trajectories sharing a coupled angular phase."
                )}
              </div>
            </div>

            <div className="rounded-xl bg-[#151E30] border border-[#263449] p-3 space-y-1.5">
              <div className="text-slate-200 font-semibold">
                {tr(`Desenvolvimento cilíndrico sincronizado (ρ = R_${focusA} = 2a/π)`, `Synchronized cylindrical unrolling (ρ = R_${focusA} = 2a/π)`)}
              </div>
              <div className="text-emerald-300">
                u_{focusA}(x) = R_{focusA} · θ_{focusA}(x) ={" "}
                <strong>{fmt(focusLayer.rollingRadius * focusLayer.thetaRad, 3, en)}</strong> = x − a² (
                {fmt(x - focusA * focusA, 3, en)})
              </div>
              <div className="text-amber-200">
                D_{focusA}(x) = sen²(πx/a) = {fmt(misD, 5, en)} · sen²(2φ) = {fmt(misPhi, 5, en)} · sen²(2θ) ={" "}
                {fmt(misTheta, 5, en)}
              </div>
              <div className="text-[11px] text-slate-400">
                {tr("Sincronização", "Synchronization")} (a={syncPair.a1}, b={syncPair.a2}):{" "}
                {tr("cardinal em", "cardinal at")} k·{syncPair.cardinalPeriod} ·{" "}
                {tr("retorno completo em", "full return at")} k·{syncPair.fullReturnPeriod}
              </div>
            </div>
          </div>
        </div>
      ) : subMode === "integrated_3d" ? (
        /* Section 8: Integrated 3D Three.js Mode with Animated Isometric Cylinder Unrolling + 3D Cycloids */
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#151E30] border border-[#263449] rounded-xl px-3 py-2 text-xs font-mono">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-400">{tr("Plano das cicloides 3D:", "3D cycloid plane:")}</span>
              <button
                type="button"
                className={pill(cycloidPlane === "horizontal")}
                onClick={() => setCycloidPlane("horizontal")}
              >
                {tr("Horizontal (y = 0)", "Horizontal (y = 0)")}
              </button>
              <button
                type="button"
                className={pill(cycloidPlane === "vertical")}
                onClick={() => setCycloidPlane("vertical")}
              >
                {tr("Vertical (XZ)", "Vertical (XZ)")}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="animate-cylinder-unroll-btn"
                className={pill(unrollAnimating)}
                onClick={() => setUnrollAnimating((v) => !v)}
              >
                {unrollAnimating
                  ? tr("⏸ Pausar abertura", "⏸ Pause unroll")
                  : tr("▶ Animar abertura do cilindro", "▶ Animate cylinder unroll")}
              </button>
              <label className="flex items-center gap-1.5 text-slate-300">
                {tr("Abertura:", "Unroll:")} {Math.round(unrollProgress * 100)}%
                <input
                  type="range"
                  aria-label={tr("Abertura isométrica do cilindro", "Isometric cylinder unroll")}
                  min={0}
                  max={1}
                  step={0.01}
                  value={unrollProgress}
                  onChange={(e) => {
                    setUnrollAnimating(false);
                    setUnrollProgress(Number(e.target.value));
                  }}
                  className="w-28 accent-[#38BDF8]"
                />
              </label>
            </div>
          </div>

          <HelicalField3D
            en={en}
            x={Math.max(1, Math.abs(x))}
            layers={layers}
            radiusConvention={radiusConvention}
            sceneStyle="integrated3d"
            projection={projection}
            highlightedLayer={highlightedLayer}
            opacity={1}
            showAxes={true}
            showAuxRings={true}
            showCylinders={true}
            showCoordPlanes={false}
            showVectors={false}
            showEvolutionTrail={false}
            trailWindow={12}
            sliceEnabled={false}
            sliceZ={1}
            unrollProgress={unrollProgress}
            cycloidPlane={cycloidPlane}
            cycloidLaw={effectiveLaw}
            isPrimeRigidity={isPrimeState}
            heightPx={460}
            onSelectLayer={onSelectLayer}
          />
          <p className="text-[11px] font-mono text-slate-400">
            {tr(
              "A abertura isométrica do cilindro (R(α) = ρ/(1−α), β(α) = (1−α)θ) preserva exatamente os comprimentos intrínsecos da superfície cilíndrica até o plano (uₐ = ρₐθₐ, zₐ), sem deformar a cicloide rolante no plano auxiliar.",
              "The isometric cylinder unrolling (R(α) = ρ/(1−α), β(α) = (1−α)θ) preserves intrinsic cylindrical surface lengths identically up to the flat plane (uₐ = ρₐθₐ, zₐ), without deforming the rolling cycloid on the auxiliary plane."
            )}
          </p>
        </div>
      ) : (
        /* Direct Reuse of PR #40's Isotropic 1:1 CycloidalCanvas for Overlapping / Circles / Pointers / Variable Trails */
        <div className="rounded-xl bg-[#060B16] border border-[#263449] p-3 space-y-2.5">
          {/* 4-Cardinal Event Toggles & Trail Window */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-500">{tr("Estados cardinais:", "Cardinal states:")}</span>
              {(
                [
                  ["cusps", tr("▲ Cúspides (0°/360°)", "▲ Cusps (0°/360°)")],
                  ["lateralPoints", tr("■ Laterais (90°/270°)", "■ Lateral (90°/270°)")],
                  ["maxHeights", tr("○ Alturas máx. (180°)", "○ Max heights (180°)")],
                  ["collapses", tr("◇ Colapsos (±a²)", "◇ Collapses (±a²)")],
                  ["synchronizations", tr("┆ Sincroniz. (mmc)", "┆ Syncs (lcm)")],
                ] as [keyof CycloidEventsConfig, string][]
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  className={pill(Boolean(events[k]))}
                  onClick={() => setEvents((prev) => ({ ...prev, [k]: !prev[k] }))}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showHeatmap}
                  onChange={(e) => setShowHeatmap(e.target.checked)}
                />
                {tr("Mapa de calor Dₐ(x)", "Heatmap Dₐ(x)")}
              </label>
              <select
                aria-label={tr("Modo do rastro", "Trail window")}
                className="bg-[#11192B] border border-[#263449] rounded px-2 py-1 text-slate-200"
                value={trailMode}
                onChange={(e) => setTrailMode(e.target.value as TrailWindowMode)}
              >
                <option value="full">{tr("Rastro completo", "Full trail")}</option>
                <option value="traveled_future">{tr("Percorrido + futuro", "Traveled + future")}</option>
                <option value="traveled">{tr("Somente percorrido", "Traveled only")}</option>
              </select>
            </div>
          </div>

          <CycloidalCanvas
            en={en}
            t={x}
            law={effectiveLaw}
            viewMode={canvasViewMode}
            trajectoryType={canvasTrajectoryType}
            activeLayers={activeLayerIndices}
            highlightedLayer={highlightedLayer}
            bound={bound}
            trailMode={trailMode}
            direction={1}
            trailLength={bound * 2}
            trailOpacity={0.94}
            trailWidth={2.2}
            showPrebirth={true}
            showGrid={subMode !== "overlapping"}
            showRuler={true}
            referenceFrame={subMode === "overlapping" ? "fixed" : "moving"}
            events={events}
            intersections={[]}
            camera={camera}
            onCameraChange={setCamera}
            onFitAll={handleFitCanvas}
            onCenterOrigin={() => setCamera((c) => ({ ...c, centerX: 0 }))}
            onCenterCurrent={() => setCamera((c) => ({ ...c, centerX: x }))}
            onSelectLayer={(a) => onSelectLayer(highlightedLayer === a ? null : a)}
            fullscreen={fullscreenCanvas}
            onToggleFullscreen={() => setFullscreenCanvas((v) => !v)}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
            <span>
              {law === "dyadic"
                ? tr(
                    "Hierarquia 2-ádica: Rₐ = 2ᵃ/π · Tₐ = 2ᵃ⁺¹ · Proporção 1:2:4 (arcos 4:2:1 em [0, 16]). Distinta do modelo multiplicativo geral.",
                    "2-adic hierarchy: Rₐ = 2ᵃ/π · Tₐ = 2ᵃ⁺¹ · Ratio 1:2:4 (arches 4:2:1 on [0, 16]). Distinct from general multiplicative model."
                  )
                : tr(
                    "Modelo multiplicativo: Rₐ = 2a/π · φₐ(x) = πx/(2a) · Tₐ = 4a · Eixo horizontal X (coincide com x nas cúspides).",
                    "Multiplicative model: Rₐ = 2a/π · φₐ(x) = πx/(2a) · Tₐ = 4a · Horizontal axis X (coincides with x at cusps)."
                  )}
            </span>
            {subMode === "variable_trails" && (
              <span className="text-amber-300">
                {tr("Colapsos radiais Lₐ = 0 em x = ±a² (distintos das cúspides clássicas y = 0).", "Radial collapses Lₐ = 0 at x = ±a² (distinct from classical cusps y = 0).")}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Optional 2D Misalignment Scalar Heatmap (Section 10) */}
      {showHeatmap && (
        <div className="rounded-xl bg-[#151E30] border border-[#263449] p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="text-slate-200 font-semibold">
              {tr("Mapa de calor do desalinhamento Dₐ(n) = sen²(πn/a) = sen²(2φₐ) = sen²(2θₐ)", "Misalignment heatmap Dₐ(n) = sin²(πn/a) = sin²(2φₐ) = sin²(2θₐ)")}
            </span>
            <span className="text-emerald-300">
              {tr("Ciano escuro (0) = divisor exato · Âmbar (1) = desalinhamento máximo", "Deep cyan (0) = exact divisor · Amber (1) = max misalignment")}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[10px] font-mono text-center border-collapse">
              <thead>
                <tr>
                  <th className="p-1 text-left text-slate-400">a \ n</th>
                  {Array.from({ length: 24 }, (_, i) => Math.max(1, Math.floor(Math.abs(x)) - 8) + i).map((nv) => {
                    const cls = classifyArithmeticNumber(nv);
                    return (
                      <th
                        key={`hm-h-${nv}`}
                        onClick={() => onJumpX(nv)}
                        className={`p-1 cursor-pointer ${
                          nv === Math.round(x)
                            ? "bg-cyan-500/25 text-white font-bold"
                            : cls.isPrime
                            ? "text-emerald-300"
                            : "text-slate-400"
                        }`}
                      >
                        {nv}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {activeLayerIndices.map((a) => (
                  <tr key={`hm-r-${a}`}>
                    <td className="p-1 text-left font-semibold" style={{ color: getHelicalLayerColor(a) }}>
                      a={a}
                    </td>
                    {Array.from({ length: 24 }, (_, i) => Math.max(1, Math.floor(Math.abs(x)) - 8) + i).map((nv) => {
                      const d = computeMisalignment(nv, a);
                      const born = nv >= a * a;
                      const bg =
                        d === 0
                          ? "rgba(56, 189, 248, 0.35)"
                          : `rgba(245, 158, 11, ${(0.1 + 0.72 * d).toFixed(2)})`;
                      return (
                        <td
                          key={`hm-c-${a}-${nv}`}
                          onClick={() => onJumpX(nv)}
                          style={{ backgroundColor: bg }}
                          className={`p-1 border border-[#0B1222] cursor-pointer ${
                            born ? "text-slate-100" : "opacity-45 text-slate-400"
                          }`}
                          title={`n=${nv}, a=${a}, D=${d.toFixed(4)}`}
                        >
                          {d === 0 ? "0" : d.toFixed(1)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
