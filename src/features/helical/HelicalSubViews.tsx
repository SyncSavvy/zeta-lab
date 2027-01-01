import React, { useMemo } from "react";
import {
  classifyPositiveIntegerBigInt,
  computeMisalignment,
  evaluateHelicalFieldState,
  evaluateHelixPoint,
  getHelicalLayerColor,
  getRollingRadius,
  unrollPoint,
  sampleHelixCurve,
  type HelicalLayerState,
  type HelicalRadiusConvention,
} from "../../math/helicalField";

const fmtNum = (v: number, digits: number, en: boolean) => {
  if (!Number.isFinite(v)) return "—";
  const s = Math.abs(v) < 1e-12 ? "0" : Number(v.toFixed(digits)).toString();
  return en ? s : s.replace(".", ",");
};

/* ============================================================================
 * 1. Top-down XY Phase Field + Lateral XZ & YZ Projections (Modes 2 & 3)
 *    Reproduces the mandatory XY phase-field reference (solid cyan = divisor,
 *    dashed amber = intermediate, concentric circles, cardinal 0/90/180/270°).
 * ========================================================================== */
export const HelicalProjectionsView: React.FC<{
  en: boolean;
  x: number;
  layers: HelicalLayerState[];
  highlightedLayer: number | null;
  onSelectLayer: (a: number | null) => void;
}> = ({ en, x, layers, highlightedLayer, onSelectLayer }) => {
  const tr = (pt: string, eng: string) => (en ? eng : pt);
  const born = layers.filter((l) => l.born);
  const maxR = Math.max(1, ...born.map((l) => l.radius));
  const maxZ = Math.max(0.5, ...born.map((l) => l.z));

  // XY square viewport (360 x 360)
  const xySize = 360;
  const cx = xySize / 2;
  const cy = xySize / 2;
  const xyScale = 136 / maxR;

  // Lateral XZ / YZ viewport (340 x 260)
  const latW = 340;
  const latH = 260;
  const latPadX = 34;
  const latPadY = 26;
  const latScaleX = (latW - 2 * latPadX) / (2 * maxR * 1.08);
  const latScaleY = (latH - 2 * latPadY) / Math.max(0.5, maxZ * 1.08);
  const latX = (v: number) => latW / 2 + v * latScaleX;
  const latY = (z: number) => latH - latPadY - z * latScaleY;

  const lateralPaths = useMemo(
    () =>
      born.map((layer) => {
        const pts = sampleHelixCurve(layer, 14);
        const xz = pts.map((p, i) => `${i === 0 ? "M" : "L"}${latX(p.x).toFixed(1)},${latY(p.z).toFixed(1)}`).join(" ");
        const yz = pts.map((p, i) => `${i === 0 ? "M" : "L"}${latX(p.y).toFixed(1)},${latY(p.z).toFixed(1)}`).join(" ");
        return { layer, xz, yz };
      }),
    [born, maxR, maxZ]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,1.05fr)_minmax(280px,1fr)] gap-3">
      {/* Top-down XY Phase Field — exact reference layout */}
      <div className="bg-[#060B16] border border-[#263449] rounded-xl p-3 flex flex-col">
        <div className="flex items-center justify-between text-xs font-mono mb-1">
          <span className="text-slate-200 font-semibold">
            {tr("Campo de fases — projeção superior (XY)", "Phase field — top projection (XY)")}
          </span>
          <span className="text-slate-300 font-bold">
            {Number.isInteger(x) ? x : fmtNum(x, 2, en)}
          </span>
        </div>
        <svg
          viewBox={`0 0 ${xySize} ${xySize}`}
          className="w-full max-w-[400px] mx-auto aspect-square"
          role="img"
          aria-label={tr("Projeção superior XY", "Top XY projection")}
        >
          {/* Cardinal axes */}
          <line x1={cx - 148} y1={cy} x2={cx + 148} y2={cy} stroke="#334155" strokeWidth="1" />
          <line x1={cx} y1={cy - 148} x2={cx} y2={cy + 148} stroke="#334155" strokeWidth="1" />
          <text x={cx + 154} y={cy + 4} fill="#94A3B8" fontSize="11" fontFamily="monospace">0°</text>
          <text x={cx} y={cy - 154} fill="#94A3B8" fontSize="11" fontFamily="monospace" textAnchor="middle">90°</text>
          <text x={cx - 154} y={cy + 4} fill="#94A3B8" fontSize="11" fontFamily="monospace" textAnchor="end">180°</text>
          <text x={cx} y={cy + 165} fill="#94A3B8" fontSize="11" fontFamily="monospace" textAnchor="middle">270°</text>

          {/* Concentric layer rings */}
          {born.map((l) => {
            const rPx = l.radius * xyScale;
            const isDiv = l.status === "divisor";
            return (
              <circle
                key={`ring-${l.a}`}
                cx={cx}
                cy={cy}
                r={rPx}
                fill="none"
                stroke={isDiv ? "rgba(56, 189, 248, 0.36)" : "rgba(100, 116, 139, 0.32)"}
                strokeWidth="1"
              />
            );
          })}

          {/* Radial phase vectors: solid cyan for exact divisors, dashed amber for intermediate */}
          {born.map((l) => {
            const dim = highlightedLayer !== null && highlightedLayer !== l.a ? 0.25 : 1;
            const tx = cx + l.tip.x * xyScale;
            const ty = cy - l.tip.y * xyScale; // Math +Y up = 90°!
            const isDiv = l.status === "divisor";
            const vecColor = isDiv ? "#38BDF8" : "#F59E0B";
            const isBottomAxis = Math.abs(l.tip.x) < 0.08 && l.tip.y < 0;
            const isTopAxis = Math.abs(l.tip.x) < 0.08 && l.tip.y > 0;
            const lx = isBottomAxis || isTopAxis
              ? tx + 11
              : cx + l.tip.x * xyScale * 1.11 + (l.tip.x > 0 ? 7 : -7);
            const ly = isBottomAxis || isTopAxis
              ? ty + 4
              : cy - l.tip.y * xyScale * 1.11 + (l.tip.y > 0 ? -4 : 11);
            return (
              <g
                key={`vec-${l.a}`}
                opacity={dim}
                className="cursor-pointer"
                onClick={() => onSelectLayer(highlightedLayer === l.a ? null : l.a)}
              >
                <line
                  x1={cx}
                  y1={cy}
                  x2={tx}
                  y2={ty}
                  stroke={vecColor}
                  strokeWidth={highlightedLayer === l.a ? 3.2 : 2.3}
                  strokeDasharray={isDiv ? undefined : "5 4"}
                  strokeLinecap="round"
                />
                <circle cx={tx} cy={ty} r={highlightedLayer === l.a ? 6 : 4.8} fill={vecColor} />
                <text
                  x={lx}
                  y={ly}
                  fill="#E2E8F0"
                  fontSize="11"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  {l.a}
                </text>
              </g>
            );
          })}

          {/* Center origin dot */}
          <circle cx={cx} cy={cy} r="3.6" fill="#F8FAFC" />
        </svg>
        <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] font-mono text-slate-400 mt-1">
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-4 h-0.5 bg-[#38BDF8]" />
            {tr("Divisora (a | n)", "Divisor (a | n)")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-4 h-0.5 border-t-2 border-dashed border-[#F59E0B]" />
            {tr("Intermediária (a ∤ n)", "Intermediate (a ∤ n)")}
          </span>
        </div>
      </div>

      {/* Lateral Projections XZ and YZ */}
      <div className="grid grid-rows-2 gap-3">
        {[
          { key: "xz", title: tr("Projeção lateral XZ (cosseno vs altura z)", "Lateral projection XZ (cosine vs height z)"), axis: "X" },
          { key: "yz", title: tr("Projeção lateral YZ (seno vs altura z)", "Lateral projection YZ (sine vs height z)"), axis: "Y" },
        ].map((proj) => (
          <div key={proj.key} className="bg-[#060B16] border border-[#263449] rounded-xl p-2.5">
            <div className="text-[11px] font-mono text-slate-300 mb-1">{proj.title}</div>
            <svg viewBox={`0 0 ${latW} ${latH}`} className="w-full h-[185px]">
              <line x1={latW / 2} y1={latPadY - 6} x2={latW / 2} y2={latH - latPadY} stroke="#475569" strokeDasharray="4 4" strokeWidth="1" />
              <line x1={latPadX} y1={latH - latPadY} x2={latW - latPadX} y2={latH - latPadY} stroke="#334155" strokeWidth="1" />
              <text x={latW / 2 + 6} y={latPadY + 4} fill="#94A3B8" fontSize="10" fontFamily="monospace">Z</text>
              <text x={latW - latPadX + 4} y={latH - latPadY + 4} fill="#94A3B8" fontSize="10" fontFamily="monospace">{proj.axis}</text>
              {lateralPaths.map(({ layer, xz, yz }) => {
                const dim = highlightedLayer !== null && highlightedLayer !== layer.a ? 0.22 : 0.92;
                const tipCoord = proj.key === "xz" ? layer.tip.x : layer.tip.y;
                return (
                  <g key={`${proj.key}-${layer.a}`} opacity={dim}>
                    <path
                      d={proj.key === "xz" ? xz : yz}
                      fill="none"
                      stroke={layer.color}
                      strokeWidth={highlightedLayer === layer.a ? 2.4 : 1.7}
                    />
                    <line
                      x1={latW / 2}
                      y1={latY(layer.z)}
                      x2={latX(tipCoord)}
                      y2={latY(layer.z)}
                      stroke={layer.color}
                      strokeDasharray="3 3"
                      strokeWidth="1"
                      opacity="0.7"
                    />
                    <circle cx={latX(tipCoord)} cy={latY(layer.z)} r="3.6" fill={layer.color} />
                  </g>
                );
              })}
            </svg>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. Flat Cylindrical Unrolling (Mode 4)
 *    Shows s = R_a θ_a vs z = k_a/4 with exact length conservation S_3D = √(s²+z²).
 * ========================================================================== */
export const CylindricalUnrollingView: React.FC<{
  en: boolean;
  layers: HelicalLayerState[];
  highlightedLayer: number | null;
  onSelectLayer: (a: number | null) => void;
}> = ({ en, layers, highlightedLayer, onSelectLayer }) => {
  const tr = (pt: string, eng: string) => (en ? eng : pt);
  const born = layers.filter((l) => l.born);
  const active = born.find(l => l.a === highlightedLayer) ?? born[0];
  const [progress, setProgress] = React.useState(0);
  const [playing, setPlaying] = React.useState(false);
  React.useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const start = performance.now() - progress * 5000;
    const tick = (now: number) => {
      const value = Math.min(1, Math.max(0, (now - start) / 5000));
      setProgress(value);
      if (value < 1) frame = requestAnimationFrame(tick);
      else setPlaying(false);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  if (!active) return null;
  const { radius, unrolledS: length, z, color } = active;
  const seam = length * progress;
  // Rotate the orthographic view toward the s,z plane as the cylinder opens.
  const tilt = (1 - progress) * 0.48;
  const project = (s: number, height: number) => {
    const p = unrollPoint(s, seam, radius);
    return [p.x, height * Math.cos(tilt) + p.y * Math.sin(tilt)];
  };
  const count = Math.min(3200, Math.max(64, Math.ceil((length - seam) * 12 / radius)));
  const curve = [[0, 0], ...Array.from({length: count + 1}, (_, i) => {
    const t = progress + (1 - progress) * i / count;
    return project(length * t, z * t);
  })];
  const xs = curve.map(p => p[0]);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const top = Math.max(...curve.map(p => p[1]));
  const scale = Math.min(418 / Math.max(0.1, right - left), 252 / Math.max(0.1, top));
  const xy = ([x,y]: number[]) => [240 + (x - (left + right)/2)*scale, 155 + (top/2 - y)*scale];
  const path = curve.map(p => xy(p).join(",")).join(" ");
  const [cx, cy] = xy(curve[1]);
  const [ex, ey] = xy(curve[curve.length-1]);
  const maxS = Math.max(1, ...born.map(l => l.unrolledS));
  const maxZ = Math.max(.5, ...born.map(l => l.z));
  const grid = Array.from({length: 6}, (_,i) => i/5);
  return (
    <section className="rounded-xl border border-[#233044] bg-[#090e18] p-3 space-y-3 text-xs">
      <div className="flex flex-wrap gap-3 items-center">
        <label>{tr("Camada", "Layer")} <select className="bg-slate-950 rounded border border-slate-700 p-1"
          value={active.a} onChange={e => onSelectLayer(Number(e.target.value))}>
          {born.map(l => <option key={l.a} value={l.a}>a = {l.a}</option>)}
        </select></label>
        <button type="button" className="rounded-md px-3 py-1.5 border border-cyan-700 bg-cyan-950 text-cyan-100 cursor-pointer"
          onClick={() => { if (progress === 1) setProgress(0); setPlaying(!playing); }}>
          {playing ? tr("Pausar","Pause") : progress === 1 ? tr("Repetir","Replay") : tr("Desenrolar","Unroll")}
        </button>
        <input aria-label={tr("Desenrolamento","Unrolling")} type="range" min={0} max={1} step={0.001}
          className="accent-cyan-400 flex-1 min-w-24" value={progress}
          onChange={e => { setPlaying(false); setProgress(Number(e.target.value)); }} />
        <output className="w-10 font-mono">{Math.round(progress*100)}%</output>
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        <div>
          <h3>{tr("Hélice e reta tangente","Helix and tangent line")} · 1:1</h3>
          <svg viewBox="0 0 480 310" className="w-full bg-[#070b14] mt-2 border border-slate-800 rounded">
            <polyline points={path} fill="none" stroke={color} strokeWidth="1.5"/>
            <circle cx={ex} cy={ey} r="3" fill={color}/>
            <circle cx={cx} cy={cy} r="5" stroke="white" fill="none"/>
          </svg>
        </div>
        <div>
          <h3>{tr("Plano desenvolvido", "Unrolled plane")} · s = Rₐθₐ</h3>
          <svg viewBox="0 0 480 310" className="w-full bg-[#070b14] mt-2 border border-slate-800 rounded font-mono">
            {grid.map(t => <g key={t} fill="#94a3b8" fontSize="11">
              <path d={`M44 ${270-240*t}h400 M${44+400*t} 30v240`} stroke="#243040" strokeWidth=".7"/>
              <text x="38" textAnchor="end" y={274-240*t}>{fmtNum(maxZ*t,2,en)}</text>
              <text x={44+400*t} y="289" textAnchor="middle">{fmtNum(maxS*t,2,en)}</text>
            </g>)}
            <text x="40" y="18" fill="#94a3b8">z</text><text x="462" y="274" fill="#94a3b8">s</text>
            {born.map(l => <g key={l.a} stroke={l.color} opacity={l===active ? .9 : .42}
              className="cursor-pointer" onClick={() => onSelectLayer(l.a)}>
              <line x1="44" y1="270" x2={44+400*l.unrolledS/maxS} y2={270-240*l.z/maxZ} strokeDasharray={l===active ? "4 4" : undefined}/>
              <circle cx={44+400*l.unrolledS/maxS} cy={270-240*l.z/maxZ} r="3" fill={l.color}><title>a={l.a}</title></circle>
            </g>)}
            <line x1="44" y1="270" x2={44+400*seam/maxS} y2={270-240*z*progress/maxZ} stroke={color} strokeWidth="1.6"/>
            <circle cx={44+400*seam/maxS} cy={270-240*z*progress/maxZ} r="5" stroke="white" fill="none"/>
          </svg>
        </div>
      </div>
      <p className="font-mono" style={{color}}>a = {active.a} · s = {fmtNum(length,3,en)} · z = {fmtNum(z,3,en)} · S = √(s² + z²) = {fmtNum(active.unrolledLength,3,en)}</p>
    </section>
  );
};

/* ============================================================================
 * 3. No-Slip Rolling Circles & Classical Cycloidal Trails (Modes 6 & 7)
 *    Uses exact R_a^{roll} = 2a/π, φ_a(x) = πx/(2a), φ_a - θ_a = πa/2.
 * ========================================================================== */
export const HelicalRollingView: React.FC<{
  en: boolean;
  x: number;
  layers: HelicalLayerState[];
  highlightedLayer: number | null;
  onSelectLayer: (a: number | null) => void;
}> = ({ en, x, layers, highlightedLayer, onSelectLayer }) => {
  const tr = (pt: string, eng: string) => (en ? eng : pt);
  const born = layers.filter((l) => l.born);
  const maxRollR = Math.max(1, ...born.map((l) => l.rollingRadius));

  const W = 760;
  const H = 340;
  const spanX = Math.max(16, maxRollR * 8, Math.min(48, x + 6));
  const xMin = Math.max(-2, x - spanX * 0.65);
  const xMax = xMin + spanX;
  const yMax = Math.max(4, maxRollR * 2.35);
  const scale = Math.min((W - 48) / (xMax - xMin), (H - 54) / yMax);
  const ox = W / 2 - ((xMin + xMax) / 2) * scale;
  const oy = H - 34;
  const px = (wx: number) => ox + wx * scale;
  const py = (wy: number) => oy - wy * scale;

  const trails = useMemo(
    () =>
      born.map((l) => {
        const r = getRollingRadius(l.a);
        const start = Math.max(0, xMin);
        const end = Math.min(xMax, Math.max(x + 4, start + 1));
        const steps = 160;
        const pts: string[] = [];
        for (let i = 0; i <= steps; i++) {
          const u = start + ((end - start) * i) / steps;
          const phi = (Math.PI * u) / (2 * l.a);
          const cx = u - r * Math.sin(phi);
          const cy = r * (1 - Math.cos(phi));
          pts.push(`${i === 0 ? "M" : "L"}${px(cx).toFixed(1)},${py(cy).toFixed(1)}`);
        }
        return { layer: l, d: pts.join(" ") };
      }),
    [born, xMin, xMax, x, scale, ox, oy]
  );

  return (
    <div className="bg-[#060B16] border border-[#263449] rounded-xl p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <span className="text-slate-200 font-semibold">
          {tr("Círculos rolantes sem deslizamento e rastros cicloidais (1:1)", "No-slip rolling circles & cycloidal trails (1:1)")}
        </span>
        <span className="text-cyan-300">
          Rₐ = 2a/π · φₐ(x) = πx/(2a) · φₐ − θₐ = πa/2
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[330px]" role="img" aria-label={tr("Rolamento sem deslizamento", "No-slip rolling")}>
        {/* Ground line y = 0 */}
        <line x1={12} y1={oy} x2={W - 12} y2={oy} stroke="#475569" strokeWidth="1.2" />
        {/* Current x vertical guide */}
        <line x1={px(x)} y1={16} x2={px(x)} y2={oy + 6} stroke="#38BDF8" strokeDasharray="4 4" strokeWidth="1" opacity="0.55" />

        {/* Integer ruler */}
        {Array.from({ length: Math.min(60, Math.floor(xMax) - Math.ceil(xMin) + 1) }, (_, idx) => {
          const k = Math.ceil(xMin) + idx;
          if (k % Math.max(1, Math.round(spanX / 16)) !== 0) return null;
          return (
            <g key={`rt-${k}`}>
              <line x1={px(k)} y1={oy - 3} x2={px(k)} y2={oy + 3} stroke="#64748B" strokeWidth="1" />
              <text x={px(k)} y={oy + 15} fill="#94A3B8" fontSize="9.5" fontFamily="monospace" textAnchor="middle">
                {k}
              </text>
            </g>
          );
        })}

        {/* Cycloidal trails */}
        {trails.map(({ layer, d }) => {
          const dim = highlightedLayer !== null && highlightedLayer !== layer.a ? 0.2 : 0.78;
          return (
            <path key={`tr-${layer.a}`} d={d} fill="none" stroke={layer.color} strokeWidth="1.7" opacity={dim} />
          );
        })}

        {/* Rolling circles + spokes */}
        {born.map((l) => {
          const dim = highlightedLayer !== null && highlightedLayer !== l.a ? 0.25 : 0.96;
          const cx = px(l.cycloidTip.centerX);
          const cy = py(l.cycloidTip.centerY);
          const tx = px(l.cycloidTip.x);
          const ty = py(l.cycloidTip.y);
          return (
            <g
              key={`rc-${l.a}`}
              opacity={dim}
              className="cursor-pointer"
              onClick={() => onSelectLayer(highlightedLayer === l.a ? null : l.a)}
            >
              <circle cx={cx} cy={cy} r={l.rollingRadius * scale} fill="none" stroke={l.color} strokeWidth="1.4" />
              <line x1={cx} y1={cy} x2={tx} y2={ty} stroke={l.color} strokeWidth="2.1" />
              <circle cx={tx} cy={ty} r="4.2" fill={l.color} />
            </g>
          );
        })}
      </svg>
    </div>
  );
};

/* ============================================================================
 * 4. Continuous Misalignment Field D_a(x) = sin²(πx/a) (Mode 9)
 * ========================================================================== */
export const MisalignmentFieldView: React.FC<{
  en: boolean;
  x: number;
  layers: HelicalLayerState[];
  highlightedLayer: number | null;
  onJumpX: (nextX: number) => void;
}> = ({ en, x, layers, highlightedLayer, onJumpX }) => {
  const tr = (pt: string, eng: string) => (en ? eng : pt);
  const lo = Math.max(1, Math.floor(x) - 8);
  const hi = Math.max(lo + 12, Math.ceil(x) + 8);
  const activeA = layers.filter((l) => l.a >= 2 && l.a <= Math.max(5, Math.floor(Math.sqrt(hi)))).slice(0, 6);

  const W = 760;
  const H = 320;
  const padL = 46;
  const padR = 24;
  const padT = 24;
  const padB = 38;
  const sx = (v: number) => padL + ((v - lo) / (hi - lo)) * (W - padL - padR);

  const { curves, sumPath, maxSum } = useMemo(() => {
    const steps = 260;
    let mSum = 1;
    const sumPts: { v: number; s: number }[] = [];
    for (let i = 0; i <= steps; i++) {
      const v = lo + ((hi - lo) * i) / steps;
      const rMax = Math.floor(Math.sqrt(v));
      let s = 0;
      for (let a = 2; a <= rMax; a++) s += computeMisalignment(v, a);
      if (s > mSum) mSum = s;
      sumPts.push({ v, s });
    }
    const sy = (val: number) => H - padB - (val / (mSum * 1.12)) * (H - padT - padB);
    const cPaths = activeA.map((layer) => {
      const pts: string[] = [];
      for (let i = 0; i <= steps; i++) {
        const v = lo + ((hi - lo) * i) / steps;
        const d = computeMisalignment(v, layer.a);
        pts.push(`${i === 0 ? "M" : "L"}${sx(v).toFixed(1)},${sy(d).toFixed(1)}`);
      }
      return { a: layer.a, color: layer.color, d: pts.join(" ") };
    });
    const sPath = sumPts
      .map((p, i) => `${i === 0 ? "M" : "L"}${sx(p.v).toFixed(1)},${sy(p.s).toFixed(1)}`)
      .join(" ");
    return { curves: cPaths, sumPath: sPath, maxSum: mSum };
  }, [lo, hi, activeA]);

  const sy = (val: number) => H - padB - (val / (maxSum * 1.12)) * (H - padT - padB);

  return (
    <div className="bg-[#060B16] border border-[#263449] rounded-xl p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <span className="text-slate-200 font-semibold">
          {tr("Campo contínuo de desalinhamento: Dₐ(x) = sen²(πx/a) e soma interna", "Continuous misalignment field: Dₐ(x) = sin²(πx/a) & internal sum")}
        </span>
        <span className="text-slate-400">
          {tr("Primos (verde) têm Dₐ(n) > 0 para todo 2 ≤ a ≤ √n (verificado via BigInt)", "Primes (emerald) have Dₐ(n) > 0 for all 2 ≤ a ≤ √n (BigInt exact)")}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[310px]" role="img" aria-label={tr("Campo de desalinhamento", "Misalignment field")}>
        <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="#475569" strokeWidth="1.2" />
        <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="#475569" strokeWidth="1.2" />
        <line x1={sx(x)} y1={padT} x2={sx(x)} y2={H - padB} stroke="#38BDF8" strokeDasharray="4 4" strokeWidth="1.2" />

        {/* Individual layer waves */}
        {curves.map((c) => (
          <path
            key={`mis-${c.a}`}
            d={c.d}
            fill="none"
            stroke={c.color}
            strokeWidth={highlightedLayer === c.a ? 2.2 : 1.15}
            opacity={highlightedLayer === null || highlightedLayer === c.a ? 0.65 : 0.16}
          />
        ))}
        {/* Total internal misalignment sum */}
        <path d={sumPath} fill="none" stroke="#F8FAFC" strokeWidth="2.1" opacity="0.92" />

        {/* Clickable integer ticks colored by exact BigInt primality */}
        {Array.from({ length: hi - lo + 1 }, (_, i) => {
          const n = lo + i;
          const cls = classifyPositiveIntegerBigInt(n);
          const color = cls.kind === "prime" ? "#34D399" : cls.isPerfectSquare ? "#FBBF24" : "#94A3B8";
          return (
            <g key={`mn-${n}`} className="cursor-pointer" onClick={() => onJumpX(n)}>
              <line x1={sx(n)} y1={H - padB - 3} x2={sx(n)} y2={H - padB + 4} stroke={color} strokeWidth="1.3" />
              <text x={sx(n)} y={H - padB + 16} fill={color} fontSize="10" fontFamily="monospace" textAnchor="middle">
                {n}
              </text>
            </g>
          );
        })}
        <text x={padL - 8} y={sy(0) + 3} fill="#94A3B8" fontSize="10" fontFamily="monospace" textAnchor="end">0</text>
        <text x={padL - 8} y={sy(maxSum) + 3} fill="#94A3B8" fontSize="10" fontFamily="monospace" textAnchor="end">
          {fmtNum(maxSum, 1, en)}
        </text>
      </svg>
    </div>
  );
};

/* ============================================================================
 * 5. Simultaneous Comparison between n and n + 1 (Mode 10)
 * ========================================================================== */
export const CompareNextView: React.FC<{
  en: boolean;
  n: number;
  radiusConvention: HelicalRadiusConvention;
}> = ({ en, n, radiusConvention }) => {
  const tr = (pt: string, eng: string) => (en ? eng : pt);
  const baseN = Math.max(1, Math.floor(n));
  const stateA = useMemo(() => evaluateHelicalFieldState(baseN, radiusConvention), [baseN, radiusConvention]);
  const stateB = useMemo(() => evaluateHelicalFieldState(baseN + 1, radiusConvention), [baseN, radiusConvention]);

  const bornNew = stateB.summary.bornLayerCount > stateA.summary.bornLayerCount;
  const newLayerA = bornNew ? stateB.summary.bornLayerCount : null;

  const renderDial = (label: string, st: ReturnType<typeof evaluateHelicalFieldState>) => {
    const born = st.layers.filter((l) => l.born);
    const maxR = Math.max(1, ...born.map((l) => l.radius));
    const S = 260;
    const c = S / 2;
    const sc = 96 / maxR;
    return (
      <div className="bg-[#060B16] border border-[#263449] rounded-xl p-3 space-y-2">
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="text-slate-100 font-semibold">{label}</span>
          <span className="text-cyan-300">
            {st.summary.kind === "prime"
              ? tr("Primo", "Prime")
              : st.summary.kind === "one"
              ? tr("Unidade", "One")
              : tr(`Composto (${st.summary.divisorLayerCount} div.)`, `Composite (${st.summary.divisorLayerCount} div.)`)}
            {st.summary.isPerfectSquare ? ` · ${st.summary.sqrtFloor}²` : ""}
          </span>
        </div>
        <svg viewBox={`0 0 ${S} ${S}`} className="w-full max-w-[260px] mx-auto aspect-square">
          <line x1={c - 104} y1={c} x2={c + 104} y2={c} stroke="#334155" strokeWidth="1" />
          <line x1={c} y1={c - 104} x2={c} y2={c + 104} stroke="#334155" strokeWidth="1" />
          {born.map((l) => {
            const tx = c + l.tip.x * sc;
            const ty = c - l.tip.y * sc;
            const isDiv = l.status === "divisor";
            const col = isDiv ? "#38BDF8" : "#F59E0B";
            return (
              <g key={l.a}>
                <circle cx={c} cy={c} r={l.radius * sc} fill="none" stroke="rgba(100,116,139,0.28)" strokeWidth="1" />
                <line x1={c} y1={c} x2={tx} y2={ty} stroke={col} strokeWidth="2" strokeDasharray={isDiv ? undefined : "4 3"} />
                <circle cx={tx} cy={ty} r="4" fill={col} />
              </g>
            );
          })}
          <circle cx={c} cy={c} r="3" fill="#F8FAFC" />
        </svg>
        <div className="text-[11px] font-mono text-slate-400 flex justify-between">
          <span>z₁ = {fmtNum(st.summary.maxHeight, 2, en)}</span>
          <span>D_int = {fmtNum(st.summary.totalInternalMisalignment, 3, en)}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {bornNew && (
        <div className="px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-400/50 text-xs font-mono text-amber-200">
          {tr(
            `Nascimento de nova camada em n + 1 = ${baseN + 1} = ${newLayerA}²: camada a = ${newLayerA} nasce com k = 0, θ = 0° e z = 0.`,
            `New layer birth at n + 1 = ${baseN + 1} = ${newLayerA}²: layer a = ${newLayerA} is born with k = 0, θ = 0°, z = 0.`
          )}
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {renderDial(`n = ${baseN}`, stateA)}
        {renderDial(`n + 1 = ${baseN + 1}`, stateB)}
      </div>
      <div className="bg-[#151E30] border border-[#263449] rounded-xl p-3 overflow-x-auto">
        <div className="text-xs font-mono text-slate-300 mb-2">
          {tr("Incremento por camada (n → n + 1): Δkₐ = 1/a · Δθₐ = 90°/a · Δzₐ = 1/(4a)", "Per-layer step (n → n + 1): Δkₐ = 1/a · Δθₐ = 90°/a · Δzₐ = 1/(4a)")}
        </div>
        <table className="w-full text-[11px] font-mono text-left">
          <thead className="text-slate-400 border-b border-slate-700/80">
            <tr>
              <th className="py-1 pr-3">a</th>
              <th className="py-1 pr-3">θₐ({baseN}) → θₐ({baseN + 1})</th>
              <th className="py-1 pr-3">Δθₐ</th>
              <th className="py-1 pr-3">zₐ({baseN}) → zₐ({baseN + 1})</th>
              <th className="py-1">{tr("Estado", "Status")}</th>
            </tr>
          </thead>
          <tbody>
            {stateB.layers.map((lb) => {
              const la = stateA.layers.find((l) => l.a === lb.a);
              const color = getHelicalLayerColor(lb.a);
              return (
                <tr key={lb.a} className="border-t border-slate-800/70">
                  <td className="py-1 pr-3 font-semibold" style={{ color }}>● a={lb.a}</td>
                  <td className="py-1 pr-3 text-slate-200">
                    {la?.born ? `${fmtNum(la.thetaDeg, 1, en)}°` : tr("não nasc.", "unborn")} → {fmtNum(lb.thetaDeg, 1, en)}°
                  </td>
                  <td className="py-1 pr-3 text-cyan-300">+{fmtNum(90 / lb.a, 2, en)}°</td>
                  <td className="py-1 pr-3 text-slate-300">
                    {la?.born ? fmtNum(la.z, 2, en) : "—"} → {fmtNum(lb.z, 2, en)}
                  </td>
                  <td className="py-1 text-slate-300">
                    {la?.born ? la.status : "unborn"} → <strong className={lb.status === "divisor" ? "text-cyan-300" : "text-amber-300"}>{lb.status}</strong>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
