import React, { useEffect, useMemo, useState } from "react";
import {
  computeLayersLcm,
  evaluateLayerCell,
  evaluateLayerPulses,
  getLayerColor,
} from "../../math/arithmeticLayers";

interface ArithmeticLayersWavePanelProps {
  startN: number;
  endN: number;
  maxLayer: number;
  selectedColumn: number | null;
  en: boolean;
  onSelectNatural: (n: number) => void;
}

export const ArithmeticLayersWavePanel: React.FC<ArithmeticLayersWavePanelProps> = ({
  startN,
  endN,
  maxLayer,
  selectedColumn,
  en,
  onSelectNatural,
}) => {
  const t = (pt: string, eng: string) => (en ? eng : pt);

  const [activeLayers, setActiveLayers] = useState<number[]>([2, 3, 4, 5]);
  const [customLayerInput, setCustomLayerInput] = useState("");
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(280);

  // Keep wave window responsive (cap visual span to 120 columns starting near startN or selectedColumn)
  const windowSpan = Math.min(Math.max(endN - startN + 1, 1), 90);
  const [windowStart, setWindowStart] = useState<number>(startN);

  useEffect(() => {
    setWindowStart(startN);
  }, [startN, endN]);

  const windowEnd = Math.min(endN, windowStart + windowSpan - 1);
  const [cursorN, setCursorN] = useState<number>(() =>
    selectedColumn && selectedColumn >= windowStart && selectedColumn <= windowEnd
      ? selectedColumn
      : Math.min(12, windowEnd)
  );

  useEffect(() => {
    if (selectedColumn !== null && selectedColumn >= windowStart && selectedColumn <= windowEnd) {
      setCursorN(selectedColumn);
    }
  }, [selectedColumn, windowStart, windowEnd]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setCursorN((prev) => (prev >= windowEnd ? windowStart : prev + 1));
    }, speedMs);
    return () => window.clearInterval(id);
  }, [playing, speedMs, windowStart, windowEnd]);

  const availableQuickLayers = useMemo(() => {
    const cap = Math.min(Math.max(maxLayer, 6), 12);
    return Array.from({ length: cap - 1 }, (_, i) => i + 2);
  }, [maxLayer]);

  const sortedLayers = useMemo(
    () => [...activeLayers].sort((a, b) => a - b),
    [activeLayers]
  );

  const pulses = useMemo(
    () => evaluateLayerPulses(sortedLayers, windowStart, windowEnd),
    [sortedLayers, windowStart, windowEnd]
  );

  const lcmBig = useMemo(() => computeLayersLcm(sortedLayers), [sortedLayers]);
  const maxSelectedLayer = sortedLayers.length > 0 ? sortedLayers[sortedLayers.length - 1] : 2;
  const fullBirthThreshold = maxSelectedLayer * maxSelectedLayer;

  const coincidenceCount = useMemo(
    () => pulses.filter((p) => p.isCoincidence).length,
    [pulses]
  );
  const fullCoincidenceCount = useMemo(
    () => pulses.filter((p) => p.isFullCoincidence).length,
    [pulses]
  );

  const currentPulse = useMemo(
    () => pulses.find((p) => p.n === cursorN) ?? pulses[0] ?? null,
    [pulses, cursorN]
  );

  const toggleLayer = (a: number) => {
    setActiveLayers((prev) =>
      prev.includes(a)
        ? prev.length > 1
          ? prev.filter((x) => x !== a)
          : prev
        : [...prev, a]
    );
  };

  const addCustomLayer = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.floor(Number(customLayerInput));
    if (Number.isFinite(val) && val >= 2 && val <= Math.max(maxLayer, 200)) {
      if (!activeLayers.includes(val)) setActiveLayers((prev) => [...prev, val]);
      setCustomLayerInput("");
    }
  };

  // SVG Layout metrics
  const count = Math.max(1, pulses.length);
  const svgW = 920;
  const leftPad = 68;
  const rightPad = 20;
  const trackW = svgW - leftPad - rightPad;
  const colStep = trackW / count;
  const layerRowH = 26;
  const topTracksH = sortedLayers.length * layerRowH + 16;
  const sumTrackH = 74;
  const linearTrackH = 78;
  const totalH = topTracksH + sumTrackH + linearTrackH + 56;

  const xOfIndex = (i: number) => leftPad + (i + 0.5) * colStep;
  const maxSum = Math.max(2, sortedLayers.length);

  // Linear chord growth comparison for the smallest active layer
  const referenceLayer = sortedLayers[0] ?? 2;
  const refOccupied = useMemo(() => {
    const pts: { idx: number; n: number; k: number; d: number }[] = [];
    pulses.forEach((p, idx) => {
      const c = evaluateLayerCell(p.n, referenceLayer);
      if (c.state === "occupied" && c.k !== null && c.d !== null) {
        pts.push({ idx, n: p.n, k: c.k, d: c.d });
      }
    });
    return pts;
  }, [pulses, referenceLayer]);

  const maxRefD = Math.max(1, ...refOccupied.map((p) => p.d));

  return (
    <div className="bg-[#0e1521] border border-[#233044] rounded-xl p-4 space-y-3">
      {/* Header + Exploratory Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold text-slate-100">
            {t("Modo de Ondas e Periodicidade das Camadas", "Layer Periodicity & Pulse Mode")}
          </h3>
          <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-[10px] font-mono">
            {t("Analogia exploratória", "Exploratory analogy")}
          </span>
        </div>

        {/* Playback controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className={`px-2.5 py-1 rounded-md border cursor-pointer transition ${
              playing
                ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                : "bg-cyan-500/15 border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/25"
            }`}
          >
            {playing ? t("⏸ Pausar", "⏸ Pause") : t("▶ Animar naturais", "▶ Animate naturals")}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setCursorN(windowStart);
            }}
            className="px-2 py-1 rounded-md bg-slate-900 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            {t("Reiniciar", "Reset")}
          </button>
          <label className="flex items-center gap-1.5 text-slate-400">
            <span>{t("Ritmo", "Pace")}</span>
            <select
              value={speedMs}
              onChange={(e) => setSpeedMs(Number(e.target.value))}
              className="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-slate-200"
            >
              <option value={550}>0.5×</option>
              <option value={280}>1×</option>
              <option value={120}>2×</option>
              <option value={60}>4×</option>
            </select>
          </label>
        </div>
      </div>

      {/* Layer Selector + Exact LCM Metrics */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#090f1a] border border-slate-800/90 rounded-lg px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-mono text-slate-400 mr-1">
            {t("Camadas:", "Layers:")}
          </span>
          {availableQuickLayers.map((a) => {
            const on = activeLayers.includes(a);
            const color = getLayerColor(a);
            return (
              <button
                key={a}
                type="button"
                onClick={() => toggleLayer(a)}
                className={`px-2 py-0.5 rounded font-mono text-[11px] border cursor-pointer transition ${
                  on
                    ? "text-white font-semibold"
                    : "bg-slate-950/70 border-slate-800 text-slate-500 hover:text-slate-300"
                }`}
                style={
                  on
                    ? {
                        backgroundColor: `${color}26`,
                        borderColor: `${color}88`,
                      }
                    : undefined
                }
              >
                a={a}
              </button>
            );
          })}
          <form onSubmit={addCustomLayer} className="inline-flex items-center gap-1 ml-1">
            <input
              type="text"
              inputMode="numeric"
              value={customLayerInput}
              onChange={(e) => setCustomLayerInput(e.target.value)}
              placeholder="+a"
              aria-label={t("Adicionar camada", "Add layer")}
              className="w-12 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-200 font-mono text-[11px]"
            />
          </form>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-300">
          <span>
            {t("MMC", "LCM")}({sortedLayers.join(",")}) ={" "}
            <strong className="text-cyan-300">{lcmBig.toString()}</strong>
          </span>
          <span>
            {t("Coincidências (≥2)", "Coincidences (≥2)")}:{" "}
            <strong className="text-amber-300">{coincidenceCount}</strong>
          </span>
          <span>
            {t("Totais", "Full")}:{" "}
            <strong className="text-emerald-300">{fullCoincidenceCount}</strong>
          </span>
          {endN - startN + 1 > windowSpan && (
            <label className="flex items-center gap-1.5 text-slate-400">
              <span>{t("Janela", "Window")}</span>
              <input
                type="range"
                min={startN}
                max={Math.max(startN, endN - windowSpan + 1)}
                value={windowStart}
                onChange={(e) => setWindowStart(Number(e.target.value))}
                className="w-24 accent-cyan-400"
              />
              <span className="text-slate-200">
                {windowStart}–{windowEnd}
              </span>
            </label>
          )}
        </div>
      </div>

      {/* Synchronized Pulse + Superposition + Linear Growth Comparison SVG */}
      <div className="overflow-x-auto bg-[#080d16] border border-slate-800/90 rounded-lg p-2">
        <svg
          viewBox={`0 0 ${svgW} ${totalH}`}
          className="w-full min-w-[640px] block select-none"
          role="img"
          aria-label={t("Pulsos discretos das camadas aritméticas", "Discrete occupation pulses of arithmetic layers")}
        >
          {/* Cursor highlight column */}
          {pulses.map((p, idx) => {
            if (p.n !== cursorN) return null;
            const x = xOfIndex(idx);
            return (
              <rect
                key="cursor"
                x={x - colStep / 2}
                y={4}
                width={colStep}
                height={totalH - 22}
                fill="#38bdf8"
                fillOpacity="0.11"
                stroke="#38bdf8"
                strokeOpacity="0.55"
                strokeWidth="1"
              />
            );
          })}

          {/* 1. Individual discrete pulse tracks P_a(n) */}
          {sortedLayers.map((a, rowIdx) => {
            const yBase = 18 + rowIdx * layerRowH + 14;
            const color = getLayerColor(a);
            const birth = a * a;
            return (
              <g key={a}>
                <text
                  x={8}
                  y={yBase - 2}
                  fill={color}
                  fontSize="10.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  a={a} (T={a})
                </text>
                <line
                  x1={leftPad}
                  y1={yBase}
                  x2={svgW - rightPad}
                  y2={yBase}
                  stroke="#1e293b"
                  strokeWidth="1"
                />
                {pulses.map((p, idx) => {
                  const x = xOfIndex(idx);
                  const isHit = p.activeLayers.includes(a);
                  const isBirth = p.n === birth;
                  if (!isHit) {
                    return (
                      <circle
                        key={p.n}
                        cx={x}
                        cy={yBase}
                        r={p.n < birth ? 0.7 : 1.1}
                        fill={p.n < birth ? "#1e293b" : "#334155"}
                      />
                    );
                  }
                  return (
                    <g
                      key={p.n}
                      className="cursor-pointer"
                      onClick={() => {
                        setCursorN(p.n);
                        onSelectNatural(p.n);
                      }}
                    >
                      <line
                        x1={x}
                        y1={yBase}
                        x2={x}
                        y2={yBase - 14}
                        stroke={isBirth ? "#fbbf24" : color}
                        strokeWidth={Math.min(3, Math.max(1.6, colStep * 0.28))}
                      />
                      <circle
                        cx={x}
                        cy={yBase - 14}
                        r={isBirth ? 3.5 : 2.3}
                        fill={isBirth ? "#fbbf24" : color}
                      />
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* 2. Superposition track: S(n) = sum P_a(n) */}
          {(() => {
            const sumTop = topTracksH + 14;
            const sumBottom = sumTop + sumTrackH - 18;
            const barHMax = sumBottom - sumTop;
            return (
              <g>
                <text
                  x={8}
                  y={sumTop + 10}
                  fill="#e2e8f0"
                  fontSize="10.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  Σ P_a(n)
                </text>
                <text
                  x={8}
                  y={sumTop + 23}
                  fill="#64748b"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {t("Sobreposição", "Superposition")}
                </text>
                <line
                  x1={leftPad}
                  y1={sumBottom}
                  x2={svgW - rightPad}
                  y2={sumBottom}
                  stroke="#334155"
                  strokeWidth="1"
                />
                {pulses.map((p, idx) => {
                  const x = xOfIndex(idx);
                  const h = p.sum > 0 ? (p.sum / maxSum) * barHMax : 0;
                  const fill = p.isFullCoincidence
                    ? "#fbbf24"
                    : p.isCoincidence
                    ? "#38bdf8"
                    : "#475569";
                  return (
                    <g
                      key={p.n}
                      className="cursor-pointer"
                      onClick={() => {
                        setCursorN(p.n);
                        onSelectNatural(p.n);
                      }}
                    >
                      {h > 0 && (
                        <rect
                          x={x - Math.max(1.5, colStep * 0.34)}
                          y={sumBottom - h}
                          width={Math.max(3, colStep * 0.68)}
                          height={h}
                          rx="1.5"
                          fill={fill}
                          fillOpacity={p.isCoincidence ? 0.92 : 0.6}
                        />
                      )}
                      {p.isFullCoincidence && (
                        <text
                          x={x}
                          y={sumBottom - h - 4}
                          textAnchor="middle"
                          fill="#fde68a"
                          fontSize="8.5"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {p.n}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })()}

          {/* 3. Contrast panel: Linear growth D_a(a² + ak) = k√2 (non-periodic!) */}
          {(() => {
            const linTop = topTracksH + sumTrackH + 18;
            const linBottom = linTop + linearTrackH - 16;
            const hSpan = linBottom - linTop;
            const color = getLayerColor(referenceLayer);
            const pathStr = refOccupied
              .map(
                (pt, i) =>
                  `${i === 0 ? "M" : "L"}${xOfIndex(pt.idx).toFixed(1)},${(
                    linBottom -
                    (pt.d / maxRefD) * hSpan
                  ).toFixed(1)}`
              )
              .join(" ");
            return (
              <g>
                <text
                  x={8}
                  y={linTop + 10}
                  fill={color}
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  D_{referenceLayer}(n)
                </text>
                <text
                  x={8}
                  y={linTop + 22}
                  fill="#94a3b8"
                  fontSize="8.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  +√2 {t("linear", "linear")}
                </text>
                <line
                  x1={leftPad}
                  y1={linBottom}
                  x2={svgW - rightPad}
                  y2={linBottom}
                  stroke="#334155"
                  strokeWidth="1"
                />
                {pathStr && (
                  <path
                    d={pathStr}
                    fill="none"
                    stroke={color}
                    strokeWidth="1.6"
                    strokeDasharray="4 3"
                    strokeOpacity="0.85"
                  />
                )}
                {refOccupied.map((pt) => {
                  const cx = xOfIndex(pt.idx);
                  const cy = linBottom - (pt.d / maxRefD) * hSpan;
                  return (
                    <circle
                      key={pt.n}
                      cx={cx}
                      cy={cy}
                      r={pt.k === 0 ? 3.4 : 2.3}
                      fill={pt.k === 0 ? "#fbbf24" : color}
                    />
                  );
                })}
                {/* X-axis ticks */}
                {pulses.map((p, idx) => {
                  const tickEvery = count > 60 ? 10 : count > 35 ? 5 : 2;
                  if (idx !== 0 && p.n % tickEvery !== 0 && idx !== count - 1) return null;
                  return (
                    <text
                      key={`tick-${p.n}`}
                      x={xOfIndex(idx)}
                      y={linBottom + 15}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {p.n}
                    </text>
                  );
                })}
              </g>
            );
          })()}
        </svg>
      </div>

      {/* Live cursor readout + mathematical distinction */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono bg-[#090f1a] border border-slate-800/80 rounded-lg px-3 py-2">
        <div className="flex flex-wrap items-center gap-3 text-slate-300">
          <span>
            {t("Cursor", "Cursor")}: <strong className="text-white">n = {cursorN}</strong>
          </span>
          <span>
            {t("Camadas ativas", "Active layers")}:{" "}
            <strong className="text-cyan-300">
              {currentPulse && currentPulse.activeLayers.length > 0
                ? currentPulse.activeLayers.map((a) => `a=${a}`).join(", ")
                : t("nenhuma selecionada", "none selected")}
            </strong>
          </span>
          <span>
            {t("Limiar de coincidência total", "Full coincidence threshold")}: n ≥ {fullBirthThreshold}
          </span>
        </div>
        <input
          type="range"
          min={windowStart}
          max={windowEnd}
          value={cursorN}
          onChange={(e) => {
            const val = Number(e.target.value);
            setCursorN(val);
            onSelectNatural(val);
          }}
          aria-label={t("Percorrer naturais", "Scrub natural numbers")}
          className="w-40 accent-cyan-400"
        />
      </div>

      {/* Explicit scientific distinction & non-claim disclaimer */}
      <div className="text-[11px] text-slate-400 leading-relaxed border-l-2 border-amber-500/50 pl-3 space-y-1">
        <p>
          <strong className="text-slate-200">
            {t("Distinção matemática:", "Mathematical distinction:")}
          </strong>{" "}
          {t(
            `As ocupações P_a(n) ∈ {0, 1} formam trens de pulsos periódicos de período a após n = a² (com coincidências totais governadas por mmc(${sortedLayers.join(",")}) = ${lcmBig.toString()}), enquanto os comprimentos D_a(a² + ak) = k√2 crescem linearmente sem periodicidade (+√2 a cada ocupação).`,
            `Occupations P_a(n) ∈ {0, 1} form periodic discrete pulse trains of period a after n = a² (with full coincidences governed by lcm(${sortedLayers.join(",")}) = ${lcmBig.toString()}), whereas chord lengths D_a(a² + ak) = k√2 grow linearly without periodicity (+√2 per hit).`
          )}
        </p>
        <p className="text-slate-500">
          {t(
            "Nota científica: esta analogia ondulatória/periódica é um recurso visual exploratório sobre a divisibilidade clássica (a | n, n ≥ a²) e não constitui descoberta comprovada sobre a origem ou a distribuição dos números primos.",
            "Scientific note: this pulse/wave analogy is an exploratory visual representation of classical divisibility (a | n, n ≥ a²) and is not presented as a proven discovery explaining the origin or distribution of prime numbers."
          )}
        </p>
      </div>
    </div>
  );
};
