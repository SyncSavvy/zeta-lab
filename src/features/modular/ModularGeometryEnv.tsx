import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { useObservatory } from "../../state/ObservatoryContext";
import { MAX_BAND, bandStats, forbiddenOffset, modularPoint, smallestFactors } from "../../math/modularGeometry";
import type { ModularPoint } from "../../math/modularGeometry";

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, Math.trunc(n)));
const COLORS = ["#38bdf8", "#f59e0b", "#f472b6", "#2dd4bf", "#818cf8", "#f87171"];
const primeColor = (p: number) => COLORS[p % COLORS.length];
const PRIME_COLOR = "#4ade80", INTERSECTION = "#c084fc", UNSELECTED = "#475569";
const field = "w-full min-w-0 rounded-md bg-slate-950 border border-slate-700 px-2 py-1.5 text-sm text-slate-100";
const button = "rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 disabled:opacity-40";
const labelClass = "block text-xs text-slate-400 space-y-1";
type Selection = { a: number; k: number };
type Layout = { left: number; top: number; width: number; height: number; dx: number; dy: number };

export default function ModularGeometryEnv() {
  const { lang, setSelectedNatural, setArithmeticRep, setArithmeticCompareRep, setEnv } = useObservatory();
  const t = (pt: string, en: string) => lang === "pt" ? pt : en;
  const [startA,setStartA] = useState(1);
  const [columns,setColumns] = useState(24);
  const [startK,setStartK] = useState(0);
  const [rows,setRows] = useState(48);
  const [all,setAll] = useState(false);
  const [selectedPrimes,setSelectedPrimes] = useState<number[]>([2,3,5,7]);
  const [addPrime,setAddPrime] = useState(11);
  const [selected,setSelected] = useState<Selection>({a:10,k:1});
  const [showBirths,setShowBirths] = useState(true);
  const [showPrimes,setShowPrimes] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layoutRef = useRef<Layout | null>(null);
  const spf = useMemo(() => smallestFactors((MAX_BAND+1)**2-1), []);
  const primeList = useMemo(() => Array.from({length:MAX_BAND-1},(_,i)=>i+2).filter(p=>spf[p]===p), [spf]);
  const active = useMemo(() => all ? null : new Set(selectedPrimes), [all,selectedPrimes]);
  const endA = Math.min(MAX_BAND,startA+columns-1);
  const endK = Math.min(2*MAX_BAND,startK+rows-1);
  const points = useMemo(() => {
    const ps: ModularPoint[] = [];
    for (let a=startA;a<=endA;a++) for(let k=startK;k<=Math.min(endK,2*a);k++) {
      ps.push(modularPoint(a,k,spf,active));
    }
    return ps;
  }, [startA,endA,startK,endK,spf,active]);
  const current = useMemo(()=>modularPoint(selected.a,selected.k,spf,active),[selected,spf,active]);
  const stats = useMemo(()=>bandStats(selected.a,spf,active),[selected.a,spf,active]);

  useEffect(()=>{
    const canvas=canvasRef.current;
    if(!canvas)return;
    const draw=()=>{
      const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight);
      const dpr=Math.min(2,window.devicePixelRatio||1);
      canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
      const ctx=canvas.getContext("2d");
      if(!ctx)return;
      ctx.setTransform(dpr,0,0,dpr,0,0);
      const left=43, top=14, plotWidth=Math.max(1,width-left-10),plotHeight=Math.max(1,height-top-31);
      const dx=plotWidth/(endA-startA+1),dy=plotHeight/(endK-startK+1);
      layoutRef.current={left,top,width:plotWidth,height:plotHeight,dx,dy};
      const x=(a:number)=>left+(a-startA+.5)*dx;
      const y=(k:number)=>top+(endK-k+.5)*dy;
      ctx.fillStyle="#0a0f1a";ctx.fillRect(0,0,width,height);
      ctx.strokeStyle="#253347";ctx.lineWidth=1;ctx.strokeRect(left+.5,top+.5,plotWidth,plotHeight);
      ctx.save();ctx.beginPath();ctx.rect(left,top,plotWidth,plotHeight);ctx.clip();
      ctx.fillStyle="rgba(51,65,85,.22)";
      for(let a=startA;a<=endA;a++){
        const upper=Math.min(endK,2*a);
        if (upper>=startK) ctx.fillRect(x(a)-dx/2,y(upper)-dy/2,dx,(upper-startK+1)*dy);
      }
      ctx.strokeStyle="#1c2b3e";ctx.lineWidth=.5;
      const tickA=Math.max(1,Math.ceil((endA-startA+1)/(width<450?5:10)));
      const tickK=Math.max(1,Math.ceil((endK-startK+1)/9));
      for(let a=startA;a<=endA;a+=tickA){ctx.beginPath();ctx.moveTo(x(a),top);ctx.lineTo(x(a),top+plotHeight);ctx.stroke();}
      for(let k=startK;k<=endK;k+=tickK){ctx.beginPath();ctx.moveTo(left,y(k));ctx.lineTo(left+plotWidth,y(k));ctx.stroke();}
      ctx.strokeStyle="#64748b";ctx.setLineDash([4,5]);ctx.beginPath();ctx.moveTo(x(startA),y(2*startA));ctx.lineTo(x(endA),y(2*endA));ctx.stroke();ctx.setLineDash([]);
      const r=Math.max(1,Math.min(7,Math.min(dx,dy)*.35));
      for(const v of points){
        const px=x(v.a),py=y(v.k);
        if(v.square){
          if(showBirths){ctx.strokeStyle="#94a3b8";ctx.lineWidth=1;ctx.strokeRect(px-r,py-r,2*r,2*r);}
        } else if(v.prime){
          if(showPrimes){ctx.fillStyle=PRIME_COLOR;ctx.beginPath();ctx.arc(px,py,r,0,Math.PI*2);ctx.fill();}
        } else if(v.covered.length){
          ctx.fillStyle=v.covered.length>1?INTERSECTION:primeColor(v.covered[0]);ctx.fillRect(px-r,py-r,2*r,2*r);
        } else {
          ctx.fillStyle=UNSELECTED;ctx.beginPath();ctx.arc(px,py,r*.65,0,Math.PI*2);ctx.fill();
        }
      }
      if(selected.a>=startA&&selected.a<=endA&&selected.k>=startK&&selected.k<=endK){
        ctx.strokeStyle="#f8fafc";ctx.lineWidth=1.5;ctx.strokeRect(x(selected.a)-r-3,y(selected.k)-r-3,2*r+6,2*r+6);
      }
      ctx.restore();
      ctx.font="11px ui-monospace, monospace";ctx.fillStyle="#a7b4c6";ctx.textAlign="center";
      for(let a=startA;a<=endA;a+=tickA)ctx.fillText(String(a),x(a),height-15);
      ctx.fillStyle="#e2e8f0";ctx.fillText("a",left+plotWidth/2,height-2);
      ctx.textAlign="right";ctx.fillStyle="#a7b4c6";
      for(let k=startK;k<=endK;k+=tickK)ctx.fillText(String(k),left-5,y(k)+4);
      ctx.textAlign="left";ctx.fillStyle="#e2e8f0";ctx.fillText("k",6,12);
    };
    draw();
    const observer=new ResizeObserver(draw);observer.observe(canvas);
    return()=>observer.disconnect();
  },[points,startA,endA,startK,endK,selected,showBirths,showPrimes]);

  const inspect=(a:number,k:number)=>setSelected({a:clamp(a,1,MAX_BAND),k:clamp(k,0,2*clamp(a,1,MAX_BAND))});
  const clickPlot=(event:PointerEvent<HTMLCanvasElement>)=>{
    const l=layoutRef.current,r=event.currentTarget.getBoundingClientRect();
    if(!l)return;
    const x=event.clientX-r.left-l.left,y=event.clientY-r.top-l.top;
    if(x<0||x>=l.width||y<0||y>=l.height)return;
    const a=startA+Math.floor(x/l.dx), k=endK-Math.floor(y/l.dy);
    if(k>=0&&k<=2*a)inspect(a,k);
  };
  const keyPlot=(e:KeyboardEvent<HTMLCanvasElement>)=>{
    if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;
    e.preventDefault();
    inspect(selected.a+(e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0),selected.k+(e.key==="ArrowUp"?1:e.key==="ArrowDown"?-1:0));
  };
  const center=()=>{
    setStartA(clamp(selected.a-Math.floor(columns/2),1,MAX_BAND-columns+1));
    setStartK(clamp(selected.k-Math.floor(rows/2),0,2*MAX_BAND-rows+1));
  };
  const setColumnCount=(value:number)=>{setColumns(value);setStartA(a=>clamp(a,1,MAX_BAND-value+1));};
  const setRowCount=(value:number)=>{setRows(value);setStartK(k=>clamp(k,0,2*MAX_BAND-value+1));};

  return <section className="flex-1 min-w-0 overflow-y-auto bg-[#080a10] text-slate-100">
    <div className="max-w-[1600px] mx-auto p-3 sm:p-5 space-y-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="text-lg sm:text-xl font-semibold">{t("Geometria modular","Modular geometry")}</h2>
        <p className="text-xs text-slate-400 font-mono">n = a² + k · 0 ≤ k ≤ 2a · k ≡ −a² (mod p)</p></div>
        <a className="text-xs text-cyan-300 underline underline-offset-4" href="https://github.com/SyncSavvy/prime-research-lab/issues/60" target="_blank" rel="noreferrer">{t("Legendre · problema aberto","Legendre · open problem")}</a>
      </header>
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-3 min-w-0">
          <div className="rounded-lg bg-[#0b101a] border border-slate-800 p-3 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <label className={labelClass}>{t("Primeira camada a","First band a")}<input className={field} type="number" min={1} max={MAX_BAND-columns+1} value={startA} onChange={e=>setStartA(clamp(Number(e.target.value),1,MAX_BAND-columns+1))}/></label>
              <label className={labelClass}>{t("Colunas visíveis","Visible columns")}<select className={field} value={columns} onChange={e=>setColumnCount(Number(e.target.value))}>{[8,16,24,48,80].map(v=><option key={v}>{v}</option>)}</select></label>
              <label className={labelClass}>{t("Deslocamento inicial k","Starting offset k")}<input className={field} type="number" min={0} max={2*MAX_BAND-rows+1} value={startK} onChange={e=>setStartK(clamp(Number(e.target.value),0,2*MAX_BAND-rows+1))}/></label>
              <label className={labelClass}>{t("Linhas visíveis","Visible rows")}<select className={field} value={rows} onChange={e=>setRowCount(Number(e.target.value))}>{[16,32,48,96,160].map(v=><option key={v}>{v}</option>)}</select></label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className={button} onClick={()=>setStartA(v=>clamp(v-columns,1,MAX_BAND-columns+1))}>← a</button>
              <button className={button} onClick={()=>setStartA(v=>clamp(v+columns,1,MAX_BAND-columns+1))}>a →</button>
              <button className={button} onClick={()=>setStartK(v=>clamp(v-rows,0,2*MAX_BAND-rows+1))}>↓ k</button>
              <button className={button} onClick={()=>setStartK(v=>clamp(v+rows,0,2*MAX_BAND-rows+1))}>↑ k</button>
              <button className={button} onClick={center}>{t("Centralizar seleção","Center selection")}</button>
              <label className="flex items-center gap-1.5 text-xs text-slate-300"><input type="checkbox" checked={showBirths} onChange={e=>setShowBirths(e.target.checked)}/>{t("Quadrados","Squares")}</label>
              <label className="flex items-center gap-1.5 text-xs text-slate-300"><input type="checkbox" checked={showPrimes} onChange={e=>setShowPrimes(e.target.checked)}/>{t("Primos","Primes")}</label>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="flex items-center gap-1.5 text-slate-200"><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/>{t("Todas as camadas primas","All prime layers")}</label>
              {!all&&<><select aria-label={t("Primo a adicionar","Prime to add")} className="rounded bg-slate-950 border border-slate-700 px-2 py-1.5" value={addPrime} onChange={e=>setAddPrime(Number(e.target.value))}>{primeList.map(p=><option key={p}>{p}</option>)}</select>
              <button className={button} disabled={selectedPrimes.includes(addPrime)||selectedPrimes.length>=24} onClick={()=>setSelectedPrimes(ps=>[...ps,addPrime].sort((a,b)=>a-b))}>{t("Adicionar","Add")}</button>
              <button className={button} onClick={()=>setSelectedPrimes([])}>{t("Limpar","Clear")}</button>
              {selectedPrimes.map(p=><button className={button} style={{borderColor:primeColor(p)}} key={p} onClick={()=>setSelectedPrimes(ps=>ps.filter(q=>q!==p))} aria-label={t("Remover primo ","Remove prime ")+p}>{p} ×</button>)}</>}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0a0f1a] p-2">
            <div className="flex flex-wrap gap-x-3 gap-y-1 px-1 py-2 text-[11px] text-slate-300">
              <span><i className="inline-block w-2 h-2 rounded-full mr-1" style={{background:PRIME_COLOR}}/>{t("Primo real","Actual prime")}</span>
              <span><i className="inline-block w-2 h-2 mr-1" style={{background:"#38bdf8"}}/>{t("Uma camada ativa","One active layer")}</span>
              <span><i className="inline-block w-2 h-2 mr-1" style={{background:INTERSECTION}}/>{t("Interseção","Intersection")}</span>
              <span><i className="inline-block w-2 h-2 rounded-full mr-1" style={{background:UNSELECTED}}/>{t("Composto não coberto","Uncovered composite")}</span>
            </div>
            <canvas ref={canvasRef} className="w-full h-[420px] sm:h-[520px] block touch-pan-y" tabIndex={0} aria-label={t("Malha modular; clique ou use as setas para selecionar","Modular grid; click or use arrows to select")} onPointerDown={clickPlot} onKeyDown={keyPlot}/>
          </div>
        </div>

        <aside className="space-y-3 min-w-0">
          <div className="rounded-lg border border-slate-800 bg-[#0b101a] p-3 space-y-3">
            <h3 className="text-sm font-semibold">{t("Inspetor do ponto","Point inspector")}</h3>
            <div className="grid grid-cols-2 gap-2"><label className={labelClass}>a<input className={field} type="number" min={1} max={MAX_BAND} value={selected.a} onChange={e=>inspect(Number(e.target.value),selected.k)}/></label>
            <label className={labelClass}>k<input className={field} type="number" min={0} max={2*selected.a} value={selected.k} onChange={e=>inspect(selected.a,Number(e.target.value))}/></label></div>
            <div className="text-3xl text-cyan-300 font-mono break-all">{current.n.toLocaleString(lang)}</div>
            <div className="text-sm font-mono text-slate-300">{current.a}² + {current.k} = {current.n}</div>
            <p className={current.prime?"text-emerald-300 text-sm":"text-slate-300 text-sm"}>{current.prime?t("Primo","Prime"):current.n===1?t("Unidade","Unit"):current.square?t("Quadrado perfeito","Perfect square"):t("Composto","Composite")}</p>
            <p className="text-xs text-slate-400 break-words">{t("Fatoração: ","Factorization: ")}{current.factors.join(" × ")||"1"}</p>
            <p className="text-xs text-slate-400 break-words">{t("Camadas relevantes: ","Relevant layers: ")}{current.layers.join(", ")||"—"}</p>
            <p className="text-xs text-slate-400 break-words">{t("Camadas selecionadas que ocupam o ponto: ","Selected layers covering the point: ")}{current.covered.join(", ")||"—"}</p>
            <button className={button} onClick={()=>{setSelectedNatural(current.n);setArithmeticRep("euclidean");setArithmeticCompareRep(null);setEnv("arithmetic");}}>{t("Abrir na geometria aritmética","Open in arithmetic geometry")} ↗</button>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0b101a] p-3 space-y-2">
            <h3 className="text-sm font-semibold">{t("Faixa de Legendre","Legendre band")}</h3>
            <div className="text-xs font-mono text-slate-400">{selected.a**2} &lt; n &lt; {(selected.a+1)**2}</div>
            <div className="grid grid-cols-2 gap-3">
              <div><p className="text-xs text-slate-400">{t("Posições","Positions")}</p><p className="font-mono text-lg">{stats.positions}</p></div>
              <div><p className="text-xs text-slate-400">{t("Primos reais","Actual primes")}</p><p className="font-mono text-lg text-emerald-300">{stats.primes}</p></div>
              <div><p className="text-xs text-slate-400">{t("Sem cobertura ativa","Uncovered by active layers")}</p><p className="font-mono text-lg">{stats.uncovered}</p></div>
              <div><p className="text-xs text-slate-400">{t("Interseções ativas","Active intersections")}</p><p className="font-mono text-lg text-purple-300">{stats.intersections}</p></div>
            </div>
            <p className="text-xs text-slate-400">{t("Contagem exata apenas nesta faixa. A conjectura universal permanece em aberto.","Exact count for this band only. The universal conjecture remains open.")}</p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0b101a] p-3 space-y-2">
            <h3 className="text-sm font-semibold">{t("Resíduos proibidos","Forbidden residues")}</h3>
            <p className="text-xs text-slate-400">k ≡ −{selected.a}² (mod p)</p>
            {(all?primeList.filter(p=>p<=selected.a).slice(0,12):selectedPrimes).map(p=><div key={p} className="flex items-center justify-between text-xs gap-2 font-mono">
              <span style={{color:primeColor(p)}}>p = {p}</span><span>k ≡ {forbiddenOffset(selected.a,p)} (mod {p})</span><span className="text-slate-400">{p>selected.a?t("inativa","inactive"):current.k%p===forbiddenOffset(selected.a,p)?t("ocupa","hits"):"—"}</span>
            </div>)}
            {all&&primeList.filter(p=>p<=selected.a).length>12&&<p className="text-xs text-slate-400">{t("Exibindo 12 resíduos; o crivo usa todos.","Showing 12 residues; sieve uses all.")}</p>}
          </div>
        </aside>
      </div>
    </div>
  </section>;
}
