import React, { useMemo, useState } from "react";
import type { Complex, FunctionId } from "../../types/math";
import { useObservatory } from "../../state/ObservatoryContext";
import {
  evaluateFunction,
  evaluateFunctionDerivative,
  FUNCTION_REGISTRY,
} from "../../math/functionRegistry";
import {
  cAbs,
  cArgSafe,
  formatComplex,
  formatExponential,
  formatNumberCompact,
  formatPolar,
} from "../../math/complex";
import {
  findNearestKnownZero,
  functionalEquationResidual,
  xiRaw,
  zetaRaw,
} from "../../math/specialFunctions";
import {
  evaluateNormalizedRadiusEnergy,
  isRealZetaDomainPoint,
} from "../../math/normalizedRadiusZeta";
import { MathView } from "../../components/MathView";

interface ComplexInspectorPanelProps {
  hoverPoint: Complex | null;
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  valid: { label: "Válido", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  known_zero: { label: "Zero conhecido", cls: "bg-teal-500/15 text-teal-300 border-teal-500/30" },
  near_zero: { label: "Aprox. de zero", cls: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30" },
  pole: { label: "Polo", cls: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
  removable_singularity: {
    label: "Sing. removível",
    cls: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  overflow: { label: "Overflow", cls: "bg-orange-500/15 text-orange-300 border-orange-500/30" },
  indeterminate: { label: "Indeterminado", cls: "bg-slate-700 text-slate-300 border-slate-600" },
  non_convergent: { label: "Não convergente", cls: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
  out_of_domain: { label: "Fora do domínio", cls: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
  error: { label: "Erro", cls: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
};

export const ComplexInspectorPanel: React.FC<ComplexInspectorPanelProps> = ({ hoverPoint }) => {
  const {
    lang,
    activeFunction,
    compareFunction,
    selectedPoint,
    setSelectedPoint,
    pinnedPoints,
    pinPoint,
    updatePinnedPoint,
    removePinnedPoint,
    flyToComplex,
    openPhasesFromObservatory,
    continuousDynamics,
    zetaPendulumOrigin,
    openPendulumFromObservatory,
  } = useObservatory();

  const [useHover, setUseHover] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  const s = useHover && hoverPoint ? hoverPoint : selectedPoint;
  const meta = FUNCTION_REGISTRY[activeFunction];

  const evalRes = useMemo(() => evaluateFunction(activeFunction, s), [activeFunction, s]);
  const derivRes = useMemo(
    () => evaluateFunctionDerivative(activeFunction, s),
    [activeFunction, s]
  );
  const compareRes = useMemo(
    () => (compareFunction ? evaluateFunction(compareFunction, s) : null),
    [compareFunction, s]
  );

  // Zeta-specific deep diagnostics
  const zetaExtras = useMemo(() => {
    if (activeFunction !== "zeta") return null;
    const nearest = findNearestKnownZero(s);
    const [z1mr, z1mi] = zetaRaw(1 - s.re, -s.im);
    const [xir, xii] = xiRaw(s.re, s.im);
    const fe = functionalEquationResidual(s);
    let stripPos = "Fora da faixa crítica";
    if (Math.abs(s.re - 0.5) < 1e-4) stripPos = "Sobre a linha crítica Re(s) = 1/2";
    else if (s.re > 0 && s.re < 1) stripPos = "Interior da faixa crítica 0 < Re(s) < 1";
    else if (s.re >= 1) stripPos = "Semiplano de convergência Re(s) ≥ 1";
    else stripPos = "Semiplano esquerdo Re(s) ≤ 0 (continuação analítica)";
    return {
      nearest,
      zeta1MinusS: { re: z1mr, im: z1mi },
      xi: { re: xir, im: xii },
      fe,
      stripPos,
    };
  }, [activeFunction, s]);

  // Normalized-radius pendulum bridge comparison (real axis σ > 1, Im(s) = 0 ONLY)
  const pendulumBridge = useMemo(() => {
    const isRealDomain = isRealZetaDomainPoint(selectedPoint.re, selectedPoint.im);
    const hasImagPart = Math.abs(selectedPoint.im) > 1e-9;
    if (!isRealDomain) {
      return {
        isRealDomain: false,
        hasImagPart,
        evalData: null,
      };
    }
    return {
      isRealDomain: true,
      hasImagPart: false,
      evalData: evaluateNormalizedRadiusEnergy(continuousDynamics.x, selectedPoint.re),
    };
  }, [selectedPoint.re, selectedPoint.im, continuousDynamics.x]);

  const sAbs = cAbs(s);
  const sArg = cArgSafe(s);

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedMsg(label);
    setTimeout(() => setCopiedMsg(null), 1600);
  };

  const exportPins = (fmt: "json" | "csv" | "latex") => {
    const rows = pinnedPoints.map((p) => {
      const r = evaluateFunction(activeFunction, p.s);
      return {
        label: p.label,
        sigma: p.s.re,
        t: p.s.im,
        fn: activeFunction,
        w_re: r.re,
        w_im: r.im,
        abs: r.abs,
        arg_rad: r.arg,
        status: r.status,
      };
    });

    let content = "";
    let mime = "text/plain";
    let ext = fmt;

    if (fmt === "json") {
      content = JSON.stringify({ activeFunction, current: s, pinnedPoints: rows }, null, 2);
      mime = "application/json";
    } else if (fmt === "csv") {
      content = [
        "label,sigma,t,function,w_re,w_im,abs,arg_rad,status",
        ...rows.map(
          (r) =>
            `"${r.label}",${r.sigma},${r.t},${r.fn},${r.w_re},${r.w_im},${r.abs},${r.arg_rad ?? ""},${r.status}`
        ),
      ].join("\n");
      mime = "text/csv";
    } else {
      content = rows
        .map(
          (r) =>
            `% ${r.label}\n${meta.latex}\\left(${r.sigma.toFixed(6)} ${r.t >= 0 ? "+" : "-"} ${Math.abs(r.t).toFixed(6)}i\\right) \\approx ${formatComplex({ re: r.w_re, im: r.w_im }, 6)}`
        )
        .join("\n\n");
      ext = "tex" as "latex";
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `complex-inspector-${activeFunction}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const badge = STATUS_BADGE[evalRes.status] ?? STATUS_BADGE.valid;

  return (
    <div className="h-full flex flex-col bg-[#0e111a] border-l border-slate-800/90 text-xs overflow-y-auto">
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-slate-800/80 flex items-center justify-between gap-2 shrink-0">
        <div>
          <h3 className="text-xs font-semibold text-slate-100 tracking-wide uppercase">
            Complex Inspector
          </h3>
          <p className="text-[11px] text-slate-400 font-mono">
            {meta.symbol} · {meta.domainDescription}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setUseHover((v) => !v)}
            className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer transition ${
              useHover
                ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/40"
                : "bg-slate-900 text-slate-400 border-slate-700"
            }`}
            title="Alternar entre ponto selecionado e cursor em tempo real"
          >
            {useHover ? "Hover" : "Fixo"}
          </button>
          <button
            type="button"
            onClick={() => pinPoint(selectedPoint)}
            className="px-2 py-0.5 rounded text-[10px] font-mono bg-teal-500/15 text-teal-300 border border-teal-500/40 hover:bg-teal-500/25 cursor-pointer transition"
          >
            {lang === "pt" ? "+ Fixar" : "+ Pin"}
          </button>
        </div>
      </div>

      <div className="px-3.5 pt-2.5 space-y-2 shrink-0">
        <button
          type="button"
          onClick={openPhasesFromObservatory}
          className="w-full py-1.5 px-2.5 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/35 text-[11px] font-mono font-semibold flex items-center justify-between cursor-pointer transition"
        >
          <span>{lang === "pt" ? "Ver fases deste ponto" : "View phases of this point"}</span>
          <span>→</span>
        </button>

        {/* Normalized-Radius Pendulums <-> Real-Axis ζ(σ) Bridge Card */}
        {(activeFunction === "zeta" || zetaPendulumOrigin !== null) && (
          <div
            data-testid="inspector-pendulum-bridge"
            className="rounded-lg border border-teal-500/35 bg-[#0a1320] p-2.5 space-y-2 text-[11px]"
          >
            <div className="flex items-center justify-between gap-1.5 font-mono">
              <span className="text-[10.5px] font-semibold text-teal-200">
                {lang === "pt"
                  ? "Pêndulos · Raio normalizado ζ(σ)"
                  : "Pendulums · Normalized radius ζ(σ)"}
              </span>
              <span className="text-[10px] text-slate-400">
                x = {Number(continuousDynamics.x.toFixed(3))}
              </span>
            </div>

            {pendulumBridge.isRealDomain && pendulumBridge.evalData ? (
              <>
                <div className="bg-slate-950/70 border border-slate-800/90 rounded-md p-2 space-y-1 font-mono text-[10.5px] tabular-nums">
                  <Row
                    label={`E_${Number(selectedPoint.re.toFixed(4))}(x)`}
                    value={pendulumBridge.evalData.energyE.toFixed(8)}
                    accent="text-cyan-300 font-semibold"
                  />
                  <Row
                    label={`ζ(${Number(selectedPoint.re.toFixed(4))})`}
                    value={pendulumBridge.evalData.zetaRef.toFixed(8)}
                    accent="text-teal-300 font-semibold"
                  />
                  <Row
                    label={lang === "pt" ? "Erro |E − ζ|" : "Abs |E − ζ|"}
                    value={`${pendulumBridge.evalData.absError.toFixed(6)} (${(
                      pendulumBridge.evalData.relError * 100
                    ).toFixed(3)}%)`}
                    accent="text-amber-300"
                  />
                  <Row
                    label={lang === "pt" ? "Camadas ativas" : "Active layers"}
                    value={`${pendulumBridge.evalData.layerCount} (a = 1…${pendulumBridge.evalData.layerCount})`}
                  />
                </div>
                <button
                  type="button"
                  data-testid="explore-in-pendulums-btn"
                  onClick={() => openPendulumFromObservatory(selectedPoint.re)}
                  className="w-full py-1.5 px-2.5 rounded-md bg-teal-500/20 hover:bg-teal-500/30 text-teal-200 border border-teal-400/45 text-[11px] font-mono font-semibold flex items-center justify-between cursor-pointer transition"
                >
                  <span>← {lang === "pt" ? "Explorar nos pêndulos" : "Explore in pendulums"}</span>
                  <span>σ = {Number(selectedPoint.re.toFixed(4))}</span>
                </button>
              </>
            ) : (
              <div className="space-y-1.5 text-[10.5px] text-slate-400 leading-relaxed">
                <p>
                  {pendulumBridge.hasImagPart
                    ? lang === "pt"
                      ? `Ponto complexo (Im = ${selectedPoint.im.toFixed(4)} ≠ 0): a convergência E_σ(x) → ζ(σ) aplica-se apenas no eixo real (t = 0, σ > 1). A parte imaginária não é descartada automaticamente.`
                      : `Complex point (Im = ${selectedPoint.im.toFixed(4)} ≠ 0): E_σ(x) → ζ(σ) applies only on the real axis (t = 0, σ > 1). Imaginary part is never silently dropped.`
                    : lang === "pt"
                    ? `Domínio fora de σ > 1 (σ = ${selectedPoint.re.toFixed(4)}): para σ ≤ 1 a série Σ q_a^σ diverge e não converge a ζ(σ).`
                    : `Outside σ > 1 domain (σ = ${selectedPoint.re.toFixed(4)}): for σ ≤ 1 the sum Σ q_a^σ diverges.`}
                </p>
                {zetaPendulumOrigin && (
                  <button
                    type="button"
                    onClick={() => openPendulumFromObservatory(zetaPendulumOrigin.sigma)}
                    className="w-full py-1 px-2 rounded-md bg-slate-900 hover:bg-slate-800 text-cyan-200 border border-slate-700 font-mono text-[10.5px] cursor-pointer transition"
                  >
                    ←{" "}
                    {lang === "pt"
                      ? `Voltar aos pêndulos (σ = ${Number(zetaPendulumOrigin.sigma.toFixed(4))})`
                      : `Back to pendulums (σ = ${Number(zetaPendulumOrigin.sigma.toFixed(4))})`}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="p-3.5 space-y-3.5 flex-1">
        {/* Input Point s = σ + it */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Ponto de entrada s = σ + it
            </span>
            <button
              type="button"
              onClick={() =>
                copyText(
                  `s = ${s.re.toFixed(8)} ${s.im >= 0 ? "+" : "-"} ${Math.abs(s.im).toFixed(8)}i`,
                  "s copiado"
                )
              }
              className="text-[10px] text-slate-400 hover:text-cyan-300 font-mono cursor-pointer"
            >
              {copiedMsg === "s copiado" ? "✓" : "Copiar"}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="bg-slate-950/70 border border-slate-800 rounded-md px-2 py-1.5 flex items-center justify-between gap-1">
              <span className="text-slate-500 font-mono">σ =</span>
              <input
                type="number"
                step="0.05"
                value={Number(s.re.toFixed(6))}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (Number.isFinite(v)) setSelectedPoint({ ...selectedPoint, re: v });
                }}
                className="w-full bg-transparent text-right font-mono text-slate-100 outline-none"
              />
            </label>
            <label className="bg-slate-950/70 border border-slate-800 rounded-md px-2 py-1.5 flex items-center justify-between gap-1">
              <span className="text-slate-500 font-mono">t =</span>
              <input
                type="number"
                step="0.1"
                value={Number(s.im.toFixed(6))}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (Number.isFinite(v)) setSelectedPoint({ ...selectedPoint, im: v });
                }}
                className="w-full bg-transparent text-right font-mono text-slate-100 outline-none"
              />
            </label>
          </div>

          <div className="bg-slate-950/50 border border-slate-800/80 rounded-lg p-2.5 space-y-1 font-mono text-[11px]">
            <Row label="|s|" value={formatNumberCompact(sAbs, 6)} />
            <Row
              label="arg(s)"
              value={
                sArg === null
                  ? "indefinido (s = 0)"
                  : `${sArg.toFixed(5)} rad (${((sArg * 180) / Math.PI).toFixed(2)}°)`
              }
            />
            <Row label="Polar" value={formatPolar(s, 4)} />
            <Row label="Exponencial" value={formatExponential(s, 4)} />
            <Row label="Conjugado s̄" value={formatComplex({ re: s.re, im: -s.im }, 4)} />
            {meta.supportsCriticalStripOverlay && (
              <Row
                label="|σ − ½|"
                value={Math.abs(s.re - 0.5).toFixed(6)}
                accent="text-cyan-300"
              />
            )}
          </div>
        </section>

        {/* Image w = f(s) */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
              <span>Imagem</span>
              <MathView math={`w = ${meta.latex}`} className="text-cyan-300 text-xs" />
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${badge.cls}`}>
              {badge.label}
            </span>
          </div>

          <div className="bg-slate-950/60 border border-slate-800/90 rounded-lg p-2.5 space-y-1 font-mono text-[11px]">
            <Row
              label="w = f(s)"
              value={
                evalRes.status === "pole"
                  ? "∞ (polo)"
                  : formatComplex({ re: evalRes.re, im: evalRes.im }, 6)
              }
              accent="text-white font-semibold"
            />
            <Row label="Re(w)" value={formatNumberCompact(evalRes.re, 6)} />
            <Row label="Im(w)" value={formatNumberCompact(evalRes.im, 6)} />
            <Row label="|w|" value={formatNumberCompact(evalRes.abs, 6)} accent="text-cyan-300" />
            <Row
              label="arg(w)"
              value={
                evalRes.arg === null
                  ? "indefinido"
                  : `${evalRes.arg.toFixed(5)} rad (${((evalRes.arg * 180) / Math.PI).toFixed(2)}°)`
              }
              accent="text-rose-300"
            />
            <Row label="Polar" value={formatPolar({ re: evalRes.re, im: evalRes.im }, 4)} />
            {derivRes && (
              <Row
                label="f′(s)"
                value={
                  derivRes.status === "pole"
                    ? "∞ (polo)"
                    : formatComplex({ re: derivRes.re, im: derivRes.im }, 5)
                }
                accent="text-violet-300"
              />
            )}
          </div>

          <div className="text-[10.5px] text-slate-400 leading-relaxed bg-slate-950/40 border border-slate-800/60 rounded-md px-2.5 py-1.5">
            <div>
              <strong className="text-slate-300">Método:</strong> {evalRes.method}
            </div>
            {evalRes.precisionDigits && (
              <div>
                <strong className="text-slate-300">Precisão efetiva:</strong> ~{evalRes.precisionDigits} dígitos (Float64)
              </div>
            )}
            {evalRes.warning && (
              <div className="text-amber-300 mt-1">⚠ {evalRes.warning}</div>
            )}
          </div>
        </section>

        {/* Function Comparison Block */}
        {compareFunction && compareRes && (
          <section className="space-y-1.5 bg-slate-900/60 border border-cyan-500/25 rounded-lg p-2.5 font-mono text-[11px]">
            <div className="text-[10.5px] uppercase tracking-wider text-cyan-300 font-semibold">
              Comparação: {meta.symbol} vs {FUNCTION_REGISTRY[compareFunction].symbol}
            </div>
            <Row
              label={FUNCTION_REGISTRY[compareFunction].symbol}
              value={formatComplex({ re: compareRes.re, im: compareRes.im }, 5)}
            />
            <Row
              label="|f(s) − g(s)|"
              value={formatNumberCompact(
                Math.hypot(evalRes.re - compareRes.re, evalRes.im - compareRes.im),
                6
              )}
              accent="text-amber-300"
            />
            <Row
              label="|f| − |g|"
              value={formatNumberCompact(evalRes.abs - compareRes.abs, 6)}
            />
          </section>
        )}

        {/* Zeta-Specific Diagnostics */}
        {zetaExtras && (
          <section className="space-y-1.5">
            <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">
              Diagnóstico Específico ζ(s)
            </span>
            <div className="bg-slate-950/50 border border-slate-800/80 rounded-lg p-2.5 space-y-1 font-mono text-[11px]">
              <Row
                label="Zero na base (50)"
                value={
                  zetaExtras.nearest.index
                    ? `ρ${zetaExtras.nearest.index} (γ=${zetaExtras.nearest.gamma.toFixed(4)})`
                    : `γ=${zetaExtras.nearest.gamma.toFixed(4)}`
                }
                accent="text-teal-300"
              />
              <Row
                label="Dist. ao zero na base"
                value={formatNumberCompact(zetaExtras.nearest.distance, 5)}
              />
              <Row
                label="ζ(1 − s)"
                value={formatComplex(zetaExtras.zeta1MinusS, 5)}
                accent="text-amber-300"
              />
              <Row label="ξ(s)" value={formatComplex(zetaExtras.xi, 5)} />
              {zetaExtras.fe && (
                <Row
                  label="Resíduo eq. func."
                  value={zetaExtras.fe.residual.toExponential(2)}
                  accent="text-emerald-300"
                />
              )}
              <div className="pt-1 border-t border-slate-800/80 text-[10px] text-slate-400 font-sans">
                {zetaExtras.stripPos}. Nota: proximidade calculada apenas sobre a tabela consultada (50 zeros verificados).
              </div>
            </div>
          </section>
        )}

        {/* Pinned Points & Export */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Pontos Fixados ({pinnedPoints.length})
            </span>
            <div className="flex items-center gap-1 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => exportPins("json")}
                className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:border-cyan-500/50 cursor-pointer"
              >
                JSON
              </button>
              <button
                type="button"
                onClick={() => exportPins("csv")}
                className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:border-cyan-500/50 cursor-pointer"
              >
                CSV
              </button>
              <button
                type="button"
                onClick={() => exportPins("latex")}
                className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:border-cyan-500/50 cursor-pointer"
              >
                LaTeX
              </button>
            </div>
          </div>

          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
            {pinnedPoints.map((pin) => {
              const pEval = evaluateFunction(activeFunction, pin.s);
              return (
                <div
                  key={pin.id}
                  className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-2 space-y-1"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: pin.color }}
                      />
                      <input
                        type="text"
                        value={pin.label}
                        onChange={(e) =>
                          updatePinnedPoint(pin.id, { label: e.target.value })
                        }
                        className="bg-transparent text-slate-200 font-mono text-[11px] font-semibold outline-none w-full truncate focus:text-cyan-300"
                      />
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => flyToComplex(pin.s.re, pin.s.im)}
                        className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-cyan-300 text-[10px] font-mono cursor-pointer"
                        title="Navegar até este ponto"
                      >
                        Ir
                      </button>
                      <button
                        type="button"
                        onClick={() => removePinnedPoint(pin.id)}
                        className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-rose-950 text-slate-400 hover:text-rose-300 text-[10px] cursor-pointer"
                        title="Remover ponto"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                    <span>s = {formatComplex(pin.s, 3)}</span>
                    <span className="text-cyan-300">
                      |{meta.symbol}| = {formatNumberCompact(pEval.abs, 4)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};

const Row: React.FC<{ label: string; value: string; accent?: string }> = ({
  label,
  value,
  accent = "text-slate-200",
}) => (
  <div className="flex items-center justify-between gap-2">
    <span className="text-slate-500 shrink-0">{label}</span>
    <span className={`text-right truncate ${accent}`} title={value}>
      {value}
    </span>
  </div>
);
