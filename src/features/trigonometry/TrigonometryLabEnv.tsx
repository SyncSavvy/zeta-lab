import { supportsUniversalOrigin } from "../../math/trigOrigin";
import React, { useEffect, useMemo, useState } from "react";
import { MathView } from "../../components/MathView";
import { PairTriangleVisualizer } from "../../components/PairTriangleVisualizer";
import { getParesDivisores } from "../../math/divisor";
import { maxTime, parseTime } from "../../math/continuousLayers";
import {
  createManualPointer,
  evaluateTrigonometry,
  extractArithmeticLayerPointers,
  extractContinuousPointers,
  extractDiscretePointers,
  extractDivisorPairPointers,
  extractOrbitalPointers,
  extractPerpendicularPointers,
  extractVectorPathPointers,
  resolvePointerAngleForFrame,
  type TrigPointerSnapshot,
  type TrigPointerSource,
  type TrigRadiusMode,
  type TrigReferenceFrame,
} from "../../math/trigonometryLab";
import { useObservatory } from "../../state/ObservatoryContext";
import { TrigUnitCircleSvg } from "./TrigUnitCircleSvg";
import { TrigSineCosineChart } from "./TrigSineCosineChart";
import { TrigRotationsSpinPanel } from "./TrigRotationsSpinPanel";

const SOURCE_OPTIONS: { id: TrigPointerSource; pt: string; en: string }[] = [
  { id: "continuous_dynamics", pt: "Dinâmica contínua", en: "Continuous dynamics" },
  { id: "perpendicular_frames", pt: "Referenciais perpendiculares", en: "Perpendicular reference frames" },
  { id: "discrete_dynamics", pt: "Dinâmica discreta", en: "Discrete dynamics" },
  { id: "arithmetic_layers", pt: "Camadas aritméticas", en: "Arithmetic layers" },
  { id: "orbital_system", pt: "Sistema orbital", en: "Orbital system" },
  { id: "vector_path", pt: "Caminho vetorial", en: "Vector path" },
  { id: "divisor_pair", pt: "Pares divisores (a, b)", en: "Divisor pairs (a, b)" },
  { id: "manual", pt: "Ângulo manual", en: "Manual angle" },
];

const REFERENCE_FRAMES: { id: TrigReferenceFrame; pt: string; en: string }[] = [
  { id: "universal", pt: "Origem universal · 0°", en: "Universal origin · 0°" },
  { id: "global", pt: "Referencial global", en: "Global frame" },
  { id: "local", pt: "Referencial local", en: "Local frame" },
  { id: "previous_layer", pt: "Referencial da camada anterior", en: "Previous layer frame" },
];

const MANUAL_PRESETS_DEG = [
  0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330, 360, -45, -90, 450, 720, 990,
];

const fmt = (v: number, en: boolean, digits = 4) => {
  const clean = Math.abs(v) < 1e-10 ? 0 : v;
  const s = String(+clean.toFixed(digits));
  return en ? s : s.replace(".", ",");
};

export const TrigonometryLabEnv: React.FC = () => {
  const {
    lang,
    selectedNatural,
    setSelectedNatural,
    selectedPairIndex,
    continuousDynamics,
    patchContinuousDynamics,
    trigLab,
    patchTrigLab,
    returnFromTrigonometry,
  } = useObservatory();

  const en = lang === "en";
  const t = (pt: string, eng: string) => (en ? eng : pt);

  const {
    source,
    mode,
    referenceFrame,
    layerA,
    manualAngleDeg,
    radiusMode,
    customRadius,
    synced,
    pinnedSnapshot,
    origin,
  } = trigLab;

  // Local decoupled x/n when sync is paused
  // Times before the first birth are local to the universal clock. Never write
  // them to the shared positive-domain dynamics or the natural-number selector.
  const minimumX = source === "continuous_dynamics" && referenceFrame === "universal" ? 0 : 1;
  const [localX, setLocalX] = useState(continuousDynamics.x);
  const [localN, setLocalN] = useState(selectedNatural);
  const [xDraft, setXDraft] = useState<string | null>(null);
  const [showTriangle, setShowTriangle] = useState(mode !== "unit_circle");
  const [showChord, setShowChord] = useState(false);
  const [showSiblings, setShowSiblings] = useState(true);
  const [labAnimating, setLabAnimating] = useState(false);

  // Sync local mirror whenever synced === true
  useEffect(() => {
    if (synced) {
      setLocalX(continuousDynamics.x);
      setLocalN(selectedNatural);
    }
  }, [synced, continuousDynamics.x, selectedNatural]);

  // Real-time animation driver right inside Trigonometry & Spin
  useEffect(() => {
    if (!labAnimating) return;
    let rafId = 0;
    let prev = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(80, Math.max(0, now - prev)) / 1000;
      prev = now;

      if (source === "manual") {
        patchTrigLab((p) => ({
          ...p,
          manualAngleDeg: Number(((p.manualAngleDeg + dt * 45) % 720).toFixed(2)),
        }));
      } else if (
        source === "continuous_dynamics" ||
        source === "perpendicular_frames" ||
        source === "orbital_system" ||
        source === "vector_path"
      ) {
        if (synced) {
          patchContinuousDynamics((p) => ({
            ...p,
            x: p.x + dt * p.speed >= maxTime ? 1 : p.x + dt * p.speed,
          }));
        } else {
          setLocalX((prevX) =>
            prevX + dt * continuousDynamics.speed >= maxTime
              ? 1
              : prevX + dt * continuousDynamics.speed
          );
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    if (
      source === "manual" ||
      source === "continuous_dynamics" ||
      source === "perpendicular_frames" ||
      source === "orbital_system" ||
      source === "vector_path"
    ) {
      rafId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(rafId);
    }

    const timer = window.setInterval(() => {
      if (synced) {
        setSelectedNatural(selectedNatural >= 100 ? 1 : selectedNatural + 1);
      } else {
        setLocalN((prevN) => (prevN >= 100 ? 1 : prevN + 1));
      }
    }, 750);
    return () => window.clearInterval(timer);
  }, [
    labAnimating,
    source,
    synced,
    selectedNatural,
    continuousDynamics.speed,
    patchContinuousDynamics,
    patchTrigLab,
    setSelectedNatural,
  ]);

  const activeX = Math.max(minimumX, synced ? continuousDynamics.x : localX);
  const activeN = synced ? selectedNatural : localN;

  const isContinuousSource =
    source === "continuous_dynamics" ||
    source === "perpendicular_frames" ||
    source === "orbital_system" ||
    source === "vector_path";

  const aligned = continuousDynamics.grid === "integer" && continuousDynamics.lockTurns;

  // Extract live full-precision pointers from active source
  const livePointers = useMemo<TrigPointerSnapshot[]>(() => {
    switch (source) {
      case "manual":
        return [createManualPointer(manualAngleDeg, radiusMode === "custom" ? customRadius : 1)];
      case "continuous_dynamics":
        if (activeX < 1) {
          // Extrapolate only the first oscillator, without creating a divisor or chain.
          const local = (activeX - 1) * Math.PI / 2;
          const [first] = extractContinuousPointers({
            x: 1, grid: "integer", resolution: 1, aligned, movingChain: false,
          });
          return [{
            ...first, xOrN: activeX, ratioXOverA: activeX, occupancy: "before_birth",
            accumulatedRad: local, principalRad: local + 2 * Math.PI,
            quarterTurns: activeX - 1, localAngleRad: null, chainStepAngleRad: null,
            resultantAngleRad: null, resultantMagnitude: null,
          }];
        }
        return extractContinuousPointers({
          x: activeX,
          grid: continuousDynamics.grid,
          resolution: continuousDynamics.resolution,
          aligned,
          movingChain: continuousDynamics.movingChain,
        });
      case "perpendicular_frames":
        return extractPerpendicularPointers(
          activeX,
          continuousDynamics.perpOverlays.showZeroRef
        );
      case "orbital_system":
        return extractOrbitalPointers({
          x: activeX,
          grid: continuousDynamics.grid,
          resolution: continuousDynamics.resolution,
          aligned,
          movingChain: continuousDynamics.movingChain,
        });
      case "vector_path":
        return extractVectorPathPointers({
          x: activeX,
          grid: continuousDynamics.grid,
          resolution: continuousDynamics.resolution,
          aligned,
          movingChain: continuousDynamics.movingChain,
        });
      case "discrete_dynamics":
        return extractDiscretePointers(activeN, true, "born");
      case "arithmetic_layers":
        return extractArithmeticLayerPointers(activeN);
      case "divisor_pair":
        return extractDivisorPairPointers(activeN);
    }
  }, [
    source,
    manualAngleDeg,
    radiusMode,
    customRadius,
    activeX,
    activeN,
    continuousDynamics.grid,
    continuousDynamics.resolution,
    continuousDynamics.perpOverlays.showZeroRef,
    aligned,
    continuousDynamics.movingChain,
  ]);

  // Select live pointer by layerA (with clean fallback to first)
  const livePointer = useMemo(() => {
    const exactMatch = livePointers.find((p) => Math.abs(p.layerA - layerA) < 1e-9);
    return exactMatch ?? livePointers[0] ?? createManualPointer(0, 1);
  }, [livePointers, layerA]);

  // Respect pinned pointer if user clicked [Fixar ponteiro]
  const activePointer = pinnedSnapshot ?? livePointer;

  // Resolve the same frame for the diagram, measurements and sibling pointers.
  const resolvedFrame = useMemo(
    () => resolvePointerAngleForFrame(activePointer, referenceFrame),
    [activePointer, referenceFrame]
  );

  // Effective radius according to radiusMode
  const effectiveRadius = activePointer.isZeroVector
    ? 0
    : radiusMode === "unit"
    ? 1
    : radiusMode === "original"
    ? activePointer.radius
    : Math.max(0.01, customRadius);

  const evaluation = useMemo(
    () => evaluateTrigonometry(resolvedFrame.angleRad, effectiveRadius),
    [resolvedFrame.angleRad, effectiveRadius]
  );

  // Sibling pointers projected into the active reference frame for consistent circle/table display
  const framePointers = useMemo(
    () =>
      livePointers.map((p) => {
        const res = resolvePointerAngleForFrame(p, referenceFrame);
        const ev = evaluateTrigonometry(res.angleRad, 1);
        return {
          ...p,
          accumulatedRad: res.angleRad,
          principalRad: ev.principalRad,
        };
      }),
    [livePointers, referenceFrame]
  );
  const frameActivePointer = useMemo(
    () => ({
      ...activePointer,
      referenceFramePt: resolvedFrame.frameTitlePt,
      referenceFrameEn: resolvedFrame.frameTitleEn,
      accumulatedRad: resolvedFrame.angleRad,
      principalRad: evaluation.principalRad,
    }),
    [activePointer, resolvedFrame, evaluation.principalRad]
  );

  const divisorPairs = useMemo(() => getParesDivisores(activeN), [activeN]);

  const setXValue = (val: number) => {
    const clamped = Math.max(minimumX, Math.min(maxTime, val));
    setXDraft(null);
    if (clamped < 1) {
      if (synced) patchTrigLab({ synced: false });
      setLocalX(clamped);
    } else if (synced) {
      patchContinuousDynamics({ x: clamped, playing: false });
    } else {
      setLocalX(clamped);
    }
  };

  const setNValue = (val: number) => {
    const clamped = Math.max(1, Math.min(100_000, Math.floor(val)));
    if (synced) {
      setSelectedNatural(clamped);
    } else {
      setLocalN(clamped);
    }
  };

  const handleSelectPointer = (p: TrigPointerSnapshot) => {
    patchTrigLab({ layerA: p.layerA, pinnedSnapshot: null });
    if (synced && isContinuousSource && p.layerA >= 1) {
      patchContinuousDynamics({ focusLayer: p.layerA });
    }
  };

  const handlePinToggle = () => {
    if (pinnedSnapshot) {
      patchTrigLab({ pinnedSnapshot: null });
    } else {
      patchTrigLab({ pinnedSnapshot: livePointer });
    }
  };

  const handleDragCircle = (degVal: number) => {
    if (source !== "manual") return;
    setLabAnimating(false);
    patchTrigLab({
      manualAngleDeg: degVal,
      pinnedSnapshot: null,
    });
  };

  const handleSourceChange = (nextSource: TrigPointerSource) => {
    setLabAnimating(false);
    setXDraft(null);
    if (localX < 1) setLocalX(1);
    patchTrigLab({
      source: nextSource,
      layerA: 1,
      referenceFrame: supportsUniversalOrigin(nextSource) ? "universal" : "global",
      pinnedSnapshot: null,
    });
  };

  const occupancyLabel = (occ: TrigPointerSnapshot["occupancy"]) => {
    switch (occ) {
      case "occupied":
        return t("Ocupada (divisor exato)", "Occupied (exact divisor)");
      case "held":
        return t("Fase retida (não divisor)", "Held phase (non-divisor)");
      case "empty":
        return t("Vazia (a ∤ n)", "Empty (a ∤ n)");
      case "before_birth":
        return t("Pré-nascimento (n < a²)", "Before birth (n < a²)");
      case "continuous":
        return t("Contínua (tempo real)", "Continuous (real time)");
      case "manual":
        return t("Manual", "Manual");
    }
  };

  const trigRows: {
    label: string;
    formula: string;
    exact: string | null;
    value: number | null;
    accent: string;
  }[] = [
    {
      label: "sen(θ)",
      formula: "Y / r",
      exact: evaluation.exact?.sinExact ?? null,
      value: activePointer.isZeroVector ? null : evaluation.sin,
      accent: "text-amber-300",
    },
    {
      label: "cos(θ)",
      formula: "X / r",
      exact: evaluation.exact?.cosExact ?? null,
      value: activePointer.isZeroVector ? null : evaluation.cos,
      accent: "text-sky-300",
    },
    {
      label: "tan(θ)",
      formula: "Y / X",
      exact: evaluation.exact?.tanExact ?? null,
      value: activePointer.isZeroVector ? null : evaluation.tan,
      accent: "text-cyan-300",
    },
    {
      label: "cot(θ)",
      formula: "X / Y",
      exact: evaluation.exact?.cotExact ?? null,
      value: activePointer.isZeroVector ? null : evaluation.cot,
      accent: "text-emerald-300",
    },
    {
      label: "sec(θ)",
      formula: "r / X",
      exact: evaluation.exact?.secExact ?? null,
      value: activePointer.isZeroVector ? null : evaluation.sec,
      accent: "text-violet-300",
    },
    {
      label: "csc(θ)",
      formula: "r / Y",
      exact: evaluation.exact?.cscExact ?? null,
      value: activePointer.isZeroVector ? null : evaluation.csc,
      accent: "text-rose-300",
    },
  ];

  return (
    <div className="flex-1 min-w-0 overflow-auto bg-[#080d16] text-slate-100">
      <div className="w-full max-w-[1500px] mx-auto px-3 sm:px-5 py-3.5 space-y-3.5">
        {/* TOP HEADER: Lab Title, Modes, Data Source, Pointer & Real-Time Sync */}
        <header className="rounded-xl border border-[#233044] bg-[#0e1521] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base font-semibold tracking-tight text-white flex items-center gap-2">
                <span className="text-cyan-300 font-mono">∿</span>
                <span>{t("Trigonometria & Spin", "Trigonometry & Spin")}</span>
              </h2>
              {referenceFrame === "universal" && (
                <span className="font-mono text-xs text-cyan-200">{t("Origem universal", "Universal origin")} · θₐ(0) = 0°</span>
              )}
            </div>

            {/* Section 10: [Sincronizar] [Animar/Pausar] [Fixar ponteiro] [Voltar à origem] */}
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
              <button
                type="button"
                aria-pressed={synced}
                onClick={() => patchTrigLab({ synced: !synced })}
                className={`px-2.5 py-1.5 rounded-md border cursor-pointer transition ${
                  synced
                    ? "bg-emerald-500/15 border-emerald-500/45 text-emerald-200"
                    : "bg-slate-900 border-slate-700 text-slate-400 hover:text-white"
                }`}
              >
                {synced ? `● ${t("Sincronizar", "Sync")}` : `○ ${t("Sincronizar", "Sync")}`}
              </button>
              <button
                type="button"
                aria-pressed={labAnimating}
                onClick={() => setLabAnimating((a) => !a)}
                className={`px-2.5 py-1.5 rounded-md border cursor-pointer transition ${
                  labAnimating
                    ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                    : "bg-cyan-900/50 border-cyan-700/50 text-cyan-200 hover:bg-cyan-900/80"
                }`}
              >
                {labAnimating ? t("Pausar", "Pause") : t("Animar", "Play")}
              </button>
              <button
                type="button"
                aria-pressed={!!pinnedSnapshot}
                onClick={handlePinToggle}
                className={`px-2.5 py-1.5 rounded-md border cursor-pointer transition ${
                  pinnedSnapshot
                    ? "bg-amber-500/20 border-amber-400/60 text-amber-200 font-semibold"
                    : "bg-slate-900 border-slate-700 text-slate-300 hover:text-white"
                }`}
              >
                {pinnedSnapshot
                  ? `📌 ${t("Ponteiro fixado", "Pointer pinned")}`
                  : t("Fixar ponteiro", "Pin pointer")}
              </button>
              {origin && (
                <button
                  type="button"
                  onClick={() => {
                    setLabAnimating(false);
                    returnFromTrigonometry();
                  }}
                  className="px-2.5 py-1.5 rounded-md border border-cyan-500/45 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 font-semibold cursor-pointer transition"
                  title={en ? origin.labelEn : origin.labelPt}
                >
                  ← {t("Voltar à origem", "Back to origin")}
                </button>
              )}
            </div>
          </div>

          {/* Row 2: Data Source, Value (x / n / manual θ), Layer Selector & Radius Mode */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-800/80 text-xs">
            {/* Origin Source Selector (unwrapped label + explicit dark option contrast + clean state reset) */}
            <div className="inline-flex items-center gap-1.5 text-slate-400">
              <label htmlFor="trig-origin-select" className="cursor-pointer">
                {t("Origem", "Source")}
              </label>
              <select
                id="trig-origin-select"
                aria-label={t("Origem dos dados", "Data source")}
                value={source}
                onChange={(e) => handleSourceChange(e.target.value as TrigPointerSource)}
                style={{ backgroundColor: "#090f1a", color: "#f1f5f9" }}
                className="rounded-md border border-slate-600 px-2.5 py-1.5 text-slate-100 font-medium cursor-pointer focus:border-cyan-400 focus:outline-none"
              >
                {SOURCE_OPTIONS.map((opt) => (
                  <option
                    key={opt.id}
                    value={opt.id}
                    style={{ backgroundColor: "#0b1220", color: "#f1f5f9" }}
                  >
                    {en ? opt.en : opt.pt}
                  </option>
                ))}
              </select>
            </div>

            {/* Value Control tailored to Source */}
            {source === "manual" ? (
              <div className="flex flex-wrap items-center gap-2 font-mono">
                <label className="inline-flex items-center gap-1.5 text-slate-300">
                  <span>θ =</span>
                  <input
                    type="number"
                    step="1"
                    aria-label={t("Ângulo manual em graus", "Manual angle in degrees")}
                    value={manualAngleDeg}
                    onChange={(e) =>
                      patchTrigLab({
                        manualAngleDeg: Number(e.target.value) || 0,
                        pinnedSnapshot: null,
                      })
                    }
                    className="w-20 px-2 py-1 rounded-md border border-slate-600 bg-slate-950 text-white text-center"
                  />
                  <span>°</span>
                </label>
                <select
                  aria-label={t("Ângulos notáveis", "Special angles")}
                  value=""
                  onChange={(e) => {
                    if (e.target.value === "") return;
                    patchTrigLab({
                      manualAngleDeg: Number(e.target.value),
                      pinnedSnapshot: null,
                    });
                  }}
                  style={{ backgroundColor: "#090f1a", color: "#f1f5f9" }}
                  className="rounded-md border border-slate-700 px-2 py-1 text-slate-200 cursor-pointer"
                >
                  <option value="" style={{ backgroundColor: "#0b1220", color: "#94a3b8" }}>
                    {t("Ângulos notáveis…", "Special angles…")}
                  </option>
                  {MANUAL_PRESETS_DEG.map((d) => (
                    <option key={d} value={d} style={{ backgroundColor: "#0b1220", color: "#f1f5f9" }}>
                      {d}°
                    </option>
                  ))}
                </select>
              </div>
            ) : isContinuousSource ? (
              <div className="flex flex-wrap items-center gap-1.5 font-mono">
                <button
                  type="button"
                  onClick={() => setXValue(Math.ceil(activeX) - 1)}
                  className="px-2 py-1 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
                  aria-label={t("Inteiro anterior", "Previous integer")}
                >
                  ◀
                </button>
                <form
                  className="inline-flex items-center gap-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (xDraft === null) return;
                    const parsed = parseTime(xDraft, minimumX);
                    if (parsed !== null) setXValue(parsed);
                  }}
                >
                  <label className="inline-flex items-center gap-1 text-slate-200">
                    <span>x =</span>
                    <input
                      type="text"
                      aria-label={t("Valor real x", "Real value x")}
                      value={xDraft ?? fmt(activeX, en, 4)}
                      onChange={(e) => setXDraft(e.target.value)}
                      onBlur={() => {
                        if (xDraft !== null) {
                          const parsed = parseTime(xDraft, minimumX);
                          if (parsed !== null) setXValue(parsed);
                          else setXDraft(null);
                        }
                      }}
                      className="w-20 px-2 py-1 rounded-md border border-slate-600 bg-slate-950 text-white text-center"
                    />
                  </label>
                </form>
                <button
                  type="button"
                  onClick={() => setXValue(Math.min(maxTime, Math.floor(activeX) + 1))}
                  className="px-2 py-1 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
                  aria-label={t("Próximo inteiro", "Next integer")}
                >
                  ▶
                </button>
                {source === "continuous_dynamics" && continuousDynamics.grid === "integer" && (
                  <select
                    aria-label={t("Modelo contínuo", "Continuous model")}
                    value={continuousDynamics.lockTurns ? "synced" : "harmonic"}
                    onChange={(e) =>
                      patchContinuousDynamics({
                        continuousModel: e.target.value === "synced" ? "synced" : "harmonic",
                        lockTurns: e.target.value === "synced",
                      })
                    }
                    style={{ backgroundColor: "#090f1a", color: "#a5f3fc" }}
                    className="rounded-md border border-slate-700 px-2 py-1 text-[11px] cursor-pointer"
                  >
                    <option value="harmonic" style={{ backgroundColor: "#0b1220", color: "#f1f5f9" }}>
                      {t("Harmônico original", "Original harmonic")}
                    </option>
                    <option value="synced" style={{ backgroundColor: "#0b1220", color: "#f1f5f9" }}>
                      {t("Sincronizado", "Synced to integers")}
                    </option>
                  </select>
                )}
                {source === "perpendicular_frames" && (
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-sans text-slate-300 cursor-pointer ml-1">
                    <input
                      type="checkbox"
                      className="accent-amber-400"
                      checked={continuousDynamics.perpOverlays.showZeroRef}
                      onChange={(e) =>
                        patchContinuousDynamics((prev) => ({
                          ...prev,
                          perpOverlays: { ...prev.perpOverlays, showZeroRef: e.target.checked },
                        }))
                      }
                    />
                    <span>{t("Referencial zero", "Reference zero")}</span>
                  </label>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 font-mono">
                <button
                  type="button"
                  onClick={() => setNValue(activeN - 1)}
                  disabled={activeN <= 1}
                  className="px-2 py-1 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-white cursor-pointer disabled:opacity-40"
                  aria-label={t("Número anterior", "Previous number")}
                >
                  ◀
                </button>
                <label className="inline-flex items-center gap-1 text-slate-200">
                  <span>n =</span>
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    aria-label={t("Número natural n", "Natural number n")}
                    value={activeN}
                    onChange={(e) => setNValue(Number(e.target.value) || 1)}
                    className="w-20 px-2 py-1 rounded-md border border-slate-600 bg-slate-950 text-white text-center"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setNValue(activeN + 1)}
                  className="px-2 py-1 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
                  aria-label={t("Próximo número", "Next number")}
                >
                  ▶
                </button>
              </div>
            )}

            {/* Layer / Pointer Selector */}
            {source !== "manual" && livePointers.length > 0 && (
              <div className="inline-flex items-center gap-1.5 text-slate-400">
                <label htmlFor="trig-pointer-select" className="cursor-pointer">
                  {t("Ponteiro", "Pointer")}
                </label>
                <select
                  id="trig-pointer-select"
                  aria-label={t("Selecionar camada ou ponteiro", "Select layer or pointer")}
                  value={livePointer.id}
                  onChange={(e) => {
                    const found = livePointers.find((p) => p.id === e.target.value);
                    if (found) handleSelectPointer(found);
                  }}
                  style={{ backgroundColor: "#090f1a", color: "#f1f5f9" }}
                  className="rounded-md border border-slate-700 px-2 py-1.5 font-mono text-slate-100 cursor-pointer"
                >
                  {livePointers.map((p) => (
                    <option
                      key={p.id}
                      value={p.id}
                      style={{ backgroundColor: "#0b1220", color: "#f1f5f9" }}
                    >
                      {en ? p.labelEn : p.labelPt}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <details className="w-full space-y-2">
              <summary className="cursor-pointer text-cyan-200">{t("Raio e referencial", "Radius and frame")}</summary>
            {/* Radius Mode Switch: r=1 | r original | r custom */}
            <div className="flex flex-wrap items-center gap-1.5 ml-auto font-mono text-[11px]">
              <span className="text-slate-400">{t("Raio:", "Radius:")}</span>
              {(
                [
                  ["unit", "r = 1"],
                  ["original", t("Original", "Original")],
                  ["custom", t("Personalizado", "Custom")],
                ] as [TrigRadiusMode, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => patchTrigLab({ radiusMode: id })}
                  className={`px-2 py-1 rounded-md border cursor-pointer transition ${
                    radiusMode === id
                      ? "bg-cyan-950 border-cyan-600 text-cyan-200 font-semibold"
                      : "bg-slate-950 border-slate-700 text-slate-400 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
              {radiusMode === "custom" && (
                <input
                  type="number"
                  step="0.5"
                  min="0.1"
                  max="100"
                  aria-label={t("Raio personalizado", "Custom radius")}
                  value={customRadius}
                  onChange={(e) =>
                    patchTrigLab({
                      customRadius: Math.max(0.1, Number(e.target.value) || 1),
                    })
                  }
                  className="w-16 px-1.5 py-1 rounded-md border border-slate-600 bg-slate-950 text-white text-center"
                />
              )}
            </div>
            {/* Reference Frame Switcher (Section 6: Global / Local / Previous Layer) */}
            {source !== "manual" && (
              <div
                className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-slate-800/70 w-full font-mono text-[11px]"
                role="group"
                aria-label={t("Referencial de análise", "Analysis reference frame")}
              >
                <span className="text-slate-400 mr-1">{t("Referencial:", "Frame:")}</span>
                {REFERENCE_FRAMES.filter(rf => rf.id !== "universal" || supportsUniversalOrigin(source)).map((rf) => (
                  <button
                    key={rf.id}
                    type="button"
                    aria-pressed={referenceFrame === rf.id}
                    onClick={() => {
                      if (rf.id !== "universal" && localX < 1) setLocalX(1);
                      patchTrigLab({ referenceFrame: rf.id });
                    }}
                    className={`px-2.5 py-1 rounded-md border cursor-pointer transition ${
                      referenceFrame === rf.id
                        ? "bg-amber-500/20 border-amber-400/60 text-amber-200 font-semibold"
                        : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                    }`}
                  >
                    {en ? rf.en : rf.pt}
                  </button>
                ))}
                <span className="text-slate-400 font-sans text-[11px] ml-auto">
                  {en ? resolvedFrame.frameTitleEn : resolvedFrame.frameTitlePt}
                </span>
              </div>
            )}
            </details>
          </div>

          {activeX < 1 && <p className="text-xs text-slate-400">
            {t("Antes de x = 1, a primeira camada é extrapolada localmente. Sincronização pausada.",
              "Before x = 1 the first layer is extrapolated locally. Sync paused.")}
          </p>}
          {pinnedSnapshot && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-500/10 border border-amber-500/35 px-3 py-1.5 text-[11px] font-mono text-amber-200">
              <span>
                📌{" "}
                {t(
                  `Ponteiro fixado para análise independente: ${pinnedSnapshot.labelPt} (${pinnedSnapshot.modelLabelPt}).`,
                  `Pointer pinned for independent analysis: ${pinnedSnapshot.labelEn} (${pinnedSnapshot.modelLabelEn}).`
                )}
              </span>
              <button
                type="button"
                onClick={() => patchTrigLab({ pinnedSnapshot: null })}
                className="underline hover:text-white cursor-pointer"
              >
                {t("Desafixar", "Unpin")}
              </button>
            </div>
          )}
        </header>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(340px,1.02fr)_minmax(340px,1.08fr)] gap-3.5 items-start">
            {/* LEFT PANEL: Interactive 1:1 Circle + Right Triangle + Layer Options */}
            <div className="space-y-3">
              <TrigUnitCircleSvg
                evaluation={evaluation}
                pointer={frameActivePointer}
                allPointers={framePointers}
                showTriangle={showTriangle}
                showChord={showChord}
                showSiblingPointers={showSiblings}
                interactiveDrag={source === "manual"}
                en={en}
                onDragAngleDeg={handleDragCircle}
                onSelectPointer={handleSelectPointer}
              />

              {/* Compact Visual Toggles + Quick Angle Slider for Manual Mode */}
              <div className="rounded-xl border border-[#233044] bg-[#0e1521] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                <div className="flex flex-wrap items-center gap-3 text-slate-300">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" className="accent-cyan-400" checked={showTriangle}
                      onChange={e => setShowTriangle(e.target.checked)} />
                    {t("Triângulo", "Triangle")}
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      className="accent-violet-400"
                      checked={showChord}
                      onChange={(e) => setShowChord(e.target.checked)}
                    />
                    <span>{t("Mostrar corda", "Show chord")}</span>
                  </label>
                  {livePointers.length > 1 && (
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        className="accent-cyan-400"
                        checked={showSiblings}
                        onChange={(e) => setShowSiblings(e.target.checked)}
                      />
                      <span>{t("Outros ponteiros", "Sibling pointers")}</span>
                    </label>
                  )}
                </div>
                {source === "manual" && (
                  <label className="flex items-center gap-2 flex-1 min-w-[180px] font-mono text-[11px] text-slate-400">
                    <span>−360°</span>
                    <input
                      type="range"
                      min={-360}
                      max={720}
                      step={1}
                      value={Math.max(-360, Math.min(720, manualAngleDeg))}
                      onChange={(e) =>
                        patchTrigLab({
                          manualAngleDeg: Number(e.target.value),
                          pinnedSnapshot: null,
                        })
                      }
                      className="flex-1 accent-cyan-400 cursor-pointer"
                    />
                    <span>720°</span>
                  </label>
                )}
              </div>
            </div>

            {/* RIGHT PANEL: Full Trigonometric Inspector (Section 7) */}
            <aside className="rounded-xl border border-[#233044] bg-[#0e1521] p-3.5 space-y-3 text-xs">
              {/* Provenance Banner */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: activePointer.color }}
                  />
                  <div>
                    <div className="font-semibold text-white">
                      {en ? activePointer.labelEn : activePointer.labelPt}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {en ? activePointer.modelLabelEn : activePointer.modelLabelPt}
                    </div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-[10.5px] text-slate-300">
                  {occupancyLabel(activePointer.occupancy)}
                </span>
              </div>

              {/* 6 Trigonometric Functions Grid (Exact + Decimal, never NaN/Infinity) */}
              <div>
                <div className="text-[10.5px] uppercase tracking-wider font-mono text-slate-400 mb-1.5">
                  {t("Funções Trigonométricas (Exato & Decimal)", "Trigonometric Functions (Exact & Decimal)")}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono">
                  {trigRows.map((row) => (
                    <div
                      key={row.label}
                      className="rounded-lg bg-[#080d16] border border-slate-800 px-2.5 py-2"
                    >
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span>{row.label}</span>
                        <span>{row.formula}</span>
                      </div>
                      {row.value === null ? (
                        <div className="text-xs font-semibold text-rose-300 mt-1">
                          {t("Indefinida", "Undefined")}
                        </div>
                      ) : (
                        <>
                          <div className={`text-sm font-bold mt-0.5 ${row.accent}`}>
                            {row.exact ?? fmt(row.value, en, 6)}
                          </div>
                          {row.exact && (
                            <div className="text-[10px] text-slate-400">
                              ≈ {fmt(row.value, en, 6)}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Angles: Accumulated vs Principal, Radians, Turns & Reference Angle */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-[11px]">
                <div className="rounded-lg bg-[#080d16] border border-slate-800 p-2">
                  <div className="text-[10px] text-slate-500">{t("Ângulo principal", "Principal angle")}</div>
                  <div className="text-cyan-200 font-semibold">
                    {activePointer.isZeroVector
                      ? t("Indefinida", "Undefined")
                      : `${fmt(evaluation.principalDeg, en, 3)}°`}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {activePointer.isZeroVector
                      ? "—"
                      : evaluation.principalRadExact
                      ? `${evaluation.principalRadExact} (${fmt(evaluation.principalRad, en, 4)} rad)`
                      : `${fmt(evaluation.principalRad, en, 4)} rad`}
                  </div>
                </div>

                <div className="rounded-lg bg-[#080d16] border border-slate-800 p-2">
                  <div className="text-[10px] text-slate-500">{t("Ângulo acumulado", "Accumulated angle")}</div>
                  <div className="text-white font-semibold">
                    {activePointer.isZeroVector
                      ? "—"
                      : `${fmt(evaluation.accumulatedDeg, en, 3)}°`}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {activePointer.isZeroVector
                      ? "—"
                      : evaluation.accumulatedRadExact
                      ? `${evaluation.accumulatedRadExact} (${fmt(evaluation.accumulatedRad, en, 4)} rad)`
                      : `${fmt(evaluation.accumulatedRad, en, 4)} rad`}
                  </div>
                </div>

                <div className="rounded-lg bg-[#080d16] border border-slate-800 p-2">
                  <div className="text-[10px] text-slate-500">{t("Voltas & Fração", "Turns & Fraction")}</div>
                  <div className="text-amber-200 font-semibold">
                    {evaluation.fullTurns} {t("voltas", "turns")}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {t("Fração", "Fraction")}: {fmt(evaluation.turnFraction, en, 4)}
                  </div>
                </div>
              </div>

              <details className="space-y-3">
                <summary className="text-cyan-200 cursor-pointer">{t("Projeções e identidades", "Projections and identities")}</summary>
              {/* Projections (signed) vs Geometric Legs (positive) + Identities */}
              <div className="rounded-lg bg-[#080d16] border border-slate-800 p-2.5 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
                  <div>
                    <div className="text-[10px] text-slate-500">
                      {t("Projeções com sinal (X, Y)", "Signed projections (X, Y)")}
                    </div>
                    <div className="text-slate-100 font-semibold">
                      X = {fmt(evaluation.signedX, en, 4)}, Y = {fmt(evaluation.signedY, en, 4)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {t("Unitário", "Unit")}: ({fmt(evaluation.unitX, en, 4)}, {fmt(evaluation.unitY, en, 4)})
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">
                      {t("Catetos geométricos (comprimentos)", "Geometric legs (lengths)")}
                    </div>
                    <div className="text-slate-100 font-semibold">
                      |X| = {fmt(evaluation.adjacentLength, en, 4)}, |Y| = {fmt(evaluation.oppositeLength, en, 4)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {t("Hipotenusa", "Hypotenuse")} r = {fmt(evaluation.hypotenuse, en, 4)} ·{" "}
                      {t("Área", "Area")}:{" "}
                      {evaluation.triangleArea === null
                        ? t("Degenerado", "Degenerate")
                        : fmt(evaluation.triangleArea, en, 4)}
                    </div>
                  </div>
                </div>

                {/* Arc, Chord, Complex & Pythagorean identity */}
                <div className="pt-2 border-t border-slate-800/80 grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-[11px]">
                  <div>
                    <span className="text-[10px] text-slate-500 block">{t("Arco (s = rθ)", "Arc (s = rθ)")}</span>
                    <span className="text-cyan-200">{fmt(evaluation.arcLength, en, 4)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">{t("Corda (2r sen θ/2)", "Chord (2r sin θ/2)")}</span>
                    <span className="text-violet-300">{fmt(evaluation.chordLength, en, 4)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">{t("Complexo z = X + iY", "Complex z = X + iY")}</span>
                    <span className="text-slate-200">
                      {fmt(evaluation.signedX, en, 3)} {evaluation.signedY < 0 ? "−" : "+"}{" "}
                      {fmt(Math.abs(evaluation.signedY), en, 3)}i
                    </span>
                  </div>
                </div>

                <div className="pt-1.5 border-t border-slate-800/80 overflow-x-auto">
                  <MathView
                    math={`X = r\\cos\\theta,\\quad Y = r\\operatorname{sen}\\theta,\\quad X^2 + Y^2 = ${fmt(
                      evaluation.signedX * evaluation.signedX + evaluation.signedY * evaluation.signedY,
                      true,
                      4
                    )} = r^2`}
                    className="text-xs text-cyan-200"
                  />
                </div>
              </div>

              {/* Reference frame & provenance note */}
              <div className="text-[11px] text-slate-400 leading-relaxed flex flex-wrap items-center justify-between gap-2">
                <span>{en ? resolvedFrame.frameTitleEn : resolvedFrame.frameTitlePt}</span>
                {activePointer.ratioXOverA !== null && activePointer.ratioXOverA !== undefined && (
                  <span className="font-mono text-emerald-300">
                    {activePointer.isRealX ? "x/a" : "n/a"} = {fmt(activePointer.ratioXOverA, en, 4)}
                  </span>
                )}
              </div>

              {/* Dedicated 12-Metric Decomposition for Perpendicular Reference Frames (Section 6) */}
              {activePointer.perpendicularMeta && (
                <div className="rounded-lg bg-[#090f1a] border border-amber-500/35 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10.5px] uppercase tracking-wider font-mono font-semibold text-amber-300">
                      {t(
                        "Decomposição — Referenciais Perpendiculares",
                        "Decomposition — Perpendicular Reference Frames"
                      )}
                    </span>
                    <span className="font-mono text-[10.5px] text-cyan-200">
                      H_{activePointer.layerA} = {fmt(activePointer.perpendicularMeta.harmonicH, en, 5)}
                    </span>
                  </div>

                  {(() => {
                    const pm = activePointer.perpendicularMeta!;
                    const toDeg = (r: number) => `${fmt((r * 180) / Math.PI, en, 2)}°`;
                    return (
                      <>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 font-mono text-[10.5px]">
                          <div className="bg-[#080d16] border border-slate-800 rounded p-1.5">
                            <div className="text-[9.5px] text-slate-500">{t("Fase própria φₐ", "Own phase φₐ")}</div>
                            <div className="text-cyan-200 font-semibold">{toDeg(pm.ownPhaseRad)}</div>
                          </div>
                          <div className="bg-[#080d16] border border-slate-800 rounded p-1.5">
                            <div className="text-[9.5px] text-slate-500">{t("Orientação herdada Θₐ₋₁", "Inherited Θₐ₋₁")}</div>
                            <div className="text-slate-200 font-semibold">{toDeg(pm.inheritedAngleRad)}</div>
                          </div>
                          <div className="bg-[#080d16] border border-slate-800 rounded p-1.5">
                            <div className="text-[9.5px] text-slate-500">{t("Deslocamento inicial", "Initial offset")}</div>
                            <div className="text-amber-300 font-semibold">
                              {pm.isReferenceZero ? "0°" : "+90° (π/2)"}
                            </div>
                          </div>
                          <div className="bg-[#080d16] border border-slate-800 rounded p-1.5">
                            <div className="text-[9.5px] text-slate-500">{t("Orientação absoluta Θₐ", "Absolute Θₐ")}</div>
                            <div className="text-white font-semibold">{toDeg(pm.absoluteAngleRad)}</div>
                          </div>
                          <div className="bg-[#080d16] border border-slate-800 rounded p-1.5">
                            <div className="text-[9.5px] text-slate-500">{t("Vel. própria ωₐ", "Own vel. ωₐ")}</div>
                            <div className="text-sky-300">{fmt(pm.ownVelocityRad, en, 4)} rad/u</div>
                          </div>
                          <div className="bg-[#080d16] border border-slate-800 rounded p-1.5">
                            <div className="text-[9.5px] text-slate-500">{t("Vel. acumulada Ωₐ", "Accum. vel. Ωₐ")}</div>
                            <div className="text-emerald-300">{fmt(pm.accumulatedVelocityRad, en, 4)} rad/u</div>
                          </div>
                          <div className="bg-[#080d16] border border-slate-800 rounded p-1.5">
                            <div className="text-[9.5px] text-slate-500">{t("Voltas próprias", "Own turns")}</div>
                            <div className="text-slate-200">{fmt(pm.ownTurns, en, 4)}</div>
                          </div>
                          <div className="bg-[#080d16] border border-slate-800 rounded p-1.5">
                            <div className="text-[9.5px] text-slate-500">{t("Voltas acumuladas", "Accum. turns")}</div>
                            <div className="text-slate-200">{fmt(pm.accumulatedTurns, en, 4)}</div>
                          </div>
                          <div className="bg-[#080d16] border border-slate-800 rounded p-1.5">
                            <div className="text-[9.5px] text-slate-500">{t("Ortogonalidade", "Orthogonality")}</div>
                            <div className="text-amber-200">
                              v·v₋₁={fmt(pm.dotWithPrev, en, 3)} · det={fmt(pm.detWithPrev, en, 3)}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-[10.5px]">
                          <div className="bg-[#080d16] border border-slate-800 rounded p-1.5">
                            <div className="text-[9.5px] text-slate-500">{t("Seno e cosseno locais (φₐ)", "Local sin & cos (φₐ)")}</div>
                            <div className="text-cyan-200">
                              sen={fmt(pm.localSin, en, 4)} · cos={fmt(pm.localCos, en, 4)}
                            </div>
                          </div>
                          <div className="bg-[#080d16] border border-slate-800 rounded p-1.5">
                            <div className="text-[9.5px] text-slate-500">{t("Seno e cosseno absolutos (Θₐ)", "Absolute sin & cos (Θₐ)")}</div>
                            <div className="text-amber-200">
                              sen={fmt(pm.absSin, en, 4)} · cos={fmt(pm.absCos, en, 4)}
                            </div>
                          </div>
                        </div>

                        <div className="bg-[#080d16] border border-slate-800 rounded p-2 overflow-x-auto">
                          <MathView
                            math={`R(\\Theta_${activePointer.layerA}) = \\begin{bmatrix} ${fmt(pm.absCos, true, 3)} & ${fmt(-pm.absSin, true, 3)} \\\\ ${fmt(pm.absSin, true, 3)} & ${fmt(pm.absCos, true, 3)} \\end{bmatrix} = R(\\Theta_{${Math.max(0, activePointer.layerA - 1)}})\\,R\\!\\left(\\tfrac{\\pi}{2}\\right)\\,R(\\varphi_${activePointer.layerA})`}
                            className="text-[11px] text-amber-100"
                          />
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}
              </details>
            </aside>
          </div>

        <details open={mode === "rotations_spin"} className="rounded-xl border border-[#233044] bg-[#0e1521] p-3 space-y-3">
          <summary className="text-cyan-200 cursor-pointer text-xs">{t("Rotações e Spin", "Rotations and Spin")}</summary>
          <TrigRotationsSpinPanel evaluation={evaluation} pointer={frameActivePointer} en={en} />
        </details>

        {/* Migrated Divisor Pair Metric Triangle Visualizer (from Arithmetic Geometry > Trigonometria) */}
        {source === "divisor_pair" && (
          <PairTriangleVisualizer
            key={activeN}
            n={activeN}
            pares={divisorPairs}
            initialPairIndex={Math.min(selectedPairIndex, Math.max(0, divisorPairs.length - 1))}
          />
        )}

        {/* BOTTOM PANEL: Synchronized Sin/Cos Curves & Comparative Pointer Table (Section 11) */}
        <details key={mode} open={mode === "pointers"} className="rounded-xl border border-[#233044] bg-[#0e1521] p-3 space-y-3">
          <summary className="text-cyan-200 cursor-pointer text-xs">{t("Ondas e ponteiros", "Waves and pointers")}</summary>
        <TrigSineCosineChart
          evaluation={evaluation}
          pointer={frameActivePointer}
          pointers={framePointers}
          radius={effectiveRadius}
          en={en}
          onSelectPointer={handleSelectPointer}
        />
        </details>
      </div>
    </div>
  );
};
