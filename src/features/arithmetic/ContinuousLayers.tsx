import { useEffect, useMemo, useRef, useState } from "react";
import { MathView } from "../../components/MathView";
import { ContinuousChain } from "./ContinuousChain";
import {
  continuousPhase,
  syncedPhase,
  sampleLayers,
  maxTime,
  parseTime,
  type Grid,
} from "../../math/continuousLayers";
import { layerDials } from "../../math/layerRotation";
import {
  evaluateTrigonometry,
  extractContinuousPointers,
  getContinuousLayerColor,
} from "../../math/trigonometryLab";
import { useObservatory } from "../../state/ObservatoryContext";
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
    arithmeticRep,
  } = useObservatory();

  const {
    x,
    playing,
    speed,
    grid,
    resolution: res,
    lockTurns,
    showDelta,
    trail,
    compareDiscrete: compare,
    movingChain,
    focusLayer: focus,
    syncWithTable: sync,
  } = continuousDynamics;

  const [input, edit] = useState<string | null>(null);
  const [error, invalid] = useState(false);
  const [presetSelectValue, setPresetSelectValue] = useState("");
  const aligned = grid === "integer" && lockTurns;
  const lastColumn = useRef(n);
  const whole = Math.floor(x);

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
  const active = layers.includes(focus) ? focus : 1;
  const held = useMemo(() => layerDials(Math.floor(x)).dials, [x]);

  const rows = useMemo(() => {
    const rootX = Math.sqrt(Math.max(1, x));
    return layers.map((a) => {
      const p = aligned ? syncedPhase(a, x) : continuousPhase(a, x);
      const r = 18 + (96 * a) / rootX;
      const color = getContinuousLayerColor(a);
      const [cx, cy] = point(r, p.angle);
      const ref = Number.isInteger(a) ? held[a - 1] : undefined;
      return { ...p, a, r, color, cx, cy, ref };
    });
  }, [layers, x, aligned, held]);

  const current = rows.find((d) => d.a === active) ?? rows[0];
  const integerLayerCount = Math.floor(Math.sqrt(Math.max(1, x)));
  const partialZeta2 = useMemo(() => {
    let s = 0;
    for (let a = 1; a <= integerLayerCount; a++) s += 1 / (a * a);
    return s;
  }, [integerLayerCount]);

  // Full-precision continuous pointers for exact trigonometric preview & Lab handoff
  const fullPointers = useMemo(
    () =>
      extractContinuousPointers({
        x,
        grid,
        resolution: res,
        aligned,
        movingChain,
      }),
    [x, grid, res, aligned, movingChain]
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
        labelPt: `Dinâmica contínua (x = ${fmtLocale(x, false, 4)}, a = ${fmtLocale(targetLayerA, false, 4)})`,
        labelEn: `Continuous dynamics (x = ${fmtLocale(x, true, 4)}, a = ${fmtLocale(targetLayerA, true, 4)})`,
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
            className="inline-flex items-center gap-1"
            role="group"
            aria-label={t("Modelo contínuo", "Continuous model")}
          >
            <button
              type="button"
              className={segClass(!aligned)}
              aria-pressed={!aligned}
              onClick={() => patchContinuousDynamics({ lockTurns: false })}
            >
              {t("Harmônico original", "Original harmonic")}
            </button>
            <button
              type="button"
              className={segClass(aligned)}
              aria-pressed={aligned}
              onClick={() => patchContinuousDynamics({ lockTurns: true })}
            >
              {t("Sincronizado com os naturais", "Synced to integers")}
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
          {grid === "integer" && (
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

      {grid !== "integer" && (
        <p className="text-[11px] text-slate-400">
          {t(
            "Camadas amostradas usam o movimento harmônico. Selecione Inteiras para comparar com o modelo sincronizado.",
            "Sampled layers use harmonic motion. Select Integer to compare against the synced model.",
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
                  ● a={fmt(current.a)} · {deg(current.angle)}
                </span>
              )}
            </div>

            <svg
              viewBox="-146 -146 292 292"
              className="w-full max-h-[340px] block mx-auto"
              role="img"
              aria-label={t(
                "Fases orbitais contínuas",
                "Continuous orbital phases",
              )}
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
              {rows.map(({ a, r, cx, cy, color, ref, angle, age }) => {
                const selected = active === a;
                const pulse = Math.max(0, 1 - age / 0.22);
                const delta = Math.min(
                  Math.PI * 0.82,
                  aligned
                    ? (Math.floor((x - a * a) / a) +
                        ((whole + 1) % a === 0 ? x - whole : 0)) *
                        radians
                    : ((x - a * a) * radians) / a,
                );
                const [sx, sy] = point(r, angle - delta);
                return (
                  <g
                    key={a}
                    onClick={() => patchContinuousDynamics({ focusLayer: a })}
                    style={{ cursor: "pointer" }}
                  >
                    <title>
                      a = {fmt(a, 6)} · {deg(angle)}
                    </title>
                    <circle
                      r={r}
                      fill="none"
                      stroke={selected ? color : "#334155"}
                      strokeOpacity={
                        selected ? 0.65 : Math.min(0.8, 16 / rows.length)
                      }
                      strokeWidth="0.9"
                    />
                    {trail && delta > 0 && (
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
              <circle r="4.5" fill="#fbbf24" />
            </svg>

            <p className="text-[11px] text-slate-400">
              {t(
                "O halo dourado marca cada novo giro de 90°.",
                "Gold marks each new 90° turn.",
              )}{" "}
              {compare &&
                t(
                  "Círculos vazios mostram as fases retidas do discreto.",
                  "Hollow circles show held discrete phases.",
                )}
            </p>

            {/* Layer Legend matching LayerOrbitalPaths */}
            <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px]">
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
                  {d.multiple ? "●" : "○"} a={fmt(d.a)} · {deg(d.angle)}
                </button>
              ))}
              {rows.length > 12 && (
                <span className="text-slate-500">+{rows.length - 12}</span>
              )}
            </div>
          </div>

          {/* RIGHT: Vector Path (no floating counter inside!) */}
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
          />
        </div>
      </div>

      {/* Bottom Interactive Phase Table & Trigonometric Inspector Preview (Section 6) */}
      <div className="rounded-lg border border-slate-700/70 bg-[#080d16] p-3 grid grid-cols-1 lg:grid-cols-[minmax(240px,0.95fr)_minmax(290px,1.35fr)] gap-4 items-start">
        {/* Active layer summary + inline trig preview + "Analisar trigonometria" */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="font-mono text-sm" style={{ color: current.color }}>
              a = {fmt(active, 6)}
            </strong>
            <span className="font-mono text-[11px] text-slate-400">
              {aligned
                ? t("Giro entre inteiros", "Turn between integers")
                : "θ = (x − a²) · 90° / a"}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 font-mono">
            <div className="rounded-md bg-[#0e1521] border border-slate-800 px-2 py-1.5 text-center">
              <div className="text-[10px] text-slate-400">{t("Fase", "Phase")}</div>
              <div className="text-sm font-semibold text-white mt-0.5">
                {deg(current.angle)}
              </div>
            </div>
            <div className="rounded-md bg-[#0e1521] border border-slate-800 px-2 py-1.5 text-center">
              <div className="text-[10px] text-slate-400">{t("Nascimento", "Birth")}</div>
              <div className="text-sm font-semibold text-white mt-0.5">
                {fmt(active * active)}
              </div>
            </div>
            <div className="rounded-md bg-[#0e1521] border border-slate-800 px-2 py-1.5 text-center">
              <div className="text-[10px] text-slate-400">{t("Próximo giro", "Next turn")}</div>
              <div className="text-sm font-semibold text-white mt-0.5">
                {fmt(
                  active * active +
                    (Math.floor((x - active * active) / active + 1e-10) + 1) *
                      active,
                )}
              </div>
            </div>
          </div>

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
                  <th className="py-1.5 px-2 text-right font-medium">
                    {aligned ? t("Síncrona", "Synced") : t("Contínua", "Continuous")}
                  </th>
                  {compare && (
                    <th className="py-1.5 px-2 text-right font-medium">n = {whole}</th>
                  )}
                  <th className="py-1.5 px-2 text-right font-medium">x/a</th>
                  <th className="py-1.5 px-2 text-right font-medium">{t("Ação", "Action")}</th>
                </tr>
              </thead>
              <tbody>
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
                      {compare && (
                        <td className="py-1.5 px-2 text-right text-slate-400 whitespace-nowrap">
                          {d.ref ? `${(d.ref.k % 4) * 90}°` : "—"}
                        </td>
                      )}
                      <td
                        className="py-1.5 px-2 text-right whitespace-nowrap"
                        style={{ color: d.multiple ? "#61edbd" : undefined }}
                      >
                        {fmt(x / d.a)}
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
