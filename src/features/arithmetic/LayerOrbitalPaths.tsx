import { useMemo, useState } from "react";
import {
  layerVectorPath,
  type LayerDial,
  type LayerVectorScope,
  type VectorOrigin,
} from "../../math/layerRotation";

const colors = ["#22d3ee", "#a78bfa", "#fbbf24", "#4ade80", "#f472b6", "#60a5fa"];
const color = (a: number) => colors[(a - 1) % colors.length];
const fmt = (x: number) => Number.isInteger(x) ? String(x) : x.toFixed(3);

type Point = { x: number; y: number };

function Arrow({ from, to, stroke, dashed = false, opacity = 1 }: {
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

export function LayerOrbitalPaths({ dials, en, animate }: {
  dials: readonly LayerDial[]; en: boolean; animate: boolean;
}) {
  const t = (pt: string, eng: string) => en ? eng : pt;
  const [origin, setOrigin] = useState<VectorOrigin>("chain");
  const [scope, setScope] = useState<LayerVectorScope>("occupied");
  const [orbitLimit, setOrbitLimit] = useState(12);
  const visible = dials.slice(0, orbitLimit);
  const result = useMemo(() => layerVectorPath(dials, origin, scope), [dials, origin, scope]);
  const spanX = [0, result.re, ...result.steps.flatMap(s => [s.from.x, s.to.x])];
  const spanY = [0, result.im, ...result.steps.flatMap(s => [s.from.y, s.to.y])];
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
            return <g key={d.a}>
              <circle r={r} fill="none" stroke="#334155" strokeWidth="0.9" />
              <g style={{ transform: `rotate(${-90 * d.k}deg)`, transition: animate ? "transform 480ms ease-in-out" : "none" }}>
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
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("Origem dos vetores", "Vector origin")}>
          <button type="button" className={buttonClass(origin === "chain")} aria-pressed={origin === "chain"} onClick={() => setOrigin("chain")}>{t("Ponta a ponta", "Tip to tail")}</button>
          <button type="button" className={buttonClass(origin === "common")} aria-pressed={origin === "common"} onClick={() => setOrigin("common")}>{t("Origem comum", "Common origin")}</button>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("Camadas da soma", "Sum scope")}>
          <button type="button" className={buttonClass(scope === "occupied")} aria-pressed={scope === "occupied"} onClick={() => setScope("occupied")}>{t("Só ocupadas", "Occupied only")}</button>
          <button type="button" className={buttonClass(scope === "born")} aria-pressed={scope === "born"} onClick={() => setScope("born")}>{t("Todas nascidas (experimental)", "All born (experimental)")}</button>
        </div>
        <svg viewBox="0 0 360 260" className="w-full max-h-[390px]" role="img"
          aria-label={t("Caminho unitário das camadas e vetor resultante", "Unit layer path and resultant vector")}>
          {gridX.map(i => <line key={i} x1={cx + i * scale * gridStride} x2={cx + i * scale * gridStride} y1={10} y2={250} stroke="#334155" strokeWidth={i === 0 ? 1.25 : 0.5} />)}
          {gridY.map(i => <line key={i} y1={cy + i * scale * gridStride} y2={cy + i * scale * gridStride} x1={10} x2={350} stroke="#334155" strokeWidth={i === 0 ? 1.25 : 0.5} />)}
          {result.steps.map(s => <g key={s.a}><title>{`a=${s.a} · (${s.from.x},${s.from.y}) → (${s.to.x},${s.to.y})`}</title>
            <Arrow from={p(s.from)} to={p(s.to)} stroke={color(s.a)} opacity={s.active ? 1 : 0.5} /></g>)}
          <Arrow from={p({x:0,y:0})} to={p({x:result.re,y:result.im})} stroke="#f8fafc" dashed />
          <circle cx={cx} cy={cy} r="3" fill="#f8fafc" />
          <text x={cx+7} y={cy+12} fontSize="10" fill="#e2e8f0">0</text>
        </svg>
        <div className="flex flex-wrap justify-between gap-2 font-mono text-amber-200" aria-live={animate ? "off" : "polite"}>
          <span>R = ({result.re}, {result.im})</span>
          <span>|R| = {fmt(result.length)}</span>
          <span>{t("Vetores", "Vectors")}: {result.steps.length}</span>
        </div>
        <p className="text-slate-400">{t("Cada passo mede 1. Tracejado = resultante. Trocar a origem não altera R.", "Each step has length 1. Dashed = resultant. Changing origin does not change R.")}</p>
        {scope === "born" && <p className="text-amber-200">{t("Inclui fases retidas das camadas vazias; não é a soma canônica da tabela.", "Includes held phases of empty layers; not the canonical table sum.")}</p>}
      </div>
    </div>
  </div>;
}
