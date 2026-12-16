import React, { useMemo, useState } from "react";
import {
  analyzeCircleR,
  brahmaguptaCompose,
  findBridgesByDifferenceBigInt,
  findBridgesByDivisorsBigInt,
  findSharedCircles,
} from "../../math/arithmeticGeometry";
import { formatSqrt, simplifySqrt } from "../../math/divisor";
import { useObservatory } from "../../state/ObservatoryContext";
import { MathView } from "../../components/MathView";

export const SharedCirclesExplorer: React.FC = () => {
  const { selectedSharedR, setSelectedSharedR, setSelectedNatural, sendGaussianToObservatory } =
    useObservatory();

  const [maxR, setMaxR] = useState(250);
  const [bridgeN, setBridgeN] = useState("8");
  const [bridgeM, setBridgeM] = useState("28");

  // Brahmagupta–Fibonacci inputs
  const [bfA, setBfA] = useState(1);
  const [bfB, setBfB] = useState(2);
  const [bfC, setBfC] = useState(2);
  const [bfD, setBfD] = useState(3);

  const sharedList = useMemo(() => findSharedCircles(maxR, 2), [maxR]);
  const currentR = useMemo(() => analyzeCircleR(selectedSharedR), [selectedSharedR]);

  // Exact BigInt bridge test comparing both independent algorithms
  const bridgeCheck = useMemo(() => {
    try {
      const nBig = BigInt(bridgeN.trim());
      const mBig = BigInt(bridgeM.trim());
      if (nBig < 1n || mBig < 1n || nBig === mBig) return null;
      const t0 = performance.now();
      const diffBridges = findBridgesByDifferenceBigInt(nBig, mBig);
      const tDiff = performance.now() - t0;

      // Only run divisor enumeration if numbers are reasonably bounded (< 10^10)
      const canRunDiv = nBig < 10_000_000_000n && mBig < 10_000_000_000n;
      const t1 = performance.now();
      const divBridges = canRunDiv ? findBridgesByDivisorsBigInt(nBig, mBig) : null;
      const tDiv = performance.now() - t1;

      return {
        nBig,
        mBig,
        sameParity: (nBig & 1n) === (mBig & 1n),
        diffBridges,
        divBridges,
        tDiff,
        tDiv,
      };
    } catch {
      return null;
    }
  }, [bridgeN, bridgeM]);

  const bfRes = useMemo(
    () => brahmaguptaCompose(bfA, bfB, bfC, bfD),
    [bfA, bfB, bfC, bfD]
  );

  return (
    <div className="space-y-4">
      {/* Selected Circle R Analysis */}
      <div className="bg-[#0e121b] border border-slate-800/90 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Circunferências Compartilhadas: x² + y² = R
            </h3>
            <p className="text-xs text-slate-400">
              Representações inteiras estritamente positivas a² + b² = R (excluindo eixos a=0 ou b=0) geram áreas n = a·b.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
            {[25, 50, 65, 85, 125, 169, 200, 325, 625].map((rVal) => {
              const s = Math.round(Math.sqrt(rVal));
              const isPythPreset = s * s === rVal;
              return (
                <button
                  key={rVal}
                  type="button"
                  onClick={() => setSelectedSharedR(rVal)}
                  className={`px-2 py-1 rounded border cursor-pointer transition ${
                    selectedSharedR === rVal
                      ? isPythPreset
                        ? "bg-yellow-500/25 text-yellow-200 border-yellow-400 font-bold"
                        : "bg-cyan-500/20 text-cyan-300 border-cyan-500/40 font-semibold"
                      : isPythPreset
                      ? "bg-yellow-500/10 text-yellow-300 border-yellow-500/40 hover:border-yellow-300"
                      : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
                  }`}
                >
                  {isPythPreset ? `★ R=${rVal}` : `R=${rVal}`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-mono">
                <span className="text-xs text-slate-400">R =</span>
                <input
                  type="number"
                  min={2}
                  max={100000}
                  value={selectedSharedR}
                  onChange={(e) => setSelectedSharedR(Math.max(2, parseInt(e.target.value, 10) || 2))}
                  className="w-24 bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-sm font-bold text-cyan-300 outline-none"
                />
                <span className="text-xs text-slate-400">
                  {(() => {
                    const { coefficient, radicand } = simplifySqrt(selectedSharedR);
                    if (radicand === 1 || coefficient > 1) {
                      return `r = √${selectedSharedR} = ${currentR.rExactStr}`;
                    }
                    return `r = ${currentR.rExactStr}`;
                  })()}
                </span>
              </div>
              <span className="text-[11px] font-mono text-teal-300">
                k(R) = {currentR.kFormula} · r₂(R) = {currentR.r2SignedOrdered}
              </span>
            </div>

            <div className="text-[11px] font-mono text-slate-400">
              Fatoração de R:{" "}
              <span className="text-amber-300">
                {currentR.factors.map((f) => (f.power > 1 ? `${f.prime}^${f.power}` : `${f.prime}`)).join(" · ")}
              </span>
              {currentR.axisRepresentations.length > 0 && (
                <span className="ml-2 text-slate-500">
                  (Eixo excluído das áreas: (0, {currentR.axisRepresentations[0][1]}))
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              {currentR.positivePairs.length === 0 ? (
                <div className="text-xs text-slate-500 italic py-2">
                  R = {selectedSharedR} não possui representações estritamente positivas como soma de dois quadrados.
                </div>
              ) : (
                currentR.positivePairs.map((p) => (
                  <div
                    key={`${p.a}-${p.b}`}
                    className="flex items-center justify-between bg-slate-900/80 border border-slate-800 rounded-md px-3 py-2 font-mono text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-lime-300 font-semibold">
                        ({p.a}, {p.b})
                      </span>
                      <span className="text-slate-400">
                        {p.a}² + {p.b}² = {p.R}
                      </span>
                      <span className="text-cyan-300 font-bold">n = {p.n}</span>
                      <span className="text-slate-500">s={p.sum}, δ={p.diff}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedNatural(p.n)}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[11px] cursor-pointer"
                      >
                        Inspecionar n={p.n}
                      </button>
                      <button
                        type="button"
                        onClick={() => sendGaussianToObservatory(p.a, p.b, "zeta")}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-teal-300 text-[11px] cursor-pointer"
                        title="Avaliar z = a + bi no Complex Observatory"
                      >
                        ζ(z)
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-800/70">
              <MathView math="k(R) = \frac{r_2(R) - 4I_{\square}(R) + 4I_{2\square}(R)}{8}" className="text-slate-300" />
            </div>
          </div>

          {/* Shared Circles Catalogue up to maxR */}
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-300 font-semibold">
                Catálogo de Pontes (k(R) ≥ 2 até R={maxR})
              </span>
              <input
                type="range"
                min={100}
                max={600}
                step={50}
                value={maxR}
                onChange={(e) => setMaxR(parseInt(e.target.value, 10))}
                className="w-28 accent-cyan-400"
              />
            </div>
            <div className="max-h-52 overflow-y-auto space-y-1 font-mono text-[11px] pr-1">
              {sharedList.map((item) => (
                <button
                  key={item.R}
                  type="button"
                  onClick={() => setSelectedSharedR(item.R)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded border text-left cursor-pointer transition ${
                    item.R === selectedSharedR
                      ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-200"
                      : "bg-slate-900/50 border-slate-800/70 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <span
                    className={`font-bold w-36 shrink-0 ${
                      item.isSquareR ? "text-yellow-300" : "text-amber-300"
                    }`}
                  >
                    {item.isSquareR ? "★ " : ""}R = {item.R}{" "}
                    <span className="text-slate-400 font-normal">({item.rExactStr})</span>
                  </span>
                  <span className="text-slate-400 truncate flex-1">
                    {item.positivePairs.map((p) => `(${p.a},${p.b})→${p.n}`).join(" · ")}
                  </span>
                  <span className="text-teal-300 ml-2">k={item.kFormula}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bidirectional Exact BigInt Bridge Tester (n, m) -> R */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#0e121b] border border-slate-800/90 rounded-xl p-4 space-y-3">
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Teste Bidirecional Exato (n, m) → R em BigInt
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Compara o Teorema da Diferença das Áreas <MathView math="2|n - m| = (s-t)(s+t)" /> com a interseção espectral{" "}
              <MathView math="\mathcal{R}(n) \cap \mathcal{R}(m)" />.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <label className="bg-slate-950 border border-slate-800 rounded px-2 py-1 flex items-center gap-1.5">
              <span className="text-slate-500">n =</span>
              <input
                type="text"
                value={bridgeN}
                onChange={(e) => setBridgeN(e.target.value)}
                className="w-28 bg-transparent text-cyan-300 outline-none"
              />
            </label>
            <label className="bg-slate-950 border border-slate-800 rounded px-2 py-1 flex items-center gap-1.5">
              <span className="text-slate-500">m =</span>
              <input
                type="text"
                value={bridgeM}
                onChange={(e) => setBridgeM(e.target.value)}
                className="w-28 bg-transparent text-cyan-300 outline-none"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setBridgeN("7");
                setBridgeM("25");
              }}
              className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:border-cyan-500 cursor-pointer"
            >
              7 ~ 25
            </button>
            <button
              type="button"
              onClick={() => {
                setBridgeN("8");
                setBridgeM("100");
              }}
              className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-rose-300 hover:border-rose-500 cursor-pointer"
            >
              8 ≁ 100
            </button>
          </div>

          {bridgeCheck && (
            <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 font-mono text-xs space-y-1.5">
              {!bridgeCheck.sameParity ? (
                <div className="text-rose-300">
                  Paridades distintas (n ≢ m mod 2): pelo Teorema da Paridade, não existe ponte R.
                </div>
              ) : bridgeCheck.diffBridges.length === 0 ? (
                <div className="text-slate-400">
                  Nenhuma circunferência compartilhada encontrada entre {bridgeCheck.nBig.toString()} e{" "}
                  {bridgeCheck.mBig.toString()}.
                </div>
              ) : (
                bridgeCheck.diffBridges.map((w) => (
                  <div
                    key={w.R.toString()}
                    className="flex flex-wrap items-center justify-between gap-2 text-teal-300"
                  >
                    <span className="font-bold">
                      R = {w.R.toString()}
                      {w.R <= 1_000_000_000_000n && (
                        <span className="text-slate-400 font-normal ml-1.5">
                          (r = {formatSqrt(Number(w.R))})
                        </span>
                      )}
                    </span>
                    <span className="text-slate-300">
                      ({w.pairN[0].toString()}, {w.pairN[1].toString()}) ↔ ({w.pairM[0].toString()},{" "}
                      {w.pairM[1].toString()})
                    </span>
                  </div>
                ))
              )}
              <div className="text-[10px] text-slate-500 pt-1 border-t border-slate-800/70 flex justify-between">
                <span>Alg. Diferença: {bridgeCheck.tDiff.toFixed(2)} ms</span>
                <span>
                  {bridgeCheck.divBridges !== null
                    ? `Alg. Divisores: ${bridgeCheck.tDiv.toFixed(2)} ms (concordam: ${
                        bridgeCheck.divBridges.length === bridgeCheck.diffBridges.length ? "SIM" : "NÃO"
                      })`
                    : "Alg. Divisores omitido (>10¹⁰)"}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Brahmagupta-Fibonacci Composer */}
        <div className="bg-[#0e121b] border border-slate-800/90 rounded-xl p-4 space-y-3">
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Identidade de Brahmagupta–Fibonacci (Composição em ℤ[i])
            </h4>
            <MathView
              math="(a^2+b^2)(c^2+d^2) = (ac-bd)^2+(ad+bc)^2 = (ac+bd)^2+(ad-bc)^2"
              className="text-xs text-slate-300 mt-1"
            />
          </div>

          <div className="grid grid-cols-4 gap-2 font-mono text-xs">
            {[
              ["a", bfA, setBfA],
              ["b", bfB, setBfB],
              ["c", bfC, setBfC],
              ["d", bfD, setBfD],
            ].map(([lbl, val, setter]) => (
              <label
                key={lbl as string}
                className="bg-slate-950 border border-slate-800 rounded px-2 py-1 flex items-center justify-between"
              >
                <span className="text-slate-500">{lbl as string}=</span>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={val as number}
                  onChange={(e) => (setter as (v: number) => void)(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-12 bg-transparent text-right text-cyan-300 outline-none"
                />
              </label>
            ))}
          </div>

          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 font-mono text-xs space-y-1.5">
            <div className="text-slate-300">
              R₁ · R₂ = {bfRes.R1} · {bfRes.R2} ={" "}
              <strong className="text-amber-300">{bfRes.productR}</strong>
            </div>
            <div className="text-teal-300">
              Rep. 1: ({bfRes.rep1.x}, {bfRes.rep1.y}) → área n₁ = {bfRes.rep1.area}
            </div>
            <div className="text-cyan-300">
              Rep. 2: ({bfRes.rep2.x}, {bfRes.rep2.y}) → área n₂ = {bfRes.rep2.area}
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-slate-800/70">
              <span className="text-[10.5px] text-slate-400">
                {bfRes.areDistinctPositive
                  ? "Gera duas áreas positivas distintas na mesma circunferência."
                  : "Representações coincidem ou tocam os eixos."}
              </span>
              <button
                type="button"
                onClick={() => setSelectedSharedR(bfRes.productR)}
                className="text-[11px] text-cyan-400 hover:text-cyan-300 cursor-pointer"
              >
                Abrir R={bfRes.productR} →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
