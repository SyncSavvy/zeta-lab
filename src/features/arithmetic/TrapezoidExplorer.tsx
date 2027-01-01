import { useEffect, useMemo, useRef, useState } from "react";
import { refine, trapezoids, type Base } from "../../math/multiplicativeTrapezoids";
import "./TrapezoidExplorer.css";

type Props = { n: number; en: boolean; selectNatural: (n:number)=>void; back?: ()=>void };
const palette = ["#46e1e6","#bd9bff","#ffbe69","#68ebae","#ff95b7","#80acff"];
const color = (i:number) => palette[i % palette.length];
const pair = (p:Base) => `${p.a}×${p.b}`;
const length = (k:number) => k === 0 ? "0" : (k===1?"":k)+"√2";

export function TrapezoidExplorer({n,en,selectNatural,back}:Props) {
  const t=(pt:string,english:string)=>en?english:pt;
  const fmt=useMemo(()=>new Intl.NumberFormat(en?"en-US":"pt-BR",{maximumFractionDigits:6}),[en]);
  const f=(x:number)=>fmt.format(x);
  const pct=(x:number|null)=>x===null?"—":f(x*100)+"%";
  const m=useMemo(()=>trapezoids(n),[n]);
  const [picked,pick]=useState(0);
  const [level,setLevel]=useState(0);
  const [running,play]=useState(false);
  const [circles,setCircles]=useState(false);
  const [showArea,setShowArea]=useState(true);
  const [showGap,setShowGap]=useState(true);
  const [focus,setFocus]=useState(false);
  const [width,setWidth]=useState(60);
  const [full,setFull]=useState(false);
  const active=Math.min(picked,Math.max(0,m.regions.length-1));
  const region=m.regions[active];
  useEffect(()=>{pick(0);setLevel(0);play(false);},[n]);
  useEffect(()=>{
    if(!full) return;
    const esc=(e:KeyboardEvent)=>{if(e.key==="Escape")setFull(false);};
    window.addEventListener("keydown",esc);
    return ()=>window.removeEventListener("keydown",esc);
  },[full]);
  useEffect(()=>{
    if(!running)return;
    if(level>=7){play(false);return;}
    const id=window.setTimeout(()=>setLevel(level+1),850);
    return ()=>window.clearTimeout(id);
  },[running,level]);
  const mesh=useMemo(()=>refine(m,level),[m,level]);
  const first=Math.floor((n-1)/width)*width+1;
  const series=useMemo(()=>Array.from({length:Math.min(width,1_000_001-first)},(_,i)=>{
    const x=first+i;
    return {x,eff:trapezoids(x).efficiency};
  }),[first,width]);
  const chart=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=chart.current;
    const bar=el?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    if (!el || !bar) return;
    const b=bar.getBoundingClientRect(), view=el.getBoundingClientRect();
    if(b.left<view.left || b.right>view.right)
      el.scrollLeft+=b.left-view.left-view.width/2;
  },[n,width]);
  const zoom=focus && region && !circles;
  const low=zoom?region.outer.a:0;
  const high=circles && region?Math.max(n,region.center+region.radius):zoom?region.outer.b:n;
  const scale=420/(high-low);
  const X=(v:number)=>58+(v-low)*scale;
  const Y=(v:number)=>500-X(v);
  const point=(a:number,b:number)=>X(a)+","+Y(b);
  const outline=(nodes:Base[])=>nodes.map(b=>point(b.a,b.b)).concat(
    nodes.slice().reverse().map(b=>point(b.b,b.a))).join(" ");
  const chord=(b:Base)=>"M"+point(b.a,b.b)+"L"+point(b.b,b.a);
  const curve=Array.from({length:601},(_,i)=>{
    const x=Math.pow(n,i/600);
    return point(x,n/x);
  }).join(" ");
  const toggle=(name:string,value:boolean,change:(v:boolean)=>void)=>
    <label><input type="checkbox" checked={value} onChange={e=>change(e.target.checked)}/> {name}</label>;
  return <section className={"tz-lab"+(full?" tz-full":"")}>
    <header>{back && <button onClick={back}>← {t("Raios","Radii")}</button>}
      <h3>{t("Trapézios multiplicativos","Multiplicative trapezoids")}</h3>
      <button disabled={n<=1} onClick={()=>selectNatural(n-1)}>−</button>
      <b>n = {n}</b>
      <button disabled={n>=1e6} onClick={()=>selectNatural(n+1)}>+</button>
      {[12,19,36,60,120].map(v=><button key={v} aria-pressed={n===v} onClick={()=>selectNatural(v)}>{v}</button>)}
      <button onClick={()=>setFull(!full)}>{full?t("Recolher","Collapse"):t("Tela cheia","Fullscreen")}</button>
    </header>
    <div className="tz-stats">
      {[[t("Área discreta","Discrete area"),f(m.total)],[t("Área contínua","Continuous area"),f(m.continuous)],
        [t("Diferença","Gap"),f(m.gap)],[t("Eficiência","Efficiency"),pct(m.efficiency)]].map(([k,v])=>
          <div key={k}><small>{k}</small><strong>{v}</strong></div>)}
    </div>
    <div className="tz-grid">
      <div className="tz-stage">
        <div className="tz-tools">
          {toggle(t("Área contínua","Continuous area"),showArea,setShowArea)}
          {toggle(t("Diferença","Gap"),showGap,setShowGap)}
          {region && toggle(t("Circunferências","Circles"),circles,v=>{setCircles(v);setFocus(false);})}
          {region && toggle(t("Ampliar região","Zoom to region"),focus,v=>{setFocus(v);setCircles(false);})}
        </div>
        <svg className="tz-plot" viewBox="0 0 530 490" role="img" aria-label={t("Cordas e regiões de xy = ","Chords and regions of xy = ")+n}>
          {Array.from({length:6},(_,i)=>{
            const v=low+(high-low)*i/5;
            return <g key={i}><path d={`M58 ${Y(v)}H478 M${X(v)} 22V442`} stroke="#223448"/>
              <text x={X(v)} y="462" textAnchor="middle">{f(Math.round(v*100)/100)}</text>
              <text x="51" y={Y(v)+4} textAnchor="end">{f(Math.round(v*100)/100)}</text></g>;
          })}
          <path d="M58 442L478 22" stroke="#637890" strokeDasharray="5 6"/>
          {showArea && <polygon points={curve} fill="#306b93" opacity=".35"/>}
          {m.regions.map((r,i)=><polygon key={i} points={outline([r.outer,r.inner])}
            fill={color(i)} fillOpacity={i === active ? .42 : .25} stroke={color(i)} strokeWidth="1.2"
            onClick={()=>pick(i)} style={{cursor:"pointer"}}><title>{pair(r.outer)} → {pair(r.inner)} · A = {f(r.size)}</title></polygon>)}
          {showGap && n>1 && <path d={`M${curve}Z M${outline(m.bases)}Z`} fillRule="evenodd" fill="#ff9066" opacity=".75" pointerEvents="none"/>}
          {level>0 && <g pointerEvents="none">
            <path d={`M${outline(mesh.nodes)}Z M${outline(m.bases)}Z`} fillRule="evenodd" fill="#87eac3" opacity=".86"/>
            <path d={mesh.nodes.map(chord).join("")} stroke="#e2fbff" opacity=".46" strokeWidth=".65"/>
          </g>}
          <polyline points={curve} stroke="#8fb9f9" strokeWidth="2" fill="none" pointerEvents="none"/>
          {circles && m.regions.map((r,i)=><circle key={i} cx={X(r.center)} cy={Y(r.center)} r={r.radius*scale}
            stroke={color(i)} strokeWidth={i===active?2:1} opacity={i===active?1:.4} fill="none" pointerEvents="none"/>)}
          {m.bases.map((p,i)=><g key={p.a} pointerEvents="none">
            <path d={chord(p)} stroke={i===active||i===active+1?"#f9e09a":"#a1d7ff"} strokeWidth="1.8"/>
            <circle cx={X(p.a)} cy={Y(p.b)} r="3.5" fill="white"/><circle cx={X(p.b)} cy={Y(p.a)} r="3.5" fill="white"/>
          </g>)}
          {region && <g pointerEvents="none">
            <path d={`M${point(region.outer.sum/2,region.outer.sum/2)}L${point(region.inner.sum/2,region.inner.sum/2)}`}
              stroke="#fff" strokeWidth="2.5" strokeDasharray="4 2"/>
            {[region.outer,region.inner].map((q,i)=><g key={i}>
              <circle cx={X(q.sum/2)} cy={Y(q.sum/2)} r="3" fill="#fff"/>
              <text className="tz-tag" x={X(q.sum/2)+(i?-9:9)} y={Y(q.sum/2)+(i?17:-9)}
                textAnchor={i?"end":"start"}>{i?"b":"B"} = {length(q.span)}</text></g>)}
            {circles && <circle cx={X(region.center)} cy={Y(region.center)} r="4" fill={color(active)}/>}
          </g>}
        </svg>
        <div className="tz-tools"><span style={{color:"#9cbfff"}}>xy = {n}</span>
          <span>┄ {t("Altura","Height")}</span>
          {showGap && <span style={{color:"#ffab86"}}>■ {t("Diferença","Gap")}</span>}
          {level>0 && <span style={{color:"#87eac3"}}>■ {t("Ganho da malha","Mesh gain")}</span>}
        </div>
        <div className="tz-tools">
          <button disabled={n===1} onClick={()=>{if(level===7)setLevel(0);play(!running);}}>
            {running?t("Pausar","Pause"):t("▶ Subdividir","▶ Subdivide")}</button>
          <input type="range" min="0" max="7" value={level} disabled={n===1} aria-label={t("Subdivisão","Subdivision")}
            onChange={e=>{play(false);setLevel(+e.target.value);}}/>
          <button onClick={()=>{play(false);setLevel(0);}}>{t("Reiniciar","Reset")}</button>
        </div>
        <p>{mesh.nodes.length-1} {t("regiões","regions")} · A ≈ {f(mesh.total)} · {t("Falta","Remaining")} {f(Math.max(0,m.continuous-mesh.total))}</p>
      </div>
      <aside>
        <h4>{t("Pares consecutivos","Consecutive pairs")}</h4>
        {region ? <>
          <div className="tz-list"><table><thead><tr><th>{t("Bases","Bases")}</th><th>{t("Área","Area")}</th><th>Σ</th></tr></thead>
          <tbody>{m.regions.map((r,i)=><tr key={i} className={active===i?"tz-selected":""} onClick={()=>pick(i)}>
            <td><button aria-pressed={i===active} style={{color:color(i)}} onClick={()=>pick(i)}>{pair(r.outer)} → {pair(r.inner)}</button></td>
            <td>{f(r.size)}</td><td>{f(r.total)}</td></tr>)}</tbody></table></div>
          <h4 style={{color:color(active)}}>{region.triangle?t("Triângulo final","Final triangle"):t("Trapézio isósceles","Isosceles trapezoid")} · {active+1}</h4>
          <dl>{[
            [t("Base maior B","Long base B"),length(region.outer.span)],
            [t("Base menor b","Short base b"),length(region.inner.span)],
            [t("Altura h","Height h"),(region.outer.sum-region.inner.sum)+"/√2 ≈ "+f(region.height)],
            [t("Cada lateral","Each leg"),"√"+( (region.inner.a-region.outer.a)**2+(region.inner.b-region.outer.b)**2 )+" ≈ "+f(region.side)],
            ["A = (B + b)h/2",f(region.size)],
            [t("Área acumulada","Cumulative area"),f(region.total)],
            [t("Centro","Center"),"("+f(region.center)+"; "+f(region.center)+")"],
            [t("Raio","Radius"),f(region.radius)]
          ].map(([label,v])=><div key={label}><dt>{label}</dt><dd>{v}</dd></div>)}</dl>
        </>:<p>{n===1?t("Um único ponto. Ambas as áreas são zero e a eficiência é indefinida.","One point. Both areas vanish and efficiency is undefined."):
          t("Primo. Há uma única corda. Subdivida para incluir pares reais e aproximar a hipérbole.","Prime. Only one chord. Subdivide to add real pairs and approach the hyperbola.")}</p>}
        <code>A∞ = (n² − 1)/2 − n ln n</code>
        <p>{t("A região contínua fica entre a corda externa e a hipérbole. A animação acrescenta pares reais sem alterar a soma dos pares inteiros.","The continuous region lies between the outer chord and the hyperbola. Refinement adds real pairs without changing the integer sum.")}</p>
      </aside>
    </div>
    <div className="tz-chart">
      <header><h4>{t("Eficiência de preenchimento","Filling efficiency")} · A / A∞</h4>
        <button disabled={first===1} onClick={()=>selectNatural(first-1)}>‹</button>
        <span>{first} – {first+series.length-1}</span>
        <button disabled={first+width>1e6} onClick={()=>selectNatural(first+width)}>›</button>
        <select aria-label={t("Intervalo","Range")} value={width} onChange={e=>setWidth(+e.target.value)}>
          {[24,60,120,240].map(w=><option key={w}>{w}</option>)}</select>
      </header>
      <div className="tz-scroll" ref={chart}><div className="tz-bars" style={{minWidth:width*10}}>
        {series.map(({x,eff})=><button key={x} aria-pressed={n===x} title={`n = ${x} · ${pct(eff)}`}
          aria-label={`n = ${x} · ${pct(eff)}`} onClick={()=>selectNatural(x)}>
          <i style={{height:Math.max(2,110*(eff??0)),background:x===n?"#ffcb70":eff===null?"#64748b":eff===0?"#ff90af":"#52c8d4"}}/>
          {(x===n || (x%10===0 && Math.abs(x-n)>3)) && <small>{x}</small>}</button>)}
      </div></div>
      <p>100% ↑　0% ↓　<span style={{color:"#ff90af"}}>● {t("Primos","Primes")}</span>　<span style={{color:"#ffcb70"}}>● n = {n}</span>　{t("Selecione uma barra para atualizar Raios.","Select a bar to update Radii.")}</p>
    </div>
  </section>;
}
