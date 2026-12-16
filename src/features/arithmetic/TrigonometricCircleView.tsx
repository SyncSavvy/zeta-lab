import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getCanonicalDivisorPairs,
  type CanonicalDivisorPair,
} from "../../math/arithmeticGeometry";
import {
  formatFractionBigInt,
  reconstructHyperbolaFromAngle,
} from "../../math/arithmeticTransformations";
import { formatSqrt } from "../../math/divisor";
import { MathView } from "../../components/MathView";
import type { TrianglePoint2D } from "./DivisorGeometry2D";

interface TrigonometricCircleViewProps {
  n: number;
  selectedPairIndex: number;
  onSelectPairIndex: (idx: number) => void;
  trianglePoint: TrianglePoint2D;
  onTrianglePointChange: (pt: TrianglePoint2D) => void;
}

export const TrigonometricCircleView: React.FC<TrigonometricCircleViewProps> = ({
  n,
  selectedPairIndex,
  onSelectPairIndex,
  trianglePoint,
  onTrianglePointChange,
}) => {
  const pairs = useMemo(() => getCanonicalDivisorPairs(n), [n]);
  const activePair: CanonicalDivisorPair | undefined =
    pairs[selectedPairIndex] ?? pairs[0];

  // Radial normalization animation parameter: 0 = scaled original Euclidean radii, 1 = unit circle S¹
  const [normLambda, setNormLambda] = useState(1);
  const [isAnimating, setIsAnimating] = useState(false);
  const [showSymmetries4Q, setShowSymmetries4Q] = useState(false);
  const [showOriginalRings, setShowOriginalRings] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDraggingArc, setIsDraggingArc] = useState(false);
  const [hoveredPair, setHoveredPair] = useState<CanonicalDivisorPair | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef(false);

  // Smooth requestAnimationFrame animation for radial normalization (0 -> 1)
  useEffect(() => {
    if (!isAnimating) return;
    let rafId = 0;
    const startTime = performance.now();
    const duration = 2200;
    const tick = (now: number) => {
      const raw = Math.min(1, (now - startTime) / duration);
      // Smooth cubic ease-in-out
      const eased = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
      setNormLambda(eased);
      if (raw < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setIsAnimating(false);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isAnimating]);

  // Active angle θ in (0, π/2) synced with shared trianglePoint (Q1 projection)
  const activeTheta = useMemo(() => {
    const ax = Math.abs(trianglePoint.x);
    const ay = Math.abs(trianglePoint.y);
    if (ax < 1e-6 && ay < 1e-6) return activePair?.thetaRad ?? Math.PI / 4;
    return Math.max(0.02, Math.min(Math.PI / 2 - 0.02, Math.atan2(ay, ax)));
  }, [trianglePoint.x, trianglePoint.y, activePair?.thetaRad]);

  const recon = useMemo(
    () => reconstructHyperbolaFromAngle(n, activeTheta, 2e-2),
    [n, activeTheta]
  );

  // Layout geometry: unit circle centered cleanly so both Q1 (primary) & 4Q symmetries fit
  const width = 560;
  const height = 490;
  const cx = showSymmetries4Q ? width * 0.5 : width * 0.28;
  const cy = showSymmetries4Q ? height * 0.5 : height * 0.74;
  const unitPx = showSymmetries4Q ? 148 : 240;

  const toScreenX = useCallback((x: number) => cx + x * unitPx, [cx, unitPx]);
  const toScreenY = useCallback((y: number) => cy - y * unitPx, [cy, unitPx]);

  // Max original radius so scaled Euclidean radii fit comfortably around the unit circle during animation
  const maxOrigR = useMemo(() => Math.max(...pairs.map((p) => p.r), 1), [pairs]);
  const minOrigR = useMemo(() => Math.min(...pairs.map((p) => p.r), 1), [pairs]);

  const getScaledOriginalRadius = useCallback(
    (r: number) => {
      // Map [minOrigR, maxOrigR] into [1.08, 1.48] so original concentric circles remain visibly ordered outside S¹
      if (maxOrigR <= minOrigR + 1e-9) return 1.28;
      return 1.08 + 0.4 * ((r - minOrigR) / (maxOrigR - minOrigR));
    },
    [maxOrigR, minOrigR]
  );

  // Collect all integer divisor angles in Q1 (both (d, d̄) and (d̄, d)) for gentle magnetic snap
  const integerAngles = useMemo(() => {
    const out: { theta: number; x: number; y: number; pairIdx: number }[] = [];
    for (const p of pairs) {
      out.push({ theta: p.thetaRad, x: p.d, y: p.dBar, pairIdx: p.index });
      if (p.d !== p.dBar) {
        out.push({
          theta: Math.PI / 2 - p.thetaRad,
          x: p.dBar,
          y: p.d,
          pairIdx: p.index,
        });
      }
    }
    return out;
  }, [pairs]);

  const updateAngleFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const svgScale = Math.min(rect.width / width, rect.height / height);
      const offX = (rect.width - width * svgScale) / 2;
      const offY = (rect.height - height * svgScale) / 2;
      const vx = (clientX - rect.left - offX) / svgScale;
      const vy = (clientY - rect.top - offY) / svgScale;

      const dx = vx - cx;
      const dy = cy - vy;
      let theta = Math.atan2(Math.max(1e-4, dy), Math.max(1e-4, dx));
      theta = Math.max(0.03, Math.min(Math.PI / 2 - 0.03, theta));

      // Gentle magnetic snap within 1.8° of any integer divisor angle
      const snapRad = (1.8 * Math.PI) / 180;
      for (const ia of integerAngles) {
        if (Math.abs(theta - ia.theta) < snapRad) {
          onSelectPairIndex(ia.pairIdx);
          onTrianglePointChange({ x: ia.x, y: ia.y });
          return;
        }
      }

      const rData = reconstructHyperbolaFromAngle(n, theta);
      onTrianglePointChange({
        x: Number(rData.x.toFixed(4)),
        y: Number(rData.y.toFixed(4)),
      });
    },
    [cx, cy, integerAngles, n, onSelectPairIndex, onTrianglePointChange]
  );

  const exportSVG = () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([xml], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `trigonometric-circle-n${n}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Angle arc SVG path for active θ
  const arcR = 46;
  const arcEndX = cx + arcR * Math.cos(activeTheta);
  const arcEndY = cy - arcR * Math.sin(activeTheta);
  const arcPath = `M ${(cx + arcR).toFixed(1)} ${cy.toFixed(1)} A ${arcR} ${arcR} 0 0 0 ${arcEndX.toFixed(1)} ${arcEndY.toFixed(1)}`;

  // Active unit circle handle position
  const ux = recon.cosTheta;
  const uy = recon.sinTheta;
  const hx = toScreenX(ux);
  const hy = toScreenY(uy);

  const renderBody = (expanded: boolean) => (
    <div
      className={`bg-[#0e121b] border border-slate-800/90 rounded-xl flex flex-col overflow-hidden ${
        expanded ? "w-full h-full" : ""
      }`}
    >
      {/* Header Controls */}
      <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/60">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-slate-200">
            Círculo Trigonométrico Unitário (S¹)
          </span>
          <span className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/35">
            u = e^(iθ)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
          <button
            type="button"
            onClick={() => {
              setNormLambda(0);
              setIsAnimating(true);
            }}
            className="px-2 py-0.5 rounded bg-teal-500/20 border border-teal-400/50 text-teal-200 hover:bg-teal-500/30 cursor-pointer transition"
            title="Animar projeção radial das circunferências originais sobre S¹"
          >
            {isAnimating ? "Animando..." : "▶ Normalizar"}
          </button>
          <TrigToggle active={showOriginalRings} onClick={() => setShowOriginalRings((v) => !v)}>
            Raios R
          </TrigToggle>
          <TrigToggle active={showSymmetries4Q} onClick={() => setShowSymmetries4Q((v) => !v)}>
            4Q
          </TrigToggle>
          <TrigToggle active={showLabels} onClick={() => setShowLabels((v) => !v)}>
            Txt
          </TrigToggle>
          <button
            type="button"
            onClick={exportSVG}
            className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-cyan-300 cursor-pointer"
          >
            SVG
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            {expanded ? "✕" : "⤢"}
          </button>
        </div>
      </div>

      {/* Radial Normalization Scrubber Bar */}
      <div className="px-3.5 py-1.5 bg-slate-950/60 border-b border-slate-800/60 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <span className="text-slate-400 whitespace-nowrap">Normalização λ:</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={normLambda}
            onChange={(e) => {
              setIsAnimating(false);
              setNormLambda(parseFloat(e.target.value));
            }}
            className="flex-1 accent-cyan-400 cursor-pointer"
          />
          <span className="text-cyan-300 w-10 text-right">{Math.round(normLambda * 100)}%</span>
        </div>
        <div className="text-slate-400">
          {normLambda < 0.05
            ? "Circunferências originais (r = √R)"
            : normLambda > 0.95
            ? "Projetado sobre S¹ (|u| = 1, θ preservado)"
            : "Colapso radial preservando θ"}
        </div>
      </div>

      {/* Interactive SVG Canvas */}
      <div
        className={`relative bg-[#060919] select-none overflow-hidden ${
          expanded ? "flex-1" : "aspect-[560/460] w-full"
        }`}
        style={{ touchAction: "none" }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full block"
          onPointerMove={(e) => {
            if (!dragRef.current) return;
            updateAngleFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            dragRef.current = false;
            setIsDraggingArc(false);
          }}
          onPointerCancel={() => {
            dragRef.current = false;
            setIsDraggingArc(false);
          }}
        >
          <rect width={width} height={height} fill="#060919" />

          {/* Subtle radial polar guides (15°, 30°, 60°, 75°) */}
          {[15, 30, 60, 75].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <g key={`deg-${deg}`} pointerEvents="none">
                <line
                  x1={cx}
                  y1={cy}
                  x2={toScreenX(1.22 * Math.cos(rad))}
                  y2={toScreenY(1.22 * Math.sin(rad))}
                  stroke="rgba(148,163,184,0.1)"
                  strokeDasharray="3,4"
                  strokeWidth={0.9}
                />
                {!showSymmetries4Q && (
                  <text
                    x={toScreenX(1.12 * Math.cos(rad))}
                    y={toScreenY(1.12 * Math.sin(rad))}
                    fill="#475569"
                    fontSize="9"
                    fontFamily="'JetBrains Mono', monospace"
                    textAnchor="middle"
                  >
                    {deg}°
                  </text>
                )}
              </g>
            );
          })}

          {/* Axes */}
          <line x1={0} y1={cy} x2={width} y2={cy} stroke="rgba(148,163,184,0.42)" strokeWidth={1.2} />
          <line x1={cx} y1={0} x2={cx} y2={height} stroke="rgba(148,163,184,0.42)" strokeWidth={1.2} />

          {/* Axis ticks at ±1 and 0.5 */}
          {(showSymmetries4Q ? [-1, -0.5, 0.5, 1] : [0.25, 0.5, 0.75, 1]).map((v) => (
            <g
              key={`tick-${v}`}
              fontSize="9.5"
              fontFamily="'JetBrains Mono', monospace"
              fill="#94a3b8"
              pointerEvents="none"
            >
              <line x1={toScreenX(v)} y1={cy - 3} x2={toScreenX(v)} y2={cy + 3} stroke="#64748b" />
              <text x={toScreenX(v)} y={cy + 14} textAnchor="middle">
                {v}
              </text>
              <line x1={cx - 3} y1={toScreenY(v)} x2={cx + 3} y2={toScreenY(v)} stroke="#64748b" />
              <text x={cx - 7} y={toScreenY(v) + 3} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          <text
            x={width - 14}
            y={cy - 8}
            fill="#cbd5e1"
            fontSize="10.5"
            fontFamily="'JetBrains Mono', monospace"
            textAnchor="end"
          >
            cos θ
          </text>
          <text
            x={cx + 8}
            y={16}
            fill="#cbd5e1"
            fontSize="10.5"
            fontFamily="'JetBrains Mono', monospace"
          >
            sin θ
          </text>

          {/* Highlighted 45° Bisector (a = b, E = 1, perfect square axis) */}
          <line
            x1={toScreenX(showSymmetries4Q ? -1.25 : 0)}
            y1={toScreenY(showSymmetries4Q ? -1.25 : 0)}
            x2={toScreenX(1.38)}
            y2={toScreenY(1.38)}
            stroke="#a3e635"
            strokeWidth={1.4}
            strokeDasharray="5,4"
            opacity={0.75}
            pointerEvents="none"
          />
          <text
            x={toScreenX(1.06 * Math.SQRT1_2) + 6}
            y={toScreenY(1.06 * Math.SQRT1_2) - 6}
            fill="#bef264"
            fontSize="10"
            fontWeight="600"
            fontFamily="'JetBrains Mono', monospace"
            pointerEvents="none"
            style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
          >
            45° (a=b · E=1)
          </text>

          {/* Ghosted original scaled concentric circles (showing compact mapping into S¹) */}
          {showOriginalRings &&
            pairs.map((p) => {
              const origR = getScaledOriginalRadius(p.r);
              const curR = origR + (1 - origR) * normLambda;
              const isSel = activePair?.index === p.index;
              return (
                <g key={`orig-ring-${p.R}`} pointerEvents="none">
                  {/* Original outer reference ring */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={origR * unitPx}
                    fill="none"
                    stroke={p.isPythagorean ? "#fbbf24" : p.color}
                    strokeWidth={isSel ? 1.15 : 0.75}
                    strokeDasharray="3,5"
                    opacity={isSel ? 0.42 : 0.18}
                  />
                  {/* Live collapsing ring during animation */}
                  {normLambda < 0.99 && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={curR * unitPx}
                      fill="none"
                      stroke={p.isPythagorean ? "#fde047" : p.color}
                      strokeWidth={isSel ? 1.8 : 1.1}
                      opacity={0.65}
                    />
                  )}
                </g>
              );
            })}

          {/* Primary Unit Circle S¹ */}
          <circle
            cx={cx}
            cy={cy}
            r={unitPx}
            fill="none"
            stroke="#38bdf8"
            strokeWidth={2}
            opacity={0.9}
          />

          {/* Interactive Q1 Arc Highlight (draggable guide) */}
          <path
            d={`M ${toScreenX(1)} ${toScreenY(0)} A ${unitPx} ${unitPx} 0 0 0 ${toScreenX(0)} ${toScreenY(1)}`}
            fill="none"
            stroke="transparent"
            strokeWidth={22}
            className="cursor-pointer"
            onPointerDown={(e) => {
              e.stopPropagation();
              dragRef.current = true;
              setIsDraggingArc(true);
              try {
                svgRef.current?.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              updateAngleFromPointer(e.clientX, e.clientY);
            }}
          />

          {/* Right Triangle & Coordinate Projections for Active Angle θ */}
          <g pointerEvents="none">
            <polygon
              points={`${cx},${cy} ${hx},${cy} ${hx},${hy}`}
              fill={
                recon.isIntegerDivisorPair
                  ? "rgba(56, 189, 248, 0.22)"
                  : "rgba(251, 191, 36, 0.16)"
              }
              stroke={recon.isIntegerDivisorPair ? "#38bdf8" : "#fbbf24"}
              strokeWidth={1.8}
            />
            {/* Horizontal projection to sin θ on Y-axis */}
            <line
              x1={cx}
              y1={hy}
              x2={hx}
              y2={hy}
              stroke="#fbbf24"
              strokeWidth={1.1}
              strokeDasharray="3,3"
              opacity={0.75}
            />
            {/* Right-angle marker */}
            {Math.abs(hx - cx) > 14 && Math.abs(cy - hy) > 14 && (
              <polyline
                points={`${hx - 9},${cy} ${hx - 9},${cy - 9} ${hx},${cy - 9}`}
                fill="none"
                stroke="#7dd3fc"
                strokeWidth={1.2}
              />
            )}
            {/* Angle θ arc */}
            <path d={arcPath} fill="none" stroke="#fbbf24" strokeWidth={1.8} />
            <text
              x={cx + (arcR + 18) * Math.cos(activeTheta * 0.5)}
              y={cy - (arcR + 18) * Math.sin(activeTheta * 0.5) + 3}
              fill="#fde047"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="'JetBrains Mono', monospace"
              textAnchor="middle"
              style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
            >
              {recon.thetaDeg.toFixed(1)}°
            </text>
            {/* Projection value labels */}
            <text
              x={(cx + hx) / 2}
              y={cy + 26}
              fill="#7dd3fc"
              fontSize="10"
              fontFamily="'JetBrains Mono', monospace"
              textAnchor="middle"
              style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
            >
              cos θ = {ux.toFixed(3)}
            </text>
            <text
              x={hx + 8}
              y={(cy + hy) / 2 + 3}
              fill="#fbbf24"
              fontSize="10"
              fontFamily="'JetBrains Mono', monospace"
              style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
            >
              sin θ = {uy.toFixed(3)}
            </text>
          </g>

          {/* Divisor Pair Projections + Radial Rays + Symmetries */}
          {pairs.map((p) => {
            const isSel = activePair?.index === p.index;
            const col = p.isPythagorean ? "#fde047" : p.color;
            const origR = getScaledOriginalRadius(p.r);
            const curR = origR + (1 - origR) * normLambda;

            // Symmetries to render: always canonical (d, d̄) & mirror (d̄, d); optionally 4 quadrants
            const symList: { cxU: number; cyU: number; label: string; isCanonical: boolean }[] = [
              { cxU: p.unitVector.re, cyU: p.unitVector.im, label: `(${p.d},${p.dBar})`, isCanonical: true },
            ];
            if (p.d !== p.dBar) {
              symList.push({
                cxU: p.unitVector.im,
                cyU: p.unitVector.re,
                label: `(${p.dBar},${p.d})`,
                isCanonical: false,
              });
            }
            if (showSymmetries4Q) {
              const base = [...symList];
              for (const b of base) {
                symList.push({ cxU: -b.cxU, cyU: b.cyU, label: "", isCanonical: false });
                symList.push({ cxU: -b.cxU, cyU: -b.cyU, label: "", isCanonical: false });
                symList.push({ cxU: b.cxU, cyU: -b.cyU, label: "", isCanonical: false });
              }
            }

            return (
              <g key={`trig-pair-${p.d}-${p.dBar}`}>
                {symList.map((s, sIdx) => {
                  const px = toScreenX(s.cxU * curR);
                  const py = toScreenY(s.cyU * curR);
                  const origPx = toScreenX(s.cxU * origR);
                  const origPy = toScreenY(s.cyU * origR);
                  const unitX = toScreenX(s.cxU);
                  const unitY = toScreenY(s.cyU);

                  return (
                    <g key={`sym-${p.index}-${sIdx}`}>
                      {/* Radial line connecting original circle -> S¹ preserving θ */}
                      {showOriginalRings && sIdx < 2 && (
                        <line
                          x1={unitX}
                          y1={unitY}
                          x2={origPx}
                          y2={origPy}
                          stroke={col}
                          strokeWidth={isSel ? 1.4 : 0.85}
                          strokeDasharray="2,3"
                          opacity={isSel ? 0.85 : 0.4}
                          pointerEvents="none"
                        />
                      )}
                      {/* Ray from origin */}
                      {s.isCanonical && (
                        <line
                          x1={cx}
                          y1={cy}
                          x2={px}
                          y2={py}
                          stroke={col}
                          strokeWidth={isSel ? 1.5 : 0.8}
                          opacity={isSel ? 0.8 : 0.32}
                          pointerEvents="none"
                        />
                      )}
                      <circle
                        cx={px}
                        cy={py}
                        r={s.isCanonical ? (isSel ? 6 : 5) : 3.8}
                        fill={col}
                        stroke={isSel && s.isCanonical ? "#ffffff" : "#060919"}
                        strokeWidth={isSel && s.isCanonical ? 1.6 : 1}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPairIndex(p.index);
                          if (s.isCanonical) {
                            onTrianglePointChange({ x: p.d, y: p.dBar });
                          } else if (sIdx === 1) {
                            onTrianglePointChange({ x: p.dBar, y: p.d });
                          }
                        }}
                        onMouseEnter={() => setHoveredPair(p)}
                        onMouseLeave={() => setHoveredPair(null)}
                      />
                      {showLabels && s.label && (
                        <text
                          x={px + s.cxU * 14}
                          y={py - s.cyU * 14 + 3}
                          textAnchor={s.cxU > 0.35 ? "start" : "middle"}
                          fill={s.isCanonical ? col : "#94a3b8"}
                          fontSize={s.isCanonical ? "10.5" : "9.2"}
                          fontWeight={s.isCanonical ? "700" : "500"}
                          fontFamily="'JetBrains Mono', monospace"
                          pointerEvents="none"
                          style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
                        >
                          {s.label}
                          {s.isCanonical ? ` · R=${p.R}` : ""}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Draggable Unit-Arc Handle */}
          <g>
            <circle
              cx={hx}
              cy={hy}
              r={isDraggingArc ? 12 : 9}
              fill={
                recon.isIntegerDivisorPair
                  ? "rgba(56, 189, 248, 0.25)"
                  : "rgba(251, 191, 36, 0.25)"
              }
              stroke={recon.isIntegerDivisorPair ? "#38bdf8" : "#fbbf24"}
              strokeWidth={1.8}
              pointerEvents="none"
            />
            <circle cx={hx} cy={hy} r={4} fill="#ffffff" pointerEvents="none" />
            <circle
              cx={hx}
              cy={hy}
              r={20}
              fill="transparent"
              style={{ cursor: isDraggingArc ? "grabbing" : "grab" }}
              onPointerDown={(e) => {
                e.stopPropagation();
                dragRef.current = true;
                setIsDraggingArc(true);
                try {
                  svgRef.current?.setPointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
              }}
            />
          </g>

          {/* Origin */}
          <circle cx={cx} cy={cy} r={3.5} fill="#f8fafc" pointerEvents="none" />
        </svg>

        {/* Top-right Solution Classification Pill (Integer Divisor Pair vs Continuous Real Hyperbola Point) */}
        <div
          className={`absolute top-2.5 right-2.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono backdrop-blur-sm ${
            recon.isIntegerDivisorPair
              ? "bg-cyan-950/90 border-cyan-400/60 text-cyan-100"
              : "bg-amber-950/88 border-amber-400/50 text-amber-100"
          }`}
        >
          <div className="font-bold">
            {recon.isIntegerDivisorPair && recon.matchedIntegerPair
              ? `✓ Par Divisor Inteiro (${recon.matchedIntegerPair[0]}, ${recon.matchedIntegerPair[1]})`
              : "○ Solução Real na Hipérbole xy = n"}
          </div>
          <div className="text-[10.5px] opacity-90 mt-0.5">
            (x, y) = ({recon.x.toFixed(3)}, {recon.y.toFixed(3)}) · r ={" "}
            {recon.isIntegerDivisorPair && recon.matchedIntegerPair
              ? formatSqrt(
                  recon.matchedIntegerPair[0] ** 2 + recon.matchedIntegerPair[1] ** 2
                )
              : recon.r.toFixed(3)}
          </div>
        </div>

        {/* Hover Pair Detail */}
        {hoveredPair && !isDraggingArc && (
          <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded bg-slate-950/92 border border-slate-700 text-[10.5px] font-mono text-slate-200 pointer-events-none">
            ({hoveredPair.d}, {hoveredPair.dBar}) · R={hoveredPair.R} · r={hoveredPair.rExactStr} ·
            θ={hoveredPair.thetaDeg.toFixed(2)}° · E=sin(2θ)=
            {formatFractionBigInt(hoveredPair.transformations.equilibriumFraction)} (
            {hoveredPair.transformations.equilibrium.toFixed(4)})
          </div>
        )}
      </div>

      {/* Fundamental Identity Footer: R sin(2θ) = 2n */}
      <div className="px-4 py-2.5 border-t border-slate-800/70 bg-[#0a0d14] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <MathView
            math={`R\\sin(2\\theta) = 2n \\;\\Longrightarrow\\; r = \\sqrt{\\frac{2n}{\\sin(2\\theta)}}`}
            className="text-cyan-200 text-xs"
          />
        </div>
        <div className="font-mono text-[11px] text-slate-300 flex flex-wrap items-center gap-3">
          <span>
            sin(2θ) = <strong className="text-teal-300">{recon.sin2Theta.toFixed(4)}</strong>
          </span>
          <span>
            R·sin(2θ) ={" "}
            <strong className="text-emerald-300">{(recon.R * recon.sin2Theta).toFixed(2)}</strong> =
            2·{n}
          </span>
          <span className="text-slate-500">Arraste no arco Q1</span>
        </div>
      </div>
    </div>
  );

  if (isExpanded) {
    return (
      <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md p-4">
        {renderBody(true)}
      </div>
    );
  }
  return renderBody(false);
};

const TrigToggle: React.FC<{
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ active, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-1.5 py-0.5 rounded border cursor-pointer transition ${
      active
        ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/35"
        : "bg-slate-900/70 text-slate-500 border-slate-800 hover:text-slate-300"
    }`}
  >
    {children}
  </button>
);
