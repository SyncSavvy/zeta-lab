import { memo, useLayoutEffect, useRef, useState } from "react";
import { evaluateIntegerLayerCell, formatIntegerLayerCell } from "../../math/integerLayers";
import { alignments, rodAxis, type Axis } from "../../math/rodAlignments";
import type { pendulum } from "../../math/pendulumZeta";

export const axisColors:Record<Axis,string> = {
  horizontal:"#ffab51",vertical:"#57ed9e",inclined:"#f0f4fb"
};

type Report=ReturnType<typeof alignments>;
type Rods=ReturnType<typeof pendulum>["rods"];
type Format="radical"|"degrees"|"complex"|"pair"|"coeff";

export function AlignmentSummary({data,x,en}:{data:Report;x:number;en:boolean}){
  const {horizontal:h,vertical:v,inclined,full}=data;
  const t=(pt:string,eng:string)=>en?eng:pt;
  const ratio=v.length ? (h.length/v.length).toLocaleString(en?"en-US":"pt-BR",{maximumFractionDigits:5}) : "—";
  return <div className="pz-report">
    <div className="pz-counts">
      <span style={{color:axisColors.vertical}}>↕ {t("Verticais","Vertical")} <b>{v.length}</b></span>
      <span style={{color:axisColors.horizontal}}>↔ {t("Horizontais","Horizontal")} <b>{h.length}</b></span>
      <span style={{color:axisColors.inclined}}>/ {t("Inclinadas","Inclined")} <b>{inclined}</b></span>
      <span>H/V {t("visível","visible")} <b>{v.length ? `${h.length}/${v.length} = ${ratio}` : t("indefinida","undefined")}</b></span>
    </div>
    {Number.isInteger(x) && x!==0 && full ? <>
      <p><span style={{color:axisColors.vertical}}>V · a = {v.join(", ")||"—"}</span>　<span style={{color:axisColors.horizontal}}>H · a = {h.join(", ")||"—"}</span></p>
      <p>{t("Todos os divisores de","All divisors of")} {Math.abs(x)} · H/V = {full.h}/{full.v} = {full.h/full.v} = v₂({Math.abs(x)})
        {full.missing.length>0 && <> · {t("Fora da tela","Outside view")} {full.missing.join(", ")}</>}</p>
    </> : <p>{x===0?t("Zero alinha todas as hastes à direita. H/V é indefinida.","Zero aligns every rod to the right. H/V is undefined."):
      t("Entre inteiros, nenhuma haste fica exatamente nos eixos. H/V é indefinida.","Between integers no rod is exactly cardinal. H/V is undefined.")}</p>}
  </div>;
}

// The grid uses local layer phases even in articulated mode. The live
// column uses the actual absolute orientation of each drawn rod.
const SignedCell=memo(function SignedCell({n,a,format,en,current,origin}:{
  n:number;a:number;format:Format;en:boolean;current:boolean;origin:number
}){
  const cell=evaluateIntegerLayerCell(n,a);
  if(cell.state==="empty") return <td className={current?"pz-now":""}/>;
  const label=formatIntegerLayerCell(cell,format,en,origin);
  const angle=origin+90*cell.b;
  const axis=angle%90!==0?"inclined":angle%180===0?"horizontal":"vertical";
  return <td className={(current?"pz-now ":"")+(cell.isBirth?"pz-square":"")}
    title={`n = ${n} · a = ${a} · ${cell.pairLabel} · D = ${cell.exactLabel} · θ = ${angle}°`}>
    <span className="pz-arrow" style={{transform:`rotate(${-angle%360}deg)`,color:axisColors[axis]}}>→</span>
    <span>{label}</span>
  </td>;
});

export function PendulumLayers({time,rods,en,jump,origin,joint,only}:{
  time:number;rods:Rods;en:boolean;jump:(n:number)=>void;origin:number;joint:boolean;only:boolean
}){
  const [format,setFormat]=useState<Format>("radical");
  const t=(pt:string,eng:string)=>en?eng:pt;
  const center=Math.trunc(time);
  const matrix=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const el=matrix.current;
    if (!el) return;
    const centerColumn=()=>{
      const head=el.querySelector<HTMLElement>("thead [data-center]");
      if (!head) return;
      const sticky=el.querySelector<HTMLElement>("thead th:nth-child(2)")!;
      const left=sticky.getBoundingClientRect().right;
      const right=el.getBoundingClientRect().right;
      const rect=head.getBoundingClientRect();
      el.scrollLeft+=(rect.left+rect.right-left-right)/2;
    };
    centerColumn();
    const resize=new ResizeObserver(centerColumn);
    resize.observe(el);
    return ()=>resize.disconnect();
  },[center,format]);
  const columns=[-3,-2,-1,0,1,2,3].map(i=>center+i).filter(n=>Math.abs(n)<=1e6);
  const rows=only?rods.filter(r=>rodAxis(time,r.a)!=="inclined"):rods;
  return <section className="pz-slice">
    <header><h3>{t("Camadas em ℤ","Layers over ℤ")}</h3>
      <label>{t("Valor","Value")} <select value={format} onChange={e=>setFormat(e.target.value as Format)}>
        <option value="radical">{t("Radical","Radical")} · D</option>
        <option value="degrees">{t("Graus","Degrees")}</option>
        <option value="complex">{t("Complexo","Complex")}</option>
        <option value="pair">{t("Par","Pair")} · a × b</option>
        <option value="coeff">{t("Coeficiente","Coefficient")} · k</option>
      </select></label>
    </header>
    <p>{t("Clique em um inteiro para mover o pêndulo. As células mostram todos os múltiplos, inclusive pares invertidos.","Select an integer to move the pendulum. Cells show all multiples, including reversed pairs.")} {joint && t("A coluna atual mostra o ângulo absoluto. As setas em ℤ representam as dobras locais.","The live column shows absolute angles. Arrows in ℤ show local bends.")}</p>
    <div className="pz-matrix" ref={matrix}>
      <table><thead><tr><th>a</th><th>{t("Agora","Live")} · x</th>
        {columns.map(n=><th key={n} data-center={n===center?"yes":undefined} className={n===time?"pz-now":""}><button onClick={()=>jump(n)} aria-pressed={time===n}>{n}</button></th>)}
      </tr></thead>
      <tbody>{rows.map(r=>{
        const angle=r.angle*180/Math.PI;
        const normalized=Number((((angle%360)+360)%360).toFixed(3))%360;
        const liveColor=!joint && origin===0 ? axisColors[rodAxis(time,r.a)] : "#95ebff";
        return <tr key={r.a}><th>{r.a}</th>
          <td title={`θ = ${angle}° · L = ${r.length}`}>
            <span className="pz-arrow" style={{color:liveColor,transform:`rotate(${-normalized}deg)`}}>{r.length===0?"·":"→"}</span>
            {normalized}°
          </td>
          {columns.map(n=><SignedCell key={n} n={n} a={r.a} en={en} format={format} current={n===time} origin={joint?0:origin}/>)}
        </tr>;
      })}</tbody></table>
    </div>
    {!rows.length && <p>{t("Nenhuma haste alinhada neste instante.","No aligned rods at this time.")}</p>}
  </section>;
}
