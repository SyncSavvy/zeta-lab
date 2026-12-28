import React, { useState } from "react";
import { MathView } from "../../components/MathView";
import {
  applyRotationMatrix,
  type TrigEvaluation,
  type TrigPointerSnapshot,
} from "../../math/trigonometryLab";

interface TrigRotationsSpinPanelProps {
  evaluation: TrigEvaluation;
  pointer: TrigPointerSnapshot;
  en: boolean;
}

const fmt = (v: number, en: boolean, digits = 4) => {
  const clean = Math.abs(v) < 1e-10 ? 0 : v;
  const s = String(+clean.toFixed(digits));
  return en ? s : s.replace(".", ",");
};

const degStr = (rad: number | null, en: boolean) => {
  if (rad === null) return en ? "Undefined" : "Indefinida";
  return `${fmt((rad * 180) / Math.PI, en, 2)}°`;
};

export const TrigRotationsSpinPanel: React.FC<TrigRotationsSpinPanelProps> = ({
  evaluation,
  pointer,
  en,
}) => {
  const t = (pt: string, eng: string) => (en ? eng : pt);
  const [vx, setVx] = useState(1);
  const [vy, setVy] = useState(0.5);
  const [spinMode, setSpinMode] = useState(false);

  const rotated = applyRotationMatrix(evaluation.principalRad, vx, vy);
  const maxV = Math.max(1.2, Math.hypot(vx, vy) * 1.25);
  const sc = 56 / maxV;

  const cosStr = evaluation.exact?.cosExact ?? fmt(evaluation.cos, en, 4);
  const sinStr = evaluation.exact?.sinExact ?? fmt(evaluation.sin, en, 4);
  const negSinStr =
    evaluation.sin === 0
      ? "0"
      : evaluation.exact
      ? evaluation.exact.sinExact.startsWith("−")
        ? evaluation.exact.sinExact.slice(1)
        : `−${evaluation.exact.sinExact}`
      : fmt(-evaluation.sin, en, 4);

  return (
    <div className="space-y-3.5 text-xs">
      {/* Mode Switch: Geometric SO(2) Rotations vs Separate Mathematical Spin-1/2 (SU(2)) */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0e1521] border border-[#233044] rounded-xl px-3.5 py-2.5">
        <div>
          <h3 className="text-sm font-semibold text-white">
            {t("Rotações, Referenciais, Matriz R(θ) e Spin", "Rotations, Frames, Matrix R(θ) & Spin")}
          </h3>
          <p className="text-[11px] text-slate-400">
            {t(
              "Separação explícita entre fase local da camada, orientação na cadeia vetorial, matriz de rotação SO(2) e espinores SU(2).",
              "Explicit distinction between layer local phase, vector-chain orientation, SO(2) rotation matrix, and SU(2) spinors."
            )}
          </p>
        </div>
        <div className="inline-flex rounded-lg bg-[#080d16] border border-slate-700 p-0.5 font-mono text-[11px]">
          <button
            type="button"
            onClick={() => setSpinMode(false)}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
              !spinMode
                ? "bg-cyan-950 text-cyan-200 font-semibold"
                : "text-slate-400 hover:text-white"
            }`}
          >
            {t("Rotações SO(2) · 2π", "SO(2) Rotations · 2π")}
          </button>
          <button
            type="button"
            onClick={() => setSpinMode(true)}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
              spinMode
                ? "bg-amber-500/20 text-amber-200 font-semibold"
                : "text-slate-400 hover:text-white"
            }`}
          >
            {t("Modo Spin 1/2 (SU(2) · 4π)", "Spin-1/2 Mode (SU(2) · 4π)")}
          </button>
        </div>
      </div>

      {/* Angular Reference Frames Comparison */}
      <div className="rounded-xl border border-[#233044] bg-[#0e1521] p-3.5 space-y-2.5">
        <div className="text-[11px] uppercase tracking-wider font-mono text-slate-400">
          {t("Comparação de referenciais angulares", "Angular reference frame comparison")}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 font-mono text-[11px]">
          <div className="bg-[#080d16] border border-slate-800 rounded-lg p-2.5">
            <div className="text-[10px] text-slate-500">
              {t("Ângulo próprio da camada", "Layer's own local angle")}
            </div>
            <div className="text-sm font-semibold text-cyan-200 mt-0.5">
              {degStr(pointer.localAngleRad, en)}
            </div>
          </div>
          <div className="bg-[#080d16] border border-slate-800 rounded-lg p-2.5">
            <div className="text-[10px] text-slate-500">
              {t("Ângulo absoluto do ponteiro", "Absolute pointer angle")}
            </div>
            <div className="text-sm font-semibold text-white mt-0.5">
              {pointer.isZeroVector ? t("Indefinida", "Undefined") : `${fmt(evaluation.principalDeg, en, 2)}°`}
            </div>
          </div>
          <div className="bg-[#080d16] border border-slate-800 rounded-lg p-2.5">
            <div className="text-[10px] text-slate-500">
              {t("Relativo à camada anterior", "Relative to previous layer")}
            </div>
            <div className="text-sm font-semibold text-violet-300 mt-0.5">
              {degStr(pointer.relativeToPrevRad, en)}
            </div>
          </div>
          <div className="bg-[#080d16] border border-slate-800 rounded-lg p-2.5">
            <div className="text-[10px] text-slate-500">
              {t("Caminho ponta a ponta (cadeia)", "Tip-to-tail chain angle")}
            </div>
            <div className="text-sm font-semibold text-amber-200 mt-0.5">
              {degStr(pointer.chainStepAngleRad, en)}
            </div>
          </div>
          <div className="bg-[#080d16] border border-slate-800 rounded-lg p-2.5">
            <div className="text-[10px] text-slate-500">
              {t("Ângulo do vetor resultante", "Resultant vector angle")}
            </div>
            <div className="text-sm font-semibold text-emerald-300 mt-0.5">
              {pointer.resultantMagnitude !== null && pointer.resultantMagnitude < 1e-10
                ? t("Indefinida (vetor nulo)", "Undefined (null vector)")
                : degStr(pointer.resultantAngleRad, en)}
            </div>
          </div>
          <div className="bg-[#080d16] border border-slate-800 rounded-lg p-2.5">
            <div className="text-[10px] text-slate-500">
              {t("Velocidade angular ω", "Angular velocity ω")}
            </div>
            <div className="text-sm font-semibold text-sky-300 mt-0.5">
              {pointer.angularVelocityRad !== null
                ? `${fmt(pointer.angularVelocityRad, en, 4)} rad/u`
                : t("Não definida (discreto)", "Not defined (discrete)")}
            </div>
          </div>
        </div>
        <p className="text-[11px] text-slate-400">
          {en ? pointer.referenceFrameEn : pointer.referenceFramePt}.{" "}
          {t(
            "A fase local de uma camada não coincide, em geral, com a orientação acumulada da seta na cadeia ponta a ponta móvel.",
            "A layer's local phase generally differs from the accumulated orientation of its arrow in a moving tip-to-tail chain."
          )}
        </p>
      </div>

      {!spinMode ? (
        /* Geometric SO(2) Complex Form + Interactive Rotation Matrix R(θ) */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {/* Complex Representation & Rotation Matrix */}
          <div className="rounded-xl border border-[#233044] bg-[#0e1521] p-3.5 space-y-3">
            <div className="text-[11px] uppercase tracking-wider font-mono text-slate-400">
              {t("Forma Complexa e Matriz de Rotação R(θ)", "Complex Form & Rotation Matrix R(θ)")}
            </div>

            <div className="bg-[#080d16] border border-slate-800 rounded-lg p-2.5 space-y-1.5 overflow-x-auto">
              <MathView
                math={`z = r e^{i\\theta} = r(\\cos\\theta + i\\operatorname{sen}\\theta)`}
                className="text-cyan-200 text-xs"
              />
              <div className="font-mono text-xs text-slate-200">
                z = {fmt(evaluation.signedX, en, 4)}{" "}
                {evaluation.signedY < 0 ? "−" : "+"}{" "}
                {fmt(Math.abs(evaluation.signedY), en, 4)}i
              </div>
            </div>

            <div className="bg-[#080d16] border border-slate-800 rounded-lg p-2.5 space-y-2 overflow-x-auto">
              <MathView
                math={`R(\\theta) = \\begin{bmatrix} \\cos\\theta & -\\operatorname{sen}\\theta \\\\ \\operatorname{sen}\\theta & \\cos\\theta \\end{bmatrix}`}
                className="text-amber-200 text-xs"
              />
              <div className="grid grid-cols-2 gap-1.5 max-w-[230px] font-mono text-xs text-center">
                <div className="bg-slate-900/90 border border-slate-700 rounded py-1 text-sky-300">{cosStr}</div>
                <div className="bg-slate-900/90 border border-slate-700 rounded py-1 text-rose-300">{negSinStr}</div>
                <div className="bg-slate-900/90 border border-slate-700 rounded py-1 text-amber-300">{sinStr}</div>
                <div className="bg-slate-900/90 border border-slate-700 rounded py-1 text-sky-300">{cosStr}</div>
              </div>
              <div className="text-[10.5px] font-mono text-slate-400">
                det R(θ) = cos²θ + sen²θ = 1 · R(θ)ᵀ = R(−θ) = R(θ)⁻¹
              </div>
            </div>
          </div>

          {/* Interactive Vector Transformation v -> R(θ)v */}
          <div className="rounded-xl border border-[#233044] bg-[#0e1521] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] uppercase tracking-wider font-mono text-slate-400">
                {t("Ação de R(θ) sobre um vetor v", "Action of R(θ) on a test vector v")}
              </span>
              <div className="flex items-center gap-2 font-mono text-[11px]">
                <label className="flex items-center gap-1 text-slate-300">
                  vₓ
                  <input
                    type="number"
                    step="0.5"
                    value={vx}
                    onChange={(e) => setVx(Number(e.target.value) || 0)}
                    className="w-14 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-white"
                  />
                </label>
                <label className="flex items-center gap-1 text-slate-300">
                  vᵧ
                  <input
                    type="number"
                    step="0.5"
                    value={vy}
                    onChange={(e) => setVy(Number(e.target.value) || 0)}
                    className="w-14 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-white"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-[150px_1fr] gap-3 items-center">
              <svg
                viewBox="-72 -72 144 144"
                className="w-[144px] h-[144px] bg-[#080d16] rounded-lg border border-slate-800 block"
                role="img"
                aria-label={t("Vetor original e rotacionado por R(θ)", "Original and rotated vector by R(θ)")}
              >
                <line x1={-64} y1={0} x2={64} y2={0} stroke="#334155" strokeWidth="0.9" />
                <line x1={0} y1={-64} x2={0} y2={64} stroke="#334155" strokeWidth="0.9" />
                <circle r={Math.hypot(vx, vy) * sc} fill="none" stroke="#1e293b" strokeDasharray="3 3" />
                {/* Original v */}
                <line x1={0} y1={0} x2={vx * sc} y2={-vy * sc} stroke="#94a3b8" strokeWidth="2" strokeDasharray="3 2" />
                <circle cx={vx * sc} cy={-vy * sc} r={3.5} fill="#cbd5e1" />
                {/* Rotated R(θ)v */}
                <line x1={0} y1={0} x2={rotated.x * sc} y2={-rotated.y * sc} stroke={pointer.color} strokeWidth="2.4" />
                <circle cx={rotated.x * sc} cy={-rotated.y * sc} r={4} fill={pointer.color} stroke="#ffffff" strokeWidth="1" />
              </svg>

              <div className="space-y-2 font-mono text-[11px]">
                <div className="bg-[#080d16] border border-slate-800 rounded p-2">
                  <div className="text-[10px] text-slate-500">{t("Vetor original v", "Original vector v")}</div>
                  <div className="text-slate-200">
                    ({fmt(vx, en, 3)}, {fmt(vy, en, 3)}) · |v| = {fmt(Math.hypot(vx, vy), en, 3)}
                  </div>
                </div>
                <div className="bg-[#080d16] border border-cyan-900/50 rounded p-2">
                  <div className="text-[10px] text-cyan-400">
                    {t("Vetor rotacionado R(θ)v", "Rotated vector R(θ)v")}
                  </div>
                  <div className="text-cyan-100 font-semibold">
                    ({fmt(rotated.x, en, 3)}, {fmt(rotated.y, en, 3)}) · |R(θ)v| ={" "}
                    {fmt(Math.hypot(rotated.x, rotated.y), en, 3)}
                  </div>
                </div>
                <p className="text-[10.5px] font-sans text-slate-400">
                  {t(
                    "Rotação pura preserva norma e orientação (isometria direta de SO(2)).",
                    "Pure rotation preserves norm and orientation (direct isometry in SO(2))."
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Separate Mathematical Spin-1/2 Representation (SU(2) Double Cover) */
        <div className="rounded-xl border border-amber-500/35 bg-[#0e1521] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-amber-200">
              {t(
                "Representação Matemática de Spin 1/2 — Duplo Recobrimento SU(2) → SO(3)",
                "Mathematical Spin-1/2 Representation — SU(2) → SO(3) Double Cover"
              )}
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300 font-mono text-[10px]">
              {t("Modo matemático separado", "Separate mathematical mode")}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-xs">
            <div className="bg-[#080d16] border border-slate-800 rounded-lg p-3 space-y-2">
              <div className="text-[10.5px] text-cyan-300 uppercase">
                {t("Rotação geométrica SO(2) · Período 2π (360°)", "Geometric SO(2) Rotation · Period 2π (360°)")}
              </div>
              <MathView math="e^{i\theta} = \cos\theta + i\operatorname{sen}\theta" className="text-cyan-200" />
              <div className="text-slate-200">
                θ = {fmt(evaluation.accumulatedDeg, en, 2)}° → ({fmt(evaluation.cos, en, 4)}, {fmt(evaluation.sin, en, 4)})
              </div>
              <div className="text-[11px] text-slate-400">
                {t("Retorna à identidade +1 a cada 360° (2π).", "Returns to identity +1 every 360° (2π).")}
              </div>
            </div>

            <div className="bg-[#080d16] border border-amber-500/30 rounded-lg p-3 space-y-2">
              <div className="text-[10.5px] text-amber-300 uppercase">
                {t("Fase espinorial U(θ) = exp(−iθ/2) · Período 4π (720°)", "Spinor Phase U(θ) = exp(−iθ/2) · Period 4π (720°)")}
              </div>
              <MathView math="e^{-i\theta/2} = \cos\!\left(\tfrac{\theta}{2}\right) - i\operatorname{sen}\!\left(\tfrac{\theta}{2}\right)" className="text-amber-200" />
              <div className="text-amber-100 font-semibold">
                θ/2 = {fmt(evaluation.accumulatedDeg / 2, en, 2)}° → ({fmt(evaluation.spinHalfPhaseRe, en, 4)},{" "}
                {fmt(evaluation.spinHalfPhaseIm, en, 4)})
              </div>
              <div className="text-[11px] text-slate-400">
                {t(
                  "Em θ = 360° o espinor inverte sinal (−1); retorna a +1 somente em θ = 720° (4π).",
                  "At θ = 360° the spinor flips sign (−1); it returns to +1 only at θ = 720° (4π)."
                )}
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 border-l-2 border-amber-500/50 pl-3 leading-relaxed">
            {t(
              "Nota científica: esta aba apresenta estritamente a estrutura algébrica do duplo recobrimento SU(2) (período 4π) em contraste com rotações geométricas SO(2) (período 2π). Não se atribui interpretação física quântica aos modelos aritméticos ou às camadas de divisores.",
              "Scientific note: this view strictly presents the algebraic structure of the SU(2) double cover (period 4π) contrasted with geometric SO(2) rotations (period 2π). No physical quantum interpretation is assigned to the arithmetic models or divisor layers."
            )}
          </p>
        </div>
      )}
    </div>
  );
};
