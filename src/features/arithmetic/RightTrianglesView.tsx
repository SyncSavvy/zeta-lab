import { useMemo, useState } from "react";
import type { CanonicalDivisorPair } from "../../math/arithmeticGeometry";
import { getSymmetricChords } from "../../math/symmetricChords";
import { SvgZoomToolbar, useSvgCamera } from "./useSvgCamera";

type Props = {
  n: number;
  pairs: readonly CanonicalDivisorPair[];
  selected: number;
  onSelect: (index: number) => void;
  en: boolean;
};

export function RightTrianglesView({ n, pairs, selected, onSelect, en }: Props) {
  const t = (pt: string, english: string) => en ? english : pt;
  const chords = useMemo(() => getSymmetricChords(n, pairs), [n, pairs]);
  const active = chords[selected] ?? chords[0];
  const [solo, setSolo] = useState(false);
  const [curve, setCurve] = useState(true);
  const [fill, setFill] = useState(true);
  const camera = useSvgCamera(266);
  const fmt = new Intl.NumberFormat(en ? "en-US" : "pt-BR", { maximumFractionDigits: 5 });
  const { a, b, k, exactLabel, length, isDegenerate } = active;
  const lo = solo ? a : 1;
  const hi = solo ? b : n;
  const span = Math.max(1, hi - lo);
  const scale = 406 / span;
  const u = (v: number) => -203 + (v - lo) * scale;
  const xy = ([x,y]: [number,number]) => [u(x), -u(y)].join(",");
  const step = Math.max(1, Math.ceil(span / (hi >= 10000 ? 5 : 8)));
  const ticks = Array.from({length: Math.ceil((hi-lo)/step)}, (_, i) => lo + i*step)
    .filter(v => hi - v >= step * 0.65).concat(hi);
  // Sample in log coordinates to resolve the two steep ends symmetrically.
  const hyperbola = useMemo(() => Array.from({length: 241}, (_,i) => {
    const x = lo * (hi/lo) ** (i/240);
    return xy([x, n/x]);
  }).join(" "), [lo,hi,n]);
  const visible = solo ? [active] : [...chords.filter(c => c !== active), active];
  const size = 1 / camera.cam.zoom;
  const closeToAxis = (a - lo) * scale < 32 * size;
  const stroke = { vectorEffect: "non-scaling-stroke" } as const;
  const point = (x: number, y: number) => `(${x}, ${y})`;
  const metrics = [
    [t("Vértice C", "Vertex C"), point(a,a)],
    [t("Extremos A e B", "Endpoints A and B"), point(a,b) + " · " + point(b,a)],
    [t("Catetos AC e CB", "Legs AC and CB"), `${b} − ${a} = ${k}`],
    [t("Hipotenusa AB", "Hypotenuse AB"), isDegenerate ? "0" : `${exactLabel} ≈ ${fmt.format(length)}`],
    [t("Área", "Area"), `k² / 2 = ${fmt.format(k*k/2)}`],
    [t("Perímetro", "Perimeter"), fmt.format(2*k + length)],
  ];

  return <section className="space-y-3 text-xs text-slate-300">
    <header className="flex flex-wrap items-center gap-3 rounded-xl border border-[#233044] bg-[#0e1521] p-3">
      <h3 className="font-semibold text-white">{t("Triângulos retângulos", "Right triangles")}</h3>
      <span className="font-mono text-cyan-200">xy = {n} · x, y ≥ 1</span>
      <div className="geo-switch ml-auto">
        {[false,true].map(value => <button key={String(value)} type="button" aria-pressed={solo === value}
          onClick={() => { setSolo(value); camera.reset(); }}>
          {value ? t("Isolar par", "Isolate pair") : t("Todos", "All")}
        </button>)}
      </div>
    </header>
    <div className="geo-inspected grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(340px,1fr)] gap-3 items-start">
      <div className="rounded-xl border border-[#233044] p-3 bg-[#090f1a]">
        <div className="flex items-center flex-wrap gap-3">
          <SvgZoomToolbar zoom={camera.cam.zoom} onZoomIn={camera.zoomIn} onZoomOut={camera.zoomOut}
            onReset={camera.reset} onFit={() => camera.fitBounds([
              {x:u(a), y:-u(b)}, {x:u(b), y:-u(a)}
            ], 1.32)} en={en} />
          <label><input type="checkbox" className="accent-cyan-400" checked={curve} onChange={e => setCurve(e.target.checked)}/> xy = n</label>
          <label><input type="checkbox" className="accent-cyan-400" checked={fill} onChange={e => setFill(e.target.checked)}/> {t("Preenchimento","Fill")}</label>
        </div>
        <svg ref={camera.svgRef} {...camera.svgEventHandlers} viewBox={camera.viewBox}
          className="w-full aspect-square max-h-[560px] mt-2 bg-[#070b14] rounded touch-none select-none cursor-grab active:cursor-grabbing"
          role="img" aria-label={`A${point(a,b)} B${point(b,a)} C${point(a,a)} · AB = ${exactLabel}`}>
          <g fontFamily="monospace" fontSize={12*size} fill="#94a3b8">
            {ticks.map(v => <g key={v}>
              <path d={`M${u(v)} 203 V-203 M-203 ${-u(v)} H203`} stroke="#202b3b" strokeWidth=".7" {...stroke}/>
              <text x={u(v)} y={203+20*size} textAnchor="middle">{v}</text>
              <text x={-203-10*size} y={-u(v)+4*size} textAnchor="end">{v}</text>
            </g>)}
            <path d="M-203 -213 V203 H213" stroke="#64748b" fill="none" {...stroke}/>
            <text x="222" y="207">x</text><text x="-206" y="-225">y</text>
          </g>
          <path d="M-203 203 L203 -203" stroke="#64748b" strokeDasharray="4 5" opacity=".55" {...stroke}/>
          {curve && hi > lo && <polyline points={hyperbola} stroke="#4ad9ea" strokeWidth="1.1" opacity=".7" fill="none" {...stroke}/>}
          {visible.map(c => {
            const highlight = c === active;
            const color = highlight ? "#fbbf24" : c.color;
            const corner = Math.min(13*size, c.k*scale/4);
            return <g key={c.a} opacity={highlight ? 1 : .52}>
              {!c.isDegenerate && <>
                <polygon points={[c.A,c.pythagorasLow,c.B].map(xy).join(" ")}
                  stroke={color} strokeWidth={highlight ? 1.65 : .9} {...stroke}
                  fill={fill ? color : "none"} fillOpacity={highlight ? .105 : .045}/>
                <line x1={u(c.a)} y1={-u(c.b)} x2={u(c.b)} y2={-u(c.a)}
                  stroke={highlight ? "#ffda76" : color} strokeWidth={highlight ? 2.2 : 1} {...stroke}/>
                {highlight && <path d={`M${u(c.a)} ${-u(c.a)-corner} h${corner} v${corner}`}
                  stroke={color} fill="none" {...stroke}/>}
              </>}
              {(c.isDegenerate ? [c.A] : [c.A,c.B,c.pythagorasLow]).map(([x,y],i) =>
                <circle key={i} cx={u(x)} cy={-u(y)} r={(highlight ? 4 : 2.6)*size}
                  stroke={color} fill={highlight ? "white" : color} {...stroke}/>)}
            </g>;
          })}
          <g fill="#fef3c7" stroke="#070b14" strokeWidth={3*size} paintOrder="stroke"
            fontSize={13*size} fontFamily="monospace">
            {isDegenerate ? <text x={u(a)+9*size} y={-u(a)-10*size}>{point(a,a)}</text> : <>
              <text x={u(a)+8*size} y={-u(b)-9*size}>A {point(a,b)}</text>
              <text x={u(b)} y={closeToAxis ? 203 + 42*size : -u(a) + 19*size}
                textAnchor={u(b) < -90 ? "start" : "end"}>B {point(b,a)}</text>
              {k*scale > 125*size && <>
                <text x={u(a)+18*size} y={-u(a)-9*size}>C</text>
                <text transform={`translate(${u(active.c)},${-u(active.c)}) rotate(45)`} y={-9*size} textAnchor="middle">{exactLabel}</text>
              </>}
            </>}
          </g>
        </svg>
      </div>
      <div className="space-y-3 min-w-0">
        <section className="rounded-xl border border-[#233044] bg-[#0e1521] p-3">
          <h4 className="font-semibold text-white mb-2">{t("Pares de divisores","Divisor pairs")} · n = {n}</h4>
          <div className="max-h-60 overflow-auto font-mono">
            <div className="grid grid-cols-3 p-2 text-slate-400 text-right"><span className="text-left">(a, b)</span><span>k = b − a</span><span>AB = k√2</span></div>
            {chords.map(c => <button key={c.a} type="button" aria-pressed={c === active}
              className="grid grid-cols-3 w-full p-2 text-right rounded border border-transparent cursor-pointer hover:bg-slate-800 aria-pressed:border-amber-400/40 aria-pressed:bg-amber-400/10 aria-pressed:text-amber-200"
              onClick={() => { onSelect(c.pairIndex); camera.reset(); }}>
              <span className="text-left"><span style={{color:c === active ? "#fbbf24" : c.color}}>● </span>{point(c.a,c.b)}</span>
              <span>{c.k}</span><span>{c.exactLabel}</span>
            </button>)}
          </div>
        </section>
        <section className="rounded-xl border border-[#233044] bg-[#0e1521] p-4 space-y-3">
          <h4 className="font-semibold text-amber-200">{isDegenerate ? t("Ponto único","Single point") : t("Triângulo retângulo isósceles","Isosceles right triangle")}</h4>
          <dl className="space-y-2">{metrics.map(([name,value]) =>
            <div key={name} className="flex justify-between flex-wrap gap-1">
              <dt>{name}</dt><dd className="font-mono text-slate-100">{value}</dd>
            </div>)}</dl>
          {isDegenerate ? <p>{t("Os três vértices coincidem. Não há ângulo reto.", "All three vertices coincide. There is no right angle.")}</p> :
            <div className="border-t border-slate-700 pt-3 font-mono text-cyan-200">
              <p>AB² = {k}² + {k}² = {active.dSquared}</p>
              <p>∠C = 90° · ∠A = ∠B = 45°</p>
            </div>}
        </section>
      </div>
    </div>
  </section>;
}
