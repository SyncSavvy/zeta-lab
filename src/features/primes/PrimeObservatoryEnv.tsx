import React, { useMemo, useState } from "react";
import { useObservatory } from "../../state/ObservatoryContext";
import {
  checkPrimalityBigInt,
  computeZeroSpacingStats,
  evaluateEulerProduct,
  evaluateExplicitFormulaPsi,
  getPrimesUpTo,
  riemannVonMangoldtN,
  samplePrimeCountingFunctions,
} from "../../math/numberTheory";
import { KNOWN_ZEROS } from "../../math/specialFunctions";
import { ScientificChart, type ChartSeries } from "../../components/ScientificChart";
import { MathView } from "../../components/MathView";
import { formatComplex } from "../../math/complex";

type PrimeTab = "explorer" | "counting" | "euler" | "explicit" | "zeros";

export const PrimeObservatoryEnv: React.FC = () => {
  const { sendNumberToArithmetic, flyToComplex, setEnv } = useObservatory();
  const [tab, setTab] = useState<PrimeTab>("explicit");

  // Explorer state
  const [sieveLimit, setSieveLimit] = useState(500);
  const [primeTestInput, setPrimeTestInput] = useState("2305843009213693951");

  // Counting functions state
  const [countXMax, setCountXMax] = useState(5000);
  const [countMode, setCountMode] = useState<"absolute" | "error" | "chebyshev" | "mertens">("absolute");

  // Euler product state
  const [eulerSigma, setEulerSigma] = useState(2.0);
  const [eulerT, setEulerT] = useState(0.0);
  const [eulerPrimeCount, setEulerPrimeCount] = useState(80);

  // Explicit formula state
  const [expXMax, setExpXMax] = useState(50);
  const [expZeros, setExpZeros] = useState(25);
  const [expCorrections, setExpCorrections] = useState(true);
  const [expShowPairIdx, setExpShowPairIdx] = useState<number | null>(0);

  // Explorer computations
  const explorerData = useMemo(() => {
    const primes = getPrimesUpTo(sieveLimit);
    const gaps: number[] = [];
    const twins: [number, number][] = [];
    let mod4_1 = 0;
    let mod4_3 = 0;
    for (let i = 0; i < primes.length; i++) {
      const p = primes[i];
      if (p % 4 === 1) mod4_1++;
      else if (p % 4 === 3) mod4_3++;
      if (i > 0) {
        const g = p - primes[i - 1];
        gaps.push(g);
        if (g === 2) twins.push([primes[i - 1], p]);
      }
    }
    return { primes, gaps, twins, mod4_1, mod4_3 };
  }, [sieveLimit]);

  const primalityCheck = useMemo(() => {
    try {
      const val = BigInt(primeTestInput.trim());
      if (val < 0n) return null;
      return checkPrimalityBigInt(val);
    } catch {
      return null;
    }
  }, [primeTestInput]);

  // Counting functions computations
  const countingSamples = useMemo(
    () => (tab === "counting" ? samplePrimeCountingFunctions(countXMax, 180) : []),
    [tab, countXMax]
  );

  const countingSeries = useMemo((): ChartSeries[] => {
    if (!countingSamples.length) return [];
    const xs = countingSamples.map((s) => s.x);
    if (countMode === "absolute") {
      return [
        { id: "pi", label: "π(x)", color: "#38bdf8", xs, ys: countingSamples.map((s) => s.pi), lineWidth: 2 },
        { id: "li", label: "Li(x)", color: "#57f2c4", xs, ys: countingSamples.map((s) => s.Li), lineWidth: 1.5, dash: [4, 3] },
        { id: "R", label: "R(x)", color: "#fbbf24", xs, ys: countingSamples.map((s) => s.R), lineWidth: 1.5 },
        { id: "xlnx", label: "x / ln(x)", color: "#fb7185", xs, ys: countingSamples.map((s) => s.xOverLnX), lineWidth: 1.3, dash: [2, 3] },
      ];
    }
    if (countMode === "error") {
      return [
        { id: "err-li", label: "Li(x) − π(x)", color: "#57f2c4", xs, ys: countingSamples.map((s) => s.Li - s.pi), lineWidth: 1.8 },
        { id: "err-R", label: "R(x) − π(x)", color: "#fbbf24", xs, ys: countingSamples.map((s) => s.R - s.pi), lineWidth: 1.8 },
        { id: "err-pnt", label: "π(x) − x/ln(x)", color: "#fb7185", xs, ys: countingSamples.map((s) => s.pi - s.xOverLnX), lineWidth: 1.4, opacity: 0.8 },
      ];
    }
    if (countMode === "chebyshev") {
      return [
        { id: "psi", label: "ψ(x)", color: "#38bdf8", xs, ys: countingSamples.map((s) => s.psi), lineWidth: 2 },
        { id: "theta", label: "θ(x)", color: "#a78bfa", xs, ys: countingSamples.map((s) => s.theta), lineWidth: 1.7 },
        { id: "id-x", label: "y = x", color: "#64748b", xs, ys: xs, lineWidth: 1.2, dash: [4, 4] },
      ];
    }
    return [
      { id: "mertens", label: "M(x) = Σ μ(n)", color: "#57f2c4", xs, ys: countingSamples.map((s) => s.mertens), lineWidth: 1.8 },
      { id: "sqrt", label: "+√x", color: "#fb7185", xs, ys: xs.map((x) => Math.sqrt(x)), lineWidth: 1.1, dash: [4, 4] },
      { id: "nsqrt", label: "−√x", color: "#fb7185", xs, ys: xs.map((x) => -Math.sqrt(x)), lineWidth: 1.1, dash: [4, 4] },
    ];
  }, [countingSamples, countMode]);

  // Euler product computation
  const eulerData = useMemo(
    () =>
      tab === "euler"
        ? evaluateEulerProduct({ re: eulerSigma, im: eulerT }, eulerPrimeCount)
        : null,
    [tab, eulerSigma, eulerT, eulerPrimeCount]
  );

  // Explicit formula computation
  const explicitData = useMemo(
    () =>
      tab === "explicit"
        ? evaluateExplicitFormulaPsi({
            xMin: 1.5,
            xMax: expXMax,
            zeroCount: expZeros,
            includeCorrectionTerms: expCorrections,
            includeIndividualPairs: expShowPairIdx !== null,
            samples: 300,
          })
        : [],
    [tab, expXMax, expZeros, expCorrections, expShowPairIdx]
  );

  const explicitRMS = useMemo(() => {
    if (!explicitData.length) return 0;
    const sumSq = explicitData.reduce((acc, s) => acc + s.error * s.error, 0);
    return Math.sqrt(sumSq / explicitData.length);
  }, [explicitData]);

  // Zero statistics computation
  const zeroStats = useMemo(() => computeZeroSpacingStats(KNOWN_ZEROS, 12), []);

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#080a10] text-slate-100">
      {/* Sub-navigation */}
      <div className="px-4 py-2.5 border-b border-slate-800/80 bg-[#0d1018] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div>
          <h2 className="text-sm font-semibold text-white">Prime Observatory</h2>
          <p className="text-[11px] text-slate-400">
            Teoria Analítica dos Números · Primos, Produto de Euler, Fórmula Explícita e Zeros
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono">
          {(
            [
              ["explicit", "Fórmula Explícita ψ₀(x)"],
              ["counting", "π(x), Li(x), R(x), M(x)"],
              ["euler", "Produto de Euler"],
              ["zeros", "Estatística dos Zeros"],
              ["explorer", "Explorador & Primalidade"],
            ] as [PrimeTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
                tab === id
                  ? "bg-cyan-500/20 text-cyan-300 font-semibold border border-cyan-500/35"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5">
        <div className="max-w-6xl mx-auto space-y-4">
          {/* TAB 1: RIEMANN EXPLICIT FORMULA */}
          {tab === "explicit" && (
            <div className="space-y-4">
              <div className="bg-[#0e121b] border border-slate-800/90 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">
                      Reconstrução Espectral da Função de Chebyshev ψ₀(x) via Zeros de ζ(s)
                    </h3>
                    <div className="mt-1">
                      <MathView
                        math="\psi_0(x) = x - \sum_{\rho} \frac{x^\rho}{\rho} - \ln(2\pi) - \frac{1}{2}\ln\!\left(1 - x^{-2}\right), \quad x > 1"
                        className="text-cyan-300 text-xs sm:text-sm"
                      />
                    </div>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 font-mono text-xs">
                    <span className="text-slate-400">Erro RMS truncado: </span>
                    <strong className="text-teal-300">{explicitRMS.toFixed(4)}</strong>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs font-mono">
                  <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Pares de zeros K</span>
                      <span className="text-cyan-300 font-bold">{expZeros} / 50</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={50}
                      value={expZeros}
                      onChange={(e) => setExpZeros(parseInt(e.target.value, 10))}
                      className="w-full accent-cyan-400"
                    />
                  </div>

                  <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Intervalo x_max</span>
                      <span className="text-cyan-300 font-bold">{expXMax}</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={150}
                      step={5}
                      value={expXMax}
                      onChange={(e) => setExpXMax(parseInt(e.target.value, 10))}
                      className="w-full accent-cyan-400"
                    />
                  </div>

                  <label className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between cursor-pointer">
                    <span className="text-slate-300">Termos corretivos −ln(2π)−½ln(1−x⁻²)</span>
                    <input
                      type="checkbox"
                      checked={expCorrections}
                      onChange={(e) => setExpCorrections(e.target.checked)}
                      className="accent-cyan-400 ml-2"
                    />
                  </label>

                  <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Isolar par ρ_k</span>
                      <span className="text-amber-300">
                        {expShowPairIdx === null ? "Off" : `k=${expShowPairIdx + 1}`}
                      </span>
                    </div>
                    <select
                      value={expShowPairIdx === null ? "none" : String(expShowPairIdx)}
                      onChange={(e) =>
                        setExpShowPairIdx(e.target.value === "none" ? null : parseInt(e.target.value, 10))
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs text-slate-200"
                    >
                      <option value="none">Nenhum</option>
                      {KNOWN_ZEROS.slice(0, Math.max(1, expZeros)).map((g, i) => (
                        <option key={i} value={i}>
                          ρ{i + 1} (γ={g.toFixed(3)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <ScientificChart
                  height={290}
                  xLabel="x"
                  yLabel="ψ₀(x)"
                  series={[
                    {
                      id: "psi-exact",
                      label: "ψ₀(x) exata (valor médio nos saltos)",
                      color: "#38bdf8",
                      xs: explicitData.map((s) => s.x),
                      ys: explicitData.map((s) => s.psiExact),
                      lineWidth: 2,
                    },
                    {
                      id: "psi-approx",
                      label: `Aproximação truncada (K=${expZeros} pares conjugados)`,
                      color: "#57f2c4",
                      xs: explicitData.map((s) => s.x),
                      ys: explicitData.map((s) => s.psiApprox),
                      lineWidth: 1.7,
                    },
                  ]}
                />

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
                  <div className="bg-slate-950/50 border border-slate-800/80 rounded-lg p-2.5">
                    <div className="text-[11px] font-mono text-slate-400 mb-1">
                      Erro de truncamento observado: ψ_trunc(x) − ψ₀(x)
                    </div>
                    <ScientificChart
                      height={155}
                      xLabel="x"
                      yLabel="Erro"
                      series={[
                        {
                          id: "err",
                          label: "Erro de truncamento",
                          color: "#fb7185",
                          xs: explicitData.map((s) => s.x),
                          ys: explicitData.map((s) => s.error),
                          lineWidth: 1.4,
                        },
                      ]}
                    />
                  </div>

                  {expShowPairIdx !== null && expShowPairIdx < expZeros && (
                    <div className="bg-slate-950/50 border border-slate-800/80 rounded-lg p-2.5">
                      <div className="text-[11px] font-mono text-amber-300 mb-1">
                        Contribuição individual do par conjugado ρ_{expShowPairIdx + 1} = ½ ±{" "}
                        {KNOWN_ZEROS[expShowPairIdx].toFixed(4)}i
                      </div>
                      <ScientificChart
                        height={155}
                        xLabel="x"
                        yLabel="−2 Re(x^ρ/ρ)"
                        series={[
                          {
                            id: "single-pair",
                            label: `Par ρ${expShowPairIdx + 1}`,
                            color: "#fbbf24",
                            xs: explicitData.map((s) => s.x),
                            ys: explicitData.map((s) => s.pairTerms?.[expShowPairIdx] ?? 0),
                            lineWidth: 1.6,
                          },
                        ]}
                      />
                    </div>
                  )}
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  <strong className="text-slate-300">Rigor computacional:</strong> A fórmula completa exige a soma simétrica infinita sobre todos os zeros não triviais. A curva exibida é uma <strong>aproximação computacional truncada</strong> usando os primeiros {expZeros} pares conjugados verificados (altura máxima γ = {expZeros > 0 ? KNOWN_ZEROS[expZeros - 1].toFixed(4) : "—"}).
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: COUNTING & ASYMPTOTIC FUNCTIONS */}
          {tab === "counting" && (
            <div className="bg-[#0e121b] border border-slate-800/90 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    Funções Aritméticas, de Contagem e Aproximações Assintóticas
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Convenção adotada: integral logarítmica deslocada Li(x) = ∫₂ˣ dt/ln(t) e funções escada contínuas à direita nos inteiros.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
                  {(
                    [
                      ["absolute", "π(x) vs Li, R, x/ln(x)"],
                      ["error", "Erros absolutos"],
                      ["chebyshev", "Chebyshev θ(x), ψ(x)"],
                      ["mertens", "Mertens M(x) & ±√x"],
                    ] as const
                  ).map(([m, lbl]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setCountMode(m)}
                      className={`px-2.5 py-1 rounded border cursor-pointer ${
                        countMode === m
                          ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/40 font-semibold"
                          : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs font-mono">
                <span className="text-slate-400">Limite x_max:</span>
                <input
                  type="range"
                  min={100}
                  max={50000}
                  step={100}
                  value={countXMax}
                  onChange={(e) => setCountXMax(parseInt(e.target.value, 10))}
                  className="w-64 accent-cyan-400"
                />
                <span className="text-cyan-300 font-bold">{countXMax.toLocaleString()}</span>
                {countingSamples.length > 0 && (
                  <span className="ml-auto text-slate-400">
                    π({countXMax}) ={" "}
                    <strong className="text-white">
                      {countingSamples[countingSamples.length - 1].pi}
                    </strong>{" "}
                    · Li = {countingSamples[countingSamples.length - 1].Li.toFixed(1)} · R ={" "}
                    {countingSamples[countingSamples.length - 1].R.toFixed(1)}
                  </span>
                )}
              </div>

              <ScientificChart
                height={340}
                xLabel="x"
                yLabel={countMode === "error" ? "Diferença" : "Valor"}
                series={countingSeries}
              />
            </div>
          )}

          {/* TAB 3: INTERACTIVE EULER PRODUCT */}
          {tab === "euler" && eulerData && (
            <div className="bg-[#0e121b] border border-slate-800/90 rounded-xl p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    Produto Infinito de Euler Interativo
                  </h3>
                  <MathView
                    math="\zeta(s) = \prod_{p \in \mathbb{P}} \left(1 - p^{-s}\right)^{-1}, \qquad \mathrm{Re}(s) > 1"
                    className="text-cyan-300 text-sm mt-1"
                  />
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-mono border ${
                    eulerData.convergentRegion
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                      : "bg-amber-500/15 text-amber-300 border-amber-500/35"
                  }`}
                >
                  {eulerData.convergentRegion
                    ? "Re(s) > 1 · Convergência absoluta"
                    : "Re(s) ≤ 1 · Fora da região de convergência absoluta (investigação experimental)"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs">
                <label className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 space-y-1">
                  <div className="flex justify-between text-slate-400">
                    <span>Re(s) = σ</span>
                    <span className="text-cyan-300 font-bold">{eulerSigma.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={4.0}
                    step={0.05}
                    value={eulerSigma}
                    onChange={(e) => setEulerSigma(parseFloat(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </label>

                <label className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 space-y-1">
                  <div className="flex justify-between text-slate-400">
                    <span>Im(s) = t</span>
                    <span className="text-cyan-300 font-bold">{eulerT.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={-25}
                    max={25}
                    step={0.25}
                    value={eulerT}
                    onChange={(e) => setEulerT(parseFloat(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </label>

                <label className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 space-y-1">
                  <div className="flex justify-between text-slate-400">
                    <span>Primos incluídos</span>
                    <span className="text-teal-300 font-bold">
                      {eulerData.steps.length} (p_max = {eulerData.steps[eulerData.steps.length - 1]?.prime})
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={400}
                    step={5}
                    value={eulerPrimeCount}
                    onChange={(e) => setEulerPrimeCount(parseInt(e.target.value, 10))}
                    className="w-full accent-teal-400"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-slate-950/50 border border-slate-800 rounded-lg p-3 space-y-1.5">
                  <div className="text-xs font-mono text-slate-300 flex justify-between">
                    <span>Evolução no plano complexo</span>
                    <span className="text-cyan-300">
                      ∏ ≈ {formatComplex(eulerData.finalProduct, 5)}
                    </span>
                  </div>
                  <ScientificChart
                    height={250}
                    equalAspect
                    xLabel="Re"
                    yLabel="Im"
                    series={[
                      {
                        id: "ep-path",
                        label: "Produtos parciais",
                        color: "#38bdf8",
                        xs: eulerData.steps.map((st) => st.partialProduct.re),
                        ys: eulerData.steps.map((st) => st.partialProduct.im),
                        lineWidth: 1.6,
                      },
                      {
                        id: "zeta-ref",
                        label: `ζ(s) = ${formatComplex(eulerData.zetaReference, 4)}`,
                        color: "#57f2c4",
                        xs: [eulerData.zetaReference.re],
                        ys: [eulerData.zetaReference.im],
                        mode: "markers",
                        markerRadius: 6,
                      },
                    ]}
                  />
                </div>

                <div className="bg-slate-950/50 border border-slate-800 rounded-lg p-3 space-y-1.5">
                  <div className="text-xs font-mono text-slate-300 flex justify-between">
                    <span>Erro |∏(p ≤ p_k) − ζ(s)|</span>
                    <span className="text-amber-300">
                      Final: {eulerData.steps[eulerData.steps.length - 1]?.absError.toExponential(3)}
                    </span>
                  </div>
                  <ScientificChart
                    height={250}
                    xLabel="Índice k do primo p_k"
                    yLabel="Erro absoluto"
                    series={[
                      {
                        id: "ep-err",
                        label: "|P_k(s) − ζ(s)|",
                        color: "#fbbf24",
                        xs: eulerData.steps.map((st) => st.primeIndex),
                        ys: eulerData.steps.map((st) => st.absError),
                        lineWidth: 1.8,
                      },
                    ]}
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ZERO STATISTICS & N(T) */}
          {tab === "zeros" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-[#0e121b] border border-slate-800/90 rounded-xl p-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                    Contagem de Zeros N(T) vs Aproximação de Riemann–von Mangoldt
                  </h3>
                  <MathView
                    math="N_{\mathrm{RvM}}(T) = \frac{T}{2\pi}\ln\!\left(\frac{T}{2\pi e}\right) + \frac{7}{8}"
                    className="text-xs text-cyan-300"
                  />
                  <ScientificChart
                    height={240}
                    xLabel="T"
                    yLabel="N(T)"
                    series={[
                      {
                        id: "nt-exact",
                        label: "N(T) tabela verificada (50 zeros)",
                        color: "#38bdf8",
                        xs: KNOWN_ZEROS.map((g) => g),
                        ys: KNOWN_ZEROS.map((_, idx) => idx + 1),
                        lineWidth: 2,
                      },
                      {
                        id: "nt-rvm",
                        label: "Riemann–von Mangoldt",
                        color: "#57f2c4",
                        xs: KNOWN_ZEROS.map((g) => g),
                        ys: KNOWN_ZEROS.map((g) => riemannVonMangoldtN(g)),
                        lineWidth: 1.6,
                        dash: [4, 3],
                      },
                    ]}
                  />
                </div>

                <div className="bg-[#0e121b] border border-slate-800/90 rounded-xl p-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                    Espaçamentos Normalizados vs GUE (Wigner) & Poisson
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Amostra finita: 49 espaçamentos dos primeiros 50 zeros verificados (comparação experimental; repulsão de níveis ~ GUE).
                  </p>
                  <ScientificChart
                    height={240}
                    xLabel="Espaçamento normalizado δ"
                    yLabel="Densidade"
                    series={[
                      {
                        id: "hist",
                        label: "Histograma empírico (50 zeros)",
                        color: "rgba(56, 189, 248, 0.45)",
                        xs: zeroStats.histogram.map((b) => b.binCenter),
                        ys: zeroStats.histogram.map((b) => b.density),
                        mode: "bars",
                      },
                      {
                        id: "gue",
                        label: "GUE Wigner surmise",
                        color: "#57f2c4",
                        xs: zeroStats.histogram.map((b) => b.binCenter),
                        ys: zeroStats.histogram.map((b) => b.gue),
                        lineWidth: 2,
                      },
                      {
                        id: "poisson",
                        label: "Poisson e⁻ˢ",
                        color: "#fb7185",
                        xs: zeroStats.histogram.map((b) => b.binCenter),
                        ys: zeroStats.histogram.map((b) => b.poisson),
                        lineWidth: 1.5,
                        dash: [4, 3],
                      },
                    ]}
                  />
                </div>
              </div>

              <div className="bg-[#0e121b] border border-slate-800/90 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-200 font-semibold">
                    Tabela de Zeros Verificados (Odlyzko / LMFDB, 11 casas decimais)
                  </span>
                  <span className="text-slate-400">
                    Gap médio: {zeroStats.meanGap.toFixed(4)} · Mín: {zeroStats.minGap.toFixed(4)} · Máx:{" "}
                    {zeroStats.maxGap.toFixed(4)}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 max-h-56 overflow-y-auto font-mono text-[11px]">
                  {KNOWN_ZEROS.map((g, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        flyToComplex(0.5, g, 0.6, 0.6);
                        setEnv("observatory");
                      }}
                      className="flex items-center justify-between px-2 py-1 rounded bg-slate-950/70 border border-slate-800 hover:border-teal-500/40 text-slate-300 cursor-pointer transition"
                    >
                      <span className="text-teal-400">#{idx + 1}</span>
                      <span>{g.toFixed(5)}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: PRIME EXPLORER & DETERMINISTIC MILLER-RABIN */}
          {tab === "explorer" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-[#0e121b] border border-slate-800/90 rounded-xl p-4 space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                    Teste de Primalidade Exata em BigInt (Miller–Rabin Determinístico)
                  </h3>
                  <div className="flex items-center gap-2 font-mono text-xs">
                    <input
                      type="text"
                      value={primeTestInput}
                      onChange={(e) => setPrimeTestInput(e.target.value)}
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-md px-3 py-1.5 text-cyan-300 outline-none focus:border-cyan-500"
                      placeholder="Digite um inteiro arbitrário..."
                    />
                    <button
                      type="button"
                      onClick={() => setPrimeTestInput("2305843009213693951")}
                      className="px-2 py-1.5 rounded bg-slate-900 border border-slate-800 text-slate-300 cursor-pointer"
                    >
                      2⁶¹−1
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrimeTestInput("341550071728321")}
                      className="px-2 py-1.5 rounded bg-slate-900 border border-slate-800 text-slate-300 cursor-pointer"
                    >
                      Pseudoprimo
                    </button>
                  </div>

                  {primalityCheck && (
                    <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 font-mono text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className={primalityCheck.isPrime ? "text-teal-300 font-bold" : "text-rose-300 font-bold"}>
                          {primalityCheck.isPrime ? "★ PRIMO" : "○ COMPOSTO / NÃO PRIMO"}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-300">
                          {primalityCheck.proofType === "deterministic"
                            ? "Primalidade demonstrada"
                            : "Primalidade probabilística"}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">{primalityCheck.method}</div>
                    </div>
                  )}
                </div>

                <div className="bg-[#0e121b] border border-slate-800/90 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                      Classes de Congruência & Primos Gêmeos até {sieveLimit}
                    </h3>
                    <input
                      type="range"
                      min={100}
                      max={3000}
                      step={100}
                      value={sieveLimit}
                      onChange={(e) => setSieveLimit(parseInt(e.target.value, 10))}
                      className="w-32 accent-cyan-400"
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
                    <div className="bg-slate-950/60 border border-slate-800 rounded p-2">
                      <div className="text-[10px] text-slate-500">π({sieveLimit})</div>
                      <div className="text-base font-bold text-cyan-300">{explorerData.primes.length}</div>
                    </div>
                    <div className="bg-slate-950/60 border border-slate-800 rounded p-2">
                      <div className="text-[10px] text-slate-500">p ≡ 1 (mod 4)</div>
                      <div className="text-base font-bold text-lime-300">{explorerData.mod4_1}</div>
                    </div>
                    <div className="bg-slate-950/60 border border-slate-800 rounded p-2">
                      <div className="text-[10px] text-slate-500">p ≡ 3 (mod 4)</div>
                      <div className="text-base font-bold text-amber-300">{explorerData.mod4_3}</div>
                    </div>
                    <div className="bg-slate-950/60 border border-slate-800 rounded p-2">
                      <div className="text-[10px] text-slate-500">Pares Gêmeos</div>
                      <div className="text-base font-bold text-rose-300">{explorerData.twins.length}</div>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Primos p ≡ 1 (mod 4) decompõem-se em ℤ[i] como soma de dois quadrados e geram circunferências compartilhadas na Arithmetic Geometry.
                  </p>
                </div>
              </div>

              <div className="bg-[#0e121b] border border-slate-800/90 rounded-xl p-4 space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Lacunas entre Primos Consecutivos (p_{"{k+1}"} − p_k)
                </div>
                <ScientificChart
                  height={200}
                  xLabel="Índice k"
                  yLabel="Lacuna g_k"
                  series={[
                    {
                      id: "gaps",
                      label: "g_k = p_{k+1} − p_k",
                      color: "#38bdf8",
                      xs: explorerData.gaps.map((_, i) => i + 1),
                      ys: explorerData.gaps,
                      mode: "markers",
                      markerRadius: 2.6,
                    },
                  ]}
                />

                <div className="pt-2 border-t border-slate-800/70">
                  <div className="text-[11px] font-mono text-slate-400 mb-1.5">
                    Clique em qualquer primo para investigar em Arithmetic Geometry:
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto font-mono text-[11px]">
                    {explorerData.primes.slice(0, 120).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => sendNumberToArithmetic(p)}
                        className={`px-2 py-0.5 rounded border cursor-pointer transition ${
                          p % 4 === 1
                            ? "bg-lime-500/10 text-lime-300 border-lime-500/30 hover:bg-lime-500/20"
                            : "bg-slate-900 text-slate-300 border-slate-800 hover:border-cyan-500"
                        }`}
                        title={
                          p % 4 === 1
                            ? `p = ${p} ≡ 1 (mod 4): soma de dois quadrados`
                            : `p = ${p}`
                        }
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
