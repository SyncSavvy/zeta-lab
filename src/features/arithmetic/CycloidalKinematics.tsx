import React, { useEffect, useState } from "react";
import { getLayerColor } from "../../math/arithmeticLayers";

export function rollingPoint(t: number, a: number, dyadic = false, variable = false) {
  const q = dyadic ? 2 ** (a - 1) : a;
  const r = 2 * q / Math.PI;
  const phase = Math.PI * t / (2 * q);
  const length = variable ? Math.SQRT2 * Math.abs(Math.abs(t) / a - a) : r;
  return { r, length, phase, x: t - length * Math.sin(phase), y: r - length * Math.cos(phase), q };
}

export function CycloidalKinematics({ en, globalN }: { en: boolean; globalN: number }) {
  const tr = (pt: string, eng: string) => en ? eng : pt;
  const [n, setN] = useState(Math.min(1000, globalN));
  const [count, setCount] = useState(4);
  const [dyadic, setDyadic] = useState(false);
  const [variable, setVariable] = useState(false);
  const [mode, setMode] = useState("both");
  const [future, setFuture] = useState(true);
  const [prebirth, setPrebirth] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [span, setSpan] = useState(32);
  const [selected, setSelected] = useState(0);
  useEffect(() => { setN(Math.min(1000, globalN)); }, [globalN]);
  useEffect(() => {
    if (!playing) return;
    let frame = 0, previous = 0;
    const tick = (now: number) => {
      if (previous) setN(v => Math.min(1000, v + Math.min(0.1, (now - previous) / 1000) * 2));
      previous = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  const layers = Array.from({length: count}, (_, i) => i + 1).filter(a => !selected || a === selected);
  const maxR = rollingPoint(0, count, dyadic).r;
  const width = Math.max(span, 2 * maxR + 4);
  const left = n - width / 2;
  const right = n + width / 2;
  const extent = variable ? Math.SQRT2 * (Math.max(Math.abs(left), Math.abs(right)) + count) : maxR;
  const height = Math.max(8, maxR + extent + 2);
  const lower = variable ? extent + 2 : 2;
  const path = (a: number, start: number, end: number) => {
    const steps = Math.min(2400, Math.max(2, Math.ceil(Math.abs(end - start) * 16)));
    return Array.from({length: steps + 1}, (_, i) => {
      const p = rollingPoint(start + (end - start) * i / steps, a, dyadic, variable);
      return (i ? "L" : "M") + p.x + " " + (-p.y);
    }).join(" ");
  };
  const control = "bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs";
  return <section className="bg-[#0e1521] border border-[#233044] rounded-xl p-3 space-y-3 text-slate-200">
    <h3 className="text-sm font-semibold">{tr("Cinemática multiplicativa · cicloides", "Multiplicative kinematics · cycloids")}</h3>
    <div className="flex flex-wrap gap-2 items-center">
      <button className={control} onClick={() => setPlaying(v => !v)}>{playing ? tr("Pausar","Pause") : tr("Reproduzir","Play")}</button>
      <button className={control} onClick={() => {setPlaying(false);setN(v => Math.max(-1000, Math.ceil(v)-1));}}>−1</button>
      <button className={control} onClick={() => {setPlaying(false);setN(v => Math.min(1000, Math.floor(v)+1));}}>+1</button>
      <button className={control} onClick={() => {setPlaying(false);setN(0);}}>{tr("Origem","Origin")}</button>
      <label>n <input className={control} type="number" min={-1000} max={1000} step="any" value={Number(n.toFixed(3))} onChange={e => {setPlaying(false);setN(Math.max(-1000,Math.min(1000,Number(e.target.value)||0)));}} /></label>
      <select className={control} aria-label={tr("Lei","Law")} value={dyadic ? "dyadic" : "harmonic"} onChange={e => setDyadic(e.target.value === "dyadic")}><option value="harmonic">{tr("Multiplicativa","Multiplicative")}</option><option value="dyadic">{tr("2-ádica","2-adic")}</option></select>
      <select className={control} aria-label={tr("Visualização","View")} value={mode} onChange={e => setMode(e.target.value)}><option value="both">{tr("Circunferências + rastros","Circles + trails")}</option><option value="trail">{tr("Rastros","Trails")}</option><option value="circle">{tr("Circunferências","Circles")}</option></select>
      <label>{tr("Camadas","Layers")} <input type="number" className={control} min={1} max={8} value={count} onChange={e => {setCount(Math.max(1,Math.min(8,Math.floor(Number(e.target.value)||1))));setSelected(0);}} /></label>
      <label>{tr("Janela","Window")} <select className={control} value={span} onChange={e => setSpan(Number(e.target.value))}>{[16,32,64,128].map(v => <option key={v}>{v}</option>)}</select></label>
      <label><input type="checkbox" checked={variable} onChange={e => setVariable(e.target.checked)} /> {tr("Ponteiro de comprimento variável","Variable-length pointer")}</label>
      <label><input type="checkbox" checked={future} onChange={e => setFuture(e.target.checked)} /> {tr("Trajetória futura","Future trajectory")}</label>
      <label><input type="checkbox" checked={prebirth} onChange={e => setPrebirth(e.target.checked)} /> {tr("Pré-nascimento","Pre-birth")}</label>
    </div>
    <input aria-label="n" type="range" min={-Math.max(span,Math.ceil(Math.abs(n)))} max={Math.max(span,Math.ceil(Math.abs(n)))} step={0.025} value={n} onChange={e => {setPlaying(false);setN(Number(e.target.value));}} className="w-full" />
    <svg role="img" aria-label={tr("Circunferências rolantes e cicloides","Rolling circles and cycloids")} viewBox={`${left-extent-1} ${-height} ${right-left+2*extent+2} ${height+lower}`} className="w-full h-[360px] bg-[#080e19] rounded-lg">
      <line x1={left-maxR} x2={right+maxR} y1={0} y2={0} stroke="#64748b" strokeWidth=".07" />
      <line x1={n} x2={n} y1={-height} y2={1} stroke="#64748b" strokeDasharray=".2 .2" strokeWidth=".05" />
      {layers.map(a => {
        const p = rollingPoint(n,a,dyadic,variable), color = getLayerColor(a);
        const born = Math.abs(n) >= a*a;
        if (!born && !prebirth && n !== 0) return null;
        return <g key={a} opacity={born || n===0 ? 1 : .5}>
          {mode !== "circle" && future && <path d={path(a,left,right)} fill="none" stroke={color} strokeWidth=".09" opacity=".3" />}
          {mode !== "circle" && <path d={path(a,Math.max(left,Math.min(0,n)),Math.min(right,Math.max(0,n)))} fill="none" stroke={color} strokeWidth=".13" />}
          {mode !== "trail" && <><circle cx={n} cy={-p.r} r={p.r} fill="none" stroke={color} strokeWidth=".08" /><line x1={n} y1={-p.r} x2={p.x} y2={-p.y} stroke={color} strokeWidth=".12" /></>}
          <circle cx={p.x} cy={-p.y} r=".16" fill={color} />
        </g>;
      })}
    </svg>
    <p className="text-xs text-cyan-300 font-mono">{variable ? "Lₐ(n) = √2 | |n|/a − a | · x = n − Lₐ sin θ · y = Rₐ − Lₐ cos θ" : "Rₐ = 2q/π · θ = πn/(2q) · x = n − Rₐ sin θ · y = Rₐ(1 − cos θ)"}</p>
    {variable && <p className="text-xs text-amber-300">{tr("Trajetória generalizada: não é uma cicloide clássica. O ponteiro pode atravessar o chão e colapsa em n = ±a².","Generalized trajectory: not a classical cycloid. The pointer may cross the ground and collapses at n = ±a².")}</p>}
    <p className="text-xs text-slate-400">{tr("Rolamento físico para a direita: o ponteiro inferior gira para a esquerda. A fase aritmética positiva é exibida na tabela. Raios constantes, independentes do comprimento variável dos pêndulos.","Physical rightward rolling: the bottom pointer turns left. The table shows positive arithmetic phase. Constant radii are independent of variable pendulum lengths.")}</p>
    <div className="overflow-x-auto"><table className="w-full text-xs font-mono text-left"><thead><tr>{[tr("Camada","Layer"),"R","L",tr("Fase","Phase"),tr("Voltas","Turns"),tr("Alinhamento","Alignment"),tr("Nascimento","Birth")].map(v => <th key={v} className="p-2">{v}</th>)}</tr></thead><tbody>{Array.from({length:count},(_,i)=>i+1).map(a => {const p=rollingPoint(n,a,dyadic);return <tr key={a} className="border-t border-slate-800"><td className="p-2"><button style={{color:getLayerColor(a)}} aria-pressed={selected===a} onClick={()=>setSelected(v=>v===a?0:a)}>● {a}</button></td><td>{p.r.toFixed(3)}</td><td>{p.length.toFixed(3)}</td><td>{(((n*90/p.q)%360+360)%360).toFixed(2)}°</td><td>{(n/(4*p.q)).toFixed(3)}</td><td>{Number.isInteger(n)&&n%p.q===0?"✓":"—"}</td><td>{a*a}</td></tr>;})}</tbody></table></div>
  </section>;
}
