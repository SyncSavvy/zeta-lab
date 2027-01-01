import { useEffect, useEffectEvent, useState } from "react";
import { getLayerColor } from "../../math/arithmeticLayers";

type Props = {
  n: number; layers: number; origin: number | null; start: number; end: number;
  en: boolean; go: (n: number) => void;
};

export function ReferencePendulums({ n, layers, origin, start, end, en, go }: Props) {
  const [playing, setPlaying] = useState(false);
  const [smooth, setSmooth] = useState(false);
  const [fraction, setFraction] = useState(0);
  const [moving, setMoving] = useState(false);
  const [occupied, setOccupied] = useState(false);
  const [speed, setSpeed] = useState(1);
  const t = (pt: string, eng: string) => en ? eng : pt;
  const advance = useEffectEvent(() => go(n >= end ? start : n + 1));
  useEffect(() => setFraction(0), [n, smooth]);
  useEffect(() => {
    if (!playing) return;
    const startTime = performance.now() - fraction * 900 / speed;
    const timer = setInterval(() => {
      const dt = (performance.now() - startTime) * speed / 900;
      if (dt >= 1) {
        setFraction(0);
        advance();
      } else if (smooth && n < end) setFraction(dt);
    }, 25);
    return () => clearInterval(timer);
  }, [n, start, end, playing, smooth, speed]);
  const x = n + fraction;
  let cumulative = 0;
  let u = 0, v = 0, extent = 1;
  const vectors = Array.from({length: layers}, (_, i) => {
    const a = i + 1;
    const turns = smooth ? x / a : Math.floor(n / a);
    const angle = (turns + (origin === null ? -a : origin / 90)) * Math.PI / 2;
    const dx = Math.cos(angle), dy = -Math.sin(angle);
    // Accumulate rotations independently of which links are visible.
    cumulative += angle;
    const direction = moving ? cumulative : angle;
    const active = n % a === 0;
    const from = [u,v];
    if (active || !occupied) { u += Math.cos(direction); v -= Math.sin(direction); }
    extent = Math.max(extent, Math.abs(u), Math.abs(v));
    return { a, active, from, u, v, dx, dy, color: getLayerColor(a) };
  });
  const scale = 105 / extent;
  const step = (dir: number) => {
    setPlaying(false);
    go(n + dir < start ? end : n + dir > end ? start : n + dir);
  };
  return <section className="rounded-xl bg-[#0e1521] border border-[#233044] p-3 text-xs text-slate-200 space-y-3">
    <div className="cl-modes">
      {[false,true].map(value => <button type="button" key={String(value)} aria-pressed={smooth === value}
        onClick={() => setSmooth(value)}>{value ? t("Dinâmica contínua","Continuous dynamics") : t("Dinâmica discreta","Discrete dynamics")}</button>)}
    </div>
    <div className="flex flex-wrap gap-3 items-center">
      <h3>{t("Osciladores das camadas","Layer oscillators")}</h3>
      <button type="button" onClick={() => step(-1)}>◀</button>
      <output className="font-mono">{smooth ? "x = " + x.toFixed(2) : "n = " + n}</output>
      <button type="button" onClick={() => step(1)}>▶</button>
      <button type="button" className="px-3 py-1 bg-cyan-950 text-cyan-100 rounded" onClick={() => setPlaying(!playing)}>
        {playing ? t("Pausar","Pause") : t("Animar","Play")}
      </button>
      <select aria-label={t("Velocidade","Speed")} className="bg-slate-950" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
        {[.25,.5,1,2,4].map(s => <option key={s} value={s}>{s}×</option>)}
      </select>
      <label><input type="checkbox" checked={moving} onChange={e => setMoving(e.target.checked)}/> {t("Acumular giros","Accumulate rotations")}</label>
      <label><input type="checkbox" checked={occupied} onChange={e => setOccupied(e.target.checked)}/> {t("Só ocupadas","Occupied only")}</label>
    </div>
    <input aria-label={t("Coluna","Column")} className="w-full accent-cyan-400" type="range" min={start} max={end} value={n}
      onChange={e => { setPlaying(false); go(Number(e.target.value)); }}/>
    <div className="grid sm:grid-cols-2 gap-3">
      {[false,true].map(chain => <div key={String(chain)}>
        <h4>{chain ? moving ? t("Ponta a ponta","Tip to tail") : t("Ponta a ponta fixa","Fixed tip to tail") : t("Órbitas de centro comum","Common-center orbits")}</h4>
        <svg viewBox="-145 -120 290 240" className="w-full bg-[#070b14] rounded border border-slate-800 mt-2">
          <path d="M-130 0H130 M0 -110V110" stroke="#394556" strokeWidth=".6"/>
          {chain && <line x2={u*scale} y2={v*scale} stroke="#cbd5e1" strokeDasharray="3 3" strokeWidth=".8"/>}
          {vectors.map(({a,active,from,u,v,dx,dy,color}) => {
            if (occupied && !active) return null;
            const r = 105 * (layers + 1 - a) / layers;
            const px = chain ? u*scale : r*dx, py = chain ? v*scale : r*dy;
            return <g key={a} stroke={color} fill="none">
              <title>a = {a}</title>
              {!chain && <circle r={r} opacity=".32" strokeWidth=".6"/>}
              <line x1={chain ? from[0]*scale : 0} y1={chain ? from[1]*scale : 0} x2={px} y2={py} strokeWidth={chain ? 1.5 : .7}/>
              <circle cx={px} cy={py} r={layers > 24 ? 1.3 : 2.6} fill={active ? color : "#070b14"}/>
            </g>;
          })}
        </svg>
      </div>)}
    </div>
    <p className="font-mono text-cyan-200">θₐ = {origin === null ? "−90°a" : origin + "°"} + 90° · {smooth ? "x/a" : "⌊n/a⌋"} · {t("Ponta","Tip")} = ({u.toFixed(2)}, {(-v).toFixed(2)})</p>
  </section>;
}
