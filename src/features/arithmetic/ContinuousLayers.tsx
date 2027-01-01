import { useEffect, useMemo, useRef, useState } from "react";
import { MathView } from "../../components/MathView";
import { ContinuousChain } from "./ContinuousChain";
import { PerpendicularChain } from "./PerpendicularChain";
import { TipTrajectoryPanel } from "./TipTrajectoryPanel";
import { ContinuousOscillatorCards } from "./ContinuousOscillatorCards";
import { NormalizedRadiusEnergyPanel } from "./NormalizedRadiusEnergyPanel";
import { SvgZoomToolbar, useSvgCamera } from "./useSvgCamera";
import {
  resolvePerpendicularOrbital,
  resolveStandardOrbital,
  type OrbitalAngleMode,
} from "../../math/continuousOrbitalModes";
import {
  evaluateWeightedPendulum,
  formatPairDistanceRadical,
  isValidZetaSigma,
  pairDistanceRadicalLength,
  ZETA_SIGMA_PRESETS,
} from "../../math/normalizedRadiusZeta";
import {
  continuousPhase,
  syncedPhase,
  sampleLayers,
  maxTime,
  parseTime,
  type Grid,
} from "../../math/continuousLayers";
import { evaluatePerpendicularSystem } from "../../math/perpendicularFrames";
import { layerDials } from "../../math/layerRotation";
import {
  evaluateTrigonometry,
  extractContinuousPointers,
  extractPerpendicularPointers,
  getContinuousLayerColor,
} from "../../math/trigonometryLab";
import {
  useObservatory,
  type ContinuousMotionModel,
  type PerpendicularOverlayFlags,
} from "../../state/ObservatoryContext";
import "./continuousLayers.css";

const INTEGER_PRESETS = [
  "1", "2", "3", "4", "5", "6", "7", "8", "9", "10",
  "11", "15", "20", "25", "30", "40", "50", "100", "500",
];
const SPECIAL_PRESETS = ["√2", "π", "e", "4,5", "8,5"];

const fmt = (n: number, digits = 3) => String(+n.toFixed(digits));
const fmtLocale = (n: number, en: boolean, digits = 3) => {
  const s = fmt(n, digits);
  return en ? s : s.replace(".", ",");
};
const deg = (angle: number) => fmt((angle * 180) / Math.PI, 2) + "°";
const radians = Math.PI / 2;
const point = (r: number, angle: number) => [
  r * Math.cos(angle),
  -r * Math.sin(angle),
];

export function ContinuousLayers({
  n,
  en,
  go,
}: {
  n: number;
  en: boolean;
  go: (n: number) => void;
}) {
  const t = (pt: string, eng: string) => (en ? eng : pt);
  const {
    continuousDynamics,
    patchContinuousDynamics,
    openTrigonometryFromPointer,
    openZetaGraphFromPendulum,
    arithmeticRep,
  } = useObservatory();

  const {
    x,
    playing,
    speed,
    grid,
    resolution: res,
    continuousModel,
    lengthMode,
    zetaSigma,
    showDelta,
    trail,
    compareDiscrete: compare,
    movingChain,
    focusLayer: focus,
    syncWithTable: sync,
    perpOverlays,
  } = continuousDynamics;

  const [input, edit] = useState<string | null>(null);
  const [error, invalid] = useState(false);
  const [sigmaDraft, setSigmaDraft] = useState<string | null>(null);
  const [sigmaError, setSigmaError] = useState<string | null>(null);
  const [presetSelectValue, setPresetSelectValue] = useState("");
  const [orbitalAngleMode, setOrbitalAngleMode] = useState<OrbitalAngleMode>("own");
  const orbitCamera = useSvgCamera(146);
  const isNormalizedRadius = lengthMode === "normalized_radius" && grid === "integer";
  const isPairDistanceRadical = lengthMode === "pair_distance_radical" && grid === "integer";
  const isWeightedLength = lengthMode !== "unit" && grid === "integer";
  const isPerp = grid === "integer" && continuousModel === "perpendicular";
  const aligned = grid === "integer" && continuousModel === "synced";
  const lastColumn = useRef(n);
  const whole = Math.floor(x);

  const setModel = (model: ContinuousMotionModel) => {
    patchContinuousDynamics({
      continuousModel: model,
      lockTurns: model === "synced",
      focusLayer: model === "perpendicular" ? Math.max(1, Math.floor(focus)) : focus,
    });
  };

  const togglePerpOverlay = (key: keyof PerpendicularOverlayFlags) => {
    patchContinuousDynamics((prev) => ({
      ...prev,
      perpOverlays: {
        ...prev.perpOverlays,
        [key]: !prev.perpOverlays[key],
      },
    }));
  };

  // Sync x cleanly with parent table column without breaking fractional exploration
  useEffect(() => {
    const changed = lastColumn.current !== n;
    lastColumn.current = n;
    if (!sync) return;
    if (changed) {
      if (n === whole) return;
      patchContinuousDynamics({ playing: false });
      edit(null);
      invalid(false);
      if (n > maxTime) patchContinuousDynamics({ syncWithTable: false });
      else patchContinuousDynamics({ x: n });
    } else if (whole !== n) {
      go(whole);
    }
  }, [n, sync, whole, go, patchContinuousDynamics]);

  // Continuous animation loop (rAF)
  useEffect(() => {
    if (!playing) return;
    let id: number;
    let previous = performance.now();
    function tick(now: number) {
      const dt = Math.min(80, Math.max(0, now - previous)) / 1000;
      previous = now;
      patchContinuousDynamics((prev) => ({
        ...prev,
        x: Math.min(maxTime, prev.x + dt * prev.speed),
      }));
      id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, speed, patchContinuousDynamics]);

  useEffect(() => {
    if (x >= maxTime && playing) {
      patchContinuousDynamics({ playing: false });
    }
  }, [x, playing, patchContinuousDynamics]);

  function jump(value: number | null) {
    patchContinuousDynamics({ playing: false });
    invalid(value === null);
    if (value !== null) {
      edit(null);
      patchContinuousDynamics({ x: Math.max(1, Math.min(maxTime, value)) });
    }
  }

  function stepInteger(dir: -1 | 1) {
    const target =
      dir < 0
        ? Math.max(1, Math.ceil(x) - 1)
        : Math.min(maxTime, Math.floor(x) + 1);
    jump(target);
  }

  const layers = useMemo(() => sampleLayers(x, grid, res), [x, grid, res]);
  const perpSystem = useMemo(
    () => (isPerp ? evaluatePerpendicularSystem(x) : null),
    [isPerp, x]
  );
  const weightedPendulum = useMemo(
    () =>
      isWeightedLength && isValidZetaSigma(zetaSigma)
        ? evaluateWeightedPendulum(x, zetaSigma, continuousModel, movingChain, lengthMode)
        : null,
    [isWeightedLength, x, zetaSigma, continuousModel, movingChain, lengthMode]
  );

  const commitSigma = (raw: string) => {
    const parsed = Number(raw.trim().replace(",", "."));
    if (!isValidZetaSigma(parsed)) {
      setSigmaError(
        t("Exige σ real finito com σ > 1.", "Requires finite real σ > 1.")
      );
      return;
    }
    setSigmaError(null);
    setSigmaDraft(null);
    patchContinuousDynamics({ zetaSigma: parsed });
  };
  const active =
    isPerp && perpOverlays.showZeroRef && focus === 0
      ? 0
      : layers.includes(focus)
      ? focus
      : 1;
  const held = useMemo(() => layerDials(Math.floor(x)).dials, [x]);

  const maxPairDistance = useMemo(() => {
    if (!isPairDistanceRadical) return 1;
    let mx = 0;
    const count = Math.max(1, Math.floor(Math.sqrt(Math.max(1, x))));
    for (let a = 1; a <= count; a++) {
      const len = pairDistanceRadicalLength(a, x);
      if (len > mx) mx = len;
    }
    return mx;
  }, [isPairDistanceRadical, x]);

  const rows = useMemo(() => {
    const rootX = Math.sqrt(Math.max(1, x));
    const orbitRadiusFor = (a: number) => {
      if (isPairDistanceRadical) {
        if (maxPairDistance < 1e-10) return 0;
        return (pairDistanceRadicalLength(a, x) / maxPairDistance) * 114;
      }
      return 18 + (96 * a) / rootX;
    };
    if (isPerp && perpSystem) {
      return perpSystem.steps.map((st) => {
        const r = orbitRadiusFor(st.a);
        const color = getContinuousLayerColor(st.a);
        const orbital = resolvePerpendicularOrbital(st, x, orbitalAngleMode);
        const [cx, cy] = point(r, orbital.displayAngleRad);
        const ref = held[st.a - 1];
        return {
          a: st.a,
          angle: st.absolutePrincipalRad,
          ownAngle: st.ownPhasePrincipalRad,
          orbital,
          age: st.turnAge,
          multiple: st.isMultiple,
          r,
          color,
          cx,
          cy,
          ref,
          perpStep: st,
        };
      });
    }
    let accRaw = 0;
    let prevOwnRaw: number | null = null;
    return layers.map((a) => {
      const p = aligned ? syncedPhase(a, x) : continuousPhase(a, x);
      const ownRaw = aligned ? p.angle : ((x - a * a) * radians) / a;
      accRaw += ownRaw;
      const orbital = resolveStandardOrbital({
        a,
        x,
        ownRawRad: ownRaw,
        accumulatedRawRad: accRaw,
        prevOwnRawRad: prevOwnRaw,
        aligned,
        mode: orbitalAngleMode,
      });
      prevOwnRaw = ownRaw;
      const r = orbitRadiusFor(a);
      const color = getContinuousLayerColor(a);
      const [cx, cy] = point(r, orbital.displayAngleRad);
      const ref = Number.isInteger(a) ? held[a - 1] : undefined;
      return {
        ...p,
        ownAngle: orbital.ownPrincipalRad,
        orbital,
        a,
        r,
        color,
        cx,
        cy,
        ref,
        perpStep: null,
      };
    });
  }, [layers, x, aligned, held, isPerp, perpSystem, orbitalAngleMode, isPairDistanceRadical, maxPairDistance]);

  const current = rows.find((d) => d.a === active) ?? rows[0];
  const integerLayerCount = Math.floor(Math.sqrt(Math.max(1, x)));
  const partialZeta2 = useMemo(() => {
    let s = 0;
    for (let a = 1; a <= integerLayerCount; a++) s += 1 / (a * a);
    return s;
  }, [integerLayerCount]);

  // Full-precision pointers for exact trigonometric preview & Lab handoff
  const fullPointers = useMemo(
    () =>
      isPerp
        ? extractPerpendicularPointers(x, perpOverlays.showZeroRef)
        : extractContinuousPointers({
            x,
            grid,
            resolution: res,
            aligned,
            movingChain,
          }),
    [isPerp, perpOverlays.showZeroRef, x, grid, res, aligned, movingChain]
  );

  const activePointer =
    fullPointers.find((p) => p.layerA === active) ?? fullPointers[0];
  const activeTrigEval = useMemo(
    () =>
      activePointer
        ? evaluateTrigonometry(activePointer.accumulatedRad, 1)
        : null,
    [activePointer]
  );

  function openInTrigLab(targetLayerA: number) {
    patchContinuousDynamics({ playing: false, focusLayer: targetLayerA });
    const snap =
      fullPointers.find((p) => p.layerA === targetLayerA) ?? fullPointers[0];
    if (!snap) return;
    const currentHash =
      typeof window !== "undefined" && window.location.hash.startsWith("#camadas")
        ? window.location.hash
        : `#camadas?n=${whole}&mode=rotation&path=continuous`;
    openTrigonometryFromPointer(
      snap,
      {
        fromEnv: "arithmetic",
        hash: currentHash,
        arithmeticRep,
        euclideanSubMode: "layers",
        layersContinuous: true,
        selectedNatural: whole,
        continuousX: x,
        layerA: targetLayerA,
        labelPt: isPerp
          ? `Referenciais perpendiculares (x = ${fmtLocale(x, false, 4)}, a = ${targetLayerA})`
          : `Dinâmica contínua (x = ${fmtLocale(x, false, 4)}, a = ${fmtLocale(targetLayerA, false, 4)})`,
        labelEn: isPerp
          ? `Perpendicular frames (x = ${fmtLocale(x, true, 4)}, a = ${targetLayerA})`
          : `Continuous dynamics (x = ${fmtLocale(x, true, 4)}, a = ${fmtLocale(targetLayerA, true, 4)})`,
      },
      "triangle"
    );
  }

  const step =
    grid === "integer" ? "1" : grid === "fraction" ? "1/" + res : "√2/" + res;
  const [dragStart, lockStart] = useState<number | null>(null);
  const zoomStart =
    dragStart ?? Math.max(1, Math.min(maxTime - 2, Math.floor(x) - 1));

  // Shared button classes matching LayerDials & LayerOrbitalPaths (Image 2 & Image 5)
  const arrowClass =
    "min-h-10 min-w-10 sm:min-h-8 sm:min-w-8 rounded-lg border border-slate-600 bg-slate-800/70 text-sm text-white cursor-pointer hover:bg-slate-700 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-cyan-400";
  const segClass = (on: boolean) =>
    `px-2.5 py-1.5 rounded-md border cursor-pointer text-[11px] leading-tight transition ${
      on
        ? "bg-cyan-950 text-cyan-200 border-cyan-600 font-medium"
        : "bg-slate-950/60 border-slate-700 text-slate-400 hover:text-white hover:border-slate-500"
    }`;

  return (
    <div className="space-y-3 text-xs text-slate-300">
      {/* Row 1: Unified Header matching Discrete Dynamics (Image 5) */}
      <div className="flex flex-wrap items-center gap-2.5">
        <h3 className="w-full text-sm text-white font-semibold sm:w-auto">
          {t("Osciladores das camadas", "Layer oscillators")}
        </h3>

        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 font-mono sm:w-auto">
          <div className="flex min-w-0 max-w-full items-center gap-1.5">
            <button
              type="button"
              className={arrowClass}
              disabled={x <= 1}
              aria-label={t("Inteiro anterior", "Previous integer")}
              title={t("Inteiro anterior", "Previous integer")}
              onClick={() => stepInteger(-1)}
            >
              ◀
            </button>

            <form
              className="flex min-w-0 items-center gap-1.5"
              onSubmit={(event) => {
                event.preventDefault();
                jump(input === null ? x : parseTime(input));
              }}
            >
              <label className="flex min-w-0 items-center gap-1 font-semibold text-slate-200">
                <span>x =</span>
                <input
                  type="text"
                  autoComplete="off"
                  enterKeyHint="go"
                  aria-label={t("Tempo real x", "Real time x")}
                  aria-invalid={error}
                  maxLength={80}
                  value={input ?? fmtLocale(x, en, 6)}
                  onFocus={() => patchContinuousDynamics({ playing: false })}
                  onChange={(e) => {
                    patchContinuousDynamics({ playing: false });
                    edit(e.target.value);
                    invalid(false);
                  }}
                  className="min-h-10 w-[5.5rem] min-w-0 rounded-md border border-slate-600 bg-slate-950 px-1.5 text-center text-sm text-white focus:border-cyan-400 focus:outline-none sm:min-h-8"
                />
              </label>
              <button
                type="submit"
                className="min-h-10 min-w-10 rounded-md bg-cyan-900/60 px-2.5 text-cyan-200 cursor-pointer hover:bg-cyan-900 sm:min-h-8 sm:min-w-8"
              >
                {t("Ir", "Go")}
              </button>
            </form>

            <button
              type="button"
              className={arrowClass}
              disabled={x >= maxTime}
              aria-label={t("Próximo inteiro", "Next integer")}
              title={t("Próximo inteiro", "Next integer")}
              onClick={() => stepInteger(1)}
            >
              ▶
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (x >= maxTime) patchContinuousDynamics({ x: 1 });
              edit(null);
              invalid(false);
              patchContinuousDynamics({ playing: !playing });
            }}
            className="min-h-10 rounded-lg px-3.5 text-xs font-sans font-medium bg-cyan-900/60 text-cyan-200 cursor-pointer hover:bg-cyan-900 sm:min-h-8"
          >
            {playing ? t("Pausar", "Pause") : t("Animar", "Play")}
          </button>

          {/* Compact preset selector replacing the 24 scattered buttons */}
          <select
            aria-label={t("Valores predefinidos de x", "Preset values of x")}
            value={presetSelectValue}
            onChange={(e) => {
              const raw = e.target.value;
              setPresetSelectValue("");
              if (!raw) return;
              jump(parseTime(raw));
            }}
            className="min-h-10 sm:min-h-8 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs font-mono text-slate-200 cursor-pointer hover:border-cyan-500/60"
          >
            <option value="">{t("Predefinidos…", "Presets…")}</option>
            <optgroup label={t("Constantes e decimais", "Constants & decimals")}>
              {SPECIAL_PRESETS.map((s) => (
                <option key={s} value={s}>
                  x = {en ? s.replace(",", ".") : s}
                </option>
              ))}
            </optgroup>
            <optgroup label={t("Inteiros", "Integers")}>
              {INTEGER_PRESETS.map((s) => (
                <option key={s} value={s}>
                  x = {s}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        {/* Mathematical Indicator Disclosure matching Discrete Dynamics */}
        <details className="ml-auto max-w-full rounded-lg border border-cyan-900/60 bg-[#090e18] px-3 py-1.5">
          <summary className="cursor-pointer text-cyan-200">
            <span className="inline-flex flex-wrap items-center gap-x-3.5 gap-y-1 align-middle text-xs sm:text-sm">
              <MathView math="\theta_a(x)=\dfrac{\pi}{2a}(x-a^2)" />
              <MathView math="\dfrac{\omega_a}{\omega_1}=\dfrac{1}{a}" />
              <span className="text-amber-200 font-mono">ζ(2)</span>
            </span>
          </summary>
          <div className="mt-2 max-w-xs space-y-2 border-t border-slate-800 pt-2 text-[11px] text-slate-300">
            <p>
              {t(
                "No modelo harmônico original, cada camada gira continuamente com velocidade angular ω_a = π/(2a) desde seu nascimento em x = a².",
                "In the original harmonic model, each layer rotates continuously at angular velocity ω_a = π/(2a) from its birth at x = a².",
              )}
            </p>
            <MathView
              className="text-xs text-cyan-200"
              math="\sum_{a=1}^{\infty}\left(\frac{\omega_a}{\omega_1}\right)^2=\sum_{a=1}^{\infty}\frac{1}{a^2}=\zeta(2)=\frac{\pi^2}{6}"
            />
            <p>
              {t("Soma parcial (camadas inteiras nascidas)", "Partial sum (born integer layers)")}{" "}
              (1 ≤ a ≤ {integerLayerCount}):{" "}
              <strong className="font-mono text-amber-200">
                ≈ {partialZeta2.toFixed(6).replace(".", en ? "." : ",")}
              </strong>
            </p>
          </div>
        </details>
      </div>

      {error && (
        <p role="alert" className="text-xs text-rose-300 font-mono">
          {t(
            "Use um valor de 1 a 1000, como 1,5, √2, π, e ou 2π.",
            "Use a value from 1 to 1000, such as 1.5, √2, π, e or 2π.",
          )}
        </p>
      )}

      {/* Row 2: Fine Slider Bar with Bounds, ±0,01 and Speed (Image 5) */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <div className="flex flex-1 min-w-[210px] items-center gap-2 font-mono text-slate-400">
          <button
            type="button"
            onClick={() => jump(x - 0.01)}
            disabled={x <= 1}
            className="px-2 py-1 rounded-md border border-slate-700 bg-slate-950/70 text-[11px] text-slate-200 hover:border-cyan-500/60 disabled:opacity-40 cursor-pointer shrink-0"
          >
            {en ? "−0.01" : "−0,01"}
          </button>
          <span className="text-[11px] tabular-nums">{zoomStart}</span>
          <input
            aria-label={t("Ajuste fino de x", "Fine time x")}
            type="range"
            min={zoomStart}
            max={zoomStart + 2}
            step=".001"
            className="min-w-0 w-full h-7 accent-cyan-400 cursor-pointer"
            onPointerDown={() => {
              patchContinuousDynamics({ playing: false });
              lockStart(zoomStart);
            }}
            onLostPointerCapture={() => lockStart(null)}
            onPointerUp={() => lockStart(null)}
            onPointerCancel={() => lockStart(null)}
            value={x}
            onChange={(e) => jump(+e.target.value)}
          />
          <span className="text-[11px] tabular-nums">{zoomStart + 2}</span>
          <button
            type="button"
            onClick={() => jump(x + 0.01)}
            disabled={x >= maxTime}
            className="px-2 py-1 rounded-md border border-slate-700 bg-slate-950/70 text-[11px] text-slate-200 hover:border-cyan-500/60 disabled:opacity-40 cursor-pointer shrink-0"
          >
            {en ? "+0.01" : "+0,01"}
          </button>
        </div>

        <label className="flex items-center gap-2 text-slate-400 text-xs">
          <span>{t("Velocidade", "Speed")}</span>
          <select
            aria-label={t("Velocidade", "Speed")}
            className="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-cyan-200 cursor-pointer"
            value={speed}
            onChange={(e) => patchContinuousDynamics({ speed: +e.target.value })}
          >
            {[0.1, 0.25, 0.5, 1, 2, 4].map((v) => (
              <option key={v} value={v}>
                {v}×
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Row 3: Compact Continuous Options Bar */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-1 border-t border-slate-800/70 text-[11.5px]">
        <label className="inline-flex items-center gap-1.5 text-slate-400">
          <span>{t("Camadas", "Layers")}</span>
          <select
            value={grid}
            onChange={(e) =>
              patchContinuousDynamics({
                grid: e.target.value as Grid,
                focusLayer: 1,
              })
            }
            className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-slate-200 cursor-pointer"
          >
            <option value="integer">{t("Inteiras", "Integer")}</option>
            <option value="fraction">{t("Fracionárias", "Fractional")}</option>
            <option value="real">{t("Reais amostradas", "Sampled real")}</option>
          </select>
        </label>

        {grid !== "integer" && (
          <label className="inline-flex items-center gap-1.5 text-slate-400">
            <span>{t("Resolução", "Resolution")}</span>
            <select
              value={res}
              onChange={(e) => patchContinuousDynamics({ resolution: +e.target.value })}
              className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-200 cursor-pointer"
            >
              {[2, 4, 8].map((k) => (
                <option key={k} value={k}>
                  {k}×
                </option>
              ))}
            </select>
          </label>
        )}

        {grid === "integer" && (
          <div
            className="inline-flex flex-wrap items-center gap-1"
            role="group"
            aria-label={t("Modelo contínuo", "Continuous model")}
          >
            <button
              type="button"
              className={segClass(continuousModel === "harmonic")}
              aria-pressed={continuousModel === "harmonic"}
              onClick={() => setModel("harmonic")}
            >
              {t("Harmônico original", "Original harmonic")}
            </button>
            <button
              type="button"
              className={segClass(continuousModel === "synced")}
              aria-pressed={continuousModel === "synced"}
              onClick={() => setModel("synced")}
            >
              {t("Sincronizado com os naturais", "Synced to integers")}
            </button>
            <button
              type="button"
              className={segClass(continuousModel === "perpendicular")}
              aria-pressed={continuousModel === "perpendicular"}
              onClick={() => setModel("perpendicular")}
            >
              {t("Referenciais perpendiculares", "Perpendicular reference frames")}
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-300">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              className="accent-cyan-400"
              checked={trail}
              onChange={(e) => patchContinuousDynamics({ trail: e.target.checked })}
            />
            <span>{t("Rastros", "Trails")}</span>
          </label>
          {!isPerp && (
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                className="accent-cyan-400"
                checked={compare}
                onChange={(e) =>
                  patchContinuousDynamics({ compareDiscrete: e.target.checked })
                }
              />
              <span>{t("Comparar com o discreto", "Compare with discrete")}</span>
            </label>
          )}
          {grid === "integer" && !isPerp && (
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-rose-300">
              <input
                type="checkbox"
                className="accent-rose-400"
                checked={showDelta}
                onChange={(e) =>
                  patchContinuousDynamics({ showDelta: e.target.checked })
                }
              />
              <span>{t("Comparar as pontas (Δ)", "Compare tips (Δ)")}</span>
            </label>
          )}
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              className="accent-cyan-400"
              checked={sync}
              onChange={(e) =>
                patchContinuousDynamics({ syncWithTable: e.target.checked })
              }
            />
            <span>{t("Sincronizar com a tabela", "Sync with table")}</span>
          </label>
        </div>
      </div>

      {/* Row 3b: Arrow Length Mode ("Unitário" default vs "Raio normalizado · ζ(σ)") */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-1.5 border-t border-slate-800/70 text-[11.5px]">
        <span className="text-slate-400">{t("Comprimento", "Length")}</span>
        <div
          className="inline-flex flex-wrap items-center gap-1"
          role="group"
          aria-label={t("Modo de comprimento das setas", "Arrow length mode")}
        >
          <button
            type="button"
            className={segClass(lengthMode === "unit")}
            aria-pressed={lengthMode === "unit"}
            onClick={() => patchContinuousDynamics({ lengthMode: "unit" })}
          >
            {t("Unitário (1)", "Unit (1)")}
          </button>
          <button
            type="button"
            data-testid="length-mode-normalized-btn"
            className={segClass(lengthMode === "normalized_radius")}
            aria-pressed={lengthMode === "normalized_radius"}
            onClick={() =>
              patchContinuousDynamics({
                lengthMode: "normalized_radius",
                grid: "integer",
              })
            }
          >
            {t("Raio normalizado · ζ(σ)", "Normalized radius · ζ(σ)")}
          </button>
          <button
            type="button"
            data-testid="length-mode-pair-distance-btn"
            className={segClass(lengthMode === "pair_distance_radical")}
            aria-pressed={lengthMode === "pair_distance_radical"}
            onClick={() =>
              patchContinuousDynamics({
                lengthMode: "pair_distance_radical",
                grid: "integer",
              })
            }
          >
            {t("Distância entre pares · Radical", "Pair distance · Radical")}
          </button>
          <select
            aria-label={t("Comprimentos geométricos dos triângulos", "Geometric triangle lengths")}
            value={
              lengthMode === "unit" ||
              lengthMode === "normalized_radius" ||
              lengthMode === "pair_distance_radical"
                ? ""
                : lengthMode
            }
            onChange={(e) => {
              if (!e.target.value) return;
              patchContinuousDynamics({
                lengthMode: e.target.value as typeof lengthMode,
                grid: "integer",
              });
            }}
            style={{ backgroundColor: "#090f1a", color: "#cbd5e1" }}
            className="rounded-md border border-slate-700 px-2 py-1 font-mono text-[11px] cursor-pointer"
          >
            <option value="" style={{ backgroundColor: "#0b1220", color: "#94a3b8" }}>
              {t("Geométricos (Triângulos)…", "Geometric (Triangles)…")}
            </option>
            <option value="euclidean_radius" style={{ backgroundColor: "#0b1220", color: "#f1f5f9" }}>
              {t("Raio euclidiano R", "Euclidean radius R")}
            </option>
            <option value="normalized_euclidean_radius" style={{ backgroundColor: "#0b1220", color: "#f1f5f9" }}>
              {t("Raio normalizado R/x", "Normalized radius R/x")}
            </option>
            <option value="base" style={{ backgroundColor: "#0b1220", color: "#f1f5f9" }}>
              {t("Base D = (x/a−a)√2", "Base D = (x/a−a)√2")}
            </option>
            <option value="semibase" style={{ backgroundColor: "#0b1220", color: "#f1f5f9" }}>
              {t("Semibase r", "Semibase r")}
            </option>
            <option value="height" style={{ backgroundColor: "#0b1220", color: "#f1f5f9" }}>
              {t("Altura h", "Height h")}
            </option>
            <option value="normalized_area" style={{ backgroundColor: "#0b1220", color: "#f1f5f9" }}>
              {t("Área normalizada A/x", "Normalized area A/x")}
            </option>
          </select>
        </div>

        {isPairDistanceRadical ? (
          <span className="text-[10.5px] font-mono text-amber-200/95">
            {t(
              `Lₐ(x) = √2·|x/a − a| (nasce com L = 0 em x = a²; proporção real nos gráficos; sem associação com ζ(σ)).`,
              `Lₐ(x) = √2·|x/a − a| (born at L = 0 at x = a²; true proportions across plots; not linked to ζ(σ)).`
            )}
          </span>
        ) : isWeightedLength && !isNormalizedRadius ? (
          <span className="text-[10.5px] font-mono text-amber-200/90">
            {t(
              `Modo experimental (${lengthMode}): pondera todas as ${rows.length} camadas nascidas (● indica divisores ocupados de ⌊x⌋ = ${whole}).`,
              `Experimental mode (${lengthMode}): weights all ${rows.length} born layers (● marks occupied divisors of ⌊x⌋ = ${whole}).`
            )}
          </span>
        ) : null}

        {lengthMode === "normalized_radius" && (
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <form
              className="inline-flex items-center gap-1"
              onSubmit={(e) => {
                e.preventDefault();
                commitSigma(sigmaDraft ?? String(zetaSigma));
              }}
            >
              <label className="inline-flex items-center gap-1 text-slate-300">
                <span>σ =</span>
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label={t("Expoente real σ > 1", "Real exponent σ > 1")}
                  value={sigmaDraft ?? fmtLocale(zetaSigma, en, 4)}
                  onChange={(e) => {
                    setSigmaDraft(e.target.value);
                    setSigmaError(null);
                  }}
                  onBlur={() => {
                    if (sigmaDraft !== null) commitSigma(sigmaDraft);
                  }}
                  className={`w-16 rounded-md border px-1.5 py-0.5 text-center bg-slate-950 text-cyan-200 focus:outline-none ${
                    sigmaError ? "border-rose-400" : "border-slate-600 focus:border-cyan-400"
                  }`}
                />
              </label>
              <button
                type="submit"
                className="px-2 py-0.5 rounded border border-cyan-600/60 bg-cyan-950/60 hover:bg-cyan-900/70 text-cyan-200 cursor-pointer"
              >
                {t("Aplicar", "Set")}
              </button>
            </form>

            <div className="inline-flex items-center gap-1">
              {ZETA_SIGMA_PRESETS.map((pv) => (
                <button
                  key={pv}
                  type="button"
                  onClick={() => {
                    setSigmaDraft(null);
                    setSigmaError(null);
                    patchContinuousDynamics({ zetaSigma: pv });
                  }}
                  className={`px-1.5 py-0.5 rounded border cursor-pointer transition ${
                    Math.abs(zetaSigma - pv) < 1e-9
                      ? "bg-cyan-500/25 border-cyan-400 text-cyan-100 font-semibold"
                      : "bg-slate-950 border-slate-700 text-slate-400 hover:text-slate-100"
                  }`}
                >
                  {pv}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => openZetaGraphFromPendulum(zetaSigma)}
              className="px-2 py-0.5 rounded border border-teal-500/50 bg-teal-500/15 hover:bg-teal-500/25 text-teal-200 font-semibold cursor-pointer transition"
            >
              ζ {t("Ver no gráfico de ζ", "View on ζ graph")} →
            </button>

            {sigmaError && (
              <span role="alert" className="text-rose-300 font-sans text-[11px]">
                {sigmaError}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Dedicated Overlay Controls when "Referenciais perpendiculares" is active (Sections 3 & 4) */}
      {isPerp && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg bg-[#090f1a] border border-amber-500/30 px-3 py-2 text-[11px] text-slate-300">
          <span className="font-mono text-amber-300 font-semibold">
            {t("Camadas geométricas:", "Geometric overlays:")}
          </span>
          {(
            [
              ["showZeroRef", t("Mostrar referencial zero", "Show reference zero")],
              ["showLocalFrames", t("Referenciais locais", "Local frames")],
              ["showLocalAxes", t("Eixos locais X e Y", "Local X & Y axes")],
              ["showRelativeAngles", t("Ângulos relativos", "Relative angles")],
              ["showAbsoluteAngles", t("Ângulos absolutos", "Absolute angles")],
              ["showBirthArcs", t("Arcos de nascimento", "Birth arcs")],
              ["showPerpMarks", t("Marcação de perpendicularidade", "Perpendicularity marks")],
              ["compareOriginal", t("Comparar com modelo original", "Compare with original model")],
            ] as [keyof PerpendicularOverlayFlags, string][]
          ).map(([key, label]) => (
            <label
              key={key}
              className={`inline-flex items-center gap-1.5 cursor-pointer ${
                key === "compareOriginal" ? "text-rose-300" : ""
              }`}
            >
              <input
                type="checkbox"
                className={key === "compareOriginal" ? "accent-rose-400" : "accent-amber-400"}
                checked={perpOverlays[key]}
                onChange={() => togglePerpOverlay(key)}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      )}

      {grid !== "integer" && (
        <p className="text-[11px] text-slate-400">
          {t(
            "Camadas fracionárias ou reais usam o movimento harmônico. Os modelos Sincronizado e Referenciais perpendiculares exigem camadas inteiras (predecessor a − 1 bem definido).",
            "Fractional or sampled real layers use harmonic motion. Synced and Perpendicular reference frames require integer layers (well-defined predecessor a − 1).",
          )}
        </p>
      )}

      {/* Unified Main Panel matching Discrete Dynamics (Section 3, Image 2) */}
      <div className="rounded-lg border border-slate-700/70 bg-[#080d16] p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm text-slate-100 font-semibold">
            {t("Sistema orbital e caminho vetorial", "Orbital system and vector path")}
          </h4>
          <span className="font-mono text-[11px] text-slate-400">
            <strong className="text-cyan-300">x = {fmtLocale(x, en, 4)}</strong> ·{" "}
            {rows.length} {t("camadas", "layers")} · Δa = {step}
            {grid !== "integer" ? t(" + inteiras", " + integers") : ""}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* LEFT: Common-center orbits */}
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-200 font-medium">
                {t("Órbitas de centro comum", "Common-center orbits")}
              </span>
              {current && (
                <span className="font-mono text-[11px]" style={{ color: current.color }}>
                  ● a={fmt(current.a)} · {deg(current.orbital.displayAngleRad)}
                </span>
              )}
            </div>

            {/* Independent Orbital Angle Mode Selector (Default: Fase própria) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="inline-flex flex-wrap items-center p-0.5 rounded-md bg-slate-950 border border-slate-800 font-mono text-[10.5px]"
                role="group"
                aria-label={t("Modo angular das órbitas", "Orbital angle mode")}
              >
                {(
                  [
                    ["own", t("Fase própria", "Own phase")],
                    ["absolute", t("Orientação absoluta", "Absolute orientation")],
                    ["relative", t("Relativa à anterior", "Relative to previous")],
                  ] as [OrbitalAngleMode, string][]
                ).map(([mId, lbl]) => (
                  <button
                    key={mId}
                    type="button"
                    aria-pressed={orbitalAngleMode === mId}
                    onClick={() => setOrbitalAngleMode(mId)}
                    className={`px-2 py-0.5 rounded cursor-pointer transition ${
                      orbitalAngleMode === mId
                        ? "bg-cyan-500/20 text-cyan-200 font-semibold border border-cyan-500/40"
                        : "text-slate-400 hover:text-slate-200 border border-transparent"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {/* Independent 1:1 Zoom & Pan Controls for Common-Center Orbits */}
            <SvgZoomToolbar
              zoom={orbitCamera.cam.zoom}
              onZoomIn={orbitCamera.zoomIn}
              onZoomOut={orbitCamera.zoomOut}
              onFit={() => {
                const maxR = Math.max(40, ...rows.map((d) => d.r));
                orbitCamera.fitBounds(
                  [
                    { x: -maxR - 14, y: -maxR - 14 },
                    { x: maxR + 14, y: maxR + 14 },
                  ],
                  1.08
                );
              }}
              onReset={orbitCamera.reset}
              en={en}
            />

            <svg
              ref={orbitCamera.svgRef}
              viewBox={orbitCamera.viewBox}
              preserveAspectRatio="xMidYMid meet"
              data-testid="continuous-orbits-svg"
              data-zoom={orbitCamera.cam.zoom.toFixed(3)}
              data-angle-mode={orbitalAngleMode}
              className="w-full max-h-[340px] block mx-auto rounded bg-[#060a12]/60 border border-slate-800/70 touch-none select-none cursor-grab active:cursor-grabbing"
              role="img"
              aria-label={t(
                "Fases orbitais contínuas",
                "Continuous orbital phases",
              )}
              {...orbitCamera.svgEventHandlers}
            >
              <path
                d="M-128 0H128 M0 -128V128"
                stroke="#334155"
                strokeWidth="0.8"
                strokeDasharray="3 4"
              />
              {["0°", "90°", "180°", "270°"].map((label, i) => {
                const [lx, ly] = point(135, i * radians);
                return (
                  <text
                    key={label}
                    x={lx}
                    y={ly + 3}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {label}
                  </text>
                );
              })}
              {rows.map(({ a, r, cx, cy, color, ref, orbital, age }) => {
                const selected = active === a;
                const pulse = Math.max(0, 1 - age / 0.22);
                const dispAngle = orbital.displayAngleRad;
                const delta = orbital.trailDeltaRad;
                const [sx, sy] = point(r, dispAngle - delta);
                return (
                  <g
                    key={a}
                    onClick={() => patchContinuousDynamics({ focusLayer: a })}
                    style={{ cursor: "pointer" }}
                  >
                    <title>
                      a = {fmt(a, 6)} · {deg(dispAngle)}
                      {isPairDistanceRadical
                        ? ` · L = ${formatPairDistanceRadical(a, x, en)} (${fmt(pairDistanceRadicalLength(a, x), 4)})`
                        : ""}
                    </title>
                    {r > 0.4 && (
                      <circle
                        r={r}
                        fill="none"
                        stroke={selected ? color : "#334155"}
                        strokeOpacity={
                          selected ? 0.65 : Math.min(0.8, 16 / rows.length)
                        }
                        strokeWidth="0.9"
                      />
                    )}
                    {trail && delta > 1e-4 && r > 0.8 && (
                      <path
                        d={`M${sx} ${sy} A${r} ${r} 0 0 0 ${cx} ${cy}`}
                        fill="none"
                        stroke={color}
                        strokeWidth={selected ? 2.8 : 1.5}
                        opacity={selected ? 0.72 : Math.min(0.42, 8 / rows.length)}
                      />
                    )}
                    {compare && ref && (
                      <g stroke="#cbd5e1" fill="none" opacity="0.75">
                        <line
                          x2={r * ref.x}
                          y2={-r * ref.y}
                          strokeDasharray="3 4"
                        />
                        <circle cx={r * ref.x} cy={-r * ref.y} r="5.5" />
                      </g>
                    )}
                    {(selected || rows.length <= 12) && (
                      <line
                        x2={cx}
                        y2={cy}
                        stroke={color}
                        strokeWidth={selected ? 1.8 : 1}
                        opacity={selected ? 1 : 0.55}
                      />
                    )}
                    {pulse > 0 && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={8 + 7 * (1 - pulse)}
                        fill="#fbbf24"
                        stroke="#fde68a"
                        opacity={pulse * 0.6}
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={selected ? 5 : rows.length > 30 ? 2 : 3.8}
                      fill={color}
                      stroke={selected ? "#ffffff" : "none"}
                      strokeWidth={selected ? 1.1 : 0}
                    />
                  </g>
                );
              })}
              {isPerp && perpOverlays.showZeroRef && orbitalAngleMode === "absolute" && (
                <g
                  onClick={() => patchContinuousDynamics({ focusLayer: 0 })}
                  style={{ cursor: "pointer" }}
                >
                  <title>
                    {t("Referencial zero (auxiliar): Θ₀ = −90°", "Reference zero (auxiliary): Θ₀ = −90°")}
                  </title>
                  <line
                    x1={0}
                    y1={0}
                    x2={0}
                    y2={34}
                    stroke={active === 0 ? "#e2e8f0" : "#94a3b8"}
                    strokeWidth={active === 0 ? 2 : 1.3}
                    strokeDasharray="3 3"
                  />
                  <circle cx={0} cy={34} r={3.2} fill="#94a3b8" />
                  <path
                    d="M 0 22 A 22 22 0 0 0 22 0"
                    fill="none"
                    stroke="#94a3b8"
                    strokeWidth="1.1"
                    strokeDasharray="2 2"
                  />
                </g>
              )}
              <circle r="4.5" fill="#fbbf24" />
            </svg>

            <p className="text-[11px] text-slate-400">
              {orbitalAngleMode === "own"
                ? t(
                    "Fase própria φₐ(x) = π/(2a)·(x − a²): toda camada nasce em 0° (→). O caminho vetorial à direita mantém a orientação absoluta Θₐ(x).",
                    "Own phase φₐ(x) = π/(2a)·(x − a²): every layer is born at 0° (→). The vector path on the right keeps absolute orientation Θₐ(x).",
                  )
                : orbitalAngleMode === "absolute"
                ? isPerp
                  ? t(
                      "Orientação absoluta acumulada Θₐ(x) = Θₐ₋₁(x) + π/2 + φₐ(x).",
                      "Accumulated absolute orientation Θₐ(x) = Θₐ₋₁(x) + π/2 + φₐ(x).",
                    )
                  : t(
                      "Orientação absoluta acumulada da cadeia de fases.",
                      "Accumulated absolute orientation of the phase chain.",
                    )
                : isPerp
                ? t(
                    "Ângulo relativo à camada anterior αₐ(x) = π/2 + φₐ(x) (nasce em 90°).",
                    "Angle relative to previous layer αₐ(x) = π/2 + φₐ(x) (born at 90°).",
                  )
                : t(
                    "Ângulo relativo à camada anterior.",
                    "Angle relative to the previous layer.",
                  )}{" "}
              {!isPerp &&
                compare &&
                t(
                  "Círculos vazios mostram as fases retidas do discreto.",
                  "Hollow circles show held discrete phases.",
                )}
            </p>

            {/* Layer Legend matching LayerOrbitalPaths */}
            <div
              data-testid="continuous-orbit-legend"
              className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px]"
            >
              {isPerp && perpOverlays.showZeroRef && orbitalAngleMode === "absolute" && (
                <button
                  type="button"
                  onClick={() => patchContinuousDynamics({ focusLayer: 0 })}
                  className={`whitespace-nowrap cursor-pointer rounded px-1 py-0.5 text-slate-400 transition ${
                    active === 0 ? "bg-slate-800/90 ring-1 ring-slate-600 text-slate-200" : "hover:bg-slate-900"
                  }`}
                >
                  ◇ Ref.0 · −90°
                </button>
              )}
              {rows.slice(0, 12).map((d) => (
                <button
                  key={d.a}
                  type="button"
                  onClick={() => patchContinuousDynamics({ focusLayer: d.a })}
                  className={`whitespace-nowrap cursor-pointer rounded px-1 py-0.5 transition ${
                    active === d.a ? "bg-slate-800/90 ring-1 ring-slate-600" : "hover:bg-slate-900"
                  }`}
                  style={{ color: d.color }}
                >
                  {d.multiple ? "●" : "○"} a={fmt(d.a)} · {deg(d.orbital.displayAngleRad)}
                </button>
              ))}
              {rows.length > 12 && (
                <span className="text-slate-500">+{rows.length - 12}</span>
              )}
            </div>
          </div>

          {/* RIGHT: Vector Path (PerpendicularChain when experimental perpendicular mode active) */}
          {isPerp && perpSystem ? (
            <PerpendicularChain
              x={x}
              sys={perpSystem}
              active={active}
              select={(a) => patchContinuousDynamics({ focusLayer: a })}
              trail={trail}
              overlays={perpOverlays}
              en={en}
              weightedPendulum={weightedPendulum}
            />
          ) : (
            <ContinuousChain
              x={x}
              rows={rows}
              held={held}
              active={active}
              select={(a) => patchContinuousDynamics({ focusLayer: a })}
              compare={compare}
              trail={trail}
              en={en}
              aligned={aligned}
              moving={movingChain}
              setMoving={(v) => patchContinuousDynamics({ movingChain: v })}
              showDelta={grid === "integer" && showDelta}
              nextColor={getContinuousLayerColor(rows.length + 1)}
              weightedPendulum={weightedPendulum}
            />
          )}
        </div>
      </div>

      {/* Normalized-Radius Energy E_σ(x) vs ζ(σ) Panel & Chart (Issue #19 / PRL Issue #79) */}
      {isNormalizedRadius && weightedPendulum && (
        <NormalizedRadiusEnergyPanel
          pendulum={weightedPendulum}
          en={en}
          onJumpX={(nextX) => jump(nextX)}
          onOpenZetaGraph={() => openZetaGraphFromPendulum(zetaSigma)}
        />
      )}

      {/* Individual Oscillator Cards (Image 2 style, synchronized with x & orbitalAngleMode) */}
      <ContinuousOscillatorCards
        items={rows.map((d, idx) => {
          const mLen = weightedPendulum?.steps[idx]?.mathLength;
          return {
            a: d.a,
            color: d.color,
            multiple: d.multiple,
            orbital: d.orbital,
            mathLength: mLen,
            mathLengthLabel: isPairDistanceRadical
              ? formatPairDistanceRadical(d.a, x, en)
              : undefined,
            proportionalScale:
              isPairDistanceRadical && mLen !== undefined
                ? maxPairDistance > 1e-10
                  ? mLen / maxPairDistance
                  : 0
                : undefined,
          };
        })}
        activeLayer={active}
        onSelectLayer={(a) => patchContinuousDynamics({ focusLayer: a })}
        angleMode={orbitalAngleMode}
        en={en}
      />

      {/* Collapsible Tip Trajectory & Synchronized Distance Panel */}
      <TipTrajectoryPanel
        x={x}
        continuousModel={continuousModel}
        grid={grid}
        resolution={res}
        movingChain={movingChain}
        en={en}
        onJumpX={(nextX) => jump(nextX)}
      />

      {/* Bottom Interactive Phase Table & Trigonometric Inspector Preview (Section 6) */}
      <div className="rounded-lg border border-slate-700/70 bg-[#080d16] p-3 grid grid-cols-1 lg:grid-cols-[minmax(240px,0.95fr)_minmax(290px,1.35fr)] gap-4 items-start">
        {/* Active layer summary + inline trig preview + "Analisar trigonometria" */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong
              className="font-mono text-sm"
              style={{ color: active === 0 ? "#94a3b8" : current.color }}
            >
              {active === 0 ? t("Referencial zero (auxiliar)", "Reference zero (auxiliary)") : `a = ${fmt(active, 6)}`}
            </strong>
            <span className="font-mono text-[11px] text-slate-400">
              {isPerp
                ? active === 0
                  ? "Θ₀ = −90° (↓)"
                  : "Θₐ = Θₐ₋₁ + 90° + φₐ"
                : aligned
                ? t("Giro entre inteiros", "Turn between integers")
                : "θ = (x − a²) · 90° / a"}
            </span>
          </div>

          {isPerp && active === 0 ? (
            <div className="rounded-md bg-[#0e1521] border border-slate-700/80 p-2.5 text-[11px] text-slate-300 leading-relaxed">
              {t(
                "Condição de contorno experimental (Θ₀ = −90°, ↓): interpreta a 1ª seta como rotação inicial de +90° (→). Não entra na contagem de camadas, não altera a ponta nem participa de divisibilidade.",
                "Experimental boundary condition (Θ₀ = −90°, ↓): interprets the 1st arrow as an initial +90° turn (→). Excluded from layer count, resultant tip, and divisibility.",
              )}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 font-mono">
              <div className="rounded-md bg-[#0e1521] border border-slate-800 px-2 py-1.5 text-center">
                <div className="text-[10px] text-slate-400">
                  {isPerp ? t("Absoluta Θₐ", "Absolute Θₐ") : t("Fase", "Phase")}
                </div>
                <div className="text-sm font-semibold text-white mt-0.5">
                  {deg(current.angle)}
                </div>
              </div>
              <div className="rounded-md bg-[#0e1521] border border-slate-800 px-2 py-1.5 text-center">
                <div className="text-[10px] text-slate-400">
                  {isPerp ? t("Própria φₐ", "Own φₐ") : t("Nascimento", "Birth")}
                </div>
                <div className="text-sm font-semibold text-white mt-0.5">
                  {isPerp ? deg(current.ownAngle) : fmt(active * active)}
                </div>
              </div>
              <div className="rounded-md bg-[#0e1521] border border-slate-800 px-2 py-1.5 text-center">
                <div className="text-[10px] text-slate-400">
                  {isPerp ? t("Harmônico Hₐ", "Harmonic Hₐ") : t("Próximo giro", "Next turn")}
                </div>
                <div className="text-sm font-semibold text-white mt-0.5">
                  {isPerp && current.perpStep
                    ? fmtLocale(current.perpStep.harmonicH, en, 4)
                    : fmt(
                        active * active +
                          (Math.floor((x - active * active) / active + 1e-10) + 1) *
                            active,
                      )}
                </div>
              </div>
            </div>
          )}

          {/* Quick live trig readout for the selected pointer */}
          {activeTrigEval && (
            <div className="rounded-md bg-[#0e1521] border border-slate-800/90 px-2.5 py-2 space-y-1.5 font-mono text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-slate-300">
                <span>
                  sen = <strong className="text-cyan-300">{activeTrigEval.exact?.sinExact ?? fmtLocale(activeTrigEval.sin, en, 4)}</strong>
                </span>
                <span>
                  cos = <strong className="text-sky-300">{activeTrigEval.exact?.cosExact ?? fmtLocale(activeTrigEval.cos, en, 4)}</strong>
                </span>
                <span>
                  tan ={" "}
                  <strong className="text-amber-300">
                    {activeTrigEval.tan === null
                      ? t("Indefinida", "Undefined")
                      : activeTrigEval.exact?.tanExact ?? fmtLocale(activeTrigEval.tan, en, 4)}
                  </strong>
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-400">
                <span>
                  {t("Unitário", "Unit")}: ({fmtLocale(activeTrigEval.unitX, en, 3)}, {fmtLocale(activeTrigEval.unitY, en, 3)})
                </span>
                <span>
                  {activeTrigEval.principalRadExact ?? `${fmtLocale(activeTrigEval.principalRad, en, 4)} rad`} ·{" "}
                  {en ? activeTrigEval.quadrantLabelEn : activeTrigEval.quadrantLabelPt}
                </span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => openInTrigLab(active)}
            className="w-full py-2 px-3 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/45 text-cyan-200 font-mono text-xs font-semibold cursor-pointer transition flex items-center justify-center gap-2"
          >
            <span>∿</span>
            <span>{t("Analisar trigonometria", "Analyze trigonometry")}</span>
            <span>→</span>
          </button>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            {t(
              "Clique em qualquer ângulo da tabela para destacar sua camada ou abrir a análise trigonométrica completa em Trigonometria & Spin.",
              "Click any angle in the table to highlight its layer or open full trigonometric analysis in Trigonometry & Spin.",
            )}
          </p>
        </div>

        {/* Interactive Phase Table (Section 6) */}
        <div className="min-w-0">
          <div className="cl-table-wrap overflow-auto max-h-[250px] rounded-lg border border-slate-800 bg-[#0b1220]">
            <table className="w-full border-collapse font-mono text-[11px]">
              <thead className="sticky top-0 z-10 bg-[#101c2e] text-[10px] text-slate-400 font-sans">
                <tr className="border-b border-slate-800">
                  <th className="py-1.5 px-2 text-left font-medium">{t("Camada a", "Layer a")}</th>
                  {isPerp && (
                    <th className="py-1.5 px-2 text-right font-medium">{t("Própria φₐ", "Own φₐ")}</th>
                  )}
                  <th className="py-1.5 px-2 text-right font-medium">
                    {isPerp
                      ? t("Absoluta Θₐ", "Absolute Θₐ")
                      : aligned
                      ? t("Síncrona", "Synced")
                      : t("Contínua", "Continuous")}
                  </th>
                  {!isPerp && compare && (
                    <th className="py-1.5 px-2 text-right font-medium">n = {whole}</th>
                  )}
                  <th className="py-1.5 px-2 text-right font-medium">
                    {isPerp ? "Hₐ" : "x/a"}
                  </th>
                  <th className="py-1.5 px-2 text-right font-medium">{t("Ação", "Action")}</th>
                </tr>
              </thead>
              <tbody>
                {isPerp && perpOverlays.showZeroRef && (
                  <tr
                    onClick={() => patchContinuousDynamics({ focusLayer: 0 })}
                    className={`border-b border-slate-800/70 cursor-pointer transition ${
                      active === 0
                        ? "bg-slate-800/70 text-slate-100"
                        : "hover:bg-slate-800/40 text-slate-400"
                    }`}
                  >
                    <td className="py-1.5 px-2 text-left whitespace-nowrap">
                      <span>◇ Ref. 0</span>
                    </td>
                    <td className="py-1.5 px-2 text-right whitespace-nowrap text-slate-500">—</td>
                    <td className="py-1.5 px-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          patchContinuousDynamics({ focusLayer: 0 });
                        }}
                        className="px-1.5 py-0.5 rounded border border-slate-600 bg-slate-900 text-slate-300 cursor-pointer"
                      >
                        −90°
                      </button>
                    </td>
                    <td className="py-1.5 px-2 text-right whitespace-nowrap text-slate-500">—</td>
                    <td className="py-1.5 px-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openInTrigLab(0);
                        }}
                        className="px-2 py-0.5 rounded border border-slate-700 bg-slate-900 hover:border-cyan-500/60 hover:text-cyan-200 text-[10px] text-slate-300 cursor-pointer transition"
                      >
                        {t("Analisar", "Analyze")} ∿
                      </button>
                    </td>
                  </tr>
                )}
                {rows.map((d) => {
                  const isActive = active === d.a;
                  return (
                    <tr
                      key={d.a}
                      onClick={() => patchContinuousDynamics({ focusLayer: d.a })}
                      className={`border-b border-slate-800/70 cursor-pointer transition ${
                        isActive
                          ? "bg-cyan-950/60 text-cyan-100"
                          : "hover:bg-slate-800/40 text-slate-300"
                      }`}
                    >
                      <td className="py-1.5 px-2 text-left whitespace-nowrap">
                        <span style={{ color: d.color }} className="font-semibold">
                          ● {fmt(d.a)}
                        </span>
                      </td>
                      {isPerp && (
                        <td className="py-1.5 px-2 text-right whitespace-nowrap text-slate-300">
                          {deg(d.ownAngle)}
                        </td>
                      )}
                      <td className="py-1.5 px-2 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            patchContinuousDynamics({ focusLayer: d.a });
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            openInTrigLab(d.a);
                          }}
                          title={t(
                            `Selecionar ponteiro a=${fmt(d.a)} (${deg(d.angle)}). Duplo clique ou botão "Analisar" abre Trigonometria & Spin.`,
                            `Select pointer a=${fmt(d.a)} (${deg(d.angle)}). Double-click or "Analyze" opens Trigonometry & Spin.`,
                          )}
                          className="px-1.5 py-0.5 rounded border border-cyan-500/30 bg-cyan-950/40 hover:bg-cyan-900/60 text-cyan-200 cursor-pointer transition"
                        >
                          {deg(d.angle)}
                        </button>
                      </td>
                      {!isPerp && compare && (
                        <td className="py-1.5 px-2 text-right text-slate-400 whitespace-nowrap">
                          {d.ref ? `${(d.ref.k % 4) * 90}°` : "—"}
                        </td>
                      )}
                      <td
                        className="py-1.5 px-2 text-right whitespace-nowrap"
                        style={{ color: !isPerp && d.multiple ? "#61edbd" : undefined }}
                      >
                        {isPerp && d.perpStep
                          ? fmtLocale(d.perpStep.harmonicH, en, 4)
                          : fmt(x / d.a)}
                      </td>
                      <td className="py-1.5 px-2 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openInTrigLab(d.a);
                          }}
                          className="px-2 py-0.5 rounded border border-slate-700 bg-slate-900 hover:border-cyan-500/60 hover:text-cyan-200 text-[10px] text-slate-300 cursor-pointer transition"
                          title={t("Analisar trigonometria", "Analyze trigonometry")}
                        >
                          {t("Analisar", "Analyze")} ∿
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-[10.5px] text-slate-400 mt-1.5">
            {t(
              "Verde indica x/a inteiro. Clique no ângulo para selecionar ou em Analisar ∿ para abrir o triângulo trigonométrico.",
              "Green means integer x/a. Click an angle to select or Analyze ∿ to open the trigonometric triangle.",
            )}
          </p>
        </div>
      </div>

      <p className="text-[11px] text-slate-400">
        {sync
          ? t(
              "A tabela acompanha n = ⌊x⌋. Selecione uma coluna para mudar o tempo.",
              "The table follows n = ⌊x⌋. Select a column to seek.",
            )
          : t(
              "Tempo independente da tabela. Ao sincronizar, a tabela vai para ⌊x⌋.",
              "Independent time. Enabling sync moves the table to ⌊x⌋.",
            )}{" "}
        {t(
          "Intervalo de 1 a 1000. A tabela de fases mostra ângulos locais em precisão integral.",
          "Range from 1 to 1000. The phase table shows local angles at full precision.",
        )}
      </p>
    </div>
  );
}
