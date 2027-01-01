import { LevelPlanes } from "./LevelPlanes";
import { PrimeSimplex } from "./PrimeSimplex";
import type { AxisCount } from "../../math/primeSimplex";
import React, { useEffect, useMemo, useRef, useState } from "react";
import type { Complex } from "../../types/math";
import {
  buildDivisibilityBox,
  getDefaultMatrixPrimes,
  computeMultiplicativeOperationsBigInt,
  factorizeCanonicalBigInt,
  formatFactorizationEntries,
  reconstructFromExponentsBigInt,
  verifyDivisorHyperbolicBridge,
} from "../../math/unifiedArithmeticGeometry";
import { MathView } from "../../components/MathView";
import type { TrianglePoint2D } from "./DivisorGeometry2D";

interface MultiplicativeSpaceViewProps {
  primary?: boolean;
  n: number;
  selectedPairIndex: number;
  onSelectPairIndex: (idx: number) => void;
  onTrianglePointChange: (pt: TrianglePoint2D) => void;
  onSelectNatural: (k: number) => void;
  observatoryPoint: Complex;
  en?: boolean;
}

const MATRIX_PRIMES = getDefaultMatrixPrimes();
const AXIS_COLORS = ["#38bdf8", "#f59e0b", "#a78bfa", "#34d399"] as const;

type MultSubTab = "space" | "simplex" | "planes" | "operations" | "bridge";

function linkedSimplex(hash?: string): AxisCount | null {
  if (typeof window === "undefined") return null;
  const [section, query] = (hash ?? window.location.hash).split("?");
  if (section !== "#semiprimos") return null;
  return new URLSearchParams(query).get("dim") === "4" ? 4 : 3;
}

export const MultiplicativeSpaceView: React.FC<MultiplicativeSpaceViewProps> = ({
  primary = true,
  n,
  selectedPairIndex,
  onSelectPairIndex,
  onTrianglePointChange,
  onSelectNatural,
  observatoryPoint,
  en = false,
}) => {
  const [subTab, setSubTab] = useState<MultSubTab>(() => primary && linkedSimplex() ? "simplex" : "space");
  const [axisCount, setAxisCount] = useState<AxisCount>(() => linkedSimplex() ?? 3);
  useEffect(() => {
    if (!primary) return;
    const open = (event: HashChangeEvent) => {
      // Updating n can rewrite the live URL before this listener reads dim.
      const count = linkedSimplex(event.newURL ? new URL(event.newURL).hash : undefined);
      if (count) {
        setSubTab("simplex");
        setAxisCount(count);
      }
    };
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [primary]);
  useEffect(() => {
    if (!primary || subTab !== "simplex") return;
    const hash = `#semiprimos?n=${n}&dim=${axisCount}`;
    if (window.location.hash !== hash) window.history.replaceState(window.history.state, "", hash);
  }, [primary, subTab, axisCount, n]);
  const [dimMode, setDimMode] = useState<"3d" | "2d">("3d");
  const [axisPrimes, setAxisPrimes] = useState<[number, number, number]>([2, 3, 5]);
  const [fourthPrime, setFourthPrime] = useState<number | null>(7);
  const [fourthSlice, setFourthSlice] = useState<number | "all">("all");
  const [fourthAnim, setFourthAnim] = useState(false);
  const [selectedDivisor, setSelectedDivisor] = useState<number>(n);

  // Smooth 3D orbit angles (radians)
  const [yaw, setYaw] = useState(0.68);
  const [pitch, setPitch] = useState(0.46);
  const dragRef = useRef<{
    id: number; start: DOMPoint; yaw: number; pitch: number;
    x: number; y: number; rotate: boolean; moved: boolean;
  } | null>(null);

  // Animated transition indicator when stepping n-1 <-> n <-> n+1
  const [animProgress, setAnimProgress] = useState(1);
  const prevCoordsRef = useRef<[number, number, number]>([0, 0, 0]);

  // Operations tab state (Section 5)
  const [opA, setOpA] = useState<number>(n);
  const [opB, setOpB] = useState<number>(18);
  const [opK, setOpK] = useState<number>(2);

  // Scientific Bridge tab state (Section 6)
  const [bridgeZ, setBridgeZ] = useState<Complex>(() => ({
    re: Number(observatoryPoint.re.toFixed(3)),
    im: Number(observatoryPoint.im.toFixed(3)),
  }));

  useEffect(() => {
    setSelectedDivisor(n);
    setOpA(n);
  }, [n]);

  const activeAxes = useMemo(
    () => (dimMode === "3d" ? axisPrimes : [axisPrimes[0], axisPrimes[1]]),
    [dimMode, axisPrimes]
  );

  const fullN = useMemo(() => factorizeCanonicalBigInt(BigInt(n)), [n]);
  // Keep the default matrix columns, including zeros. Name extra primes explicitly.
  const offAxes = fullN.factors.filter(f => !activeAxes.includes(f.prime));
  const columns = useMemo(() => [
    ...MATRIX_PRIMES,
    ...fullN.factors.map(f => f.prime).filter(p => !MATRIX_PRIMES.includes(p)),
  ], [fullN]);
  const primeOptions = [...new Set([...columns, ...axisPrimes, ...(fourthPrime ? [fourthPrime] : [])])]
    .sort((a, b) => a - b);
  const box = useMemo(
    () => buildDivisibilityBox(n, activeAxes, fourthPrime),
    [n, activeAxes, fourthPrime]
  );

  // Smooth animation of coordinate vector reorganization when n changes
  const curCoords: [number, number, number] = [
    fullN.valuationMap.get(axisPrimes[0]) ?? 0,
    fullN.valuationMap.get(axisPrimes[1]) ?? 0,
    fullN.valuationMap.get(axisPrimes[2]) ?? 0,
  ];
  useEffect(() => {
    let rafId = 0;
    const t0 = performance.now();
    const dur = 360;
    setAnimProgress(0);
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setAnimProgress(eased);
      if (p < 1) rafId = requestAnimationFrame(tick);
      else prevCoordsRef.current = curCoords;
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, axisPrimes[0], axisPrimes[1], axisPrimes[2]]);

  // Experimental 4th-axis discrete parameter stepping (explicitly NOT physical time!)
  useEffect(() => {
    if (!fourthAnim || !fourthPrime || box.fourthAxisMaxExp < 1) return;
    const id = window.setInterval(() => {
      setFourthSlice((prev) => {
        if (prev === "all") return 0;
        return prev >= box.fourthAxisMaxExp ? 0 : prev + 1;
      });
    }, 850);
    return () => window.clearInterval(id);
  }, [fourthAnim, fourthPrime, box.fourthAxisMaxExp]);

  // Filter points by 4th-axis slice if active
  const visiblePoints = useMemo(() => {
    if (fourthSlice === "all" || fourthPrime === null) return box.points;
    return box.points.filter((pt) => {
      const fd = factorizeCanonicalBigInt(BigInt(pt.d));
      return (fd.valuationMap.get(fourthPrime) ?? 0) === fourthSlice;
    });
  }, [box.points, fourthSlice, fourthPrime]);

  const visibleDSet = useMemo(() => new Set(visiblePoints.map((p) => p.d)), [visiblePoints]);
  const visibleEdges = useMemo(
    () => box.edges.filter((e) => visibleDSet.has(e.fromD) && visibleDSet.has(e.toD)),
    [box.edges, visibleDSet]
  );

  const selectedDivPoint =
    box.points.find((pt) => pt.d === selectedDivisor) ?? box.points[box.points.length - 1];

  const opsResult = useMemo(
    () => computeMultiplicativeOperationsBigInt(BigInt(Math.max(1, opA)), BigInt(Math.max(1, opB)), opK),
    [opA, opB, opK]
  );

  const bridgeResult = useMemo(() => verifyDivisorHyperbolicBridge(n, bridgeZ), [n, bridgeZ]);

  const t = (pt: string, eng: string) => (en ? eng : pt);

  // Bidirectional exponent editing -> reconstruct n in exact BigInt!
  const handleExponentEdit = (prime: number, nextExp: number) => {
    const safeExp = Math.max(0, Math.min(12, Math.floor(nextExp)));
    const nextMap = new Map(fullN.valuationMap);
    if (safeExp === 0) nextMap.delete(prime);
    else nextMap.set(prime, safeExp);
    const entries = Array.from(nextMap.entries()).map(([p, e]) => ({ prime: p, exponent: e }));
    const rebuilt = reconstructFromExponentsBigInt(entries);
    if (rebuilt >= 1n && rebuilt <= 1_000_000n) {
      onSelectNatural(Number(rebuilt));
    }
  };

  // 3D / 2D Projection helper
  const svgW = 580;
  const svgH = 380;
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const resetZoom = () => setView({ zoom: 1, x: 0, y: 0 });

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const wheel = (event: WheelEvent) => {
      if (dragRef.current || event.ctrlKey || event.metaKey || !event.deltaY) return;
      const matrix = svg.getScreenCTM();
      if (!matrix) return;
      event.preventDefault();
      // SVG user units account for letterboxing and responsive sizing.
      const anchor = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? svg.clientHeight : 1;
      const factor = Math.exp(-Math.max(-300, Math.min(300, event.deltaY * unit)) * 0.002);
      setView(prev => {
        const zoom = Math.min(8, Math.max(0.5, prev.zoom * factor));
        if (zoom === prev.zoom) return prev;
        const ratio = zoom / prev.zoom;
        return {
          zoom,
          x: anchor.x + (prev.x - anchor.x) * ratio,
          y: anchor.y + (prev.y - anchor.y) * ratio,
        };
      });
    };
    svg.addEventListener("wheel", wheel, { passive: false });
    return () => svg.removeEventListener("wheel", wheel);
  }, [subTab]);

  const maxExt = Math.max(
    2,
    box.maxCoords[0] ?? 0,
    box.maxCoords[1] ?? 0,
    dimMode === "3d" ? box.maxCoords[2] ?? 0 : 0
  );

  const projectPoint = (x: number, y: number, z: number): { sx: number; sy: number; depth: number } => {
    if (dimMode === "2d") {
      const padL = 62;
      const padB = 46;
      const padT = 30;
      const padR = 36;
      const span = Math.max(maxExt, 2);
      const stepPx = Math.min((svgW - padL - padR) / span, (svgH - padT - padB) / span);
      return {
        sx: padL + x * stepPx,
        sy: svgH - padB - y * stepPx,
        depth: 0,
      };
    }
    // Centered 3D orthographic projection with user-controlled yaw & pitch
    const cx3 = x - (box.maxCoords[0] ?? 0) * 0.5;
    const cy3 = y - (box.maxCoords[1] ?? 0) * 0.5;
    const cz3 = z - (box.maxCoords[2] ?? 0) * 0.5;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const rx = cx3 * cosY - cz3 * sinY;
    const rz1 = cx3 * sinY + cz3 * cosY;
    const ry = cy3 * cosP - rz1 * sinP;
    const rz = cy3 * sinP + rz1 * cosP;

    const scale3 = Math.min(svgW, svgH) / (Math.max(maxExt, 2) * 2.15);
    return {
      sx: svgW * 0.5 + rx * scale3,
      sy: svgH * 0.54 - ry * scale3,
      depth: rz,
    };
  };

  const pointMap = useMemo(() => {
    const m = new Map<number, { sx: number; sy: number; depth: number }>();
    for (const pt of visiblePoints) {
      m.set(pt.d, projectPoint(pt.coords[0] ?? 0, pt.coords[1] ?? 0, pt.coords[2] ?? 0));
    }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visiblePoints, dimMode, yaw, pitch, maxExt]);

  return (
    <div
      data-testid="multiplicative-space-view"
      className="bg-[#0e121b] border border-slate-800/90 rounded-xl flex flex-col overflow-hidden"
    >
      {/* Header & Sub-tabs */}
      <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-slate-100">
            {t("Geometria Multiplicativa Φ(n)", "Multiplicative Geometry Φ(n)")}
          </span>
          <span className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300 border border-violet-500/35">
            {n} = {fullN.label}
          </span>
          <span className="text-[10.5px] font-mono text-slate-400">
            <span title={t("Fatores primos com repetição", "Prime factors with multiplicity")}>Ω={fullN.bigOmega}</span>
            {" · "}
            <span title={t("Fatores primos distintos", "Distinct prime factors")}>ω={fullN.smallOmega}</span>
            {" · "}
            <span title={t("Divisores positivos", "Positive divisors")}>τ={fullN.tau.toString()}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
          <div className="flex flex-wrap items-center p-0.5 rounded bg-slate-950 border border-slate-800">
            {(
              [
                ["space", t("Espaço Φ(n)", "Φ(n) Space")],
                ["simplex", t("Primos e semiprimos", "Primes and semiprimes")],
                ["planes", t("Planos de nível", "Level planes")],
                ["operations", t("Operações (A, B)", "Operations (A, B)")],
                ["bridge", t("Ponte t_d & σ_z(n)", "Bridge t_d & σ_z(n)")],
              ] as [MultSubTab, string][]
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                aria-pressed={subTab === id}
                onClick={() => {
                  if (primary && id !== "simplex" && linkedSimplex()) {
                    window.history.replaceState(window.history.state, "", `#plano?n=${n}`);
                  }
                  setSubTab(id);
                }}
                className={`px-2 py-0.5 rounded cursor-pointer transition ${
                  subTab === id
                    ? "bg-violet-500/25 text-violet-200 font-semibold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Explicit Omitted-Factors Scientific Warning (NEVER present partial projection as complete!) */}
      {offAxes.length > 0 && subTab === "space" && (
        <div
          role="status"
          className="px-3.5 py-1.5 bg-amber-950/55 border-b border-amber-500/40 text-[11px] font-mono text-amber-200 flex flex-wrap items-center justify-between gap-2"
        >
          <span>
            ⚠ {t("Projeção parcial: fatores omitidos fora dos eixos selecionados:", "Partial projection: prime factors omitted from selected axes:")}{" "}
            <strong className="text-amber-100">{formatFactorizationEntries(offAxes)}</strong>
          </span>
          <button
            type="button"
            onClick={() => {
              const first3 = fullN.factors.slice(0, 3).map((f) => f.prime);
              const next: [number, number, number] = [
                first3[0] ?? 2,
                first3[1] ?? (first3[0] === 2 ? 3 : 2),
                first3[2] ?? (first3.includes(5) ? 7 : 5),
              ];
              setAxisPrimes(next);
              setFourthPrime(fullN.factors[3]?.prime ?? null);
            }}
            className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-100 hover:bg-amber-500/30 cursor-pointer"
          >
            {t("Ajustar eixos a n", "Fit axes to n")}
          </button>
        </div>
      )}

      {subTab === "simplex" && (
        <PrimeSimplex n={n} factors={fullN.factors} count={axisCount} onCount={setAxisCount}
          en={en} onSelectNatural={onSelectNatural} />
      )}

      {subTab === "planes" && (
        <LevelPlanes key={n} n={n} axes={axisPrimes} options={primeOptions} en={en}
          selected={selectedPairIndex}
          setAxes={next => {
            setAxisPrimes(next);
            if (fourthPrime && next.includes(fourthPrime)) {
              setFourthPrime(null);
              setFourthSlice("all");
            }
          }}
          select={(idx, a, b) => {
            setSelectedDivisor(a);
            onSelectPairIndex(idx);
            onTrianglePointChange({ x: a, y: b });
          }}
        />
      )}

      {/* SUB-TAB 1: 2D/3D Multiplicative Space + Bidirectional Exponent Editor */}
      {subTab === "space" && (
        <div className="p-3 bg-[#060919] space-y-3">
          {/* Quick Presets, n-1 / n / n+1 Stepping, Dimension Toggle & Prime Axis Pickers */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => onSelectNatural(Math.max(1, n - 1))}
                className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:border-cyan-400 cursor-pointer"
              >
                n−1 ({Math.max(1, n - 1)})
              </button>
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 font-bold">
                n = {n}
              </span>
              <button
                type="button"
                onClick={() => onSelectNatural(n + 1)}
                className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:border-cyan-400 cursor-pointer"
              >
                n+1 ({n + 1})
              </button>
              <span className="text-slate-600 mx-0.5">|</span>
              {[1, 2, 12, 50, 60, 210, 360].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => onSelectNatural(k)}
                  className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                    n === k
                      ? "bg-violet-500/25 border-violet-400/60 text-violet-100 font-bold"
                      : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center p-0.5 rounded bg-slate-950 border border-slate-800">
                <button
                  type="button"
                  onClick={() => { setDimMode("2d"); resetZoom(); }}
                  className={`px-2 py-0.5 rounded cursor-pointer ${
                    dimMode === "2d" ? "bg-cyan-500/25 text-cyan-200 font-semibold" : "text-slate-400"
                  }`}
                >
                  2D
                </button>
                <button
                  type="button"
                  onClick={() => { setDimMode("3d"); resetZoom(); }}
                  className={`px-2 py-0.5 rounded cursor-pointer ${
                    dimMode === "3d" ? "bg-cyan-500/25 text-cyan-200 font-semibold" : "text-slate-400"
                  }`}
                >
                  3D
                </button>
              </div>
              {activeAxes.map((pVal, idx) => (
                <label
                  key={`ax-${idx}`}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800"
                  style={{ color: AXIS_COLORS[idx] }}
                >
                  <span>e{idx + 1}:</span>
                  <select
                    aria-label={`Primo do eixo ${idx + 1}`}
                    value={pVal}
                    onChange={(e) => {
                      const nextP = Number(e.target.value);
                      if (nextP === fourthPrime) {
                        setFourthPrime(null);
                        setFourthSlice("all");
                      }
                      setAxisPrimes((prev) => {
                        const copy: [number, number, number] = [...prev];
                        const other = copy.indexOf(nextP);
                        if (other >= 0) copy[other] = copy[idx];
                        copy[idx] = nextP;
                        return copy;
                      });
                    }}
                    className="bg-slate-950 text-slate-100 outline-none cursor-pointer"
                  >
                    {primeOptions.map((pp) => (
                      <option key={pp} value={pp} disabled={pp !== pVal && activeAxes.includes(pp)}>
                        p={pp}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>

          {/* Interactive 2D/3D Divisibility Box SVG */}
          <div className="relative bg-[#070b18] border border-slate-800/80 rounded-lg overflow-hidden select-none">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-[350px] block"
              style={{ cursor: "grab", touchAction: "none" }}
              onContextMenu={(e) => {
                if (dimMode === "3d") e.preventDefault();
              }}
              onPointerDown={(e) => {
                const rightDrag = dimMode === "3d" && e.button === 2;
                if (!e.isPrimary || (e.button !== 0 && !rightDrag)) return;
                if (rightDrag) e.preventDefault();
                dragRef.current = {
                  id: e.pointerId, start: new DOMPoint(e.clientX, e.clientY),
                  x: view.x, y: view.y, yaw, pitch,
                  rotate: rightDrag || (dimMode === "3d" && e.shiftKey), moved: false,
                };
              }}
              onPointerMove={(e) => {
                const drag = dragRef.current;
                if (!drag || drag.id !== e.pointerId) return;
                const dx = e.clientX - drag.start.x;
                const dy = e.clientY - drag.start.y;
                if (!drag.moved) {
                  if (Math.hypot(dx, dy) < 4) return;
                  // Capture only after movement, so a click still selects a divisor.
                  drag.moved = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                }
                if (drag.rotate) {
                  setYaw(drag.yaw + dx * 0.009);
                  setPitch(Math.max(-1.2, Math.min(1.2, drag.pitch + dy * 0.008)));
                } else {
                  const matrix = e.currentTarget.getScreenCTM();
                  if (!matrix) return;
                  const delta = new DOMPoint(dx, dy, 0, 0).matrixTransform(matrix.inverse());
                  setView(prev => ({ ...prev, x: drag.x + delta.x, y: drag.y + delta.y }));
                }
              }}
              onPointerLeave={(e) => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) dragRef.current = null;
              }}
              onPointerUp={() => { dragRef.current = null; }}
              onPointerCancel={() => { dragRef.current = null; }}
              onLostPointerCapture={() => { dragRef.current = null; }}
            >
              <rect width={svgW} height={svgH} fill="#070b18" />

              <g transform={`translate(${view.x} ${view.y}) scale(${view.zoom})`}>
              {/* Coordinate Axes from Origin (0,0,0) */}
              {(() => {
                const o = projectPoint(0, 0, 0);
                const axisLen = Math.max(maxExt + 0.6, 2.4);
                const ends = [
                  projectPoint(axisLen, 0, 0),
                  projectPoint(0, axisLen, 0),
                  ...(dimMode === "3d" ? [projectPoint(0, 0, axisLen)] : []),
                ];
                return (
                  <g pointerEvents="none">
                    {ends.map((end, i) => (
                      <g key={`axis-line-${i}`}>
                        <line
                          x1={o.sx}
                          y1={o.sy}
                          x2={end.sx}
                          y2={end.sy}
                          stroke={AXIS_COLORS[i]}
                          strokeWidth={1.5}
                          strokeDasharray="4 4"
                          opacity={0.55}
                        />
                        <text
                          x={Math.max(14, Math.min(svgW - 34, end.sx + 6))}
                          y={Math.max(16, Math.min(svgH - 10, end.sy + 3))}
                          fill={AXIS_COLORS[i]}
                          fontSize="11"
                          fontWeight="700"
                          fontFamily="'JetBrains Mono', monospace"
                        >
                          v_{activeAxes[i]}
                        </text>
                      </g>
                    ))}
                  </g>
                );
              })()}

              {/* Divisibility Box Bounding Frame */}
              {(() => {
                const mx = box.maxCoords[0] ?? 0;
                const my = box.maxCoords[1] ?? 0;
                const mz = dimMode === "3d" ? box.maxCoords[2] ?? 0 : 0;
                const corners = [
                  [0, 0, 0],
                  [mx, 0, 0],
                  [mx, my, 0],
                  [0, my, 0],
                  [0, 0, mz],
                  [mx, 0, mz],
                  [mx, my, mz],
                  [0, my, mz],
                ].map(([x, y, z]) => projectPoint(x, y, z));
                const segs: [number, number][] =
                  dimMode === "2d"
                    ? [
                        [0, 1],
                        [1, 2],
                        [2, 3],
                        [3, 0],
                      ]
                    : [
                        [0, 1],
                        [1, 2],
                        [2, 3],
                        [3, 0],
                        [4, 5],
                        [5, 6],
                        [6, 7],
                        [7, 4],
                        [0, 4],
                        [1, 5],
                        [2, 6],
                        [3, 7],
                      ];
                return (
                  <g pointerEvents="none">
                    {segs.map(([i, j], k) => (
                      <line
                        key={`box-${k}`}
                        x1={corners[i].sx}
                        y1={corners[i].sy}
                        x2={corners[j].sx}
                        y2={corners[j].sy}
                        stroke="rgba(148, 163, 184, 0.22)"
                        strokeWidth={1}
                        strokeDasharray="3 3"
                      />
                    ))}
                  </g>
                );
              })()}

              {/* Hasse Multiplication Edges (d -> d * p) */}
              {visibleEdges.map((edge, idx) => {
                const p0 = pointMap.get(edge.fromD);
                const p1 = pointMap.get(edge.toD);
                if (!p0 || !p1) return null;
                const isIncident =
                  edge.fromD === selectedDivisor || edge.toD === selectedDivisor;
                return (
                  <line
                    key={`ed-${idx}`}
                    x1={p0.sx}
                    y1={p0.sy}
                    x2={p1.sx}
                    y2={p1.sy}
                    stroke={AXIS_COLORS[edge.axisIndex]}
                    strokeWidth={isIncident ? 2.4 : 1.3}
                    opacity={isIncident ? 0.95 : 0.48}
                  />
                );
              })}

              {/* Animated Vector Arrow from Origin to Φ(n) */}
              {(() => {
                const o = projectPoint(0, 0, 0);
                const prev = prevCoordsRef.current;
                const ix = prev[0] + (curCoords[0] - prev[0]) * animProgress;
                const iy = prev[1] + (curCoords[1] - prev[1]) * animProgress;
                const iz = dimMode === "3d" ? prev[2] + (curCoords[2] - prev[2]) * animProgress : 0;
                const tip = projectPoint(ix, iy, iz);
                return (
                  <line
                    x1={o.sx}
                    y1={o.sy}
                    x2={tip.sx}
                    y2={tip.sy}
                    stroke="#2dd4bf"
                    strokeWidth={2.2}
                    strokeDasharray="5 3"
                    opacity={0.75}
                    pointerEvents="none"
                  />
                );
              })()}

              {/* Divisor Lattice Points sorted back-to-front by 3D depth */}
              {[...visiblePoints]
                .sort((a, b) => (pointMap.get(a.d)?.depth ?? 0) - (pointMap.get(b.d)?.depth ?? 0))
                .map((pt) => {
                  const pos = pointMap.get(pt.d);
                  if (!pos) return null;
                  const isSel = pt.d === selectedDivisor;
                  const isActivePairMember = pt.canonicalPairIndex === selectedPairIndex;
                  const fill = isSel
                    ? "#ffffff"
                    : pt.d === n
                    ? "#2dd4bf"
                    : isActivePairMember
                    ? "#fbbf24"
                    : "#38bdf8";
                  return (
                    <g
                      key={`pt-${pt.d}`}
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedDivisor(pt.d);
                        onSelectPairIndex(pt.canonicalPairIndex);
                        onTrianglePointChange({
                          x: Math.min(pt.d, pt.dBar),
                          y: Math.max(pt.d, pt.dBar),
                        });
                      }}
                    >
                      <circle
                        cx={pos.sx}
                        cy={pos.sy}
                        r={isSel ? 6.5 : isActivePairMember ? 5.2 : 4.2}
                        fill={fill}
                        stroke={isSel ? "#2dd4bf" : "#070b18"}
                        strokeWidth={isSel ? 2 : 1.2}
                      />
                      {(visiblePoints.length <= 24 || isSel || pt.d === 1 || pt.d === n || isActivePairMember) && (
                        <text
                          x={pos.sx + 8}
                          y={pos.sy - 6}
                          fill={isSel ? "#ffffff" : isActivePairMember ? "#fde047" : "#cbd5e1"}
                          fontSize="9.5"
                          fontWeight={isSel || pt.d === n ? "700" : "500"}
                          fontFamily="'JetBrains Mono', monospace"
                          pointerEvents="none"
                          style={{ paintOrder: "stroke fill", stroke: "#070b18", strokeWidth: "3px" }}
                        >
                          {pt.d}
                          {pt.projectionMultiplicity > 1 ? ` (×${pt.projectionMultiplicity})` : ""}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            </svg>

            <div className="absolute top-2 left-2.5 right-2.5 flex flex-col items-start gap-1 text-[10px] font-mono text-slate-300 pointer-events-none">
              <div className="max-w-full flex flex-wrap gap-x-1 items-end px-2 py-1 rounded bg-slate-950/90 border border-slate-800">
                <span className="grid text-cyan-300 pr-1"><span>p</span><span>Φ({n})</span></span>
                {columns.map(p => (
                  <span key={p} className="grid min-w-4 text-center">
                    <span className="text-slate-400">{p}</span>
                    <span className={fullN.valuationMap.has(p) ? "bg-cyan-500/20 text-cyan-200" : "text-slate-400"}>
                      {fullN.valuationMap.get(p) ?? 0}
                    </span>
                  </span>
                ))}
              </div>
              <span className="rounded bg-slate-950/85 px-2">
                {t("Eixos", "Axes")} ({activeAxes.join(", ")}) → ({activeAxes.map(p => fullN.valuationMap.get(p) ?? 0).join(", ")})
                {offAxes.length > 0 && t(" [parcial]", " [partial]")} · {visiblePoints.length}/{box.points.length} {t("divisores", "divisors")}
              </span>
            </div>

            <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2 pointer-events-none">
              <button type="button" className="pointer-events-auto rounded border border-slate-700 bg-slate-950/90 px-2 py-1 text-xs text-cyan-200"
                onClick={resetZoom} title={t("Restaurar zoom", "Reset zoom")}>
                ↺ {Math.round(view.zoom * 100)}%
              </button>
              <button type="button" className="pointer-events-auto rounded border border-slate-700 bg-slate-950/90 px-2 py-1 text-xs text-cyan-200"
                title={t("Centralizar na origem dos eixos", "Center on the axes' origin")}
                onClick={() => {
                  const origin = projectPoint(0, 0, 0);
                  setView(prev => ({
                    zoom: prev.zoom,
                    x: svgW / 2 - origin.sx * prev.zoom,
                    y: svgH / 2 - origin.sy * prev.zoom,
                  }));
                }}>
                ⊕ {t("Origem", "Origin")}
              </button>
              <span className="rounded bg-slate-950/85 px-2 py-1 text-[10px] text-slate-300">
                {t("Esquerdo: mover · Roda: zoom", "Left: pan · Wheel: zoom")}
                {dimMode === "3d" && t(" · Direito ou Shift + esquerdo: girar", " · Right or Shift + left: rotate")}
              </span>
            </div>
          </div>

          {/* Bidirectional Exponent Editor + Experimental 4th Axis Discrete Slice Control */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs font-mono">
            <div className="bg-slate-950/75 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div className="text-[10.5px] uppercase tracking-wider text-cyan-300 font-semibold">
                {t("Editar expoentes v_p(n) → reconstruir n (BigInt)", "Edit exponents v_p(n) → rebuild n (BigInt)")}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[...new Set([...activeAxes, ...(fourthPrime ? [fourthPrime] : [])])].map((p) => {
                  const val = fullN.valuationMap.get(p) ?? 0;
                  return (
                    <label
                      key={`ed-${p}`}
                      className="bg-[#0b1120] border border-slate-800 rounded px-2 py-1.5 flex items-center justify-between gap-1"
                    >
                      <span className="text-slate-400">v_{p}:</span>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        value={val}
                        onChange={(e) => handleExponentEdit(p, parseInt(e.target.value, 10) || 0)}
                        className="w-11 bg-slate-950 border border-slate-700 rounded px-1 py-0.5 text-right text-cyan-200 outline-none"
                      />
                    </label>
                  );
                })}
              </div>
              {selectedDivPoint && (
                <div className="text-[11px] text-slate-300 pt-1 border-t border-slate-800/70">
                  {t("Divisor selecionado", "Selected divisor")}:{" "}
                  <strong className="text-white">d = {selectedDivPoint.d}</strong> = {selectedDivPoint.factorizationLabel} ·{" "}
                  <span className="text-amber-300">t_d = {selectedDivPoint.tFromLog.toFixed(4)}</span> ·{" "}
                  <span className="text-teal-300">d̄ = {selectedDivPoint.dBar}</span>
                </div>
              )}
            </div>

            {/* Experimental 4th Axis Discrete Slice (NOT physical time!) */}
            <div className="bg-slate-950/75 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] uppercase tracking-wider text-emerald-300 font-semibold">
                  {t("Corte discreto no 4º eixo (parâmetro experimental)", "Discrete 4th-axis slice (experimental parameter)")}
                </span>
                <select
                  aria-label="Quarto primo"
                  value={fourthPrime ?? ""}
                  onChange={(e) => {
                    const v = e.target.value ? Number(e.target.value) : null;
                    setFourthPrime(v);
                    setFourthSlice("all");
                    setFourthAnim(false);
                  }}
                  className="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-[11px] text-emerald-200 outline-none"
                >
                  <option value="">{t("Nenhum", "None")}</option>
                  {primeOptions.filter((p) => !activeAxes.includes(p)).map((p) => (
                    <option key={p} value={p}>
                      p₄ = {p}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFourthAnim(false);
                    setFourthSlice("all");
                  }}
                  className={`px-2 py-0.5 rounded border cursor-pointer ${
                    fourthSlice === "all"
                      ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/60"
                      : "bg-slate-900 text-slate-400 border-slate-800"
                  }`}
                >
                  {t("Todos", "All")}
                </button>
                {fourthPrime &&
                  Array.from({ length: box.fourthAxisMaxExp + 1 }, (_, k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setFourthAnim(false);
                        setFourthSlice(k);
                      }}
                      className={`px-2 py-0.5 rounded border cursor-pointer ${
                        fourthSlice === k
                          ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/60 font-bold"
                          : "bg-slate-900 text-slate-400 border-slate-800"
                      }`}
                    >
                      v_{fourthPrime}={k}
                    </button>
                  ))}
                {fourthPrime && box.fourthAxisMaxExp >= 1 && (
                  <button
                    type="button"
                    onClick={() => setFourthAnim((v) => !v)}
                    className={`px-2 py-0.5 rounded border cursor-pointer ${
                      fourthAnim
                        ? "bg-amber-500/20 text-amber-200 border-amber-400/60"
                        : "bg-slate-900 text-slate-300 border-slate-700"
                    }`}
                  >
                    {fourthAnim ? "⏸" : "▶"} {t("Percorrer", "Step")}
                  </button>
                )}
              </div>
              <p className="text-[10px] text-slate-500 leading-snug">
                {t(
                  "O controle percorre apenas a coordenada discreta v_p₄ ∈ ℕ (não representa tempo físico).",
                  "Control steps only over the discrete prime-exponent coordinate v_p₄ ∈ ℕ (not physical time)."
                )}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: Geometric Operations on Φ(A), Φ(B) (Section 5) */}
      {subTab === "operations" && (
        <div data-testid="multiplicative-ops-panel" className="p-3.5 bg-[#060919] space-y-3 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="bg-slate-950 border border-slate-800 rounded px-2.5 py-1 flex items-center gap-2">
              <span className="text-cyan-300">A =</span>
              <input
                type="number"
                min={1}
                max={1000000}
                value={opA}
                onChange={(e) => setOpA(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-20 bg-transparent text-white outline-none"
              />
            </label>
            <label className="bg-slate-950 border border-slate-800 rounded px-2.5 py-1 flex items-center gap-2">
              <span className="text-amber-300">B =</span>
              <input
                type="number"
                min={1}
                max={1000000}
                value={opB}
                onChange={(e) => setOpB(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-20 bg-transparent text-white outline-none"
              />
            </label>
            <label className="bg-slate-950 border border-slate-800 rounded px-2.5 py-1 flex items-center gap-2">
              <span className="text-violet-300">k =</span>
              <input
                type="number"
                min={0}
                max={8}
                value={opK}
                onChange={(e) => setOpK(Math.max(0, Math.min(8, parseInt(e.target.value, 10) || 0)))}
                className="w-12 bg-transparent text-white outline-none"
              />
            </label>
            <span className="text-[11px] text-slate-400">
              {opsResult.bDividesA
                ? `✓ B | A (Φ(B) ≤ Φ(A))`
                : opsResult.aDividesB
                ? `✓ A | B (Φ(A) ≤ Φ(B))`
                : `Incomparáveis na ordem parcial da divisibilidade`}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <OpCard
              title="Multiplicação · Φ(A) + Φ(B)"
              value={opsResult.product.n.toString()}
              factors={opsResult.product.label}
              meta={`Ω=${opsResult.product.bigOmega}, ω=${opsResult.product.smallOmega}, τ=${opsResult.product.tau}`}
              accent="text-cyan-300"
            />
            <OpCard
              title="Divisão exata · Φ(A) − Φ(B)"
              value={opsResult.exactQuotientAB ? opsResult.exactQuotientAB.n.toString() : "B ∤ A"}
              factors={opsResult.exactQuotientAB ? opsResult.exactQuotientAB.label : "Subtração requer B | A"}
              meta={opsResult.bDividesA ? "Ordem parcial satisfeita" : "Existe p com v_p(B) > v_p(A)"}
              accent={opsResult.bDividesA ? "text-emerald-300" : "text-rose-300"}
            />
            <OpCard
              title={`Potenciação · ${opsResult.powerK}·Φ(A)`}
              value={opsResult.powerAK.n.toString()}
              factors={opsResult.powerAK.label}
              meta={`A^${opsResult.powerK} · Escalar k = ${opsResult.powerK}`}
              accent="text-violet-300"
            />
            <OpCard
              title="MDC · min(Φ(A), Φ(B))"
              value={opsResult.gcd.n.toString()}
              factors={opsResult.gcd.label}
              meta={opsResult.gcd.n === 1n ? "Coprimos (vetores disjuntos)" : `τ=${opsResult.gcd.tau}`}
              accent="text-teal-300"
            />
            <OpCard
              title="MMC · max(Φ(A), Φ(B))"
              value={opsResult.lcm.n.toString()}
              factors={opsResult.lcm.label}
              meta={`MDC·MMC = ${(opsResult.gcd.n * opsResult.lcm.n).toString()} = A·B`}
              accent="text-amber-300"
            />
            <OpCard
              title="Indicadores de A"
              value={`Ω=${opsResult.a.bigOmega} · ω=${opsResult.a.smallOmega} · τ=${opsResult.a.tau}`}
              factors={opsResult.a.label}
              meta={`${opsResult.a.isPrime ? "Primo" : opsResult.a.isUnit ? "Unidade" : "Composto"} · ${
                opsResult.a.isPerfectSquare ? "Quadrado perfeito" : "Não quadrado"
              }`}
              accent="text-sky-300"
            />
          </div>

          {/* Per-prime vector coordinate table */}
          <div className="overflow-x-auto border border-slate-800 rounded-lg">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-2.5 py-1.5">Primo p</th>
                  <th className="px-2.5 py-1.5 text-cyan-300">v_p(A)</th>
                  <th className="px-2.5 py-1.5 text-amber-300">v_p(B)</th>
                  <th className="px-2.5 py-1.5">A+B (·)</th>
                  <th className="px-2.5 py-1.5">A−B (/)</th>
                  <th className="px-2.5 py-1.5">k·A (^)</th>
                  <th className="px-2.5 py-1.5 text-teal-300">min (MDC)</th>
                  <th className="px-2.5 py-1.5 text-amber-200">max (MMC)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {opsResult.perPrime.map((row) => (
                  <tr key={row.prime} className="bg-[#0b101d]">
                    <td className="px-2.5 py-1 font-bold text-slate-200">p = {row.prime}</td>
                    <td className="px-2.5 py-1 text-cyan-300">{row.vA}</td>
                    <td className="px-2.5 py-1 text-amber-300">{row.vB}</td>
                    <td className="px-2.5 py-1">{row.vProd}</td>
                    <td className="px-2.5 py-1">{row.vQuot ?? "—"}</td>
                    <td className="px-2.5 py-1">{row.vPow}</td>
                    <td className="px-2.5 py-1 text-teal-300">{row.vGcd}</td>
                    <td className="px-2.5 py-1 text-amber-200">{row.vLcm}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: Scientific Bridge Identity (Section 6) */}
      {subTab === "bridge" && (
        <div data-testid="scientific-bridge-panel" className="p-3.5 bg-[#060919] space-y-3 text-xs">
          <div className="bg-slate-950/75 border border-slate-800 rounded-lg p-3 space-y-2">
            <MathView
              math={`t_d = \\frac{\\ln n}{2} - \\ln d = \\sum_{p}\\left(\\frac{\\alpha_p}{2} - \\beta_p\\right)\\ln p, \\qquad \\sum_{d \\mid n} e^{z \\cdot t_d} = n^{-z/2}\\,\\sigma_z(n)`}
              className="text-cyan-200 text-xs"
            />
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <label className="bg-[#0b1120] border border-slate-800 rounded px-2 py-1 flex items-center gap-1.5">
                <span className="text-slate-400">Re(z)=</span>
                <input
                  type="number"
                  step={0.1}
                  value={bridgeZ.re}
                  onChange={(e) => setBridgeZ((prev) => ({ ...prev, re: parseFloat(e.target.value) || 0 }))}
                  className="w-16 bg-transparent text-cyan-300 outline-none"
                />
              </label>
              <label className="bg-[#0b1120] border border-slate-800 rounded px-2 py-1 flex items-center gap-1.5">
                <span className="text-slate-400">Im(z)=</span>
                <input
                  type="number"
                  step={0.5}
                  value={bridgeZ.im}
                  onChange={(e) => setBridgeZ((prev) => ({ ...prev, im: parseFloat(e.target.value) || 0 }))}
                  className="w-20 bg-transparent text-teal-300 outline-none"
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  setBridgeZ({
                    re: Number(observatoryPoint.re.toFixed(4)),
                    im: Number(observatoryPoint.im.toFixed(4)),
                  })
                }
                className="px-2 py-1 rounded bg-cyan-500/15 border border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
              >
                Usar s do Observatory ({observatoryPoint.re.toFixed(2)} + {observatoryPoint.im.toFixed(2)}i)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono">
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-400 uppercase">LHS: Σ exp(z · t_d)</div>
              <div className="text-cyan-300 font-semibold mt-0.5">
                {bridgeResult.lhsSumExp.re.toFixed(6)} {bridgeResult.lhsSumExp.im >= 0 ? "+" : "−"}{" "}
                {Math.abs(bridgeResult.lhsSumExp.im).toFixed(6)}i
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-400 uppercase">RHS: n^(−z/2) · σ_z(n)</div>
              <div className="text-teal-300 font-semibold mt-0.5">
                {bridgeResult.rhsScaledSigmaZ.re.toFixed(6)} {bridgeResult.rhsScaledSigmaZ.im >= 0 ? "+" : "−"}{" "}
                {Math.abs(bridgeResult.rhsScaledSigmaZ.im).toFixed(6)}i
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-400 uppercase">Resíduo numérico (Float64)</div>
              <div className="text-emerald-300 font-bold mt-0.5">
                |LHS − RHS| = {bridgeResult.residualAbs.toExponential(2)}
              </div>
              <div className="text-[10px] text-slate-500">
                max |Δt_d| = {bridgeResult.maxTResidual.toExponential(1)}
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            Identidade algébrica clássica (não é conjectura nem demonstração da Hipótese de Riemann): como{" "}
            <span className="font-mono text-slate-200">t_d = ½ ln n − ln d</span>, a bijeção{" "}
            <span className="font-mono text-slate-200">d ↦ n/d</span> transforma cada termo em{" "}
            <span className="font-mono text-slate-200">n^(−z/2)(n/d)^z</span>, conectando diretamente a caixa de divisibilidade{" "}
            <span className="font-mono text-slate-200">Φ(n)</span> à função soma de divisores{" "}
            <span className="font-mono text-slate-200">σ_z(n)</span> e às oscilações de fase dos observatórios de ζ.
          </p>
        </div>
      )}
    </div>
  );
};

const OpCard: React.FC<{
  title: string;
  value: string;
  factors: string;
  meta: string;
  accent: string;
}> = ({ title, value, factors, meta, accent }) => (
  <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5 space-y-1">
    <div className="text-[10px] text-slate-400 uppercase">{title}</div>
    <div className={`text-sm font-bold truncate ${accent}`} title={value}>
      {value}
    </div>
    <div className="text-[11px] text-slate-200 truncate" title={factors}>
      {factors}
    </div>
    <div className="text-[10px] text-slate-500 truncate">{meta}</div>
  </div>
);

