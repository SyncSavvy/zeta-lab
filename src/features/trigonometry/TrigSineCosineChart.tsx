import React from "react";
import {
  evaluateTrigonometry,
  type TrigEvaluation,
  type TrigPointerSnapshot,
} from "../../math/trigonometryLab";

interface TrigSineCosineChartProps {
  evaluation: TrigEvaluation;
  pointer: TrigPointerSnapshot;
  pointers: readonly TrigPointerSnapshot[];
  radius: number;
  en: boolean;
  onSelectPointer: (p: TrigPointerSnapshot) => void;
}

const fmt = (v: number, en: boolean, digits = 3) => {
  const clean = Math.abs(v) < 1e-10 ? 0 : v;
  const s = String(+clean.toFixed(digits));
  return en ? s : s.replace(".", ",");
};

export const TrigSineCosineChart: React.FC<TrigSineCosineChartProps> = ({
  evaluation,
  pointer,
  pointers,
  radius,
  en,
  onSelectPointer,
}) => {
  const t = (pt: string, eng: string) => (en ? eng : pt);

  const w = 520;
  const h = 172;
  const padL = 34;
  const padR = 16;
  const padT = 18;
  const padB = 26;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const midY = padT + innerH / 2;
  const ampY = innerH / 2 - 6;

  const xOfRad = (rad: number) => padL + (rad / (2 * Math.PI)) * innerW;
  const yOfVal = (val: number) => midY - val * ampY;

  const sinPath = Array.from({ length: 121 }, (_, i) => {
    const rad = (i / 120) * 2 * Math.PI;
    return `${i === 0 ? "M" : "L"}${xOfRad(rad).toFixed(1)},${yOfVal(Math.sin(rad)).toFixed(1)}`;
  }).join(" ");

  const cosPath = Array.from({ length: 121 }, (_, i) => {
    const rad = (i / 120) * 2 * Math.PI;
    return `${i === 0 ? "M" : "L"}${xOfRad(rad).toFixed(1)},${yOfVal(Math.cos(rad)).toFixed(1)}`;
  }).join(" ");

  const curX = xOfRad(evaluation.principalRad);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1.15fr)] gap-3.5 items-start">
      {/* Synchronized Sin / Cos Curve Panel */}
      <div className="rounded-xl border border-[#233044] bg-[#0e1521] p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-100">
            {t("Evolução de sen(θ) e cos(θ) em [0, 2π]", "Synchronized sin(θ) & cos(θ) over [0, 2π]")}
          </span>
          <div className="flex items-center gap-3 font-mono text-[11px]">
            <span className="text-amber-300">━ sen(θ)</span>
            <span className="text-sky-300">━ cos(θ)</span>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="w-full block bg-[#080d16] rounded-lg border border-slate-800/80"
          role="img"
          aria-label={t("Gráficos sincronizados de seno e cosseno", "Synchronized sine and cosine graphs")}
        >
          {/* Horizontal grid -1, 0, +1 */}
          {[-1, 0, 1].map((v) => (
            <g key={v}>
              <line
                x1={padL}
                y1={yOfVal(v)}
                x2={w - padR}
                y2={yOfVal(v)}
                stroke={v === 0 ? "#475569" : "#1e293b"}
                strokeWidth={v === 0 ? "1" : "0.7"}
              />
              <text
                x={padL - 6}
                y={yOfVal(v) + 3}
                textAnchor="end"
                fill="#94a3b8"
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
              >
                {v === 1 ? "+1" : v === -1 ? "−1" : "0"}
              </text>
            </g>
          ))}

          {/* Quarter-turn vertical ticks */}
          {[
            { rad: 0, label: "0" },
            { rad: Math.PI / 2, label: "π/2" },
            { rad: Math.PI, label: "π" },
            { rad: (3 * Math.PI) / 2, label: "3π/2" },
            { rad: 2 * Math.PI, label: "2π" },
          ].map((tk) => (
            <g key={tk.label}>
              <line
                x1={xOfRad(tk.rad)}
                y1={padT}
                x2={xOfRad(tk.rad)}
                y2={h - padB}
                stroke="#1e293b"
                strokeWidth="0.7"
                strokeDasharray="2 3"
              />
              <text
                x={xOfRad(tk.rad)}
                y={h - 9}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
              >
                {tk.label}
              </text>
            </g>
          ))}

          {/* Sin & Cos Waves */}
          <path d={cosPath} fill="none" stroke="#38bdf8" strokeWidth="1.7" opacity="0.88" />
          <path d={sinPath} fill="none" stroke="#fbbf24" strokeWidth="1.8" opacity="0.92" />

          {/* Sibling pointer phase markers */}
          {pointers.map((p) => {
            if (p.id === pointer.id || p.isZeroVector) return null;
            const px = xOfRad(p.principalRad);
            return (
              <line
                key={p.id}
                x1={px}
                y1={padT}
                x2={px}
                y2={h - padB}
                stroke={p.color}
                strokeWidth="1"
                opacity="0.3"
              />
            );
          })}

          {/* Selected Pointer Cursor */}
          {!pointer.isZeroVector && (
            <g>
              <line
                x1={curX}
                y1={padT}
                x2={curX}
                y2={h - padB}
                stroke={pointer.color}
                strokeWidth="1.6"
                strokeDasharray="3 2"
              />
              <circle cx={curX} cy={yOfVal(evaluation.cos)} r={4} fill="#38bdf8" stroke="#080d16" strokeWidth="1.2" />
              <circle cx={curX} cy={yOfVal(evaluation.sin)} r={4} fill="#fbbf24" stroke="#080d16" strokeWidth="1.2" />
            </g>
          )}
        </svg>
      </div>

      {/* Comparative Pointers Table */}
      <div className="rounded-xl border border-[#233044] bg-[#0e1521] p-3 space-y-2 min-w-0">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-100">
            {t("Tabela comparativa dos ponteiros", "Comparative pointer table")}
          </span>
          <span className="font-mono text-[11px] text-slate-400">
            {pointers.length} {t("ponteiro(s)", "pointer(s)")}
          </span>
        </div>

        <div className="overflow-auto max-h-[215px] rounded-lg border border-slate-800 bg-[#080d16]">
          <table className="w-full border-collapse font-mono text-[11px]">
            <thead className="sticky top-0 z-10 bg-[#101c2e] text-[10px] text-slate-400 font-sans">
              <tr className="border-b border-slate-800">
                <th className="py-1.5 px-2 text-left font-medium">{t("Ponteiro", "Pointer")}</th>
                <th className="py-1.5 px-2 text-right font-medium">{t("Principal", "Principal")}</th>
                <th className="py-1.5 px-2 text-right font-medium">{t("Acumulado", "Accum.")}</th>
                <th className="py-1.5 px-2 text-right font-medium">sen</th>
                <th className="py-1.5 px-2 text-right font-medium">cos</th>
                <th className="py-1.5 px-2 text-right font-medium">tan</th>
                <th className="py-1.5 px-2 text-right font-medium">(X, Y)</th>
              </tr>
            </thead>
            <tbody>
              {pointers.map((p) => {
                const effR = p.isZeroVector ? 0 : radius;
                const ev = evaluateTrigonometry(p.accumulatedRad, effR);
                const selected = p.id === pointer.id;
                return (
                  <tr
                    key={p.id}
                    onClick={() => onSelectPointer(p)}
                    className={`border-b border-slate-800/60 cursor-pointer transition ${
                      selected
                        ? "bg-cyan-950/60 text-cyan-100"
                        : "hover:bg-slate-800/40 text-slate-300"
                    }`}
                  >
                    <td className="py-1.5 px-2 text-left whitespace-nowrap">
                      <span style={{ color: p.color }} className="font-semibold">
                        ● {en ? p.labelEn : p.labelPt}
                      </span>
                    </td>
                    <td className="py-1.5 px-2 text-right whitespace-nowrap text-cyan-200">
                      {p.isZeroVector ? t("Indef.", "Undef.") : `${fmt(ev.principalDeg, en, 1)}°`}
                    </td>
                    <td className="py-1.5 px-2 text-right whitespace-nowrap text-slate-400">
                      {p.isZeroVector ? "—" : `${fmt(ev.accumulatedDeg, en, 1)}°`}
                    </td>
                    <td className="py-1.5 px-2 text-right whitespace-nowrap text-amber-200">
                      {p.isZeroVector ? "—" : ev.exact?.sinExact ?? fmt(ev.sin, en, 3)}
                    </td>
                    <td className="py-1.5 px-2 text-right whitespace-nowrap text-sky-200">
                      {p.isZeroVector ? "—" : ev.exact?.cosExact ?? fmt(ev.cos, en, 3)}
                    </td>
                    <td className="py-1.5 px-2 text-right whitespace-nowrap">
                      {p.isZeroVector || ev.tan === null
                        ? t("Indef.", "Undef.")
                        : ev.exact?.tanExact ?? fmt(ev.tan, en, 3)}
                    </td>
                    <td className="py-1.5 px-2 text-right whitespace-nowrap text-slate-200">
                      ({fmt(ev.signedX, en, 2)}, {fmt(ev.signedY, en, 2)})
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
