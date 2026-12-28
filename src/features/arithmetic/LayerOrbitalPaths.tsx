import { DynamicsPlot, EnergyChart, EnergyFamily } from "./NaturalDynamics";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  layerVectorPath, dialTurnDelta, tweenTurns, compareLayerChains,
  type LayerDial,
  type LayerVectorScope,
  type VectorOrigin,
} from "../../math/layerRotation";

const colors = ["#22d3ee", "#a78bfa", "#fbbf24", "#4ade80", "#f472b6", "#60a5fa"];
const color = (a: number) => colors[(a - 1) % colors.length];
const fmt = (x: number) => Number.isInteger(x) ? String(x) : x.toFixed(3);

type Point = { x: number; y: number };

export function Arrow({ from, to, stroke, dashed = false, opacity = 1 }: {
  from: Point; to: Point; stroke: string; dashed?: boolean; opacity?: number;
}) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length < 0.001) return <circle cx={from.x} cy={from.y} r={4} fill={stroke} />;
  const ux = dx / length, uy = dy / length;
  const head = Math.min(8, length * 0.4), wing = head * 0.5;
  const bx = to.x - head * ux, by = to.y - head * uy;
  return <g opacity={opacity}>
    <line x1={from.x} y1={from.y} x2={to.x} y2={to.y}
      stroke={stroke} strokeWidth={dashed ? 1.5 : 2.5} strokeLinecap="round"
      strokeDasharray={dashed ? "5 4" : undefined} />
    <polygon points={`${to.x},${to.y} ${bx - wing * uy},${by + wing * ux} ${bx + wing * uy},${by - wing * ux}`} fill={stroke} />
  </g>;
}

export function LayerOrbitalPaths({ dials, en, animate, duration, naturalPath, setNaturalPath, onSelect }: {
  naturalPath: boolean; setNaturalPath: (enabled: boolean) => void; onSelect: (n:number) => void;
  dials: readonly LayerDial[]; en: boolean; animate: boolean; duration: number;
}) {
  const t = (pt: string, eng: string) => en ? eng : pt;
  const [origin, setOrigin] = useState<VectorOrigin>("chain");
  const [rotating, setRotating] = useState(true);
  const moving = !naturalPath && origin === "chain" && rotating;
  const [movingScope, setMovingScope] = useState<LayerVectorScope>("born");
  const [fixedScope, setFixedScope] = useState<LayerVectorScope>("born");
  const [commonScope, setCommonScope] = useState<LayerVectorScope>("occupied");
  const [scope, setScope] = moving ? [movingScope, setMovingScope]
    : origin === "chain" ? [fixedScope, setFixedScope] : [commonScope, setCommonScope];
  const n = dials[0].k + 1;
  const [trail, setTrail] = useState(false);
  const [labels, setLabels] = useState(true);
  const [ghost, setGhost] = useState(true);
  const [compare, setCompare] = useState(false);
  const showComparison = compare && moving && scope === "born";
  const comparison = useMemo(() => showComparison || naturalPath ? compareLayerChains(n) : null, [showComparison, naturalPath, n]);
  const previous = useRef(n);
  const [previousN, setPreviousN] = useState(n);
  const [progress, setProgress] = useState(1);
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = n;
    setPreviousN(from);
    if (from === n || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setProgress(1);
      return;
    }
    const start = performance.now();
    let frame: number;
    const draw = (now: number) => {
      const u = Math.max(0, Math.min(1, (now - start) / duration));
      setProgress(u * u * (3 - 2 * u));
      if (u < 1) frame = requestAnimationFrame(draw);
    };
    draw(start);
    return () => cancelAnimationFrame(frame);
  }, [n, duration]);
  const [orbitLimit, setOrbitLimit] = useState(12);
  const visible = dials.slice(0, orbitLimit);
  const result = useMemo(() => layerVectorPath(dials, origin, scope, moving, progress, previousN), [dials, origin, scope, moving, progress, previousN]);
  const spanX = [0, result.re, ...result.steps.flatMap(s => [s.from.x, s.to.x])];
  const spanY = [0, result.im, ...result.steps.flatMap(s => [s.from.y, s.to.y])];
  if (comparison) for (const point of comparison.reference) {
    spanX.push(point.x);
    spanY.push(point.y);
  }
  const xMin = Math.min(-1, ...spanX), xMax = Math.max(1, ...spanX);
  const yMin = Math.min(-1, ...spanY), yMax = Math.max(1, ...spanY);
  const scale = Math.min(46, 304 / (xMax - xMin + 0.5), 208 / (yMax - yMin + 0.5));
  const cx = 180 - (xMin + xMax) * scale / 2;
  const cy = 130 + (yMin + yMax) * scale / 2;
  const p = ({ x, y }: Point): Point => ({ x: cx + x * scale, y: cy - y * scale });
  const gridStride = Math.max(1, Math.ceil(16 / scale));
  const gridX = Array.from({length: Math.floor((350 - cx) / (scale * gridStride)) - Math.ceil((10 - cx) / (scale * gridStride)) + 1}, (_, i) =>
    Math.ceil((10 - cx) / (scale * gridStride)) + i);
  const gridY = Array.from({length: Math.floor((250 - cy) / (scale * gridStride)) - Math.ceil((10 - cy) / (scale * gridStride)) + 1}, (_, i) =>
    Math.ceil((10 - cy) / (scale * gridStride)) + i);
  const buttonClass = (active: boolean) =>
    `px-2.5 py-1 rounded-md border cursor-pointer text-[11px] ${active ? "bg-cyan-950 text-cyan-200 border-cyan-600" : "bg-slate-950/60 border-slate-700 text-slate-400 hover:text-white"}`;

  return <div className="rounded-lg border border-slate-700/70 bg-[#080d16] p-3 space-y-3">
    <h4 className="text-sm text-slate-100 font-semibold">{t("Sistema orbital e caminho vetorial", "Orbital system and vector path")}</h4>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
      <div className="min-w-0 space-y-2">
        <div className="flex justify-between items-center gap-2 flex-wrap">
          <span className="text-slate-200">{t("Órbitas de centro comum", "Common-center orbits")}</span>
          <label className="flex items-center gap-2 text-slate-400">
            {t("Mostrar até", "Show up to")}
            <select className="bg-slate-950 border border-slate-700 rounded px-2 py-1"
              value={orbitLimit} onChange={e => setOrbitLimit(Number(e.target.value))}>
              {[6, 12, 24].map(v => <option key={v} value={v}>{v}</option>)}
            </select>
          </label>
        </div>
        <svg viewBox="-180 -130 360 260" className="w-full max-h-[390px]" role="img"
          aria-label={t("Órbitas da mesma fase da tabela", "Orbits using the table phases")}>
          <path d="M-168 0H168 M0 -120V120" stroke="#334155" strokeWidth="0.7" />
          {visible.map((d, i) => {
            const r = 17 + 92 * (i / Math.max(1, visible.length - 1));
            const turns = tweenTurns(d.k, dialTurnDelta(d, previousN), progress, Math.abs(n - previousN) > 1);
            return <g key={d.a} opacity={previousN < d.a * d.a ? progress : 1}>
              <circle r={r} fill="none" stroke="#334155" strokeWidth="0.9" />
              <g transform={`rotate(${-90 * (turns % 4)})`}>
                <line x2={r} stroke={color(d.a)} strokeOpacity={d.active ? 0.8 : 0.26} />
                <circle cx={r} r={d.active ? 4.5 : 3.5} stroke={color(d.a)} fill={d.active ? color(d.a) : "#080d16"}>
                  <title>{`a=${d.a} · k=${d.k} · ${d.rotation}`}</title>
                </circle>
              </g>
            </g>;
          })}
          <circle r={6} fill="#fbbf24" />
        </svg>
        <p className="text-slate-400">{t("Órbitas", "Orbits")}: {visible.length}/{dials.length} · {t("preenchida = ocupada; vazia = fase retida", "filled = occupied; hollow = held phase")}</p>
        <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px]">
          {visible.map(d => <span key={d.a} className="whitespace-nowrap" style={{color: color(d.a)}}>
            {d.active ? "●" : "○"} a={d.a} · {d.rotation}
          </span>)}
        </div>
      </div>
      <div className="min-w-0 space-y-2">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 [&>button]:px-1 [&>button]:leading-tight [&>button]:min-h-9" role="group" aria-label={t("Origem dos vetores", "Vector origin")}>
          <button type="button" className={buttonClass(moving)} aria-pressed={moving} onClick={() => { setNaturalPath(false); setOrigin("chain"); setRotating(true); }}>{t("Ponta a ponta", "Tip to tail")}</button>
          <button type="button" className={buttonClass(!naturalPath && origin === "chain" && !rotating)} aria-pressed={!naturalPath && origin === "chain" && !rotating} onClick={() => { setNaturalPath(false); setOrigin("chain"); setRotating(false); }}>{t("Ponta a ponta fixa", "Fixed tip to tail")}</button>
          <button type="button" className={buttonClass(!naturalPath && origin === "common")} aria-pressed={!naturalPath && origin === "common"} onClick={() => { setNaturalPath(false); setOrigin("common"); }}>{t("Origem comum", "Common origin")}</button>
          <button type="button" className={buttonClass(naturalPath)} aria-pressed={naturalPath} onClick={() => setNaturalPath(true)}>{t("Dinâmica dos Naturais", "Natural Number Dynamics")}</button>
        </div>
        {naturalPath ? <>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("Referencial giratório","Rotating frame")}>
            <button type="button" className={buttonClass(ghost)} aria-pressed={ghost} onClick={() => setGhost(!ghost)}>{t("Comparar com n − 1","Compare with n − 1")}</button>
            <button type="button" className={buttonClass(trail)} aria-pressed={trail} onClick={() => setTrail(!trail)}>{t("Rastros","Trails")}</button>
            <button type="button" className={buttonClass(labels)} aria-pressed={labels} onClick={() => setLabels(!labels)}>{t("Camadas","Layers")}</button>
          </div>
          <DynamicsPlot {...{n, t, ghost, trail, labels, progress}} from={previousN} inlineColor={i => color(i+1)} />
          <div className="flex flex-wrap gap-x-3 text-cyan-200">
            <strong>{!comparison ? t("Unidade","Unit") : comparison.D === 0 ? t("Primo","Prime") : comparison.birth ? t("Quadrado perfeito","Perfect square") : t("Composto","Composite")}</strong>
            <EnergyFamily n={n} E={comparison?.D ?? null} t={t} />
            {comparison?.birth && <span>{t("Nova camada","New layer")} a={dials.length}</span>}
            {!!comparison?.joints.length && <span>{t("Giros locais","Local turns")} · a={comparison.joints.join(", ")}</span>}
            {comparison?.sameTip && comparison.D > 0 && <span className="text-amber-200">{t("Mesma ponta, cadeia diferente.","Same tip, different chain.")}</span>}
          </div>
          <p className="text-slate-400">{t("A primeira seta fica fixa. O caminho inclui todas as camadas nascidas.", "The first arrow stays fixed. The path includes all born layers.")}</p>
        </> : <>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("Camadas do caminho", "Path layers")}>
          <button type="button" className={buttonClass(scope === "occupied")} aria-pressed={scope === "occupied"} onClick={() => setScope("occupied")}>{t("Só ocupadas", "Occupied only")}</button>
          <button type="button" className={buttonClass(scope === "born")} aria-pressed={scope === "born"} onClick={() => setScope("born")}>{t("Todas as nascidas", "All born")}</button>
          {moving && <button type="button" className={buttonClass(showComparison)}
            aria-pressed={showComparison} onClick={() => {
              if (!showComparison) setMovingScope("born");
              setCompare(!showComparison);
            }}>{t("Comparar com n − 1", "Compare with n − 1")}</button>}
        </div>
        {showComparison && !comparison && <p>{t("A comparação começa em n = 2.", "Comparison starts at n = 2.")}</p>}
        {comparison && <div className="rounded-lg border border-slate-700 bg-slate-950/60 p-2 space-y-1">
          <div className="flex flex-wrap gap-x-3 font-mono">
            <strong className="text-cyan-200">D({n}) = {comparison.D}</strong>
            {comparison.D === 0 && <span className="text-emerald-300">{t("Rotação rígida", "Rigid rotation")}</span>}
            {comparison.birth && <span className="text-amber-300">{t("Nova camada", "New layer")} a={dials.length}</span>}
            {comparison.joints.length > 0 && <span className="text-red-300">{t("Giros locais", "Local turns")} · a={comparison.joints.join(", ")}</span>}
          </div>
          <p className="text-slate-300">{t("Cinza", "Gray")} · n={n-1} ↺ 90° &nbsp; {t("Vermelho", "Red")} · {t("articulação alterada", "changed joint")}</p>
          {comparison.sameTip && comparison.D > 0 && <p className="text-amber-200">{t("Mesma ponta, cadeia diferente.", "Same tip, different chain.")}</p>}
        </div>}
        <svg viewBox="0 0 360 260" className="w-full max-h-[390px]" role="img"
          aria-label={t("Caminho unitário das camadas e vetor resultante", "Unit layer path and resultant vector")}>
          {gridX.map(i => <line key={i} x1={cx + i * scale * gridStride} x2={cx + i * scale * gridStride} y1={10} y2={250} stroke="#334155" strokeWidth={i === 0 ? 1.25 : 0.5} />)}
          {gridY.map(i => <line key={i} y1={cy + i * scale * gridStride} y2={cy + i * scale * gridStride} x1={10} x2={350} stroke="#334155" strokeWidth={i === 0 ? 1.25 : 0.5} />)}
          {comparison && <polyline points={[{x:0,y:0}, ...comparison.reference].map(p)
            .map(q => [q.x,q.y].join(",")).join(" ")} stroke="#cbd5e1" opacity={0.55}
            strokeWidth="5" strokeLinejoin="round" fill="none" />}
          <Arrow from={p({x:0,y:0})} to={p({x:result.re,y:result.im})} stroke="#f8fafc" dashed />
          {result.steps.map(s => <g key={s.a} opacity={previousN < s.a * s.a ? progress : 1}><title>{`a=${s.a} · (${fmt(s.from.x)},${fmt(s.from.y)}) → (${fmt(s.to.x)},${fmt(s.to.y)})`}</title>
            <Arrow from={p(s.from)} to={p(s.to)} stroke={color(s.a)} opacity={origin === "chain" || s.active ? 1 : 0.5} /></g>)}
          {comparison?.joints.map(a => {
            const joint = p(result.steps[a-1].from);
            return <circle key={a} cx={joint.x} cy={joint.y} r={5} stroke="#ff5252"
              strokeWidth={2.4} fill="#250a0a" fillOpacity={0.4}><title>a={a} · +90°</title></circle>;
          })}
          <circle cx={cx} cy={cy} r="3" fill="#f8fafc" />
          <text x={cx+7} y={cy+12} fontSize="10" fill="#e2e8f0">0</text>
        </svg>
        <div className="flex flex-wrap justify-between gap-2 font-mono text-amber-200" aria-live={animate || progress < 1 ? "off" : "polite"}>
          <span>{moving ? t("Ponta", "Tip") : "R"} = ({fmt(result.re)}, {fmt(result.im)})</span>
          <span>{moving ? t("Distância", "Distance") : "|R|"} = {fmt(result.length)}</span>
          <span>{t("Vetores", "Vectors")}: {result.steps.length}</span>
        </div>
        {moving ? <p className="text-slate-400">{t(
          "Cada seta nasce para a direita e acompanha os giros das anteriores, mesmo entre ocupações. O tracejado liga a origem à ponta.",
          "Each arrow starts pointing right and follows earlier turns even between hits. The dashed line connects the origin to the tip."
        )}</p> : origin === "chain" ? <p className="text-slate-400">{t(
          "Cada seta começa na ponta da anterior e mantém a direção da sua própria camada. O tracejado indica a resultante.",
          "Each arrow starts at the previous tip and keeps its own layer’s direction. The dashed line shows the resultant."
        )}</p> : <p className="text-slate-400">{t("Cada passo mede 1. Tracejado = resultante. Trocar a origem não altera R.", "Each step has length 1. Dashed = resultant. Changing origin does not change R.")}</p>}
        {!moving && scope === "born" && <p className="text-amber-200">{t("Inclui fases retidas das camadas vazias; não é a soma canônica da tabela.", "Includes held phases of empty layers; not the canonical table sum.")}</p>}
        </>}
      </div>
    </div>
    {naturalPath && <div className={n > 985 ? "nd long" : "nd"}>
      <EnergyChart n={n} t={t} go={onSelect} maxN={100000} />
    </div>}
  </div>;
}
