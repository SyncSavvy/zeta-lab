import { useState, useMemo } from "react";
import { thetaRS, hardyZ } from "../../math/specialFunctions";
const tau = 2*Math.PI;
const primes = [2,3,5,7,11,13,17,19,23,29,31,37];
export function rotated(t:number){
  const N = Math.floor(Math.sqrt(Math.abs(t)/tau));
  const theta = thetaRS(t);
  let x=0,y=0;
  const points = [[0,0]];
  for(let n=1;n<=N;n++){
    const angle = theta-t*Math.log(n);
    x+=Math.cos(angle)/Math.sqrt(n);
    y-=Math.sin(angle)/Math.sqrt(n);
    points.push([x,y]);
  }
  return {points,N,x,y};
}
function path(f:(u:number)=>number[],count:number){
  return Array.from({length:count+1},(_,i)=>f(i/count).map(x=>x.toFixed(2)).join(",")).join(" ");
}
function torus(u:number,v:number,tilt:number){
  const r=2+0.8*Math.cos(v);
  return [165+54*r*Math.cos(u),115+54*(r*Math.sin(u)*Math.sin(tilt)-.8*Math.sin(v)*Math.cos(tilt))];
}
export function PhaseGeometry({t,pt}:{t:number;pt:boolean}){
  const [open,toggle]=useState(false);
  return <details className="rounded-lg bg-slate-900 p-3 text-sm" onToggle={e=>toggle(e.currentTarget.open)}>
    <summary className="cursor-pointer text-cyan-300">{pt?"Toro das fases primas e projeção de Riemann–Siegel":"Prime phase torus and Riemann–Siegel projection"} · t = {t.toFixed(5)}</summary>
    {open && <Views t={t} pt={pt}/>}
  </details>
}
function Views({t,pt}:{t:number;pt:boolean}){
  const [p,P]=useState(2),[q,Q]=useState(3),[tilt,T]=useState(.62);
  const mesh=useMemo(()=>Array.from({length:36},(_,i)=>
    <polyline key={i} points={path(x=>i<24?torus(tau*i/24,x*tau,tilt):torus(x*tau,(i-24)*tau/12,tilt),72)}/>),[tilt]);
  const pos=(h:number)=>torus(-h*Math.log(p),-h*Math.log(q),tilt);
  const [cx,cy]=pos(t);
  const {points,N,x,y}=rotated(t);
  const scale=100/Math.max(1,...points.flat().map(Math.abs));
  const Z=hardyZ(t);
  return <div className="grid md:grid-cols-2 gap-4 mt-3 text-xs font-mono">
    <section>
      <div className="flex flex-wrap gap-3 items-center">
        {[p,q].map((v,i)=><label key={i}>{i?(pt?"Tubo":"Tube"):(pt?"Anel":"Ring")} <select className="bg-slate-800 p-1" value={v} onChange={e=>(i?Q:P)(+e.target.value)}>
          {primes.map(k=><option key={k} disabled={k===(i?p:q)}>{k}</option>)}
        </select></label>)}
        <label>{pt?"Inclinação":"Tilt"} <input type="range" min={-.72} max={.72} step={.01} value={tilt} onChange={e=>T(+e.target.value)}/></label>
      </div>
      <svg role="img" aria-label={pt?"Trajetória no toro":"Torus path"} viewBox="0 0 330 230" className="w-full max-h-80">
        <g fill="none" stroke="#94a3b8" strokeOpacity=".32" strokeWidth=".65">{mesh}</g>
        <polyline fill="none" stroke="#22d3ee" strokeWidth="1.6" points={path(u=>pos(t-(1-u)*Math.min(16,Math.abs(t))*Math.sign(t)),420)}/>
        <circle cx={cx} cy={cy} r="4" fill="#fbbf24"/>
      </svg>
      <div>{pt?"Fases":"Phases"} · {[p,q].map(k=>k+" → "+(((-t*Math.log(k)%tau+tau)%tau)*360/tau).toFixed(2)+"°").join(" · ")}</div>
    </section>
    <section>
      <div>σ = ½ · N = {N} · {pt?"Projeção":"Projection"} |2 Re| = {Math.abs(2*x).toFixed(6)}</div>
      <svg role="img" aria-label={pt?"Soma rotacionada na reta crítica":"Rotated sum on the critical line"} className="w-full max-h-80" viewBox="-165 -115 330 230">
        <path d="M-160 0H160M0 -110V110" stroke="#64748b"/>
        <polyline fill="none" stroke="#2dd4bf" strokeWidth="1.6" points={points.map(([a,b])=>[a*scale,b*scale].join(",")).join(" ")}/>
        {points.map(([a,b],i)=><circle key={i} cx={a*scale} cy={b*scale} r="1.9" fill="#67e8f9"/>)}
        <path d={`M0 ${y*scale}H${x*scale}`} stroke="#fbbf24" strokeWidth="2.5"/>
        <circle cx={x*scale} cy={y*scale} r="3.5" fill="#fbbf24"/>
      </svg>
      <div>Z(t) ≈ {Z.toPrecision(5)} · {pt?"Resto":"Remainder"} Z − 2 Re ≈ {(Z-2*x).toPrecision(5)}</div>
      <div className="text-slate-400">{pt?"Segmento amarelo = metade da projeção absoluta. N automático, independente do painel principal.":"Yellow segment = half the absolute projection. Automatic N independent of main panel."}</div>
    </section>
  </div>
}
