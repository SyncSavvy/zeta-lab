import React from "react";
import {
  formatUnitComplex,
  type OrbitalAngleMode,
  type OrbitalDisplayValues,
} from "../../math/continuousOrbitalModes";

export interface ContinuousOscillatorCardItem {
  a: number;
  color: string;
  multiple: boolean;
  orbital: OrbitalDisplayValues;
  mathLength?: number;
  /** Optional exact/formatted length label (e.g. "9√2", "√2/3", "0") */
  mathLengthLabel?: string;
  /** Optional proportional arrow scale in [0, 1] relative to max active length */
  proportionalScale?: number;
}

interface ContinuousOscillatorCardsProps {
  items: ContinuousOscillatorCardItem[];
  activeLayer: number;
  onSelectLayer: (a: number) => void;
  angleMode: OrbitalAngleMode;
  en: boolean;
}

const fmt = (v: number, en: boolean, digits = 2) => {
  const clean = Math.abs(v) < 1e-8 ? 0 : v;
  const s = String(+clean.toFixed(digits));
  return en ? s : s.replace(".", ",");
};

const degStr = (degVal: number, en: boolean) => `${fmt(degVal, en, 2)}°`;

export const ContinuousOscillatorCards: React.FC<ContinuousOscillatorCardsProps> = ({
  items,
  activeLayer,
  onSelectLayer,
  angleMode,
  en,
}) => {
  const t = (pt: string, eng: string) => (en ? eng : pt);

  const modeBadge =
    angleMode === "own"
      ? t("Fase própria φₐ(x)", "Own phase φₐ(x)")
      : angleMode === "absolute"
      ? t("Orientação absoluta Θₐ(x)", "Absolute orientation Θₐ(x)")
      : t("Relativa à anterior αₐ(x)", "Relative to previous αₐ(x)");

  return (
    <section
      data-testid="continuous-oscillator-cards"
      className="rounded-lg border border-slate-700/70 bg-[#080d16] p-3 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="text-xs font-semibold tracking-wide text-slate-100">
            {t("Cartões individuais dos osciladores", "Individual oscillator cards")}
          </h4>
          <span className="px-1.5 py-0.5 rounded bg-cyan-500/12 border border-cyan-500/35 font-mono text-[10px] text-cyan-200">
            {modeBadge}
          </span>
        </div>
        <span className="font-mono text-[10.5px] text-slate-400">
          {items.length} {t("camadas ativas · clique para destacar", "active layers · click to highlight")}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 gap-2 max-h-80 overflow-y-auto pr-0.5">
        {items.map(({ a, color, multiple, orbital, mathLength, mathLengthLabel, proportionalScale }) => {
          const selected = activeLayer === a;
          const rOuter = 26;
          const arrowR =
            proportionalScale !== undefined
              ? Math.max(0, Math.min(1, proportionalScale)) * rOuter
              : rOuter;
          const angle = orbital.displayAngleRad;
          const tipX = arrowR * Math.cos(angle);
          const tipY = -arrowR * Math.sin(angle);
          const sweep = Math.min(Math.PI * 0.78, orbital.trailDeltaRad);
          const startX = arrowR * Math.cos(angle - sweep);
          const startY = -arrowR * Math.sin(angle - sweep);
          const complexStr = formatUnitComplex(angle, en);
          const angleDegCss = -(angle * 180) / Math.PI;

          return (
            <button
              key={a}
              type="button"
              onClick={() => onSelectLayer(a)}
              aria-pressed={selected}
              className={`rounded-lg p-2 font-mono text-[10.5px] text-left cursor-pointer transition flex flex-col items-center gap-1 ${
                selected
                  ? "bg-[#111e33] ring-1 ring-white/80"
                  : multiple
                  ? "bg-cyan-950/35 hover:bg-cyan-950/55"
                  : "bg-[#0c1320] hover:bg-[#111b2d]"
              }`}
              style={{
                border: `1px solid ${selected ? color : multiple ? "rgba(56,189,248,0.4)" : "rgba(51,65,85,0.65)"}`,
              }}
            >
              {/* Header: layer index + complex vector */}
              <div className="w-full flex items-center justify-between gap-1 text-[10.5px]">
                <span className="font-semibold flex items-center gap-1" style={{ color }}>
                  <span>{multiple ? "●" : "○"}</span>
                  <span>a={fmt(a, en, 3)}</span>
                </span>
                <span className="text-slate-200 truncate" title={`e^(iθ) = ${complexStr}`}>
                  {complexStr}
                </span>
              </div>

              {/* Mini circular dial matching Discrete Dynamics card style */}
              <svg viewBox="-34 -34 68 68" className="w-16 h-16 block" aria-hidden="true">
                <circle r={rOuter} fill="#070b13" stroke={selected ? color : "#40506a"} strokeWidth={selected ? 1.4 : 1} />
                <path d="M-30 0H30 M0 -30V30" stroke="#334155" strokeWidth="0.7" />
                {proportionalScale !== undefined && arrowR > 1.5 && arrowR < rOuter - 1 && (
                  <circle r={arrowR} fill="none" stroke={color} strokeOpacity="0.35" strokeWidth="0.8" strokeDasharray="2 2" />
                )}
                {sweep > 0.01 && arrowR > 1.5 && (
                  <path
                    d={`M ${startX.toFixed(1)} ${startY.toFixed(1)} A ${arrowR.toFixed(1)} ${arrowR.toFixed(1)} 0 0 0 ${tipX.toFixed(1)} ${tipY.toFixed(1)}`}
                    fill="none"
                    stroke={color}
                    strokeWidth="2.1"
                    opacity="0.55"
                  />
                )}
                {arrowR < 1.2 ? (
                  <circle r="3" fill={color} stroke="#ffffff" strokeWidth="0.8" />
                ) : (
                  <g transform={`rotate(${angleDegCss.toFixed(3)})`}>
                    <line x1="0" y1="0" x2={arrowR} y2="0" stroke={color} strokeWidth="2.1" strokeLinecap="round" />
                    {arrowR >= 6 ? (
                      <path d={`M${arrowR - 6} -3.8 L${arrowR + 1} 0 L${arrowR - 6} 3.8 Z`} fill={color} />
                    ) : (
                      <circle cx={arrowR} cy={0} r="2.2" fill={color} />
                    )}
                  </g>
                )}
                <circle r="2" fill="#fbbf24" />
              </svg>

              {/* Angles (Own φ and Absolute Θ) */}
              <div className="w-full space-y-0.5 text-[9.5px] leading-tight text-slate-300 tabular-nums">
                <div className="flex items-center justify-between">
                  <span className={angleMode === "own" ? "text-cyan-300 font-semibold" : "text-slate-400"}>
                    φ: {degStr(orbital.ownDeg, en)}
                  </span>
                  <span className={angleMode === "absolute" ? "text-amber-300 font-semibold" : "text-slate-400"}>
                    Θ: {degStr(orbital.absoluteDeg, en)}
                  </span>
                </div>
                {angleMode === "relative" && (
                  <div className="text-center text-teal-300 font-semibold">
                    α: {degStr(orbital.relativeDeg, en)}
                  </div>
                )}
                <div className="flex items-center justify-between text-slate-400 pt-0.5 border-t border-slate-800/80">
                  <span>{t("v=", "t=")}{fmt(orbital.turns, en, 2)}</span>
                  <span>T={fmt(orbital.ownPeriod, en, 2)}</span>
                  <span>x₀={fmt(orbital.birthX, en, 2)}</span>
                </div>
                {mathLength !== undefined && (
                  <div className="text-center text-cyan-300 font-semibold truncate">
                    {mathLengthLabel
                      ? `L=${mathLengthLabel} (${fmt(mathLength, en, 2)})`
                      : `L=${fmt(mathLength, en, 4)}`}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
