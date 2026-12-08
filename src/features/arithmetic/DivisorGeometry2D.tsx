import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatSqrt, getIntegerPoints } from "../../math/divisor";
import {
  getCanonicalDivisorPairs,
  type CanonicalDivisorPair,
} from "../../math/arithmeticGeometry";

export type TriangleConstraintMode = "free" | "circle" | "hyperbola";

export interface TrianglePoint2D {
  x: number;
  y: number;
}

interface DivisorGeometry2DProps {
  n: number;
  selectedPairIndex: number;
  onSelectPairIndex: (idx: number) => void;
  trianglePoint: TrianglePoint2D;
  onTrianglePointChange: (pt: TrianglePoint2D) => void;
}

export const DivisorGeometry2D: React.FC<DivisorGeometry2DProps> = ({
  n,
  selectedPairIndex,
  onSelectPairIndex,
  trianglePoint,
  onTrianglePointChange,
}) => {
  const pairs = useMemo(() => getCanonicalDivisorPairs(n), [n]);
  const activePair: CanonicalDivisorPair | undefined =
    pairs[selectedPairIndex] ?? pairs[0];

  const width = 560;
  const height = 520;
  const cx = width / 2;
  const cy = height / 2;

  const maxRadius = Math.max(...pairs.map((p) => p.r), 1);
  const initialRange = maxRadius * 1.28 + 1.2;
  const baseScale = Math.min(width, height) / (2 * initialRange);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDraggingPan, setIsDraggingPan] = useState(false);
  const [isDraggingVertex, setIsDraggingVertex] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [constraintMode, setConstraintMode] = useState<TriangleConstraintMode>("free");
  const [hoveredLattice, setHoveredLattice] = useState<{
    x: number;
    y: number;
    R: number;
    color: string;
  } | null>(null);

  // Layer visibility toggles
  const [showCircles, setShowCircles] = useState(true);
  const [showHyperbola, setShowHyperbola] = useState(true);
  const [showTriangle, setShowTriangle] = useState(true);
  const [showRectangle, setShowRectangle] = useState(false);
  const [showPoints, setShowPoints] = useState(true);
  const [showLabels, setShowLabels] = useState(true);

  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const panDragRef = useRef({ active: false, sx: 0, sy: 0, px: 0, py: 0 });
  const vertexDragRef = useRef(false);
  const stateRef = useRef({
    zoom: 1,
    pan: { x: 0, y: 0 },
    baseScale,
    constraintMode,
    activeRadius: activePair?.r ?? 1,
    n,
  });
  stateRef.current = {
    zoom,
    pan,
    baseScale,
    constraintMode,
    activeRadius: activePair?.r ?? 1,
    n,
  };

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [n]);

  const scale = baseScale * zoom;
  const screenX = useCallback((x: number) => cx + (x - pan.x) * scale, [cx, pan.x, scale]);
  const screenY = useCallback((y: number) => cy - (y - pan.y) * scale, [cy, pan.y, scale]);

  // Non-passive wheel zoom (zero page scroll conflict)
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const mx = ((e.clientX - rect.left) / rect.width) * width;
      const my = ((e.clientY - rect.top) / rect.height) * height;
      const { zoom: cz, pan: cp, baseScale: bs } = stateRef.current;
      const cs = bs * cz;
      const wx = cp.x + (mx - cx) / cs;
      const wy = cp.y - (my - cy) / cs;
      const delta = e.deltaMode === 1 ? e.deltaY * 22 : e.deltaY;
      const factor = Math.max(0.75, Math.min(1.35, Math.exp(-delta * 0.0018)));
      const nz = Math.max(0.2, Math.min(40, cz * factor));
      const ns = bs * nz;
      setZoom(nz);
      setPan({ x: wx - (mx - cx) / ns, y: wy + (my - cy) / ns });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [cx, cy, isExpanded]);

  const circlePoints = useMemo(
    () => pairs.map((pair) => ({ pair, points: getIntegerPoints(pair.R) })),
    [pairs]
  );

  // Flat list of all lattice points for gentle magnetic snap when dragging freely
  const allLatticePoints = useMemo(() => {
    const pts: [number, number][] = [];
    for (const entry of circlePoints) {
      for (const p of entry.points) pts.push(p);
    }
    return pts;
  }, [circlePoints]);

  // Convert client pointer position to world coordinates and apply constraint / gentle snap
  const updateVertexFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      // Preserve aspect ratio mapping of viewBox
      const svgScale = Math.min(rect.width / width, rect.height / height);
      const offsetX = (rect.width - width * svgScale) / 2;
      const offsetY = (rect.height - height * svgScale) / 2;
      const vx = (clientX - rect.left - offsetX) / svgScale;
      const vy = (clientY - rect.top - offsetY) / svgScale;

      const { zoom: cz, pan: cp, baseScale: bs, constraintMode: mode, activeRadius, n: currN } =
        stateRef.current;
      const cs = bs * cz;
      let wx = cp.x + (vx - cx) / cs;
      let wy = cp.y - (vy - cy) / cs;

      if (mode === "circle") {
        const ang = Math.atan2(wy, wx);
        wx = activeRadius * Math.cos(ang);
        wy = activeRadius * Math.sin(ang);
      } else if (mode === "hyperbola") {
        const sign = wx >= 0 ? 1 : -1;
        const absX = Math.max(0.15, Math.abs(wx));
        wx = sign * absX;
        wy = currN / wx;
      }

      // Gentle magnetic snap to nearby integer lattice points on circles (~10px radius)
      const snapWorld = 10 / cs;
      for (const [lx, ly] of allLatticePoints) {
        if (Math.hypot(wx - lx, wy - ly) < snapWorld) {
          wx = lx;
          wy = ly;
          break;
        }
      }

      onTrianglePointChange({
        x: Number(wx.toFixed(3)),
        y: Number(wy.toFixed(3)),
      });
    },
    [allLatticePoints, cx, cy, onTrianglePointChange]
  );

  // Hyperbola xy = n paths in Q1 & Q3
  const hyperbola = useMemo(() => {
    const vRange = Math.max(width, height) / (2 * scale);
    const yMax = Math.max(maxRadius * 1.5, pan.y + vRange * 1.4, 8);
    const xMax = Math.max(maxRadius * 1.5, pan.x + vRange * 1.4, n + 2);
    const xStart = Math.max(0.04, n / yMax);
    const samples = 140;
    let q1 = "";
    let q3 = "";
    if (xMax > xStart) {
      for (let i = 0; i <= samples; i++) {
        const t = i / samples;
        const x = xStart * Math.pow(xMax / xStart, t);
        const y = n / x;
        const sx = screenX(x);
        const sy = screenY(y);
        q1 += (i === 0 ? "M " : " L ") + `${sx.toFixed(1)} ${sy.toFixed(1)}`;
        const sx3 = screenX(-x);
        const sy3 = screenY(-y);
        q3 += (i === 0 ? "M " : " L ") + `${sx3.toFixed(1)} ${sy3.toFixed(1)}`;
      }
    }
    return { q1, q3 };
  }, [scale, pan.x, pan.y, maxRadius, n, screenX, screenY]);

  // Grid bounds
  const visibleRange = Math.max(width, height) / (2 * scale);
  const gridStep = scale > 65 ? 1 : scale > 28 ? 2 : scale > 12 ? 5 : scale > 5 ? 10 : 25;
  const gStartX = Math.floor((pan.x - visibleRange) / gridStep) * gridStep;
  const gEndX = Math.ceil((pan.x + visibleRange) / gridStep) * gridStep;
  const gStartY = Math.floor((pan.y - visibleRange) / gridStep) * gridStep;
  const gEndY = Math.ceil((pan.y + visibleRange) / gridStep) * gridStep;

  const gridXs: number[] = [];
  for (let x = gStartX; x <= gEndX; x += gridStep) gridXs.push(x);
  const gridYs: number[] = [];
  for (let y = gStartY; y <= gEndY; y += gridStep) gridYs.push(y);

  // Live triangle geometry & trigonometry
  const triMetrics = useMemo(() => {
    const tx = trianglePoint.x;
    const ty = trianglePoint.y;
    const R = tx * tx + ty * ty;
    const r = Math.sqrt(R);
    const roundedR = Math.round(R);
    const rDisplay =
      roundedR >= 1 && Math.abs(R - roundedR) < 1e-4 ? formatSqrt(roundedR) : r.toFixed(2);
    const thetaRad = r > 1e-9 ? Math.atan2(ty, tx) : 0;
    const thetaDeg = (thetaRad * 180) / Math.PI;
    const ox = screenX(0);
    const oy = screenY(0);
    const px = screenX(tx);
    const py = screenY(ty);

    // Angle arc SVG path around origin
    const arcR = Math.min(28, Math.max(10, r * scale * 0.32));
    const startAx = ox + (tx >= 0 ? arcR : -arcR);
    const startAy = oy;
    const endAx = ox + arcR * Math.cos(thetaRad);
    const endAy = oy - arcR * Math.sin(thetaRad);
    // Shortest sweep from x-axis ray (0 or π) toward hypotenuse
    const sweepFlag = (tx >= 0 && ty >= 0) || (tx < 0 && ty < 0) ? 0 : 1;
    const arcPath =
      r > 1e-4 && Math.abs(ty) > 1e-4
        ? `M ${startAx.toFixed(1)} ${startAy.toFixed(1)} A ${arcR.toFixed(1)} ${arcR.toFixed(1)} 0 0 ${sweepFlag} ${endAx.toFixed(1)} ${endAy.toFixed(1)}`
        : "";

    // Right-angle marker at (tx, 0)
    const sqSize = Math.min(10, Math.abs(px - ox) * 0.35, Math.abs(py - oy) * 0.35);
    const sqDirX = tx >= 0 ? -1 : 1;
    const sqDirY = ty >= 0 ? -1 : 1;

    return {
      tx,
      ty,
      r,
      rDisplay,
      thetaRad,
      thetaDeg,
      sinT: r > 1e-9 ? ty / r : 0,
      cosT: r > 1e-9 ? tx / r : 0,
      tanT: Math.abs(tx) > 1e-9 ? ty / tx : null,
      ox,
      oy,
      px,
      py,
      arcPath,
      sqSize,
      sqDirX,
      sqDirY,
    };
  }, [trianglePoint, screenX, screenY, scale]);

  const exportSVG = () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([xml], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `divisor-geometry-n${n}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderPlot = (expanded: boolean) => (
    <div
      className={`bg-[#0e121b] border border-slate-800/90 rounded-xl flex flex-col overflow-hidden ${
        expanded ? "w-full h-full" : ""
      }`}
    >
      {/* Header matching reference card + movable triangle mode */}
      <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/60">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-slate-200">Geometria dos divisores</span>
          {/* Triangle movement constraint switcher */}
          <div
            className="flex items-center p-0.5 rounded-md bg-slate-950 border border-slate-800 text-[10px] font-mono"
            title="Modo de movimento do triângulo retângulo"
          >
            {(
              [
                ["free", "Livre"],
                ["circle", "Círculo"],
                ["hyperbola", "xy=n"],
              ] as [TriangleConstraintMode, string][]
            ).map(([m, lbl]) => (
              <button
                key={m}
                type="button"
                onClick={() => setConstraintMode(m)}
                className={`px-1.5 py-0.5 rounded cursor-pointer transition ${
                  constraintMode === m
                    ? "bg-cyan-500/20 text-cyan-300 font-semibold"
                    : "text-slate-500 hover:text-slate-300"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1 text-[11px] font-mono">
          <MiniToggle active={showCircles} onClick={() => setShowCircles((v) => !v)} label="Circ." />
          <MiniToggle active={showHyperbola} onClick={() => setShowHyperbola((v) => !v)} label="xy=n" />
          <MiniToggle active={showTriangle} onClick={() => setShowTriangle((v) => !v)} label="Tri." />
          <MiniToggle active={showRectangle} onClick={() => setShowRectangle((v) => !v)} label="Ret." />
          <MiniToggle active={showPoints} onClick={() => setShowPoints((v) => !v)} label="ℤ²" />
          <MiniToggle active={showLabels} onClick={() => setShowLabels((v) => !v)} label="Txt" />
          <button
            type="button"
            onClick={exportSVG}
            title="Exportar SVG"
            className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-cyan-300 cursor-pointer"
          >
            SVG
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            title={expanded ? "Fechar tela cheia" : "Expandir"}
            className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            {expanded ? "✕" : "⤢"}
          </button>
        </div>
      </div>

      {/* Deep midnight SVG canvas */}
      <div
        ref={wrapRef}
        className={`relative bg-[#060919] select-none overflow-hidden ${
          expanded ? "flex-1" : "aspect-[560/490] w-full"
        }`}
        style={{ touchAction: "none" }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full block"
          style={{
            cursor: isDraggingVertex ? "grabbing" : isDraggingPan ? "grabbing" : "grab",
          }}
          onPointerDown={(e) => {
            if (e.button !== 0 || vertexDragRef.current) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            panDragRef.current = {
              active: true,
              sx: e.clientX,
              sy: e.clientY,
              px: pan.x,
              py: pan.y,
            };
            setIsDraggingPan(true);
          }}
          onPointerMove={(e) => {
            if (vertexDragRef.current) {
              updateVertexFromClient(e.clientX, e.clientY);
              return;
            }
            if (!panDragRef.current.active) return;
            const dx = e.clientX - panDragRef.current.sx;
            const dy = e.clientY - panDragRef.current.sy;
            setPan({
              x: panDragRef.current.px - dx / scale,
              y: panDragRef.current.py + dy / scale,
            });
          }}
          onPointerUp={() => {
            if (vertexDragRef.current) {
              vertexDragRef.current = false;
              setIsDraggingVertex(false);
            }
            if (panDragRef.current.active) {
              panDragRef.current.active = false;
              setIsDraggingPan(false);
            }
          }}
          onPointerCancel={() => {
            vertexDragRef.current = false;
            panDragRef.current.active = false;
            setIsDraggingVertex(false);
            setIsDraggingPan(false);
          }}
        >
          {/* Background */}
          <rect width={width} height={height} fill="#060919" />

          {/* Subtle cartesian grid */}
          {gridXs.map((x) => {
            const sx = screenX(x);
            return (
              <line
                key={`gx-${x}`}
                x1={sx}
                y1={0}
                x2={sx}
                y2={height}
                stroke={x === 0 ? "rgba(148,163,184,0.38)" : "rgba(148,163,184,0.08)"}
                strokeWidth={x === 0 ? 1.2 : 0.7}
              />
            );
          })}
          {gridYs.map((y) => {
            const sy = screenY(y);
            return (
              <line
                key={`gy-${y}`}
                x1={0}
                y1={sy}
                x2={width}
                y2={sy}
                stroke={y === 0 ? "rgba(148,163,184,0.38)" : "rgba(148,163,184,0.08)"}
                strokeWidth={y === 0 ? 1.2 : 0.7}
              />
            );
          })}

          {/* Symmetry diagonal y = x */}
          <line
            x1={screenX(-visibleRange * 2)}
            y1={screenY(-visibleRange * 2)}
            x2={screenX(visibleRange * 2)}
            y2={screenY(visibleRange * 2)}
            stroke="rgba(148,163,184,0.12)"
            strokeDasharray="4,4"
            strokeWidth={1}
          />

          {/* Hyperbola xy = n */}
          {showHyperbola && (
            <g>
              {hyperbola.q1 && (
                <path
                  d={hyperbola.q1}
                  fill="none"
                  stroke="#5eead4"
                  strokeWidth={2}
                  opacity={0.9}
                />
              )}
              {hyperbola.q3 && (
                <path
                  d={hyperbola.q3}
                  fill="none"
                  stroke="#5eead4"
                  strokeWidth={1.6}
                  strokeDasharray="5,5"
                  opacity={0.55}
                />
              )}
              {showLabels && (
                <text
                  x={screenX(Math.sqrt(n) * 1.65) + 6}
                  y={screenY(n / (Math.sqrt(n) * 1.65)) - 6}
                  fill="#5eead4"
                  fontSize="11.5"
                  fontFamily="'JetBrains Mono', monospace"
                  style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
                >
                  xy = {n}
                </text>
              )}
            </g>
          )}

          {/* Concentric divisor circles x² + y² = R */}
          {showCircles &&
            pairs.map((pair) => {
              const isSelected = activePair?.index === pair.index;
              return (
                <circle
                  key={`c-${pair.R}`}
                  cx={screenX(0)}
                  cy={screenY(0)}
                  r={pair.r * scale}
                  fill="none"
                  stroke={isSelected ? "#e2e8f0" : pair.color}
                  strokeWidth={isSelected ? 2.2 : 1.6}
                  opacity={isSelected ? 0.96 : 0.78}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectPairIndex(pair.index);
                  }}
                />
              );
            })}

          {/* Dynamic rectangle matching the movable triangle vertex */}
          {showRectangle && (
            <rect
              x={Math.min(triMetrics.ox, triMetrics.px)}
              y={Math.min(triMetrics.oy, triMetrics.py)}
              width={Math.abs(triMetrics.px - triMetrics.ox)}
              height={Math.abs(triMetrics.py - triMetrics.oy)}
              fill="rgba(56, 189, 248, 0.09)"
              stroke="#38bdf8"
              strokeWidth={1.2}
              strokeDasharray="4,3"
            />
          )}

          {/* Freely Movable Right Triangle & Live Trigonometry Overlay */}
          {showTriangle && (
            <g>
              {/* Dynamic radius circle when moved off exact divisor circles */}
              {constraintMode === "free" && triMetrics.r > 0.05 && (
                <circle
                  cx={triMetrics.ox}
                  cy={triMetrics.oy}
                  r={triMetrics.r * scale}
                  fill="none"
                  stroke="rgba(56, 189, 248, 0.22)"
                  strokeWidth={1}
                  strokeDasharray="3,4"
                  pointerEvents="none"
                />
              )}

              {/* Filled right triangle */}
              <polygon
                points={`${triMetrics.ox},${triMetrics.oy} ${triMetrics.px},${triMetrics.oy} ${triMetrics.px},${triMetrics.py}`}
                fill="rgba(56, 189, 248, 0.22)"
                stroke="#38bdf8"
                strokeWidth={1.8}
              />

              {/* Right-angle square marker at (x, 0) */}
              {triMetrics.sqSize > 3 && (
                <polyline
                  points={`${triMetrics.px + triMetrics.sqDirX * triMetrics.sqSize},${triMetrics.oy} ${triMetrics.px + triMetrics.sqDirX * triMetrics.sqSize},${triMetrics.oy + triMetrics.sqDirY * triMetrics.sqSize} ${triMetrics.px},${triMetrics.oy + triMetrics.sqDirY * triMetrics.sqSize}`}
                  fill="none"
                  stroke="#7dd3fc"
                  strokeWidth={1.2}
                />
              )}

              {/* Angle θ arc at origin */}
              {triMetrics.arcPath && (
                <path
                  d={triMetrics.arcPath}
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth={1.6}
                />
              )}

              {/* Live leg & hypotenuse labels */}
              {triMetrics.r * scale > 34 && (
                <g
                  fontSize="10.5"
                  fontFamily="'JetBrains Mono', monospace"
                  pointerEvents="none"
                  style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
                >
                  {/* Base x */}
                  <text
                    x={(triMetrics.ox + triMetrics.px) / 2}
                    y={triMetrics.oy + (triMetrics.ty >= 0 ? 14 : -6)}
                    fill="#7dd3fc"
                    textAnchor="middle"
                  >
                    x={Number(triMetrics.tx.toFixed(2))}
                  </text>
                  {/* Height y */}
                  <text
                    x={triMetrics.px + (triMetrics.tx >= 0 ? 7 : -7)}
                    y={(triMetrics.oy + triMetrics.py) / 2 + 3}
                    fill="#fbbf24"
                    textAnchor={triMetrics.tx >= 0 ? "start" : "end"}
                  >
                    y={Number(triMetrics.ty.toFixed(2))}
                  </text>
                  {/* Hypotenuse r */}
                  <text
                    x={(triMetrics.ox + triMetrics.px) / 2 - (triMetrics.ty >= 0 ? 10 : -10)}
                    y={(triMetrics.oy + triMetrics.py) / 2 - 4}
                    fill="#5eead4"
                    textAnchor="middle"
                    fontWeight="600"
                  >
                    r={triMetrics.rDisplay}
                  </text>
                </g>
              )}
            </g>
          )}

          {/* ALL Integer Lattice Points on Every Circle — EVERY point has its (x, y) label! */}
          {showPoints &&
            circlePoints.flatMap(({ pair, points }) => {
              const isSelectedCircle = activePair?.index === pair.index;
              const strokeCol = isSelectedCircle ? "#e2e8f0" : pair.color;
              return points.map(([x, y]) => {
                const sx = screenX(x);
                const sy = screenY(y);
                if (sx < -24 || sx > width + 24 || sy < -24 || sy > height + 24) return null;

                const isHyperbolaDivisor =
                  (Math.abs(x) === pair.d && Math.abs(y) === pair.dBar) ||
                  (Math.abs(x) === pair.dBar && Math.abs(y) === pair.d);
                const isCanonical = x === pair.d && y === pair.dBar;
                const isTriangleAtPoint =
                  Math.abs(trianglePoint.x - x) < 0.05 && Math.abs(trianglePoint.y - y) < 0.05;

                // Outward radial offset so every lattice point's (x, y) txt sits cleanly outside the circle
                const radLen = Math.hypot(x, y) || 1;
                const ux = x / radLen;
                const uy = y / radLen;
                const labelDist = isCanonical ? 14 : 11;
                const lx = sx + ux * labelDist;
                const ly = sy - uy * labelDist + 3;
                const anchor =
                  Math.abs(ux) < 0.22 ? "middle" : ux > 0 ? "start" : "end";

                return (
                  <g
                    key={`pt-${pair.R}-${x}-${y}`}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectPairIndex(pair.index);
                      onTrianglePointChange({ x, y });
                    }}
                    onMouseEnter={() =>
                      setHoveredLattice({ x, y, R: pair.R, color: strokeCol })
                    }
                    onMouseLeave={() => setHoveredLattice(null)}
                  >
                    <circle
                      cx={sx}
                      cy={sy}
                      r={isTriangleAtPoint ? 5.5 : isCanonical ? 4.8 : 3.6}
                      fill={isTriangleAtPoint ? "#38bdf8" : strokeCol}
                      stroke={isTriangleAtPoint ? "#ffffff" : "none"}
                      strokeWidth={isTriangleAtPoint ? 1.4 : 0}
                    />
                    {showLabels && (
                      <text
                        x={lx}
                        y={ly}
                        textAnchor={anchor}
                        fill={
                          isTriangleAtPoint
                            ? "#38bdf8"
                            : isCanonical
                            ? isSelectedCircle
                              ? "#f8fafc"
                              : pair.color
                            : isHyperbolaDivisor
                            ? "#cbd5e1"
                            : "#94a3b8"
                        }
                        fontSize={isCanonical || isTriangleAtPoint ? "11.5" : "9.8"}
                        fontWeight={isCanonical || isTriangleAtPoint ? "600" : "500"}
                        fontFamily="'JetBrains Mono', monospace"
                        pointerEvents="none"
                        style={{
                          paintOrder: "stroke fill",
                          stroke: "#060919",
                          strokeWidth: "3px",
                          strokeLinejoin: "round",
                        }}
                      >
                        ({x},{y})
                      </text>
                    )}
                  </g>
                );
              });
            })}

          {/* Draggable Movable Vertex Handle P(x, y) — sits on top for effortless dragging */}
          {showTriangle && (
            <g>
              <circle
                cx={triMetrics.px}
                cy={triMetrics.py}
                r={isDraggingVertex ? 11 : 8.5}
                fill="rgba(56, 189, 248, 0.24)"
                stroke="#38bdf8"
                strokeWidth={1.6}
                pointerEvents="none"
              />
              <circle
                cx={triMetrics.px}
                cy={triMetrics.py}
                r={4.2}
                fill="#ffffff"
                stroke="#0284c7"
                strokeWidth={1.5}
                pointerEvents="none"
              />
              {/* Generous invisible pointer hit target */}
              <circle
                cx={triMetrics.px}
                cy={triMetrics.py}
                r={18}
                fill="transparent"
                style={{ cursor: isDraggingVertex ? "grabbing" : "move" }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  vertexDragRef.current = true;
                  setIsDraggingVertex(true);
                  try {
                    svgRef.current?.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                }}
              />
            </g>
          )}

          {/* Origin dot */}
          <circle cx={screenX(0)} cy={screenY(0)} r={3.8} fill="#f8fafc" pointerEvents="none" />
        </svg>

        {/* Compact top-left hover info */}
        {hoveredLattice && !isDraggingVertex && (
          <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded bg-slate-950/90 border border-slate-700 text-[11px] font-mono text-slate-200 pointer-events-none">
            ({hoveredLattice.x}, {hoveredLattice.y}) · z = {hoveredLattice.x}
            {hoveredLattice.y >= 0 ? "+" : "−"}
            {Math.abs(hoveredLattice.y)}i · R = {hoveredLattice.R} (r = {formatSqrt(hoveredLattice.R)}) · Clique p/ fixar triângulo
          </div>
        )}

        {/* Live Draggable Triangle Trigonometry Pill inside canvas bottom-left */}
        {showTriangle && (
          <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-md bg-slate-950/88 border border-cyan-500/35 text-[10.5px] font-mono text-slate-200 pointer-events-none flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span className="text-cyan-300 font-semibold">
              P({triMetrics.tx.toFixed(2)}, {triMetrics.ty.toFixed(2)})
            </span>
            <span className="text-teal-300">r={triMetrics.rDisplay}</span>
            <span className="text-amber-300">θ={triMetrics.thetaDeg.toFixed(1)}°</span>
            <span>sin={triMetrics.sinT.toFixed(3)}</span>
            <span>cos={triMetrics.cosT.toFixed(3)}</span>
            <span>
              tan={triMetrics.tanT === null ? "∞" : triMetrics.tanT.toFixed(3)}
            </span>
          </div>
        )}
      </div>

      {/* Bottom status bar matching reference screenshot */}
      <div className="px-4 py-2 border-t border-slate-800/60 flex items-center justify-between text-xs text-slate-400 font-mono">
        <span>
          {pairs.length} {pairs.length === 1 ? "circunferência" : "circunferências"} · Arraste o vértice azul
        </span>
        <div className="flex items-center gap-3">
          <span>Zoom {zoom.toFixed(2)}×</span>
          {zoom !== 1 || pan.x !== 0 || pan.y !== 0 ? (
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="text-cyan-400 hover:text-cyan-300 cursor-pointer"
            >
              Resetar
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );

  if (isExpanded) {
    return (
      <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md p-4">
        {renderPlot(true)}
      </div>
    );
  }
  return renderPlot(false);
};

const MiniToggle: React.FC<{ active: boolean; onClick: () => void; label: string }> = ({
  active,
  onClick,
  label,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-1.5 py-0.5 rounded border cursor-pointer transition ${
      active
        ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/35"
        : "bg-slate-900/70 text-slate-500 border-slate-800 hover:text-slate-300"
    }`}
  >
    {label}
  </button>
);
