import { useEffect, useRef, useState } from "react";
import { pendulum, zetaValues, advanceTime, timeBound, timeBounds, tracePoint, type ChainMode } from "../../math/pendulumZeta";
import { alignments, integerCrossing } from "../../math/rodAlignments";
import { AlignmentSummary, axisColors, PendulumLayers } from "./PendulumLayers";
import "./PendulumZeta.css";

const colors = ["#4de7ef", "#73acff", "#b296ff", "#ed91d0", "#ffba74", "#f5df83", "#65e6bc"];
const color = (a: number) => colors[(a - 1) % colors.length];

export function PendulumZeta({en,globalN,selectNatural}: {
  en:boolean; globalN:number; selectNatural:(n:number)=>void;
}) {
  const t = (pt: string, english: string) => en ? english : pt;
  const [baseMode, setMode] = useState<ChainMode>("fixed");
  const [aligned, setAligned] = useState(false);
  const [onlyAligned, setOnlyAligned] = useState(false);
  const mode = aligned ? "fixed" : baseMode;
  const [count, setCount] = useState(12);
  const [time, setTime] = useState(4);
  const [speed, setSpeed] = useState(0.5);
  const [playing, setPlaying] = useState(false);
  const [baseOrigin, setOrigin] = useState(0);
  const origin = aligned ? 0 : baseOrigin;
  const [trail, setTrail] = useState(true);
  const [order, setOrder] = useState(2);
  const distance = mode === "distance";
  const fixed = mode === "fixed";
  const f = (v: number, digits = 5) => v.toFixed(digits).replace(".", en ? "." : ",");
  const [sync,setSync] = useState(false);
  const [bound,setBound] = useState(32);
  const [direction,setDirection] = useState(1);
  const [step,setStep] = useState(1);
  const [repeat,setRepeat] = useState(false);
  const [draft,setDraft] = useState<string|null>(null);
  const previousN = useRef(globalN);
  const jump = (v:number) => {
    setPlaying(false);
    setDraft(null);
    if (!Number.isFinite(v)) return;
    setBound(old => timeBound(v,old));
    setTime(Math.max(-1e6, Math.min(1e6, v)));
  };
  // Keep the fractional clock moving when the parent echoes our own integer.
  useEffect(()=>{
    if(!sync) { previousN.current=globalN; return; }
    if(previousN.current!==globalN) {
      previousN.current=globalN;
      jump(globalN);
      return;
    }
    const integer = Math.floor(Math.abs(time));
    if(integer>0 && integer!==globalN) {
      previousN.current=integer;
      selectNatural(integer);
    }
  },[sync,globalN,time,selectNatural]);
  useEffect(() => {
    if (!playing) return;
    let last = performance.now(), id = 0;
    let clock = time;
    function frame(now: number) {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      // Reserve a frame for every crossed integer. At high speed this
      // prioritizes exact alignment events over wall-clock playback speed.
      const before = clock;
      const delta = direction * (aligned ? Math.min(1,speed*dt) : speed*dt);
      clock = advanceTime(before,delta,bound,repeat);
      const display = aligned ? integerCrossing(before,clock,direction) : clock;
      setTime(display);
      id = requestAnimationFrame(frame);
    }
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [playing, speed, direction, bound, repeat, aligned]);
  useEffect(() => {
    if (!repeat && time*direction>=bound) setPlaying(false);
  }, [time,direction,bound,repeat]);

  const report = alignments(time,count);
  const p = pendulum(mode, count, time, origin, order);
  const traceStart = Math.sign(time)*Math.max(0,Math.abs(time)-32);
  const samples=Math.max(2,Math.ceil(Math.abs(time-traceStart)*16));
  const path = trail ? Array.from({length:samples+1},(_,j)=>
    tracePoint(mode,count,traceStart+(time-traceStart)*j/samples,origin)) : [];
  const points = [{x:0, y:0}, ...p.rods, ...path];
  const xs = points.map(v => v.x), ys = points.map(v => v.y);
  const xmin = Math.min(...xs), xmax = Math.max(...xs);
  const ymin = Math.min(...ys), ymax = Math.max(...ys);
  const scale = Math.min(704 / Math.max(1, xmax-xmin), 300 / Math.max(1, ymax-ymin));
  const X = (x: number) => 380 + scale * (x - (xmin+xmax)/2);
  const Y = (y: number) => 180 - scale * (y - (ymin+ymax)/2);
  const modes = [
    ["fixed",t("Fixo","Fixed")], ["joint",t("Articulado","Articulated")],
    ["distance",t("Por distância","By distance")],
  ] as const;
  const metric = distance ? Math.max(...p.rods.map(r=>r.tangential)) - Math.min(...p.rods.map(r=>r.tangential))
    : fixed ? p.loss : p.energy;
  const numeric = (pt: string, english: string, v: number) => <div><small>{t(pt,english)}</small><b>{v !== 0 && Math.abs(v) < 1e-6 ? v.toExponential(3).replace(".", en ? "." : ",") : f(v,7)}</b></div>;
  return <section className="pz-lab">
    <header>
      <h3>{t("Pêndulos, deformação e ζ","Pendulums, deformation & ζ")}</h3>
      <div>{modes.map(([id,name]) => <button key={id} aria-pressed={!aligned && mode===id}
        onClick={()=>{setAligned(false);setMode(id);}}>{name}</button>)}
        <button aria-pressed={aligned} onClick={()=>setAligned(!aligned)}>
          {t("Alinhamentos aritméticos","Arithmetic alignments")}
        </button></div>
    </header>
    <div className="pz-controls">
      <button className="pz-play" onClick={()=>{if(time*direction>=bound)setTime(-direction*bound); setPlaying(!playing);}}>
        {playing ? t("Ⅱ Pausar","Ⅱ Pause") : t("▶ Animar","▶ Play")}</button>
      <button onClick={()=>jump(0)}>{t("Zero","Zero")}</button>
      <label>x <input type="number" min="-1000000" max="1000000" step="any"
        value={draft ?? Number(time.toFixed(5))}
        onChange={e=>{setPlaying(false);setDraft(e.target.value);}}
        onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();}}
        onBlur={()=>jump(draft?.trim()?Number(draft):time)}/></label>
      <input type="range" aria-label={t("Tempo","Time")} min={-bound} max={bound} step="any"
        value={time} onChange={e=>jump(Number(e.target.value))}/>
      <label>{t("Intervalo","Range")} <select value={bound} onChange={e=>{
        const limit=Number(e.target.value);
        setBound(limit);setPlaying(false);setTime(Math.min(limit,Math.max(-limit,time)));
      }}>{timeBounds.map(v=><option key={v} value={v}>±{v}</option>)}</select></label>
      <select aria-label={t("Velocidade","Speed")} value={speed} onChange={e=>setSpeed(Number(e.target.value))}>
        {[0.001,0.01,0.1,0.5,1,2,5,10,32,100].map(v=><option key={v} value={v}>{v}×</option>)}
      </select>
      <label>{t("Hastes","Rods")} <select value={count} onChange={e=>setCount(Number(e.target.value))}>
        {[1,2,3,4,6,8,12,20,32,64,128,256].map(a=><option key={a}>{a}</option>)}</select></label>
      <label>θ₀ <input type="number" value={origin} disabled={aligned} step="any"
        onChange={e=>setOrigin(Number(e.target.value)%360)}/>°</label>
      <label><input type="checkbox" checked={trail} onChange={e=>setTrail(e.target.checked)}/> {t("Rastro","Trace")}</label>
    </div>
    <div className="pz-controls">
      <button aria-label={t("Recuar um passo","Step back")} onClick={()=>jump(Number((time-step).toFixed(10)))}>−{step}</button>
      <label>{t("Passo","Step")} <select value={step} onChange={e=>setStep(+e.target.value)}>
        {[0.001,0.01,0.1,1,10,100,1000].map(v=><option key={v}>{v}</option>)}</select></label>
      <button aria-label={t("Avançar um passo","Step forward")} onClick={()=>jump(Number((time+step).toFixed(10)))}>+{step}</button>
      <button aria-pressed={direction<0} onClick={()=>setDirection(-direction)}>
        {direction>0?t("→ Crescente","→ Forward"):t("← Decrescente","← Reverse")}</button>
      <label><input type="checkbox" checked={repeat} onChange={e=>setRepeat(e.target.checked)}/> {t("Repetir","Loop")}</label>
      <label><input type="checkbox" checked={sync} onChange={e=>{
        if(e.target.checked) {previousN.current=globalN;jump(globalN);}
        setSync(e.target.checked);
      }}/> {t("Sincronizar n","Sync n")}</label>
      <button onClick={()=>jump(globalN)}>x ← n ({globalN})</button>
      {trail && <small>{t("Rastro","Trace")} · {f(traceStart,2)} → {f(time,2)}</small>}
    </div>
    {aligned && <>
      <div className="pz-controls">
        <label><input type="checkbox" checked={onlyAligned} onChange={e=>setOnlyAligned(e.target.checked)}/> {t("Somente hastes alinhadas","Aligned rods only")}</label>
        <small>{t("Fixo · θ₀ = 0°. O filtro mantém as posições e a ponta da cadeia inteira.","Fixed · θ₀ = 0°. Filtering preserves positions and the full chain tip.")}</small>
        {playing && speed>=32 && <small>{t("Máximo de um inteiro por quadro.","At most one integer per frame.")}</small>}
      </div>
      <AlignmentSummary data={report} x={time} en={en}/>
    </>}
    <div className="pz-layout">
      <div className="pz-plot">
        <div className="pz-caption"><span>{t("Extremidade","Tip")}  ({f(p.x,3)} ; {f(p.y,3)})</span>
          <span>{t("Escala automática","Auto scale")}</span></div>
        <svg viewBox="0 0 760 360" role="img" aria-label={t("Cadeia de hastes","Rod chain")}>
          <path d={`M0 ${Y(0)}H760 M${X(0)} 0V360`} stroke="#314660" strokeDasharray="4 6"/>
          {trail && <polyline points={path.map(q=>X(q.x)+","+Y(q.y)).join(" ")}
            fill="none" stroke="#7dd3fc" strokeOpacity=".55" strokeWidth="1.8" strokeDasharray="4 4"/>}
          {p.rods.map((r,i)=>{
            const axis=report.axes[i];
            if (aligned && onlyAligned && axis==="inclined") return null;
            const stroke=aligned ? axisColors[axis] : color(r.a);
            const glow=aligned && axis!=="inclined";
            return <g key={r.a} className={glow?"pz-glow":undefined} style={{color:stroke}} data-axis={aligned?axis:undefined}>
            <title>{`a = ${r.a} · L = ${f(r.length)} · θ = ${f(r.angle*180/Math.PI,2)}°`}</title>
            <line x1={X(points[i].x)} y1={Y(points[i].y)} x2={X(r.x)} y2={Y(r.y)}
              stroke={stroke} strokeWidth={glow?5:count>32?2:4} strokeLinecap="round"/>
            {count<=64 && <circle cx={X(r.x)} cy={Y(r.y)} r={count>20?2:4} fill="#101a2e" stroke={stroke} strokeWidth="2"/>}
          </g>;})}
          <circle cx={X(0)} cy={Y(0)} r="7" fill="#0a1220" stroke="white" strokeWidth="3"/>
          <circle cx={X(p.x)} cy={Y(p.y)} r="14" fill="#55e9ff" opacity=".2"/>
          <circle cx={X(p.x)} cy={Y(p.y)} r="6" fill="#79f5ff" stroke="white" strokeWidth="2"/>
        </svg>
        <div className="pz-caption"><span>○ {t("Pivô","Pivot")}　<span style={{color:"#79f5ff"}}>● {t("Ponta","Tip")}</span></span>
          <span>{t("Ir para","Jump to")} {[-4,-1,0.01,1,4,9].map(v=><button key={v} onClick={()=>jump(v)}>{v}</button>)}</span></div>
      </div>
      <aside>
        <small>{distance ? t("Dispersão de velocidades","Speed spread") : fixed ? t("Perda no eixo inicial","Loss along initial axis") : t("Energia das juntas · K = 1","Joint energy · K = 1")}</small>
        <strong>{f(metric,7)}</strong>
        <code>{distance ? "Lₐ = √2 · | |x|/a − a |" : fixed ? "ΔX = Σ (1 − cos(ωₐx))" : "U = ½ Σ (ωₐx)²"}</code>
        <p>{distance ? t("Em zero, todas as velocidades tangenciais valem π/√2. A dispersão é a diferença entre a maior e a menor. A variação radial fica fora da medida.","At zero, every tangential speed equals π/√2. Spread is maximum minus minimum. Radial motion is excluded.")
          : fixed ? t("Hastes unitárias giram em relação ao eixo inicial. A razão 8ΔX/(πx)² aproxima ζ(2) para x pequeno e muitas hastes.","Unit rods turn relative to the initial axis. The ratio 8ΔX/(πx)² approaches ζ(2) for small x and many rods.")
          : t("Cada haste gira em relação à anterior. A energia inclui a primeira junta e as voltas completas. 8U/(πx)² dá a soma parcial de ζ(2).","Each rod turns relative to the previous one. Energy includes the first joint and full turns. 8U/(πx)² gives the partial sum of ζ(2).")}</p>
        {distance ? numeric("Velocidade inicial · π/√2","Initial speed · π/√2",Math.PI/Math.SQRT2)
          : <div className="pz-pair">{numeric(time===0?"Limite em x = 0":"Razão medida",time===0?"Limit at x = 0":"Measured ratio",p.estimate)}
            {numeric("ζ(2)","ζ(2)",zetaValues[2])}</div>}
      </aside>
    </div>
    <PendulumLayers time={time} rods={p.rods} en={en} jump={jump} origin={origin} joint={mode==="joint"} only={aligned && onlyAligned}/>
    <div className="pz-moment">
      <label>{t("Ordem k","Order k")} <select value={order} onChange={e=>setOrder(Number(e.target.value))}>
        {[2,3,4,5,6].map(v=><option key={v}>{v}</option>)}</select></label>
      {numeric("Σ (2ωₐ/π)ᵏ","Σ (2ωₐ/π)ᵏ",p.moment)}
      {numeric(`ζ(${order})`,`ζ(${order})`,zetaValues[order])}
      {numeric("Erro absoluto","Absolute error",Math.abs(p.moment-zetaValues[order]))}
      <p>{t("O momento usa as velocidades locais. Varia com k e o número de hastes, não com x.","The moment uses local rates. It varies with k and rod count, independently of x.")}</p>
    </div>
    <details open={distance}>
      <summary>{t("Medidas por haste","Rod measurements")}</summary>
      <div><table><thead><tr><th>a</th><th>L</th><th>ωₐ (rad)</th><th>θ (°)</th><th>{distance ? "Lωₐ" : fixed ? "ΔXₐ" : "Uₐ"}</th></tr></thead>
      <tbody>{p.rods.filter(r=>!aligned || !onlyAligned || report.axes[r.a-1]!=="inclined").map(r=><tr key={r.a}><td style={{color:aligned?axisColors[report.axes[r.a-1]]:color(r.a)}}>{r.a}</td><td>{f(r.length)}</td>
        <td>{f(r.rate)}</td><td>{f(r.angle*180/Math.PI,2)}</td>
        <td>{f(distance ? r.tangential : fixed ? 2*Math.sin(r.rate*time/2)**2 : (r.rate*time)**2/2)}</td></tr>)}</tbody></table></div>
    </details>
    <p>{t("Com sincronização, n acompanha ⌊|x|⌋ a partir de 1. Zero preserva o último natural. Todas as hastes estão presentes desde zero. O movimento segue ângulos prescritos, sem gravidade.","When synced, n follows ⌊|x|⌋ from 1. Zero keeps the last natural. All rods are present from zero. Motion follows prescribed angles without gravity.")}</p>
  </section>;
}
