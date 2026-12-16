import React, { useMemo, useState } from "react";
import type { Complex, Language } from "../../types/math";
import {
  analyzeNeighborTransition,
  buildCompositePhaseDecomposition,
  formatPhaseComplex,
} from "../../math/arithmeticPhase";
import { PrimeFactorTree } from "../../components/PrimeFactorTree";
import { SharedCirclesExplorer } from "../arithmetic/SharedCirclesExplorer";

const QUICK_COMPOSITES = [6, 12, 15, 18, 20, 24, 30] as const;
const FACTOR_PALETTE = ["#38bdf8", "#fbbf24", "#2dd4bf", "#fb7185", "#a78bfa", "#34d399"];

interface FactorCompositionPanelProps {
  lang: Language;
  s: Complex;
  activeN: number;
  maxN: number;
  onSelectN: (n: number) => void;
  onOpenInArithmetic: (n: number) => void;
  onOpenInTrigonometry: (n: number) => void;
}

function buildArcPath(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const samples = 28;
  const pts: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const th = a0 + ((a1 - a0) * i) / samples;
    const x = cx + r * Math.cos(th);
    const y = cy - r * Math.sin(th);
    pts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return pts.join(" ");
}

function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export const FactorCompositionPanel: React.FC<FactorCompositionPanelProps> = ({
  lang,
  s,
  activeN,
  maxN,
  onSelectN,
  onOpenInArithmetic,
  onOpenInTrigonometry,
}) => {
  const [subView, setSubView] = useState<"phases" | "neighbors" | "tree" | "circles">("phases");

  const decomp = useMemo(
    () => buildCompositePhaseDecomposition(activeN, s, lang),
    [activeN, s, lang]
  );

  // Canonical comparison 12 -> 13 vs 20 -> 21 plus active n -> n + 1
  const trans12 = useMemo(() => analyzeNeighborTransition(12n, lang), [lang]);
  const trans20 = useMemo(() => analyzeNeighborTransition(20n, lang), [lang]);
  const transActive = useMemo(() => analyzeNeighborTransition(activeN, lang), [activeN, lang]);

  const cx = 155;
  const cy = 128;
  const maxR = 88;
  const maxAmp = Math.max(
    1,
    decomp.finalAmplitude,
    ...decomp.steps.map((st) => st.cumulativeAmplitude)
  );

  return (
    <section
      data-testid="factor-composition-panel"
      className="bg-[#0e121c] border border-slate-800/90 rounded-lg p-3.5 space-y-3"
    >
      {/* Header + Quick composites + Reused view tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xs sm:text-sm font-semibold text-white font-mono tabular-nums">
              {lang === "pt" ? "Decomposição Multiplicativa:" : "Multiplicative Decomposition:"} n ={" "}
              {decomp.n} ({decomp.factorizationLabel})
            </h3>
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-mono">
              {lang === "pt" ? "Resultado provado" : "Proved result"}
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            {lang === "pt"
              ? "n⁻ˢ = ∏ p_j⁻ˢ é o produto das rotações ponderadas dos fatores primos; a soma dos vetores é outra operação."
              : "n⁻ˢ = ∏ p_j⁻ˢ is the product of weighted prime-factor rotations; vector addition is a different operation."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
          <span className="text-slate-500">{lang === "pt" ? "Rápidos:" : "Quick:"}</span>
          {QUICK_COMPOSITES.filter((q) => q <= Math.max(maxN, 30)).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onSelectN(q)}
              className={`px-2 py-0.5 rounded border cursor-pointer transition ${
                activeN === q
                  ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/45 font-semibold"
                  : "bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200"
              }`}
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Sub-view tabs (reuses existing zeta-lab PrimeFactorTree & SharedCirclesExplorer!) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 font-mono text-[11px]">
          {(
            [
              ["phases", lang === "pt" ? "Rotações primas & Φ(n)" : "Prime rotations & Φ(n)"],
              ["neighbors", lang === "pt" ? "12→13 vs 20→21 (vizinhos)" : "12→13 vs 20→21 (neighbors)"],
              ["tree", lang === "pt" ? "Árvore de fatores" : "Factor tree"],
              ["circles", lang === "pt" ? "Círculos compartilhados" : "Shared circles"],
            ] as const
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubView(id)}
              className={`px-2.5 py-1 rounded border cursor-pointer transition ${
                subView === id
                  ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/40 font-semibold"
                  : "bg-slate-950/70 text-slate-400 border-slate-800 hover:text-slate-200"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
          <button
            type="button"
            onClick={() => onOpenInArithmetic(activeN)}
            className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-cyan-300 hover:border-cyan-400 cursor-pointer"
          >
            {lang === "pt" ? `Abrir n=${activeN} na Geometria →` : `Open n=${activeN} in Geometry →`}
          </button>
          <button
            type="button"
            onClick={() => onOpenInTrigonometry(activeN)}
            className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-teal-300 hover:border-teal-400 cursor-pointer"
          >
            {lang === "pt" ? "Projeções (Trig & Spin) →" : "Projections (Trig & Spin) →"}
          </button>
        </div>
      </div>

      {/* Sub-view 1: Prime Rotations, Φ(n), Divisor Pairs, & Product vs Sum contrast */}
      {subView === "phases" && (
        <div className="grid grid-cols-1 lg:grid-cols-[310px_minmax(0,1fr)] gap-3.5 items-start">
          {/* 1:1 Polar Rotation Composition SVG */}
          <div className="bg-[#090d16] border border-slate-800/80 rounded-lg p-2">
            <svg
              viewBox="0 0 310 256"
              className="w-full h-auto block"
              role="img"
              aria-label={`Prime rotation composition for n = ${decomp.n}`}
            >
              <circle
                cx={cx}
                cy={cy}
                r={maxR}
                fill="rgba(15, 23, 42, 0.35)"
                stroke="rgba(148, 163, 184, 0.25)"
              />
              <circle
                cx={cx}
                cy={cy}
                r={maxR * 0.5}
                fill="none"
                stroke="rgba(148, 163, 184, 0.14)"
                strokeDasharray="3 3"
              />
              <line
                x1={cx - maxR - 12}
                y1={cy}
                x2={cx + maxR + 12}
                y2={cy}
                stroke="rgba(148, 163, 184, 0.22)"
              />
              <line
                x1={cx}
                y1={cy - maxR - 12}
                x2={cx}
                y2={cy + maxR + 12}
                stroke="rgba(148, 163, 184, 0.22)"
              />
              <line
                x1={cx}
                y1={cy}
                x2={cx + (1 / maxAmp) * maxR}
                y2={cy}
                stroke="#64748b"
                strokeWidth={1.2}
                strokeDasharray="3 3"
              />
              <text x={cx + maxR + 5} y={cy + 3} fontSize={9} fill="#94a3b8">
                1 (0°)
              </text>

              {decomp.steps.map((st, idx) => {
                const col = FACTOR_PALETTE[idx % FACTOR_PALETTE.length];
                const arcR = 22 + ((idx * 14) % 58);
                const startA = st.cumulativeAngleBefore;
                const endA = startA + st.primeWrappedAngle;
                const vecR = Math.max(12, Math.min(maxR, (st.cumulativeAmplitude / maxAmp) * maxR));
                const vx = cx + vecR * Math.cos(st.cumulativeWrappedAngle);
                const vy = cy - vecR * Math.sin(st.cumulativeWrappedAngle);
                const isLast = idx === decomp.steps.length - 1;
                return (
                  <g key={st.stepIndex}>
                    <path
                      d={buildArcPath(cx, cy, arcR, startA, endA)}
                      fill="none"
                      stroke={col}
                      strokeWidth={2}
                      strokeOpacity={0.9}
                    />
                    <line
                      x1={cx}
                      y1={cy}
                      x2={vx}
                      y2={vy}
                      stroke={isLast ? "#ffffff" : col}
                      strokeWidth={isLast ? 2.8 : 1.6}
                      strokeDasharray={isLast ? undefined : "4 2"}
                    />
                    <circle cx={vx} cy={vy} r={isLast ? 4.4 : 3} fill={isLast ? "#ffffff" : col} />
                    <text
                      x={vx + (vx >= cx ? 6 : -6)}
                      y={vy + (vy >= cy ? 10 : -5)}
                      textAnchor={vx >= cx ? "start" : "end"}
                      fontSize={9}
                      fontWeight={isLast ? 700 : 500}
                      fill={isLast ? "#ffffff" : col}
                    >
                      {st.productAfter}⁻ˢ
                    </text>
                  </g>
                );
              })}

              {decomp.steps.length === 0 && (
                <line x1={cx} y1={cy} x2={cx + maxR} y2={cy} stroke="#ffffff" strokeWidth={2.5} />
              )}

              <text x={cx} y={248} textAnchor="middle" fontSize={9.5} fill="#cbd5e1">
                −t·ln({decomp.n}) mod 2π = {radToDeg(decomp.totalPhaseMod2Pi).toFixed(1)}° · |
                {decomp.n}⁻ˢ| = {decomp.finalAmplitude.toFixed(4)}
              </text>
            </svg>
          </div>

          {/* Algebraic & Arithmetic Structure Details */}
          <div className="space-y-3 min-w-0 font-mono text-xs tabular-nums">
            {/* Key identities strip: Factorization, Φ(v(n)), Euler φ(n), Divisor pairs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="bg-slate-950/70 border border-slate-800 rounded-md p-2.5 space-y-1">
                <div className="text-[10px] uppercase text-slate-500">
                  {lang === "pt"
                    ? "Monoide de Expoentes Φ & Totiente φ"
                    : "Exponent Monoid Φ & Totient φ"}
                </div>
                <div className="text-cyan-300 font-semibold">
                  v({decomp.n}) = ({decomp.exponentCoords.map((c) => c.exp).join(", ")}, 0, …)
                </div>
                <div className="text-[11px] text-slate-300">
                  Φ(v({decomp.n})) = {decomp.factorizationLabel} = {decomp.n} · φ({decomp.n}) ={" "}
                  {decomp.eulerTotient}
                </div>
              </div>

              <div className="bg-slate-950/70 border border-slate-800 rounded-md p-2.5 space-y-1">
                <div className="text-[10px] uppercase text-slate-500">
                  {lang === "pt"
                    ? `Pares de divisores P(${decomp.n}) · R = d² + d̄²`
                    : `Divisor pairs P(${decomp.n}) · R = d² + d̄²`}
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {decomp.divisorPairs.map((pair) => (
                    <span
                      key={`${pair.d}-${pair.dBar}`}
                      className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200"
                    >
                      ({pair.d}, {pair.dBar}){" "}
                      <span className="text-slate-400">R={pair.R}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Product of weighted rotations vs Vector sum contrast */}
            <div className="bg-slate-950/70 border border-teal-500/30 rounded-md p-2.5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-teal-300 font-semibold">
                  {decomp.n}⁻ˢ ={" "}
                  {decomp.factors.length > 0
                    ? decomp.factors
                        .map((f) => (f.exp === 1 ? `${f.p}⁻ˢ` : `(${f.p}⁻ˢ)^${f.exp}`))
                        .join(" · ")
                    : "1"}
                  {" = "}
                  {formatPhaseComplex(decomp.finalVector, 4, lang)}
                </span>
                <span className="text-[10px] text-emerald-400">
                  |∏ p_j⁻ˢ − n⁻ˢ| = {decomp.compositionError.toExponential(1)}
                </span>
              </div>
              {decomp.steps.length >= 2 && (
                <div className="text-[11px] text-amber-300/95 font-sans">
                  <strong>
                    {lang === "pt"
                      ? "Produto de rotações ≠ soma vetorial:"
                      : "Product of rotations ≠ vector sum:"}
                  </strong>{" "}
                  {lang === "pt"
                    ? `A soma dos vetores primos (${decomp.expandedPrimes.map((p) => `${p}⁻ˢ`).join(" + ")}) dá `
                    : `Adding the prime vectors (${decomp.expandedPrimes.map((p) => `${p}⁻ˢ`).join(" + ")}) yields `}
                  <code className="font-mono text-amber-200">
                    {formatPhaseComplex(decomp.additivePrimeSum, 4, lang)}
                  </code>
                  {lang === "pt"
                    ? ", que é outra operação distinta da composição multiplicativa acima."
                    : ", a completely different operation from the multiplicative composition above."}
                </div>
              )}
            </div>

            {/* Step-by-step rotation table */}
            {decomp.steps.length >= 2 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 text-left">
                      <th className="py-1 pr-2">#</th>
                      <th className="py-1 pr-2">{lang === "pt" ? "Fator p" : "Factor p"}</th>
                      <th className="py-1 pr-2">ω = −ln p</th>
                      <th className="py-1 pr-2">Δθ = −t ln p</th>
                      <th className="py-1 pr-2">p⁻σ</th>
                      <th className="py-1">{lang === "pt" ? "Produto" : "Product"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {decomp.steps.map((st, idx) => (
                      <tr key={st.stepIndex} className="border-b border-slate-800/60 text-slate-200">
                        <td className="py-1 pr-2">
                          <span
                            className="inline-block w-2 h-2 rounded-full mr-1.5"
                            style={{ backgroundColor: FACTOR_PALETTE[idx % FACTOR_PALETTE.length] }}
                          />
                          {st.stepIndex}
                        </td>
                        <td className="py-1 pr-2 font-semibold">p = {st.prime}</td>
                        <td className="py-1 pr-2 text-slate-400">
                          {(-st.primeFrequency).toFixed(4)}
                        </td>
                        <td className="py-1 pr-2">{radToDeg(st.primeWrappedAngle).toFixed(1)}°</td>
                        <td className="py-1 pr-2">×{st.primeAmplitude.toFixed(4)}</td>
                        <td className="py-1 text-cyan-300">
                          {st.productAfter}⁻ˢ = {formatPhaseComplex(st.cumulativeVector, 3, lang)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-2.5 rounded bg-slate-950/60 border border-slate-800 text-slate-300 font-sans text-xs">
                {decomp.n === 1
                  ? lang === "pt"
                    ? "n = 1 é a unidade multiplicativa (ω = 0, vetor fixo 1). Selecione n = 12 (2²·3) para observar a composição de rotações."
                    : "n = 1 is the multiplicative unit (ω = 0, stationary vector 1). Select n = 12 (2²·3) to observe rotation composition."
                  : lang === "pt"
                  ? `n = ${decomp.n} é primo: frequência logarítmica fundamental −ln(${decomp.n}) = ${(-decomp.totalFrequency).toFixed(4)} rad/u. Clique em 12 ou 30 para ver compostos.`
                  : `n = ${decomp.n} is prime: fundamental log frequency −ln(${decomp.n}) = ${(-decomp.totalFrequency).toFixed(4)} rad/u. Click 12 or 30 to inspect composites.`}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-view 2: Neighbor transitions 12 -> 13 vs 20 -> 21 in exponent & residue geometry */}
      {subView === "neighbors" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              {
                tr: trans12,
                headingPt: "Passagem 12 → 13 (primo emergente)",
                headingEn: "Transition 12 → 13 (emerging prime)",
                tone: "border-cyan-500/35",
              },
              {
                tr: trans20,
                headingPt: "Passagem 20 → 21 (composto 3·7)",
                headingEn: "Transition 20 → 21 (composite 3·7)",
                tone: "border-amber-500/35",
              },
            ].map(({ tr: item, headingPt, headingEn, tone }) => (
              <div
                key={item.n.toString()}
                className={`bg-slate-950/75 border ${tone} rounded-lg p-3 space-y-2 font-mono text-xs tabular-nums`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">
                    {lang === "pt" ? headingPt : headingEn}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] border ${
                      item.nextIsPrime
                        ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/40"
                        : "bg-amber-500/15 text-amber-300 border-amber-500/40"
                    }`}
                  >
                    {item.nextIsPrime
                      ? lang === "pt"
                        ? "Primo (BigInt exato)"
                        : "Prime (exact BigInt)"
                      : lang === "pt"
                      ? `Composto (${item.nextLabel})`
                      : `Composite (${item.nextLabel})`}
                  </span>
                </div>

                <div className="text-[11px] text-slate-300 space-y-0.5">
                  <div>
                    {item.n.toString()} = <span className="text-cyan-300">{item.nLabel}</span> →{" "}
                    {item.nextN.toString()} ={" "}
                    <span className={item.nextIsPrime ? "text-teal-300" : "text-amber-300"}>
                      {item.nextLabel}
                    </span>
                  </div>
                  <div className="text-slate-400">
                    gcd({item.n.toString()}, {item.nextN.toString()}) = {item.gcdExact.toString()} ·{" "}
                    supp(v(n)) ∩ supp(v(n+1)) = ∅
                  </div>
                </div>

                {/* Residue comparison table mod 2, 3, 5, 7, 11 */}
                <table className="w-full text-[10.5px] border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-500">
                      <th className="py-1 text-left">mod p</th>
                      {item.residues.map((r) => (
                        <th key={r.prime} className="py-1 text-center">
                          p={r.prime}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-slate-800/50 text-slate-300">
                      <td className="py-1 text-slate-500">{item.n.toString()} mod p</td>
                      {item.residues.map((r) => (
                        <td
                          key={r.prime}
                          className={`py-1 text-center ${
                            r.dividesN ? "text-cyan-300 font-bold" : "text-slate-400"
                          }`}
                        >
                          {r.nModP}
                        </td>
                      ))}
                    </tr>
                    <tr className="text-slate-200">
                      <td className="py-1 text-slate-500">{item.nextN.toString()} mod p</td>
                      {item.residues.map((r) => (
                        <td
                          key={r.prime}
                          className={`py-1 text-center ${
                            r.dividesNext ? "text-amber-300 font-bold" : "text-slate-400"
                          }`}
                        >
                          {r.nextModP}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            ))}
          </div>

          {/* Active n -> n + 1 live readout + Mathematical proof explanation */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3 space-y-1.5 text-xs">
            <div className="font-mono text-slate-200 tabular-nums">
              <strong>
                {lang === "pt" ? "Vizinho ativo:" : "Active neighbor:"} {transActive.n.toString()} (
                {transActive.nLabel}) → {transActive.nextN.toString()} ({transActive.nextLabel})
              </strong>{" "}
              · gcd = {transActive.gcdExact.toString()} ·{" "}
              {transActive.nextIsPrime
                ? lang === "pt"
                  ? "n + 1 é primo"
                  : "n + 1 is prime"
                : lang === "pt"
                ? `n + 1 é composto (menor fator p = ${transActive.smallestWitnessOfNext})`
                : `n + 1 is composite (smallest factor p = ${transActive.smallestWitnessOfNext})`}
            </div>
            <p className="text-slate-300 leading-relaxed">
              <strong className="text-amber-300">
                {lang === "pt"
                  ? "Por que coprimalidade entre vizinhos NÃO certifica primalidade (Teorema + contraexemplo):"
                  : "Why neighbor coprimality does NOT certify primality (Theorem + counterexample):"}
              </strong>{" "}
              {lang === "pt"
                ? "Todo par consecutivo satisfaz gcd(n, n+1) = 1, logo v(n) e v(n+1) têm suportes primos disjuntos. Em 12 → 13, como 2 e 3 dividem 12, 13 evita os únicos primos ≤ √13 (< 4) e resulta primo. Já em 20 → 21, 20 bloqueia apenas 2 e 5, deixando livres os resíduos 21 ≡ 0 (mod 3) e 21 ≡ 0 (mod 7): os novos eixos primos emergem em produto composto 3·7."
                : "Every consecutive pair satisfies gcd(n, n+1) = 1, so v(n) and v(n+1) have disjoint prime supports. In 12 → 13, since 2 and 3 divide 12, 13 avoids all primes ≤ √13 and must be prime. In 20 → 21, 20 only blocks 2 and 5, leaving 21 ≡ 0 (mod 3) and 21 ≡ 0 (mod 7) free: new prime axes emerge as the composite product 3·7."}
            </p>
          </div>
        </div>
      )}

      {/* Sub-view 3: Reused PrimeFactorTree */}
      {subView === "tree" && <PrimeFactorTree n={activeN} />}

      {/* Sub-view 4: Reused SharedCirclesExplorer */}
      {subView === "circles" && <SharedCirclesExplorer />}
    </section>
  );
};
