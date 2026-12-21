import React, { useEffect, useMemo, useState } from "react";
import {
  COMMON_PERIOD_T,
  evaluateChordInterference,
  getSymmetricChords,
  sampleInterferenceCycles,
} from "../../math/symmetricChords";
import { MathView } from "../../components/MathView";

interface ChordInterferenceViewProps {
  n: number;
  en?: boolean;
}

export const ChordInterferenceView: React.FC<ChordInterferenceViewProps> = ({
  n,
  en = false,
}) => {
  const chords = useMemo(() => getSymmetricChords(n), [n]);

  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(0.5);
  const [timeT, setTimeT] = useState(0.42);
  const [useThetaAxis, setUseThetaAxis] = useState(false);
  const [cycles, setCycles] = useState(1);
  const [showTrail, setShowTrail] = useState(true);
  const [normalize, setNormalize] = useState(false);
  const [disabledPairs, setDisabledPairs] = useState<Set<number>>(() => new Set());
  const [compareN, setCompareN] = useState<number | null>(null);

  useEffect(() => {
    setDisabledPairs(new Set());
  }, [n]);

  const maxT = cycles * COMMON_PERIOD_T;

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setTimeT((prev) => {
        const next = prev + dt * speed;
        return next >= maxT ? next - maxT : next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, speed, maxT]);

  const snap = useMemo(
    () => evaluateChordInterference(chords, timeT, disabledPairs, normalize),
    [chords, timeT, disabledPairs, normalize]
  );

  const cycleData = useMemo(
    () => sampleInterferenceCycles(chords, cycles, 240, disabledPairs, normalize),
    [chords, cycles, disabledPairs, normalize]
  );

  // Optional comparison integer n2
  const compareChords = useMemo(
    () => (compareN !== null ? getSymmetricChords(compareN) : null),
    [compareN]
  );
  const compareWave = useMemo(
    () =>
      compareChords
        ? sampleInterferenceCycles(compareChords, cycles, 200, undefined, normalize)
        : null,
    [compareChords, cycles, normalize]
  );

  const t = (pt: string, eng: string) => (en ? eng : pt);

  // 1:1 Phasor Plane SVG geometry
  const pW = 340;
  const pH = 340;
  const pCx = pW / 2;
  const pCy = pH / 2;
  const maxAmp = Math.max(1, normalize ? 1 : Math.max(snap.activeCount, 1));
  const pScale = (pW * 0.41) / maxAmp;
  const toPX = (x: number) => pCx + x * pScale;
  const toPY = (y: number) => pCy - y * pScale;

  const trailPath = useMemo(() => {
    if (!showTrail || cycleData.samples.length < 2) return "";
    return cycleData.samples
      .map((s, i) => `${i === 0 ? "M" : "L"}${toPX(s.re).toFixed(1)},${toPY(s.im).toFixed(1)}`)
      .join(" ");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showTrail, cycleData.samples, maxAmp]);

  // Waveforms SVG geometry
  const wW = 460;
  const wH = 260;
  const wPadL = 38;
  const wPadR = 14;
  const wPadT = 16;
  const wPadB = 26;
  const wPlotW = wW - wPadL - wPadR;
  const wPlotH = wH - wPadT - wPadB;
  const waveMaxY = Math.max(1, cycleData.maxIntensity, cycleData.maxModulus, maxAmp);
  const toWX = (tVal: number) => wPadL + (tVal / Math.max(maxT, 1e-6)) * wPlotW;
  const toWY = (val: number) => wPadT + wPlotH * 0.58 - (val / (waveMaxY * 1.12)) * (wPlotH * 0.54);

  const makeWavePath = (
    samples: typeof cycleData.samples,
    getter: (s: (typeof cycleData.samples)[number]) => number
  ) =>
    samples
      .map((s, i) => `${i === 0 ? "M" : "L"}${toWX(s.t).toFixed(1)},${toWY(getter(s)).toFixed(1)}`)
      .join(" ");

  const toggleTerm = (pairIndex: number) => {
    setDisabledPairs((prev) => {
      const next = new Set(prev);
      if (next.has(pairIndex)) next.delete(pairIndex);
      else next.add(pairIndex);
      return next;
    });
  };

  return (
    <div
      data-testid="chord-interference-view"
      className="bg-[#0e121b] border border-slate-800/90 rounded-xl flex flex-col overflow-hidden"
    >
      {/* Header with explicit exploratory-model badge */}
      <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-slate-100">
            {t("Interferência das Cordas", "Chord Interference")}
          </span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-500/40">
            {t("Modelo matemático exploratório", "Exploratory mathematical model")}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            className={`px-2.5 py-0.5 rounded border cursor-pointer ${
              playing
                ? "bg-amber-500/20 border-amber-400/60 text-amber-200 font-semibold"
                : "bg-teal-500/15 border-teal-500/45 text-teal-200 hover:bg-teal-500/25"
            }`}
          >
            {playing ? t("⏸ Pausar", "⏸ Pause") : t("▶ Play", "▶ Play")}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setTimeT(0);
            }}
            className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:border-cyan-400 cursor-pointer"
          >
            {t("Reiniciar", "Reset")}
          </button>
          <button
            type="button"
            onClick={() => setUseThetaAxis((v) => !v)}
            className={`px-2 py-0.5 rounded border cursor-pointer ${
              useThetaAxis
                ? "bg-violet-500/20 border-violet-400/60 text-violet-200"
                : "bg-slate-900 border-slate-800 text-slate-300"
            }`}
          >
            {useThetaAxis ? "θ = √2·t" : "t"}
          </button>
          <button
            type="button"
            onClick={() => setNormalize((v) => !v)}
            className={`px-2 py-0.5 rounded border cursor-pointer ${
              normalize
                ? "bg-cyan-500/20 border-cyan-400/60 text-cyan-200"
                : "bg-slate-900 border-slate-800 text-slate-400"
            }`}
          >
            {normalize ? "1/M ✓" : "1/M"}
          </button>
          <button
            type="button"
            onClick={() => setShowTrail((v) => !v)}
            className={`px-2 py-0.5 rounded border cursor-pointer ${
              showTrail
                ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-200"
                : "bg-slate-900 border-slate-800 text-slate-400"
            }`}
          >
            {t("Trajetória", "Trail")}
          </button>
        </div>
      </div>

      {/* Formula + Parameter Sliders + Compare n2 */}
      <div className="px-3.5 py-2 bg-slate-950/75 border-b border-slate-800/70 space-y-2 text-[11px] font-mono">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <MathView
            math={`\\Psi_{${n}}(t) = ${normalize ? `\\frac{1}{${Math.max(1, snap.activeCount)}}` : ""}\\sum_{(a,b)} e^{i\\,k\\sqrt{2}\\,t} = ${normalize ? `\\frac{1}{${Math.max(1, snap.activeCount)}}` : ""}\\sum e^{i\\,k\\theta}, \\quad k = |b-a|,\\; \\theta = \\sqrt{2}\\,t`}
            className="text-cyan-200 text-xs"
          />
          <span className="text-slate-400 text-[10.5px]">
            T = 2π/√2 ≈ {COMMON_PERIOD_T.toFixed(4)}
            {snap.fundamentalPeriodT !== null && snap.nonZeroGcd > 1
              ? ` · T_fund = T/${snap.nonZeroGcd} ≈ ${snap.fundamentalPeriodT.toFixed(4)}`
              : ""}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 items-center">
          <label className="flex items-center gap-2">
            <span className="text-slate-400 whitespace-nowrap">
              {useThetaAxis ? `θ=${snap.theta.toFixed(2)}` : `t=${timeT.toFixed(2)}`}
            </span>
            <input
              type="range"
              min={0}
              max={maxT}
              step={0.01}
              value={Math.min(maxT, timeT)}
              onChange={(e) => {
                setPlaying(false);
                setTimeT(parseFloat(e.target.value));
              }}
              className="flex-1 accent-cyan-400"
            />
          </label>
          <label className="flex items-center gap-2">
            <span className="text-slate-400">{t("Vel.", "Speed")}: {speed.toFixed(2)}×</span>
            <input
              type="range"
              min={0.1}
              max={2.5}
              step={0.05}
              value={speed}
              onChange={(e) => setSpeed(parseFloat(e.target.value))}
              className="flex-1 accent-teal-400"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span className="text-slate-400">{t("Ciclos:", "Cycles:")}</span>
            {[1, 2, 3].map((cy) => (
              <button
                key={cy}
                type="button"
                onClick={() => setCycles(cy)}
                className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                  cycles === cy
                    ? "bg-cyan-500/20 border-cyan-400/60 text-cyan-200"
                    : "bg-slate-900 border-slate-800 text-slate-400"
                }`}
              >
                {cy}
              </button>
            ))}
          </label>
          <label className="flex items-center gap-1.5">
            <span className="text-slate-400">{t("Comparar n₂:", "Compare n₂:")}</span>
            <input
              type="number"
              min={1}
              max={500}
              placeholder="ex: 30"
              value={compareN ?? ""}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                setCompareN(Number.isFinite(v) && v >= 1 ? v : null);
              }}
              className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-300 outline-none"
            />
            {compareN !== null && (
              <button
                type="button"
                onClick={() => setCompareN(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            )}
          </label>
        </div>
      </div>

      {/* Main Dual Stage: Left = 1:1 Phasor Superposition, Right = Waveforms */}
      <div className="p-3 bg-[#060919] grid grid-cols-1 lg:grid-cols-[minmax(280px,0.9fr)_minmax(0,1.2fr)] gap-3 items-start">
        {/* Left: 1:1 Phasor Plane */}
        <div className="bg-[#0a0f1d] border border-slate-800/80 rounded-lg p-2 space-y-1.5">
          <div className="flex items-center justify-between text-[10.5px] font-mono px-1">
            <span className="text-cyan-300 font-semibold">
              {t("Superposição Vetorial (1:1)", "Vector Superposition (1:1)")}
            </span>
            <span className="text-slate-400">|Ψ| = {snap.modulus.toFixed(3)}</span>
          </div>
          <svg viewBox={`0 0 ${pW} ${pH}`} className="w-full aspect-square block">
            <rect width={pW} height={pH} fill="#060919" />
            <line x1={8} y1={pCy} x2={pW - 8} y2={pCy} stroke="rgba(148,163,184,0.35)" />
            <line x1={pCx} y1={8} x2={pCx} y2={pH - 8} stroke="rgba(148,163,184,0.35)" />
            {/* Reference modulus circles */}
            <circle cx={pCx} cy={pCy} r={maxAmp * pScale} fill="none" stroke="rgba(148,163,184,0.18)" strokeDasharray="3 4" />
            <circle cx={pCx} cy={pCy} r={maxAmp * 0.5 * pScale} fill="none" stroke="rgba(148,163,184,0.12)" strokeDasharray="3 4" />

            {/* Persistent trajectory of Ψ_n(t) */}
            {trailPath && (
              <path d={trailPath} fill="none" stroke="#38bdf8" strokeWidth={1.3} opacity={0.42} />
            )}

            {/* Tip-to-tail phasor chain */}
            {snap.terms.map((term) => (
              <g key={`ph-${term.pairIndex}`}>
                <line
                  x1={toPX(term.fromX)}
                  y1={toPY(term.fromY)}
                  x2={toPX(term.toX)}
                  y2={toPY(term.toY)}
                  stroke={term.isStatic ? "#a3e635" : term.color}
                  strokeWidth={term.isStatic ? 2.4 : 1.8}
                  strokeDasharray={term.isStatic ? "4 2" : undefined}
                />
                <circle
                  cx={toPX(term.toX)}
                  cy={toPY(term.toY)}
                  r={2.5}
                  fill={term.isStatic ? "#a3e635" : term.color}
                />
              </g>
            ))}

            {/* Resultant vector Ψ_n(t) */}
            <line
              x1={pCx}
              y1={pCy}
              x2={toPX(snap.re)}
              y2={toPY(snap.im)}
              stroke="#2dd4bf"
              strokeWidth={2.6}
            />
            <circle cx={toPX(snap.re)} cy={toPY(snap.im)} r={4.8} fill="#2dd4bf" stroke="#060919" strokeWidth={1.3} />
            <circle cx={pCx} cy={pCy} r={3} fill="#e2e8f0" />
            <text x={pW - 10} y={pCy - 6} textAnchor="end" fill="#94a3b8" fontSize="9.5" fontFamily="'JetBrains Mono', monospace">
              Re
            </text>
            <text x={pCx + 7} y={16} fill="#94a3b8" fontSize="9.5" fontFamily="'JetBrains Mono', monospace">
              Im
            </text>
          </svg>
        </div>

        {/* Right: Waveforms + Min/Max Readout + Term Toggles */}
        <div className="space-y-2.5">
          <div className="bg-[#0a0f1d] border border-slate-800/80 rounded-lg p-2 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono px-1">
              <span className="text-slate-200 font-semibold">
                Re · Im · |Ψ| · |Ψ|² {compareN ? `vs |Ψ_${compareN}|` : ""}
              </span>
              <span className="text-slate-400">
                min |Ψ|={cycleData.minModulus.toFixed(3)} · max |Ψ|={cycleData.maxModulus.toFixed(3)}
              </span>
            </div>
            <svg viewBox={`0 0 ${wW} ${wH}`} className="w-full h-56 block">
              <rect width={wW} height={wH} fill="#060919" />
              <line x1={wPadL} y1={toWY(0)} x2={wPadL + wPlotW} y2={toWY(0)} stroke="rgba(148,163,184,0.35)" />
              <line x1={wPadL} y1={wPadT} x2={wPadL} y2={wPadT + wPlotH} stroke="rgba(148,163,184,0.35)" />

              {/* Re, Im, |Ψ|, |Ψ|² */}
              <path d={makeWavePath(cycleData.samples, (s) => s.re)} fill="none" stroke="#60a5fa" strokeWidth={1.2} opacity={0.7} />
              <path d={makeWavePath(cycleData.samples, (s) => s.im)} fill="none" stroke="#c084fc" strokeWidth={1.2} opacity={0.7} />
              <path d={makeWavePath(cycleData.samples, (s) => s.intensity)} fill="none" stroke="#fbbf24" strokeWidth={1.4} opacity={0.75} />
              <path d={makeWavePath(cycleData.samples, (s) => s.modulus)} fill="none" stroke="#2dd4bf" strokeWidth={2} />

              {/* Optional comparison |Ψ_{n2}| */}
              {compareWave && (
                <path
                  d={makeWavePath(compareWave.samples, (s) => s.modulus)}
                  fill="none"
                  stroke="#fb7185"
                  strokeWidth={1.6}
                  strokeDasharray="5 3"
                />
              )}

              {/* Live time cursor */}
              <line
                x1={toWX(timeT)}
                y1={wPadT}
                x2={toWX(timeT)}
                y2={wPadT + wPlotH}
                stroke="#ffffff"
                strokeWidth={1.1}
                strokeDasharray="3 3"
                opacity={0.7}
              />
              <text x={wPadL + wPlotW} y={wH - 6} textAnchor="end" fill="#94a3b8" fontSize="9.5" fontFamily="'JetBrains Mono', monospace">
                {useThetaAxis ? `θ ∈ [0, ${(2 * cycles).toFixed(0)}π]` : `t ∈ [0, ${maxT.toFixed(2)}]`}
              </text>
            </svg>
            <div className="flex flex-wrap items-center gap-3 px-1 text-[10px] font-mono text-slate-400">
              <span><span className="text-teal-300">━</span> |Ψ|={snap.modulus.toFixed(3)}</span>
              <span><span className="text-amber-300">━</span> |Ψ|²={snap.intensity.toFixed(3)}</span>
              <span><span className="text-blue-400">━</span> Re={snap.re.toFixed(3)}</span>
              <span><span className="text-purple-400">━</span> Im={snap.im.toFixed(3)}</span>
              {compareN && <span><span className="text-rose-400">╌</span> |Ψ_{compareN}|</span>}
            </div>
          </div>

          {/* Individual Term Toggles (amplitudes = 1, ω = k√2, static for k = 0) */}
          <div className="bg-slate-950/75 border border-slate-800 rounded-lg p-2.5 space-y-1.5 font-mono text-[11px]">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              {t("Termos ativos (amplitude unitária · ω = k√2)", "Active terms (unit amplitude · ω = k√2)")}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {chords.map((ch) => {
                const active = !disabledPairs.has(ch.pairIndex);
                return (
                  <button
                    key={`term-${ch.a}-${ch.b}`}
                    type="button"
                    onClick={() => toggleTerm(ch.pairIndex)}
                    className={`px-2 py-0.5 rounded border cursor-pointer transition ${
                      active
                        ? ch.k === 0
                          ? "bg-lime-500/20 border-lime-400/60 text-lime-200"
                          : "bg-cyan-500/15 border-cyan-500/45 text-cyan-100"
                        : "bg-slate-900 border-slate-800 text-slate-500 line-through"
                    }`}
                  >
                    ({ch.a},{ch.b}) · k={ch.k} {ch.k === 0 ? "(estático)" : `· ω=${ch.exactLabel}`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Explicit Epistemological Disclaimer */}
      <div className="px-3.5 py-2 border-t border-slate-800/70 bg-[#0a0d14] text-[11px] text-slate-400 leading-relaxed">
        {t(
          "Modelo matemático exploratório: amplitudes são unitárias (distintas do comprimento geométrico k√2), √2 atua apenas como escala comum de frequência angular (θ = √2 t) e esta visualização não explica a primalidade nem a distribuição dos números primos.",
          "Exploratory mathematical model: amplitudes are unit (distinct from geometric chord length k√2), √2 acts solely as a common angular frequency scale (θ = √2 t), and this visualization does not explain primality or prime distribution."
        )}
      </div>
    </div>
  );
};
