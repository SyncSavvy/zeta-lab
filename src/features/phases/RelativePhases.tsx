import { useMemo, useState } from "react";
import { relativePhases } from "../../math/relativePhases";
import { useObservatory } from "../../state/ObservatoryContext";

const fmt = (v: number) => Math.abs(v) >= 100000 || (v !== 0 && Math.abs(v) < 0.00005)
  ? v.toExponential(3) : String(+v.toFixed(4));
const complex = (x: number, y: number) => fmt(x) + (y < 0 ? " − " : " + ") + fmt(Math.abs(y)) + "i";
const button = "rounded-md border border-cyan-400/30 bg-cyan-400/5 px-2 py-1.5 text-cyan-200 hover:bg-cyan-400/15 cursor-pointer";

export function RelativePhases({ n, layer, inspector = false }: {
  n: number; layer?: number; inspector?: boolean;
}) {
  const { selectedPoint: s, setSelectedPoint, lang, openPhasesFromArithmetic,
    setSelectedNatural, setSelectedPairIndex, setArithmeticRep, setArithmeticCompareRep,
    inspectPointers, setEnv, clearReturnOrigin } = useObservatory();
  const pt = lang === "pt";
  const [chosen, choose] = useState<{n:number; a:number}>();
  const z = useMemo(() => relativePhases(n, s.im), [n, s.im]);
  const a = !inspector && chosen?.n === n ? chosen.a : layer;
  const p = z.pairs.find(pair => pair.a === a) ?? z.pairs[0];
  const setT = (im: number) => setSelectedPoint({ ...s, im });
  function navigate() {
    if (inspector) {
      if (!location.hash.startsWith("#camadas?")) {
        history.replaceState(history.state, "", "#camadas?n=" + n);
      }
      openPhasesFromArithmetic(n, p.a);
      return;
    }
    const params = new URLSearchParams(location.hash.startsWith("#camadas?") ? location.hash.split("?")[1] : "");
    params.set("n", String(n));
    history.replaceState(history.state, "", "#camadas?" + params);
    setSelectedNatural(n);
    setSelectedPairIndex(z.pairs.indexOf(p));
    setArithmeticRep("euclidean");
    setArithmeticCompareRep(null);
    clearReturnOrigin();
    setEnv("arithmetic");
  }
  return (
    <details open={layer !== undefined && !inspector} data-testid="relative-phases"
      className="min-w-0 rounded-lg border border-cyan-500/25 bg-[#0a1320] text-xs text-slate-300">
      <summary className="cursor-pointer p-3 font-semibold text-cyan-200">
        {pt ? "Camadas & Fases" : "Layers & Phases"} · n = {n} · a = {p.a}
      </summary>
      <div className="flex flex-wrap items-center gap-3 px-3 pb-3">
        <div className="mx-auto w-40 text-center">
          <svg viewBox="-61 -61 122 122" role="img" aria-label={pt ? "Fases no círculo unitário" : "Unit circle phases"}>
            <circle r="50" stroke="#405269" fill="none"/>
            <path d="M-56 0H56 M0 -56V56" stroke="#283951"/>
            {z.pairs.map(q => <line key={q.a} x2={50*q.x} y2={-50*q.y} stroke="#7c97b7" opacity=".55"/>)}
            <line x2={50*p.dial.x} y2={-50*p.dial.y} stroke="#fbbf24" strokeWidth="2" strokeDasharray="3 2"/>
            <line x2={50*p.x} y2={-50*p.y} stroke="#22d3ee" strokeWidth="1.6"/>
            <circle cx={50*p.x} cy={-50*p.y} r="2.5" fill="#22d3ee"/>
            <line x2={50*z.re/z.pairs.length} y2={-50*z.im/z.pairs.length} stroke="#e879f9" strokeWidth="2"/>
            <circle cx={50*z.re/z.pairs.length} cy={-50*z.im/z.pairs.length} r="4" fill="none" stroke="#e879f9"/>
          </svg>
          <span className="text-amber-300">iᵏ</span> · <span className="text-cyan-300">exp(itu)</span> · <span className="text-fuchsia-300">Lₜ / {z.pairs.length}</span>
        </div>
        <div className="min-w-0 flex-1 basis-56 space-y-2 font-mono">
          <div className="flex flex-wrap gap-1 max-h-28 overflow-auto">
            {z.pairs.map(q => <button key={q.a} type="button" disabled={inspector}
              aria-pressed={p === q} onClick={() => choose({n, a:q.a})}
              className={p === q ? button : "rounded bg-slate-800 px-2 py-1.5 enabled:cursor-pointer"}>
              {q.a} × {q.b}
            </button>)}
          </div>
          <div>u = ln({p.b}/{p.a}) ≈ {fmt(p.u)} · k = {p.b-p.a}</div>
          <div className="text-cyan-300">θa − θb ≈ {fmt(p.angle)} rad</div>
          <div>θa ≈ {fmt(-s.im * Math.log(p.a))} · θb ≈ {fmt(-s.im * Math.log(p.b))} rad</div>
          <div>θa + θb ≈ {fmt(z.productAngle)} rad</div>
          <div>σ = {fmt(s.re)} · t = {fmt(s.im)} · |n⁻ˢ| ≈ {fmt(n ** -s.re)}</div>
          <div className="flex flex-wrap gap-1">
            <button className={button} onClick={() => setT(0)}>t = 0</button>
            <button className={button} onClick={() => setT(14.134725141734)}>t ≈ γ₁</button>
            {p.u > 0 && <button className={button} onClick={() => setT(Math.PI / p.u)}>t = π/u</button>}
          </div>
        </div>
        <div className="min-w-0 flex-1 basis-56 space-y-2">
          <div className="text-amber-300">R(n) = {complex(z.discreteRe,z.discreteIm)}</div>
          <div className="text-fuchsia-300">Lₜ(n) ≈ {complex(z.re,z.im)}</div>
          <div>Fₜ(n) = 2 Re Lₜ − {z.diagonal} ≈ {fmt(z.ordered)}</div>
          <div>{pt ? "Alinhamento" : "Alignment"} · |Lₜ| / {z.pairs.length} ≈ {fmt(z.alignment)}</div>
          <p className="text-slate-400">{pt ? "Lₜ usa a ≤ b. Fₜ inclui os dois sentidos e conta a diagonal uma vez. Valores arredondados não certificam zeros." : "Lₜ uses a ≤ b. Fₜ counts both orders and the diagonal once. Rounded values do not certify zeros."}</p>
          <button type="button" className={button} onClick={()=>inspectPointers({
            origin:inspector?"arithmetic":"phases",index:z.pairs.indexOf(p),
            entries:z.pairs.map(q=>({label:q.a+" × "+q.b+" · θa − θb",angle:q.angle}))
          })}>{pt?"Triângulo da fase relativa":"Relative phase triangle"} →</button>{" "}
          <button type="button" className={button} onClick={navigate}>
            {inspector ? (pt ? "Abrir em Fases" : "Open in Phases") : (pt ? "Abrir na tabela" : "Open in table")} →
          </button>
        </div>
      </div>
    </details>
  );
}
