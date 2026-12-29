import React, { useState } from "react";
import { MathView } from "../../components/MathView";
import type {
  SymmetricTriangle,
  SymmetricTrianglesAnalysis,
} from "../../math/symmetricTriangles";
import type { ContinuousLengthMode } from "../../state/ObservatoryContext";

interface SymmetricTrianglesInspectorProps {
  analysis: SymmetricTrianglesAnalysis;
  selectedIndex: number;
  compareSecondIndex: number | null;
  isolationMode: "all" | "single" | "pair";
  onSelectIndex: (idx: number) => void;
  onSetCompareSecondIndex: (idx: number | null) => void;
  onSetIsolationMode: (mode: "all" | "single" | "pair") => void;
  onOpenInPendulums: (lengthMode: ContinuousLengthMode, layerA: number) => void;
  onOpenInLayers: (displayMode: string, layerA: number) => void;
  onOpenInRadii: () => void;
  en: boolean;
}

const fmt = (v: number, en: boolean, digits = 4) => {
  if (!Number.isFinite(v)) return "—";
  const clean = Math.abs(v) < 1e-11 ? 0 : v;
  const s = String(+clean.toFixed(digits));
  return en ? s : s.replace(".", ",");
};

const LENGTH_TRANSPORT_OPTIONS: { id: ContinuousLengthMode; pt: string; en: string }[] = [
  { id: "unit", pt: "Unitário (1)", en: "Unit (1)" },
  { id: "euclidean_radius", pt: "Raio euclidiano R", en: "Euclidean radius R" },
  { id: "normalized_euclidean_radius", pt: "Raio normalizado R/n", en: "Normalized radius R/n" },
  { id: "normalized_radius", pt: "Raio normalizado · ζ(σ)", en: "Normalized radius · ζ(σ)" },
  { id: "base", pt: "Base D = k√2", en: "Base D = k√2" },
  { id: "semibase", pt: "Semibase r = k/√2", en: "Semibase r = k/√2" },
  { id: "height", pt: "Altura h = (a+b)/√2", en: "Height h = (a+b)/√2" },
  { id: "normalized_area", pt: "Área normalizada A/n", en: "Normalized area A/n" },
];

export const SymmetricTrianglesInspector: React.FC<SymmetricTrianglesInspectorProps> = ({
  analysis,
  selectedIndex,
  compareSecondIndex,
  isolationMode,
  onSelectIndex,
  onSetCompareSecondIndex,
  onSetIsolationMode,
  onOpenInPendulums,
  onOpenInLayers,
  onOpenInRadii,
  en,
}) => {
  const t = (pt: string, eng: string) => (en ? eng : pt);
  const [transportLengthMode, setTransportLengthMode] =
    useState<ContinuousLengthMode>("normalized_euclidean_radius");

  const tri: SymmetricTriangle | undefined =
    analysis.triangles[selectedIndex] ?? analysis.triangles[0];

  if (!tri) return null;

  const undefLabel = t("Indefinido (degenerado)", "Undefined (degenerate)");
  const geomClass = tri.isDegenerate
    ? t("Degenerado sobre y = x (quadrado perfeito)", "Degenerate on y = x (perfect square)")
    : tri.isNegativePell
    ? t("Isósceles · Pell negativa (n² − 2m² = −1)", "Isosceles · Negative Pell (n² − 2m² = −1)")
    : tri.isPythagorean
    ? t("Isósceles · Pitagórico (a² + b² = c²)", "Isosceles · Pythagorean (a² + b² = c²)")
    : tri.isRoot2MultipleSides
    ? t("Isósceles · Lados m√2 (a² + b² = 2m²)", "Isosceles · m√2 sides (a² + b² = 2m²)")
    : t("Isósceles simétrico (OAB)", "Symmetric isosceles (OAB)");

  return (
    <aside
      data-testid="symmetric-triangles-inspector"
      className="rounded-xl border border-slate-800/90 bg-[#0b101b] p-3 space-y-3 text-xs"
    >
      {/* Overlapping Triangle Selector Table */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <h4 className="font-semibold text-slate-100 text-xs">
            {t("Triângulos por camada", "Triangles by layer")} (n = {analysis.n})
          </h4>
          <div className="inline-flex items-center gap-1 font-mono text-[10px]">
            {(
              [
                ["all", t("Todos", "All")],
                ["single", t("Isolar 1", "Isolate 1")],
                ["pair", t("Comparar 2", "Compare 2")],
              ] as const
            ).map(([mId, lbl]) => (
              <button
                key={mId}
                type="button"
                aria-pressed={isolationMode === mId}
                onClick={() => {
                  onSetIsolationMode(mId);
                  if (mId === "pair" && compareSecondIndex === null && analysis.triangles.length > 1) {
                    onSetCompareSecondIndex(selectedIndex === 0 ? 1 : 0);
                  }
                }}
                className={`px-1.5 py-0.5 rounded border cursor-pointer transition ${
                  isolationMode === mId
                    ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-200 font-semibold"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-800 bg-[#080d16]">
          <table className="w-full border-collapse font-mono text-[10.5px]">
            <thead className="sticky top-0 bg-[#10192b] text-[9.5px] text-slate-400">
              <tr className="border-b border-slate-800">
                <th className="py-1 px-2 text-left">{t("Par (a,b)", "Pair (a,b)")}</th>
                <th className="py-1 px-1.5 text-right">k</th>
                <th className="py-1 px-1.5 text-right">R</th>
                <th className="py-1 px-2 text-right">{t("Área", "Area")}</th>
                {isolationMode === "pair" && <th className="py-1 px-1.5 text-center">2º</th>}
              </tr>
            </thead>
            <tbody>
              {analysis.triangles.map((item) => {
                const isPrimary = item.index === selectedIndex;
                const isSecond = isolationMode === "pair" && item.index === compareSecondIndex;
                return (
                  <tr
                    key={item.a}
                    onClick={() => onSelectIndex(item.index)}
                    className={`border-b border-slate-800/60 cursor-pointer transition ${
                      isPrimary
                        ? "bg-cyan-950/60 text-cyan-100"
                        : isSecond
                        ? "bg-amber-950/40 text-amber-100"
                        : "hover:bg-slate-800/40 text-slate-300"
                    }`}
                  >
                    <td className="py-1 px-2 whitespace-nowrap">
                      <span className="font-semibold" style={{ color: item.color }}>
                        ● ({item.a},{item.b})
                      </span>
                      {item.isPythagorean && (
                        <span className="ml-1 px-1 rounded bg-amber-500/20 text-amber-300 text-[9px]">
                          Pit
                        </span>
                      )}
                      {item.isNegativePell && (
                        <span className="ml-1 px-1 rounded bg-emerald-500/20 text-emerald-300 text-[9px]">
                          Pell−
                        </span>
                      )}
                      {!item.isNegativePell && item.isRoot2MultipleSides && (
                        <span className="ml-1 px-1 rounded bg-sky-500/20 text-sky-300 text-[9px]">
                          m√2
                        </span>
                      )}
                      {item.isDegenerate && (
                        <span className="ml-1 px-1 rounded bg-slate-700 text-slate-300 text-[9px]">
                          Deg
                        </span>
                      )}
                    </td>
                    <td className="py-1 px-1.5 text-right tabular-nums">{item.k}</td>
                    <td className="py-1 px-1.5 text-right tabular-nums">{item.sideRExact.text}</td>
                    <td className="py-1 px-2 text-right tabular-nums">{fmt(item.area, en, 2)}</td>
                    {isolationMode === "pair" && (
                      <td className="py-1 px-1.5 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSetCompareSecondIndex(item.index);
                          }}
                          className={`px-1 rounded border text-[9px] cursor-pointer ${
                            isSecond
                              ? "bg-amber-500/30 border-amber-400 text-amber-100"
                              : "bg-slate-900 border-slate-700 text-slate-400"
                          }`}
                        >
                          B
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Special Classifications Callout (Pythagorean, √2-multiple / Negative Pell, Degenerate) */}
      {(tri.isPythagorean || tri.isRoot2MultipleSides || tri.isDegenerate) && (
        <div
          data-testid="triangle-special-classification"
          className={`rounded-lg border p-2.5 space-y-1.5 text-[11px] ${
            tri.isNegativePell
              ? "bg-emerald-950/25 border-emerald-500/40 text-emerald-100"
              : tri.isPythagorean
              ? "bg-amber-950/25 border-amber-500/40 text-amber-100"
              : tri.isRoot2MultipleSides
              ? "bg-sky-950/25 border-sky-500/40 text-sky-100"
              : "bg-slate-900/70 border-slate-700 text-slate-200"
          }`}
        >
          {tri.isPythagorean && (
            <div>
              <strong className="text-amber-300">
                ★ {t("Triângulo pitagórico dos divisores:", "Pythagorean divisor triangle:")}
              </strong>{" "}
              <span className="font-mono">
                {tri.a}² + {tri.b}² = {tri.pythagoreanHypotenuse}² (R = {tri.pythagoreanHypotenuse})
              </span>
            </div>
          )}

          {tri.isRoot2MultipleSides && (
            <div className="space-y-1">
              <div>
                <strong className={tri.isNegativePell ? "text-emerald-300" : "text-sky-300"}>
                  ◆{" "}
                  {tri.isNegativePell
                    ? t(
                        "Equação de Pell negativa (caso a = 1: n² − 2m² = −1)",
                        "Negative Pell equation (a = 1 case: n² − 2m² = −1)"
                      )
                    : t(
                        "Lados múltiplos inteiros de √2 (condição geral a² + b² = 2m²)",
                        "Integer √2-multiple sides (general condition a² + b² = 2m²)"
                      )}
                </strong>
              </div>
              <div className="font-mono text-[10.5px]">
                {tri.isNegativePell
                  ? `${tri.n}² − 2·${tri.root2SideFactor}² = −1 · R = ${tri.root2SideFactor}√2`
                  : `${tri.a}² + ${tri.b}² = 2·${tri.root2SideFactor}² · R = ${tri.root2SideFactor}√2`}
              </div>
              {tri.rightHalfDecomposition && (
                <div className="rounded bg-slate-950/70 border border-slate-800 px-2 py-1 font-mono text-[10px] space-y-0.5 text-slate-200">
                  <div>
                    {t("Decomposição pela altura (2 triângulos retângulos):", "Altitude decomposition (2 right triangles):")}
                  </div>
                  <div>
                    r = {tri.rightHalfDecomposition.p}√2 · h = {tri.rightHalfDecomposition.q}√2 · R ={" "}
                    {tri.rightHalfDecomposition.m}√2 · A = {fmt(tri.area, en, 2)}
                  </div>
                  <div className="text-emerald-300">
                    {tri.rightHalfDecomposition.p}² + {tri.rightHalfDecomposition.q}² ={" "}
                    {tri.rightHalfDecomposition.m}² · {tri.rightHalfDecomposition.q}² −{" "}
                    {tri.rightHalfDecomposition.p}² = {tri.n}
                  </div>
                </div>
              )}
            </div>
          )}

          {tri.isDegenerate && (
            <div>
              <strong>{t("Triângulo degenerado (a = b):", "Degenerate triangle (a = b):")}</strong>{" "}
              {t(
                `Colapso sobre a diagonal y = x no ponto (${tri.a}, ${tri.a}), com base D = 0, área A = 0 e abertura θ = 0°. Raios inscrito e circunscrito indefinidos.`,
                `Collapses onto diagonal y = x at (${tri.a}, ${tri.a}) with base D = 0, area A = 0, and angle θ = 0°. Inradius and circumradius undefined.`
              )}
            </div>
          )}
        </div>
      )}

      {/* Selected Triangle Full Property Readout (Section 4) */}
      <div className="rounded-lg border border-slate-800 bg-[#080d16] p-2.5 space-y-1 font-mono text-[10.5px] tabular-nums">
        <div className="flex items-center justify-between pb-1 mb-1 border-b border-slate-800">
          <span className="font-semibold" style={{ color: tri.color }}>
            O(0,0) · A({tri.a},{tri.b}) · B({tri.b},{tri.a})
          </span>
          <span className="text-[10px] text-slate-400">
            {t("Camada", "Layer")} a = {tri.a}
          </span>
        </div>

        <PropRow label={t("Lados iguais R", "Equal sides R")} value={`${tri.sideRExact.text} ≈ ${fmt(tri.sideR, en, 4)}`} accent="text-cyan-300" />
        <PropRow label={t("Base D = k√2", "Base D = k√2")} value={`${tri.baseExact.text} ≈ ${fmt(tri.baseD, en, 4)}`} accent="text-amber-300" />
        <PropRow label={t("Semibase r", "Semibase r")} value={`${tri.semibaseExact.text} ≈ ${fmt(tri.semibaseR, en, 4)}`} />
        <PropRow label={t("Altura h", "Height h")} value={`${tri.heightExact.text} ≈ ${fmt(tri.heightH, en, 4)}`} accent="text-teal-300" />
        <PropRow label={t("Ponto médio M", "Midpoint M")} value={`(${fmt(tri.midpointC, en, 2)}, ${fmt(tri.midpointC, en, 2)})`} />
        <PropRow label={t("Área A", "Area A")} value={`${fmt(tri.area, en, 2)} (A/n = ${fmt(tri.normalizedArea, en, 4)})`} accent="text-emerald-300" />
        <PropRow label={t("Perímetro P", "Perimeter P")} value={fmt(tri.perimeter, en, 4)} />
        <PropRow
          label={t("Abertura θ", "Opening θ")}
          value={`${fmt(tri.openingAngleDeg, en, 3)}° (${fmt(tri.openingAngleRad, en, 4)} rad)`}
        />
        <PropRow
          label={t("Raio inscrito r_in", "Inradius r_in")}
          value={tri.inradius === null ? undefLabel : fmt(tri.inradius, en, 4)}
        />
        <PropRow
          label={t("Raio circunscrito R_c", "Circumradius R_c")}
          value={tri.circumradius === null ? undefLabel : fmt(tri.circumradius, en, 4)}
        />
        <PropRow label={t("Fase u = ln(b/a)", "Phase u = ln(b/a)")} value={fmt(tri.hyperbolicU, en, 5)} />
        <PropRow label="k = b − a" value={`${tri.k} · ${tri.baseExact.text} · ${t("Arco", "Arc")} ${tri.arcExact.text}`} />
        <PropRow
          label={t("Rotações / Modular", "Rotations / Modular")}
          value={`${fmt(tri.rotations, en, 2)} · ${tri.modularDeg}° (${tri.modularUnit})`}
        />
        <div className="pt-1 border-t border-slate-800/80 text-[10px] font-sans text-slate-400">
          <strong className="text-slate-300">{t("Classificação:", "Classification:")}</strong> {geomClass}
        </div>
      </div>

      {/* Dynamic KaTeX Identities (Section 1 & 4) */}
      <details open className="rounded-lg border border-slate-800 bg-[#080d16] p-2.5 space-y-1.5">
        <summary className="cursor-pointer font-semibold text-[11px] text-cyan-200">
          {t("Identidades geométricas e hiperbólicas (dinâmicas)", "Geometric & hyperbolic identities (live)")}
        </summary>
        <div className="space-y-1.5 pt-1 text-[11px] text-slate-200 overflow-x-auto">
          <div>
            <MathView
              math={`h^2 - r^2 = ${fmt(tri.heightH * tri.heightH, true, 2)} - ${fmt(tri.semibaseR * tri.semibaseR, true, 2)} = 2(${tri.n}) = ${2 * tri.n}`}
            />
          </div>
          <div>
            <MathView
              math={`h^2 + r^2 = R^2 = ${tri.rSquared},\\quad A = h\\cdot r = ${fmt(tri.area, true, 2)}`}
            />
          </div>
          <div>
            <MathView
              math={`R^2 = 2n + (b-a)^2 = ${2 * tri.n} + ${tri.k}^2 = ${tri.rSquared}`}
            />
          </div>
          <div>
            <MathView
              math={`h = \\sqrt{2n}\\cosh\\!\\left(\\tfrac{u}{2}\\right) = ${fmt(tri.heightH, true, 4)},\\; r = \\sqrt{2n}\\sinh\\!\\left(\\tfrac{u}{2}\\right) = ${fmt(tri.semibaseR, true, 4)}`}
            />
          </div>
          <div>
            <MathView
              math={`A = n\\sinh(u) = ${tri.n}\\sinh(${fmt(tri.hyperbolicU, true, 4)}) = ${fmt(tri.area, true, 2)}`}
            />
          </div>
        </div>
      </details>

      {/* Integration with Pendulums, Arithmetic Layers & Radii (Section 7) */}
      <div className="rounded-lg border border-cyan-500/35 bg-[#091220] p-2.5 space-y-2">
        <div className="text-[11px] font-semibold text-cyan-200">
          {t("Integração com Pêndulos e Camadas", "Pendulum & Layers Integration")}
        </div>
        <div className="space-y-1.5">
          <label className="block text-[10.5px] text-slate-400">
            {t("Comprimento experimental das setas (Dinâmica Contínua):", "Experimental arrow length (Continuous Dynamics):")}
            <select
              aria-label={t("Comprimento para pêndulos", "Pendulum length mode")}
              value={transportLengthMode}
              onChange={(e) => setTransportLengthMode(e.target.value as ContinuousLengthMode)}
              style={{ backgroundColor: "#090f1a", color: "#f1f5f9" }}
              className="mt-1 w-full rounded border border-slate-700 px-2 py-1 font-mono text-[11px] text-slate-100 cursor-pointer"
            >
              {LENGTH_TRANSPORT_OPTIONS.map((opt) => (
                <option
                  key={opt.id}
                  value={opt.id}
                  style={{ backgroundColor: "#0b1220", color: "#f1f5f9" }}
                >
                  {en ? opt.en : opt.pt}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            data-testid="triangles-open-pendulums-btn"
            onClick={() => onOpenInPendulums(transportLengthMode, tri.a)}
            className="w-full py-1.5 px-2.5 rounded-md bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-100 font-mono text-[11px] font-semibold cursor-pointer transition"
          >
            {t("Explorar nos pêndulos", "Explore in pendulums")} (x = {analysis.n}, a = {tri.a}) →
          </button>
        </div>

        <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-800/80 font-mono text-[10px]">
          {(
            [
              ["radical", "Radical"],
              ["logRatio", "ln(b/a)"],
              ["arc", t("Arco", "Arc")],
              ["degrees", t("Graus", "Degrees")],
              ["rotation", t("Rotação", "Rotation")],
            ] as const
          ).map(([mId, lbl]) => (
            <button
              key={mId}
              type="button"
              onClick={() => onOpenInLayers(mId, tri.a)}
              className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 hover:border-cyan-400 text-slate-300 hover:text-cyan-200 cursor-pointer"
            >
              {lbl}
            </button>
          ))}
          <button
            type="button"
            onClick={onOpenInRadii}
            className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 hover:border-amber-400 text-amber-200 cursor-pointer"
          >
            {t("Raios", "Radii")}
          </button>
        </div>
      </div>
    </aside>
  );
};

const PropRow: React.FC<{ label: string; value: string; accent?: string }> = ({
  label,
  value,
  accent = "text-slate-100",
}) => (
  <div className="flex items-center justify-between gap-2">
    <span className="text-slate-400 shrink-0">{label}</span>
    <span className={`text-right truncate ${accent}`} title={value}>
      {value}
    </span>
  </div>
);
