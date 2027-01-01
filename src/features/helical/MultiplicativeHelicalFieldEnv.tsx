import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useObservatory } from "../../state/ObservatoryContext";
import {
  buildHelicalFieldCsv,
  evaluateHelicalFieldState,
  type HelicalRadiusConvention,
  type HelicalViewMode,
} from "../../math/helicalField";
import {
  HelicalField3D,
  type CameraProjection,
  type HelicalField3DHandle,
  type Scene3DStyle,
} from "./HelicalField3D";
import {
  CompareNextView,
  CylindricalUnrollingView,
  HelicalProjectionsView,
  HelicalRollingView,
  MisalignmentFieldView,
} from "./HelicalSubViews";
import {
  CycloidalFieldPanel,
  type CycloidalPresetId,
} from "./CycloidalFieldPanel";

const LANDMARK_NUMBERS = [1, 2, 3, 4, 6, 9, 12, 16, 19, 25, 28, 36, 120];
const SPEED_OPTIONS = [0.5, 1, 2, 4];

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const MultiplicativeHelicalFieldEnv: React.FC = () => {
  const { lang, setSelectedNatural } = useObservatory();
  const en = lang === "en";
  const tr = (pt: string, eng: string) => (en ? eng : pt);
  const fmt = (v: number, digits = 2) => {
    if (!Number.isFinite(v)) return "—";
    const s = Math.abs(v) < 1e-12 ? "0" : Number(v.toFixed(digits)).toString();
    return en ? s : s.replace(".", ",");
  };

  // Default initial scenario: n = 12 (mandatory acceptance benchmark!)
  const [x, setX] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.hash.split("?")[1]);
      const nParam = Number(q.get("n"));
      if (Number.isFinite(nParam) && nParam >= 1 && nParam <= 100_000) return nParam;
    }
    return 12;
  });
  const [draftX, setDraftX] = useState<string | null>(null);
  const [rangeMin, setRangeMin] = useState(1);
  const [rangeMax, setRangeMax] = useState(36);

  // Active visualization mode & optional side-by-side secondary view
  const [viewMode, setViewMode] = useState<HelicalViewMode>("helices3d");
  const [splitSecondary, setSplitSecondary] = useState<HelicalViewMode | "none">("none");

  // Radius presentation convention (visual_separation 1/√a is mandatory initial default!)
  const [radiusConvention, setRadiusConvention] =
    useState<HelicalRadiusConvention>("visual_separation");

  // 3D engine options
  const [projection, setProjection] = useState<CameraProjection>("perspective");
  const [highlightedLayer, setHighlightedLayer] = useState<number | null>(null);
  const [opacity, setOpacity] = useState(1);
  const [showAxes, setShowAxes] = useState(true);
  const [showAuxRings, setShowAuxRings] = useState(true);
  const [showCylinders, setShowCylinders] = useState(false);
  const [showCoordPlanes, setShowCoordPlanes] = useState(false);
  const [showVectors, setShowVectors] = useState(false);
  const [showEvolutionTrail, setShowEvolutionTrail] = useState(false);
  const [trailWindow, setTrailWindow] = useState(12);
  const [sliceEnabled, setSliceEnabled] = useState(false);
  const [sliceZ, setSliceZ] = useState(1);
  const [showUnbornPreview, setShowUnbornPreview] = useState(false);
  const [controlsDrawerOpen, setControlsDrawerOpen] = useState(false);
  const [scientificTableOpen, setScientificTableOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [activePreset, setActivePreset] = useState<CycloidalPresetId | null>(null);
  const [misalignment3D, setMisalignment3D] = useState(false);
  const [misalignmentModulation, setMisalignmentModulation] = useState(false);
  const [primeRigidityHighlight, setPrimeRigidityHighlight] = useState(true);

  // Playback & temporal evolution
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [dynamics, setDynamics] = useState<"continuous" | "discrete">("continuous");

  const sceneRef = useRef<HelicalField3DHandle | null>(null);

  // Sync URL hash cleanly for #helicoidal?n=...
  useEffect(() => {
    const hashSection = window.location.hash.split("?")[0];
    if (hashSection === "#helicoidal") {
      const next = `#helicoidal?n=${Number.isInteger(x) ? x : Number(x.toFixed(2))}`;
      if (window.location.hash !== next) {
        window.history.replaceState(window.history.state, "", next);
      }
    }
  }, [x]);

  // Escape exits fullscreen
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  // Animation loop with clean rAF cancellation
  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastNow = performance.now();
    let accum = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastNow) / 1000);
      lastNow = now;
      if (dynamics === "discrete") {
        accum += dt * speed;
        if (accum >= 1) {
          const step = Math.floor(accum);
          accum -= step;
          setX((prev) => {
            const next = Math.round(prev) + step;
            if (next >= rangeMax) {
              setPlaying(false);
              return rangeMax;
            }
            return next;
          });
        }
      } else {
        setX((prev) => {
          const next = prev + dt * speed * 1.4;
          if (next >= rangeMax) {
            setPlaying(false);
            return rangeMax;
          }
          return next;
        });
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, speed, dynamics, rangeMax]);

  const jumpToX = useCallback(
    (nextVal: number) => {
      if (!Number.isFinite(nextVal)) return;
      setPlaying(false);
      setDraftX(null);
      const clamped = Math.max(-1000, Math.min(100_000, nextVal));
      setX(clamped);
      if (clamped > rangeMax) setRangeMax(Math.ceil(clamped));
      if (clamped < rangeMin) setRangeMin(Math.floor(clamped));
      if (Number.isInteger(clamped) && clamped >= 1) setSelectedNatural(clamped);
    },
    [rangeMax, rangeMin, setSelectedNatural]
  );

  const handleApplyPreset = useCallback(
    (presetId: CycloidalPresetId) => {
      setActivePreset(presetId);
      setViewMode("cycloidal_field");
      if (presetId === "A") {
        setRangeMin(0);
        setRangeMax(16);
        setX(16);
        setHighlightedLayer(null);
      } else if (presetId === "B") {
        setRangeMin(1);
        setRangeMax(36);
        setX(12);
        setHighlightedLayer(null);
      } else if (presetId === "C") {
        setRangeMin(1);
        setRangeMax(36);
        setX(12);
        setRadiusConvention("rolling");
        setHighlightedLayer(2);
      } else if (presetId === "D") {
        setRangeMin(1);
        setRangeMax(36);
        setX(19);
        setPrimeRigidityHighlight(true);
        setHighlightedLayer(null);
      } else if (presetId === "E") {
        setRangeMin(-16);
        setRangeMax(16);
        setX(0);
        setHighlightedLayer(null);
      }
    },
    []
  );

  // Single mathematical evaluation shared across ALL synchronized views
  const absXForHelix = Math.max(1, Math.abs(x));
  const { summary, layers } = useMemo(
    () =>
      evaluateHelicalFieldState(absXForHelix, radiusConvention, {
        includeUnbornExtra: showUnbornPreview ? 2 : 0,
      }),
    [absXForHelix, radiusConvention, showUnbornPreview]
  );

  const bornLayers = useMemo(() => layers.filter((l) => l.born), [layers]);

  const handleExportPng = () => {
    const dataUrl = sceneRef.current?.exportPng();
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `campo-helicoidal-n${Math.round(x)}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleExportCsv = () => {
    downloadBlob(
      buildHelicalFieldCsv(layers),
      `campo-helicoidal-n${Math.round(x)}.csv`,
      "text/csv;charset=utf-8;"
    );
  };

  const handleExportJson = () => {
    downloadBlob(
      JSON.stringify({ x, radiusConvention, summary, layers }, null, 2),
      `campo-helicoidal-n${Math.round(x)}.json`,
      "application/json"
    );
  };

  const is3DMode = (m: HelicalViewMode) =>
    m === "helices3d" || m === "staircase" || m === "surfaces";

  const scene3DStyleFor = (m: HelicalViewMode): Scene3DStyle =>
    m === "staircase" ? "staircase" : m === "surfaces" ? "surfaces" : "helices";

  const renderModePanel = (mode: HelicalViewMode, isPrimary: boolean) => {
    if (is3DMode(mode)) {
      return (
        <HelicalField3D
          ref={isPrimary ? sceneRef : undefined}
          en={en}
          x={x}
          layers={layers}
          radiusConvention={radiusConvention}
          sceneStyle={scene3DStyleFor(mode)}
          projection={projection}
          highlightedLayer={highlightedLayer}
          opacity={opacity}
          showAxes={showAxes}
          showAuxRings={showAuxRings}
          showCylinders={showCylinders}
          showCoordPlanes={showCoordPlanes}
          showVectors={showVectors}
          showEvolutionTrail={showEvolutionTrail}
          trailWindow={trailWindow}
          sliceEnabled={sliceEnabled}
          sliceZ={sliceZ}
          misalignmentModulation={misalignmentModulation}
          isPrimeRigidity={primeRigidityHighlight && summary.kind === "prime"}
          heightPx={fullscreen ? Math.max(440, window.innerHeight - 250) : splitSecondary !== "none" ? 410 : 470}
          onSelectLayer={(a) => setHighlightedLayer((prev) => (prev === a ? null : a))}
        />
      );
    }
    if (mode === "cycloidal_field") {
      return (
        <CycloidalFieldPanel
          en={en}
          x={x}
          layers={layers}
          radiusConvention={radiusConvention}
          projection={projection}
          highlightedLayer={highlightedLayer}
          onSelectLayer={(a) => setHighlightedLayer(a)}
          onJumpX={jumpToX}
          onSetRadiusConvention={setRadiusConvention}
          activePreset={activePreset}
          onApplyPreset={handleApplyPreset}
        />
      );
    }
    if (mode === "projections") {
      return (
        <HelicalProjectionsView
          en={en}
          x={x}
          layers={layers}
          highlightedLayer={highlightedLayer}
          onSelectLayer={(a) => setHighlightedLayer(a)}
        />
      );
    }
    if (mode === "unrolling") {
      return (
        <CylindricalUnrollingView
          en={en}
          layers={layers}
          highlightedLayer={highlightedLayer}
          onSelectLayer={(a) => setHighlightedLayer(a)}
        />
      );
    }
    if (mode === "rolling") {
      return (
        <HelicalRollingView
          en={en}
          x={x}
          layers={layers}
          highlightedLayer={highlightedLayer}
          onSelectLayer={(a) => setHighlightedLayer(a)}
        />
      );
    }
    if (mode === "misalignment") {
      return (
        <div className="space-y-2.5">
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              className={chipBtn(!misalignment3D)}
              onClick={() => setMisalignment3D(false)}
            >
              {tr("Gráfico 2D por camada", "2D per-layer chart")}
            </button>
            <button
              type="button"
              data-testid="misalignment-3d-surface-btn"
              className={chipBtn(misalignment3D)}
              onClick={() => setMisalignment3D(true)}
            >
              {tr("Superfície 3D Dₐ(x)", "3D Surface Dₐ(x)")}
            </button>
          </div>
          {misalignment3D ? (
            <HelicalField3D
              en={en}
              x={absXForHelix}
              layers={layers}
              radiusConvention={radiusConvention}
              sceneStyle="misalignment3d"
              projection={projection}
              highlightedLayer={highlightedLayer}
              opacity={opacity}
              showAxes={true}
              showAuxRings={false}
              showCylinders={false}
              showCoordPlanes={false}
              showVectors={false}
              showEvolutionTrail={false}
              trailWindow={12}
              sliceEnabled={false}
              sliceZ={1}
              isPrimeRigidity={primeRigidityHighlight && summary.kind === "prime"}
              heightPx={400}
            />
          ) : (
            <MisalignmentFieldView
              en={en}
              x={absXForHelix}
              layers={layers}
              highlightedLayer={highlightedLayer}
              onJumpX={jumpToX}
            />
          )}
        </div>
      );
    }
    return <CompareNextView en={en} n={Math.round(x)} radiusConvention={radiusConvention} />;
  };

  const TABS: { id: HelicalViewMode; pt: string; en: string }[] = [
    { id: "helices3d", pt: "Hélices 3D", en: "3D Helices" },
    { id: "cycloidal_field", pt: "Campo Cicloidal", en: "Cycloidal Field" },
    { id: "projections", pt: "Projeções", en: "Projections" },
    { id: "staircase", pt: "Escada", en: "Staircase" },
    { id: "unrolling", pt: "Desenrolamento", en: "Unrolling" },
    { id: "rolling", pt: "Rolamento", en: "Rolling" },
    { id: "surfaces", pt: "Superfícies", en: "Surfaces" },
    { id: "misalignment", pt: "Desalinhamento", en: "Misalignment" },
    { id: "compare", pt: "Comparar n/n+1", en: "Compare n/n+1" },
  ];

  const classificationSubtitle = (() => {
    if (!summary.isInteger) {
      return tr(
        `Evolução contínua · ${summary.bornLayerCount} camadas nascidas`,
        `Continuous evolution · ${summary.bornLayerCount} born layers`
      );
    }
    if (summary.kind === "one") {
      return tr("Unidade · 1 camada divisora", "Unit · 1 divisor layer");
    }
    if (summary.kind === "prime") {
      return tr(
        `Primo · ${summary.divisorLayerCount} camada divisora`,
        `Prime · ${summary.divisorLayerCount} divisor layer`
      );
    }
    const sq = summary.isPerfectSquare ? ` · ${summary.sqrtFloor}²` : "";
    return tr(
      `Composto · ${summary.divisorLayerCount} camadas divisoras${sq}`,
      `Composite · ${summary.divisorLayerCount} divisor layers${sq}`
    );
  })();

  const quarterTurnsLabel = summary.isInteger
    ? tr(
        `${summary.maxQuarterTurns} quartos de volta`,
        `${summary.maxQuarterTurns} quarter turns`
      )
    : tr(
        `${fmt(summary.maxQuarterTurns, 2)} quartos de volta`,
        `${fmt(summary.maxQuarterTurns, 2)} quarter turns`
      );

  const chipBtn = (active: boolean) =>
    `px-2.5 py-1 rounded-md border text-xs font-mono transition cursor-pointer whitespace-nowrap ${
      active
        ? "bg-[#241F48] border-[#7C6CE0]/70 text-[#E9E5FF] font-semibold"
        : "bg-[#11192B] border-[#263449] text-slate-300 hover:text-white hover:border-slate-600"
    }`;

  const smallBtn =
    "px-2 py-1 rounded-md border border-[#263449] bg-[#11192B] hover:border-cyan-400/60 text-[11px] font-mono text-slate-200 cursor-pointer";

  return (
    <div
      className={
        fullscreen
          ? "fixed inset-0 z-50 bg-[#060B16] overflow-y-auto p-3 sm:p-4 text-slate-100"
          : "flex-1 overflow-y-auto bg-[#080D1A] text-slate-100 p-3 sm:p-4"
      }
      data-testid="helical-field-env"
    >
      <div className="max-w-[1220px] mx-auto space-y-3">
        {/* Section Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-semibold tracking-tight text-slate-100">
              {tr("Campo Helicoidal Multiplicativo", "Multiplicative Helical Field")}
            </h2>
            <p className="text-[11px] font-mono text-slate-400">
              kₐ(x) = x/a − a · θₐ = πkₐ/2 · zₐ = kₐ/4 · φₐ − θₐ = πa/2 · Dₐ = sen²(πx/a)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="flex items-center gap-1 text-[11px] font-mono text-slate-400">
              {tr("Lado a lado:", "Side-by-side:")}
              <select
                aria-label={tr("Segunda vista", "Secondary view")}
                className={smallBtn}
                value={splitSecondary}
                onChange={(e) => setSplitSecondary(e.target.value as HelicalViewMode | "none")}
              >
                <option value="none">{tr("Única", "Single")}</option>
                <option value="projections">{tr("Projeções XY/XZ/YZ", "Projections XY/XZ/YZ")}</option>
                <option value="unrolling">{tr("Desenrolamento", "Unrolling")}</option>
                <option value="rolling">{tr("Rolamento", "Rolling")}</option>
                <option value="misalignment">{tr("Desalinhamento", "Misalignment")}</option>
                <option value="compare">{tr("Comparar n/n+1", "Compare n/n+1")}</option>
              </select>
            </label>
            <button type="button" className={smallBtn} onClick={handleExportPng}>
              PNG
            </button>
            <button type="button" className={smallBtn} onClick={handleExportCsv}>
              CSV
            </button>
            <button type="button" className={smallBtn} onClick={handleExportJson}>
              JSON
            </button>
            <button
              type="button"
              className={smallBtn}
              onClick={() => setFullscreen((v) => !v)}
            >
              {fullscreen ? tr("Sair tela cheia", "Exit fullscreen") : tr("Tela cheia", "Fullscreen")}
            </button>
          </div>
        </div>

        {/* Horizontal Visualization Tabs (exact reference hierarchy!) */}
        <div
          className="flex flex-wrap items-center justify-between gap-2"
          role="tablist"
          aria-label={tr("Modos do Campo Helicoidal", "Helical Field Modes")}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={viewMode === tab.id}
                data-testid={`helical-tab-${tab.id}`}
                onClick={() => setViewMode(tab.id)}
                className={chipBtn(viewMode === tab.id)}
              >
                {en ? tab.en : tab.pt}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={smallBtn}
            onClick={() => setControlsDrawerOpen((v) => !v)}
            data-testid="toggle-3d-controls"
          >
            {controlsDrawerOpen ? "▾" : "▸"} {tr("Controles 3D & Raios", "3D & Radius Controls")}
          </button>
        </div>

        {/* Collapsible 3D Camera, Radius Convention & Layer Overlay Strip */}
        {controlsDrawerOpen && (
          <div className="rounded-xl bg-[#151E30] border border-[#263449] p-3 space-y-2.5 text-xs font-mono">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-400">{tr("Raio de apresentação:", "Presentation radius:")}</span>
              {(
                [
                  ["visual_separation", tr("Separação visual (1/√a)", "Visual separation (1/√a)")],
                  ["unit", tr("Unitário (1)", "Unit (1)")],
                  ["rolling", tr("Rolamento físico (2a/π)", "Physical rolling (2a/π)")],
                ] as [HelicalRadiusConvention, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  data-testid={`radius-conv-${id}`}
                  onClick={() => setRadiusConvention(id)}
                  className={chipBtn(radiusConvention === id)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-400">{tr("Câmera:", "Camera:")}</span>
              <button
                type="button"
                className={chipBtn(projection === "perspective")}
                onClick={() => setProjection("perspective")}
              >
                {tr("Perspectiva", "Perspective")}
              </button>
              <button
                type="button"
                className={chipBtn(projection === "orthographic")}
                onClick={() => setProjection("orthographic")}
              >
                {tr("Ortográfica", "Orthographic")}
              </button>
              <button type="button" className={smallBtn} onClick={() => sceneRef.current?.setCameraPreset("iso")}>
                3D
              </button>
              <button type="button" className={smallBtn} onClick={() => sceneRef.current?.setCameraPreset("top")}>
                {tr("Superior (XY)", "Top (XY)")}
              </button>
              <button type="button" className={smallBtn} onClick={() => sceneRef.current?.setCameraPreset("front")}>
                {tr("Frontal (XZ)", "Front (XZ)")}
              </button>
              <button type="button" className={smallBtn} onClick={() => sceneRef.current?.setCameraPreset("side")}>
                {tr("Lateral (YZ)", "Side (YZ)")}
              </button>
              <button type="button" className={smallBtn} onClick={() => sceneRef.current?.resetOrigin()}>
                {tr("Centralizar origem", "Center origin")}
              </button>
              <label className="flex items-center gap-1.5 text-slate-300 ml-auto">
                {tr("Opacidade", "Opacity")}
                <input
                  type="range"
                  min={0.25}
                  max={1}
                  step={0.05}
                  value={opacity}
                  onChange={(e) => setOpacity(Number(e.target.value))}
                  className="w-20 accent-[#38BDF8]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
              <label className="flex items-center gap-1 cursor-pointer">
                <input type="checkbox" checked={showAxes} onChange={(e) => setShowAxes(e.target.checked)} />
                {tr("Eixo Z", "Z axis")}
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input type="checkbox" checked={showAuxRings} onChange={(e) => setShowAuxRings(e.target.checked)} />
                {tr("Anéis auxiliares", "Aux rings")}
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input type="checkbox" checked={showCylinders} onChange={(e) => setShowCylinders(e.target.checked)} />
                {tr("Cilindros", "Cylinders")}
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input type="checkbox" checked={showCoordPlanes} onChange={(e) => setShowCoordPlanes(e.target.checked)} />
                {tr("Planos coord.", "Coord planes")}
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input type="checkbox" checked={showVectors} onChange={(e) => setShowVectors(e.target.checked)} />
                {tr("Vetores r̂ e T̂", "r̂ & T̂ vectors")}
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showEvolutionTrail}
                  onChange={(e) => setShowEvolutionTrail(e.target.checked)}
                />
                {tr("Rastro evolução de x", "x evolution trail")}
              </label>
              {showEvolutionTrail && (
                <label className="flex items-center gap-1">
                  Δx
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={trailWindow}
                    onChange={(e) => setTrailWindow(Math.max(1, Number(e.target.value) || 8))}
                    className="w-12 bg-[#060B16] border border-[#263449] rounded px-1 py-0.5 text-slate-200"
                  />
                </label>
              )}
              <label className="flex items-center gap-1 cursor-pointer">
                <input type="checkbox" checked={sliceEnabled} onChange={(e) => setSliceEnabled(e.target.checked)} />
                {tr("Corte z", "Slice z")}
              </label>
              {sliceEnabled && (
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.5, summary.maxHeight)}
                  step={0.05}
                  value={Math.min(sliceZ, Math.max(0.5, summary.maxHeight))}
                  onChange={(e) => setSliceZ(Number(e.target.value))}
                  className="w-24 accent-[#38BDF8]"
                />
              )}
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={misalignmentModulation}
                  onChange={(e) => setMisalignmentModulation(e.target.checked)}
                />
                {tr("Intensidade por Dₐ(x)", "Intensity by Dₐ(x)")}
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={primeRigidityHighlight}
                  onChange={(e) => setPrimeRigidityHighlight(e.target.checked)}
                />
                {tr("Rigidez prima", "Prime rigidity")}
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showUnbornPreview}
                  onChange={(e) => setShowUnbornPreview(e.target.checked)}
                />
                {tr("Listar não nascidas", "Show unborn")}
              </label>
            </div>
            <p className="text-[10.5px] text-slate-400">
              {tr(
                "Nota: Rₐ = 1/√a é uma convenção de separação visual (não uma grandeza aritmética intrínseca). O rastro temporal de x é mantido distinto da parametrização γₐ(u) de um estado fixo.",
                "Note: Rₐ = 1/√a is a visual separation convention (not an intrinsic arithmetic quantity). The temporal evolution trail of x is kept distinct from the fixed-state helix γₐ(u)."
              )}
            </p>
          </div>
        )}

        {/* Main Graphic Area (Single wide centered OR Side-by-side Split) */}
        <div
          className={
            splitSecondary !== "none"
              ? "grid grid-cols-1 xl:grid-cols-2 gap-3 items-start"
              : "w-full"
          }
        >
          {renderModePanel(viewMode, true)}
          {splitSecondary !== "none" && renderModePanel(splitSecondary, false)}
        </div>

        {/* Two Information Cards Immediately Below Graphic (#151E30, exact reference layout!) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#151E30] border border-[#263449] px-4 py-3">
            <div className="text-xs text-slate-400">
              {tr("Número selecionado", "Selected number")}
            </div>
            <div
              className="text-2xl font-bold font-mono text-white mt-0.5"
              data-testid="helical-card-n"
            >
              {summary.isInteger ? summary.n : fmt(x, 2)}
            </div>
            <div
              className="text-xs text-slate-400 mt-0.5"
              data-testid="helical-card-status"
            >
              {classificationSubtitle}
            </div>
          </div>

          <div className="rounded-xl bg-[#151E30] border border-[#263449] px-4 py-3">
            <div className="text-xs text-slate-400">
              {tr("Altura máxima", "Maximum height")}
            </div>
            <div
              className="text-2xl font-bold font-mono text-[#38BDF8] mt-0.5"
              data-testid="helical-card-height"
            >
              {fmt(summary.maxHeight, 2)}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">{quarterTurnsLabel}</div>
          </div>
        </div>

        {/* Playback & Temporal Evolution Bar (matching Image 1!) */}
        <div className="rounded-xl bg-[#151E30] border border-[#263449] px-3.5 py-2.5 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                className={smallBtn}
                onClick={() => jumpToX(Math.max(Math.min(-1000, rangeMin), Math.ceil(x) - 1))}
                aria-label={tr("Recuar unidade", "Step back 1")}
              >
                ⏮
              </button>
              <button
                type="button"
                className={chipBtn(playing)}
                onClick={() => {
                  if (!playing && x >= rangeMax) setX(rangeMin);
                  setPlaying((v) => !v);
                }}
                aria-label={playing ? tr("Pausar", "Pause") : tr("Reproduzir", "Play")}
              >
                {playing ? "⏸" : "▶"}
              </button>
              <button
                type="button"
                className={smallBtn}
                onClick={() => jumpToX(Math.min(100_000, Math.floor(x) + 1))}
                aria-label={tr("Avançar unidade", "Step forward 1")}
              >
                ⏭
              </button>
            </div>

            <input
              aria-label={tr("Evolução de x", "Evolution of x")}
              type="range"
              min={rangeMin}
              max={rangeMax}
              step={dynamics === "discrete" ? 1 : 0.05}
              value={Math.min(rangeMax, Math.max(rangeMin, x))}
              onChange={(e) => {
                setPlaying(false);
                setDraftX(null);
                const val = Number(e.target.value);
                setX(dynamics === "discrete" ? Math.round(val) : val);
              }}
              className="flex-1 min-w-[140px] accent-[#A78BFA]"
            />

            <select
              aria-label={tr("Velocidade", "Speed")}
              className={smallBtn}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
            >
              {SPEED_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  {v}×
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-md border border-[#263449] overflow-hidden">
              <button
                type="button"
                className={`px-2 py-1 text-[11px] font-mono cursor-pointer ${
                  dynamics === "continuous" ? "bg-[#241F48] text-[#E9E5FF]" : "bg-[#0B1222] text-slate-400"
                }`}
                onClick={() => setDynamics("continuous")}
              >
                {tr("Contínua", "Continuous")}
              </button>
              <button
                type="button"
                className={`px-2 py-1 text-[11px] font-mono cursor-pointer ${
                  dynamics === "discrete" ? "bg-[#241F48] text-[#E9E5FF]" : "bg-[#0B1222] text-slate-400"
                }`}
                onClick={() => {
                  setDynamics("discrete");
                  setX((v) => Math.max(1, Math.round(v)));
                }}
              >
                {tr("Discreta", "Discrete")}
              </button>
            </div>
          </div>

          {/* Numeric input, interval bounds & quick validation landmarks */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-slate-500 mr-1">{tr("Marcos:", "Presets:")}</span>
              {LANDMARK_NUMBERS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => jumpToX(val)}
                  className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                    x === val
                      ? "bg-[#241F48] border-[#A78BFA]/70 text-white"
                      : "bg-[#0B1222] border-[#263449] text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1 text-slate-400">
                x =
                <input
                  type="number"
                  aria-label={tr("Valor de x", "Value of x")}
                  min={-1000}
                  max={100000}
                  step={dynamics === "discrete" ? 1 : "any"}
                  value={draftX ?? Number(x.toFixed(3))}
                  onChange={(e) => {
                    setPlaying(false);
                    setDraftX(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") jumpToX(Number(draftX ?? x));
                  }}
                  onBlur={() => {
                    if (draftX !== null) jumpToX(draftX.trim() === "" ? x : Number(draftX));
                  }}
                  className="w-16 bg-[#060B16] border border-[#263449] rounded px-1.5 py-0.5 text-slate-100"
                />
              </label>
              <label className="flex items-center gap-1 text-slate-400">
                [{rangeMin}..
                <input
                  type="number"
                  aria-label={tr("Limite superior", "Upper bound")}
                  min={4}
                  max={1000}
                  value={rangeMax}
                  onChange={(e) => setRangeMax(Math.max(4, Math.min(1000, Number(e.target.value) || 36)))}
                  className="w-14 bg-[#060B16] border border-[#263449] rounded px-1 py-0.5 text-slate-200"
                />
                ]
              </label>
            </div>
          </div>
        </div>

        {/* Compact Color-Matched Layer Summary List (exact Image 1 look!) */}
        <div
          className="rounded-xl bg-[#151E30] border border-[#263449] divide-y divide-[#263449]/70"
          data-testid="helical-layer-summary-list"
        >
          {bornLayers.map((layer) => {
            const isSel = highlightedLayer === layer.a;
            return (
              <button
                key={layer.a}
                type="button"
                onClick={() => setHighlightedLayer((prev) => (prev === layer.a ? null : layer.a))}
                className={`w-full flex items-center justify-between px-4 py-2.5 text-left transition cursor-pointer ${
                  isSel ? "bg-[#1E2B44]" : "hover:bg-[#1A253B]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: layer.color }}
                  />
                  <span className="text-sm font-medium" style={{ color: layer.color }}>
                    {tr(`Camada ${layer.a}`, `Layer ${layer.a}`)}
                  </span>
                  <span
                    className={`text-[10.5px] font-mono px-1.5 py-0.5 rounded border ${
                      layer.status === "divisor"
                        ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-200"
                        : "border-amber-500/40 bg-amber-500/10 text-amber-200"
                    }`}
                  >
                    {layer.status === "divisor"
                      ? tr("divisora", "divisor")
                      : tr("intermediária", "intermediate")}
                  </span>
                </div>
                <div className="flex items-center gap-4 font-mono text-sm">
                  <span className="font-semibold text-slate-100">
                    {fmt(layer.thetaDeg, Number.isInteger(layer.thetaDeg) ? 0 : 1)}°
                  </span>
                  <span className="text-slate-400">z = {fmt(layer.z, 2)}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Expandable Full Scientific Panel Table (Section 6) */}
        <div className="rounded-xl bg-[#151E30] border border-[#263449] overflow-hidden">
          <button
            type="button"
            onClick={() => setScientificTableOpen((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-mono text-slate-200 hover:bg-[#1A253B] cursor-pointer"
            data-testid="toggle-scientific-table"
          >
            <span>
              {scientificTableOpen ? "▾" : "▸"}{" "}
              {tr(
                "Painel científico completo por camada (fase, rolamento φₐ − θₐ = πa/2, comprimento e desalinhamento)",
                "Full scientific per-layer panel (phase, rolling φₐ − θₐ = πa/2, arc length & misalignment)"
              )}
            </span>
            <span className="text-slate-400">
              D_int = {fmt(summary.totalInternalMisalignment, 4)}
            </span>
          </button>

          {scientificTableOpen && (
            <div className="overflow-x-auto border-t border-[#263449]">
              <table className="w-full text-[11px] font-mono text-left whitespace-nowrap">
                <thead className="bg-[#0B1222] text-slate-400">
                  <tr>
                    {[
                      "a",
                      "x/a",
                      "kₐ = x/a − a",
                      "θₐ (acum.)",
                      "φₐ (rol.)",
                      "θₐ mod 360°",
                      "φₐ − θₐ",
                      tr("Voltas / zₐ", "Turns / zₐ"),
                      "Rₐ",
                      "ωₐ (rad/x)",
                      tr("Comp. S₃D", "Arc len S₃D"),
                      "Dₐ = sen²",
                      tr("Estado", "Status"),
                    ].map((h) => (
                      <th key={h} className="px-2.5 py-2 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {layers.map((l) => (
                    <tr
                      key={`sci-${l.a}`}
                      onClick={() => setHighlightedLayer((prev) => (prev === l.a ? null : l.a))}
                      className={`border-t border-[#263449]/60 cursor-pointer ${
                        highlightedLayer === l.a ? "bg-[#1E2B44]" : "hover:bg-[#1A253B]/70"
                      } ${!l.born ? "opacity-55" : ""}`}
                    >
                      <td className="px-2.5 py-1.5 font-semibold" style={{ color: l.color }}>
                        ● {l.a}
                      </td>
                      <td className="px-2.5 py-1.5 text-slate-200">{fmt(l.quotient, 3)}</td>
                      <td className="px-2.5 py-1.5 text-slate-200">{fmt(l.k, 3)}</td>
                      <td className="px-2.5 py-1.5 text-slate-100">{fmt(l.thetaDeg, 2)}°</td>
                      <td className="px-2.5 py-1.5 text-amber-200">{fmt((l.phiRad * 180) / Math.PI, 2)}°</td>
                      <td className="px-2.5 py-1.5 text-slate-300">{fmt(l.thetaModDeg, 2)}°</td>
                      <td className="px-2.5 py-1.5 text-cyan-300">{l.a * 90}°</td>
                      <td className="px-2.5 py-1.5 text-slate-200">{fmt(l.z, 3)}</td>
                      <td className="px-2.5 py-1.5 text-slate-300">{fmt(l.radius, 3)}</td>
                      <td className="px-2.5 py-1.5 text-slate-300">{fmt(l.angularVelocity, 4)}</td>
                      <td className="px-2.5 py-1.5 text-emerald-300">{fmt(l.helixArcLength, 3)}</td>
                      <td className="px-2.5 py-1.5 text-amber-200">{fmt(l.misalignment, 5)}</td>
                      <td className="px-2.5 py-1.5">
                        {l.status === "divisor" ? (
                          <span className="text-cyan-300">{tr("Divisora", "Divisor")}</span>
                        ) : l.status === "intermediate" ? (
                          <span className="text-amber-300">{tr("Intermediária", "Intermediate")}</span>
                        ) : (
                          <span className="text-slate-500">{tr(`Não nasc. (<${l.a * l.a})`, `Unborn (<${l.a * l.a})`)}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MultiplicativeHelicalFieldEnv;
