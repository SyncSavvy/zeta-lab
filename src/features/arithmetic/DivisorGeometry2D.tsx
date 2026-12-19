import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { circleBounds, diagonalCircles } from "../../math/diagonalCircles";
import { formatSqrt, getIntegerPoints } from "../../math/divisor";
import {
  getCanonicalDivisorPairs,
  type CanonicalDivisorPair,
} from "../../math/arithmeticGeometry";
import { getOrthogonalCircleFamily } from "../../math/unifiedArithmeticGeometry";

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
    isPythagorean: boolean;
    pythagoreanC: number | null;
    isPrimitivePythagorean: boolean;
  } | null>(null);

  // Layer visibility toggles
  const [showDiagonals, setShowDiagonals] = useState(false);
  const [showOrthogonal, setShowOrthogonal] = useState(false);
  const orthFamily = useMemo(
    () => (showOrthogonal ? getOrthogonalCircleFamily(n, pairs) : null),
    [showOrthogonal, n, pairs]
  );
  const [first, setFirst] = useState(0);
  const [second, setSecond] = useState(1);
  const [allDiagonals, setAllDiagonals] = useState(true);
  const family = useMemo(() => showDiagonals ? diagonalCircles(pairs) : [], [showDiagonals, pairs]);
  const chosen = family.find(({ a, b }) => a.index === first && b.index === second) ?? family[0];
  const bounds = useMemo(() => circleBounds(allDiagonals || !chosen ? family : [chosen]),
    [allDiagonals, chosen, family]);
  // One SVG path keeps large families cheap to pan and export.
  const arcs = useMemo(() => family.map(({ h, r }) =>
    `M${h-r} ${h}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0`
  ).join(" "), [family]);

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
    setFirst(0);
    setSecond(1);
    setAllDiagonals(true);
  }, [n]);

  const fitView = useCallback(() => {
    const side = chosen ? bounds.hi - bounds.lo : 0;
    const mid = chosen ? (bounds.lo + bounds.hi) / 2 : 0;
    setZoom(side ? height / (1.14 * side * baseScale) : 1);
    setPan({ x: mid, y: mid });
  }, [bounds, chosen, baseScale]);
  useEffect(fitView, [fitView]);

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
      const ratio = Math.min(rect.width / width, rect.height / height);
      const mx = cx + (e.clientX - rect.left - rect.width / 2) / ratio;
      const my = cy + (e.clientY - rect.top - rect.height / 2) / ratio;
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

  // All hyperbolas xy = ±k passing through integer lattice points on the circles
  const hyperbolas = useMemo(() => {
    const vRangeX = width / (2 * scale);
    const vRangeY = height / (2 * scale);
    const yMax = Math.max(maxRadius * 1.6, Math.abs(pan.y) + vRangeY * 1.4, 8);
    const xMax = Math.max(maxRadius * 1.6, Math.abs(pan.x) + vRangeX * 1.4, n + 2);
    const samples = 130;

    // Collect distinct positive areas m = |x * y| from all lattice points on the circles
    const secondarySet = new Set<number>();
    const activeEntries = circlePoints.filter((e) => e.pair.index === activePair?.index);
    const otherEntries = circlePoints.filter((e) => e.pair.index !== activePair?.index);
    for (const entry of [...activeEntries, ...otherEntries]) {
      for (const [lx, ly] of entry.points) {
        const prod = Math.abs(lx * ly);
        if (prod > 0 && prod !== n) {
          secondarySet.add(prod);
        }
      }
    }

    const secondaryPalette = ["#fbbf24", "#c084fc", "#fb7185", "#60a5fa", "#a3e635", "#f97316"];
    const secondaryAreas = Array.from(secondarySet)
      .sort((a, b) => a - b)
      .slice(0, 12);

    const buildBranches = (k: number) => {
      const xStart = Math.max(0.04, k / yMax);
      let q1 = "";
      let q3 = "";
      let q2 = "";
      let q4 = "";
      if (xMax > xStart) {
        for (let i = 0; i <= samples; i++) {
          const t = i / samples;
          const x = xStart * Math.pow(xMax / xStart, t);
          const y = k / x;
          const sxPos = screenX(x).toFixed(1);
          const syPos = screenY(y).toFixed(1);
          const sxNeg = screenX(-x).toFixed(1);
          const syNeg = screenY(-y).toFixed(1);
          const cmd = i === 0 ? "M " : " L ";
          q1 += `${cmd}${sxPos} ${syPos}`;
          q3 += `${cmd}${sxNeg} ${syNeg}`;
          q2 += `${cmd}${sxNeg} ${syPos}`;
          q4 += `${cmd}${sxPos} ${syNeg}`;
        }
      }
      return { q1, q3, q2, q4 };
    };

    const list: {
      k: number;
      isPrimary: boolean;
      color: string;
      q1: string;
      q3: string;
      q2: string;
      q4: string;
      labelX: number;
      labelY: number;
    }[] = [];

    const primaryBranches = buildBranches(n);
    const pLx = Math.sqrt(n) * 1.55;
    list.push({
      k: n,
      isPrimary: true,
      color: "#5eead4",
      ...primaryBranches,
      labelX: screenX(pLx) + 5,
      labelY: screenY(n / pLx) - 6,
    });

    secondaryAreas.forEach((m, idx) => {
      const branches = buildBranches(m);
      const factor = 1.42 + (idx % 3) * 0.14;
      const lx = Math.sqrt(m) * factor;
      list.push({
        k: m,
        isPrimary: false,
        color: secondaryPalette[idx % secondaryPalette.length],
        ...branches,
        labelX: screenX(lx) + 5,
        labelY: screenY(m / lx) - 5,
      });
    });

    return list;
  }, [circlePoints, activePair?.index, scale, pan.x, pan.y, maxRadius, n, screenX, screenY]);

  // Adaptive nice-number grid & axis ticks (1, 2, 5 × 10^k)
  const visibleRange = Math.max(width, height) / (2 * scale);
  const gridStep = useMemo(() => {
    const raw = 44 / scale;
    const pow10 = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-6))));
    const norm = raw / pow10;
    const nice = norm <= 1.2 ? 1 : norm <= 2.4 ? 2 : norm <= 5.5 ? 5 : 10;
    return Math.max(1, Math.round(nice * pow10));
  }, [scale]);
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
    const isIntX = Math.abs(tx - Math.round(tx)) < 1e-3;
    const isIntY = Math.abs(ty - Math.round(ty)) < 1e-3;
    const roundedC = Math.round(r);
    const isPythagoreanTri =
      isIntX &&
      isIntY &&
      Math.abs(Math.round(tx)) >= 1 &&
      Math.abs(Math.round(ty)) >= 1 &&
      roundedC * roundedC === roundedR;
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
      isPythagoreanTri,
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

        <div className="flex flex-wrap items-center gap-1 text-[11px] font-mono">
          <MiniToggle active={showCircles} onClick={() => setShowCircles((v) => !v)} label="Circ." />
          <button type="button" aria-pressed={showDiagonals} onClick={() => setShowDiagonals(v => !v)}
            className={`px-1.5 py-0.5 rounded border cursor-pointer ${showDiagonals
              ? "bg-rose-500/20 border-rose-400/60 text-rose-200"
              : "bg-slate-900/70 border-slate-800 text-rose-300"}`}>
            Diagonais
          </button>
          <button
            type="button"
            aria-pressed={showOrthogonal}
            onClick={() => setShowOrthogonal((v) => !v)}
            title="Sobrepor família ortogonal (x−c)²+y²=r² e círculo de referência x²+y²=n"
            className={`px-1.5 py-0.5 rounded border cursor-pointer ${
              showOrthogonal
                ? "bg-teal-500/20 border-teal-400/60 text-teal-200"
                : "bg-slate-900/70 border-slate-800 text-teal-300"
            }`}
          >
            Ort. (c,r)
          </button>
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

      {showDiagonals && (
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 bg-rose-950/15 text-xs text-rose-200 border-b border-rose-400/20">
          {!chosen ? <span>Sem circunferências diagonais. São necessários dois pares de fatores distintos.</span> : (
            <>
              <strong>{family.length} {family.length === 1 ? "circunferência" : "circunferências"}</strong>
              {family.length > 1 && (
                <label className="flex items-center gap-1 cursor-pointer">
                  <input type="checkbox" checked={allDiagonals} className="accent-rose-400"
                    onChange={e => setAllDiagonals(e.target.checked)} />
                  Mostrar todas
                </label>
              )}
              {[chosen.a, chosen.b].map((pair, i) => (
                <select key={i} aria-label={i ? "Segundo par" : "Primeiro par"} value={pair.index}
                  className="rounded bg-slate-950 px-1 py-1 border border-rose-400/30 font-mono"
                  onChange={e => {
                    const next = Number(e.target.value);
                    const other = i ? chosen.a.index : chosen.b.index;
                    setFirst(Math.min(next, other));
                    setSecond(Math.max(next, other));
                  }}>
                  {pairs.map(p => <option key={p.index} value={p.index}
                    disabled={p.index === (i ? chosen.a.index : chosen.b.index)}>
                    {p.d} × {p.dBar}
                  </option>)}
                </select>
              ))}
              <span className="font-mono">C = ({chosen.h}, {chosen.h}) · r = √{chosen.r2}</span>
            </>
          )}
        </div>
      )}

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
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.min(rect.width / width, rect.height / height);
            const dx = (e.clientX - panDragRef.current.sx) / ratio;
            const dy = (e.clientY - panDragRef.current.sy) / ratio;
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

          {/* Subtle cartesian grid + numbered axis ticks */}
          {gridXs.map((x) => {
            const sx = screenX(x);
            return (
              <line
                key={`gx-${x}`}
                x1={sx}
                y1={0}
                x2={sx}
                y2={height}
                stroke={x === 0 ? "rgba(148,163,184,0.45)" : "rgba(148,163,184,0.09)"}
                strokeWidth={x === 0 ? 1.3 : 0.7}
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
                stroke={y === 0 ? "rgba(148,163,184,0.45)" : "rgba(148,163,184,0.09)"}
                strokeWidth={y === 0 ? 1.3 : 0.7}
              />
            );
          })}

          {/* Numeric tick marks & labels along X and Y axes */}
          {(() => {
            const oxRaw = screenX(0);
            const oyRaw = screenY(0);
            const axisY = Math.max(18, Math.min(height - 34, oyRaw));
            const axisX = Math.max(26, Math.min(width - 14, oxRaw));
            const xLabelY = axisY > height - 46 ? axisY - 6 : axisY + 13;
            const yLabelX = axisX < 38 ? axisX + 6 : axisX - 6;
            const yLabelAnchor = axisX < 38 ? "start" : "end";
            const originInView = oxRaw > 14 && oxRaw < width - 14 && oyRaw > 14 && oyRaw < height - 14;

            return (
              <g
                fontSize="9.5"
                fontFamily="'JetBrains Mono', monospace"
                fill="#94a3b8"
                pointerEvents="none"
                style={{
                  paintOrder: "stroke fill",
                  stroke: "#060919",
                  strokeWidth: "3px",
                  strokeLinejoin: "round",
                }}
              >
                {gridXs.map((x) => {
                  if (x === 0) return null;
                  const sx = screenX(x);
                  if (sx < 18 || sx > width - 18) return null;
                  return (
                    <g key={`xt-${x}`}>
                      <line
                        x1={sx}
                        y1={axisY - 3}
                        x2={sx}
                        y2={axisY + 3}
                        stroke="rgba(148,163,184,0.55)"
                        strokeWidth={1}
                      />
                      <text x={sx} y={xLabelY} textAnchor="middle">
                        {x}
                      </text>
                    </g>
                  );
                })}
                {gridYs.map((y) => {
                  if (y === 0) return null;
                  const sy = screenY(y);
                  if (sy < 14 || sy > height - 30) return null;
                  return (
                    <g key={`yt-${y}`}>
                      <line
                        x1={axisX - 3}
                        y1={sy}
                        x2={axisX + 3}
                        y2={sy}
                        stroke="rgba(148,163,184,0.55)"
                        strokeWidth={1}
                      />
                      <text x={yLabelX} y={sy + 3} textAnchor={yLabelAnchor}>
                        {y}
                      </text>
                    </g>
                  );
                })}
                {originInView && (
                  <text x={oxRaw - 6} y={oyRaw + 12} textAnchor="end" fill="#64748b">
                    0
                  </text>
                )}
                {/* Axis name badges */}
                <text x={width - 10} y={axisY - 6} textAnchor="end" fill="#cbd5e1" fontWeight="600">
                  x
                </text>
                <text x={axisX + 8} y={14} textAnchor="start" fill="#cbd5e1" fontWeight="600">
                  y
                </text>
              </g>
            );
          })()}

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

          {/* Hyperbolas xy = ±k for primary n AND all secondary lattice-point products (e.g. (5,5) -> xy=25) */}
          {showHyperbola && (
            <g pointerEvents="none">
              {hyperbolas.map((h) => (
                <g key={`hyp-${h.k}`}>
                  {h.q1 && (
                    <path
                      d={h.q1}
                      fill="none"
                      stroke={h.color}
                      strokeWidth={h.isPrimary ? 2 : 1.5}
                      opacity={h.isPrimary ? 0.92 : 0.72}
                    />
                  )}
                  {h.q3 && (
                    <path
                      d={h.q3}
                      fill="none"
                      stroke={h.color}
                      strokeWidth={h.isPrimary ? 1.55 : 1.25}
                      strokeDasharray="5,5"
                      opacity={h.isPrimary ? 0.58 : 0.45}
                    />
                  )}
                  {h.q2 && (
                    <path
                      d={h.q2}
                      fill="none"
                      stroke={h.color}
                      strokeWidth={h.isPrimary ? 1.2 : 1.05}
                      strokeDasharray="3,5"
                      opacity={h.isPrimary ? 0.36 : 0.28}
                    />
                  )}
                  {h.q4 && (
                    <path
                      d={h.q4}
                      fill="none"
                      stroke={h.color}
                      strokeWidth={h.isPrimary ? 1.2 : 1.05}
                      strokeDasharray="3,5"
                      opacity={h.isPrimary ? 0.36 : 0.28}
                    />
                  )}
                  {showLabels &&
                    h.labelX > 10 &&
                    h.labelX < width - 48 &&
                    h.labelY > 14 &&
                    h.labelY < height - 24 && (
                      <text
                        x={h.labelX}
                        y={h.labelY}
                        fill={h.color}
                        fontSize={h.isPrimary ? "11.5" : "10"}
                        fontWeight={h.isPrimary ? "600" : "500"}
                        fontFamily="'JetBrains Mono', monospace"
                        style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
                      >
                        xy = {h.k}
                      </text>
                    )}
                </g>
              ))}
            </g>
          )}

          {chosen && (
            <g pointerEvents="none" data-family="diagonal">
              <line x1={screenX(bounds.lo)} y1={screenY(bounds.lo)} x2={screenX(bounds.hi)} y2={screenY(bounds.hi)}
                stroke="#fda4af" strokeDasharray="5 5" opacity="0.5" />
              {allDiagonals && family.length > 1 && (
                <path d={arcs} transform={`translate(${screenX(0)} ${screenY(0)}) scale(${scale} ${-scale})`}
                  fill="none" stroke="#fb7185" strokeWidth={1.2 / scale} opacity="0.48" />
              )}
              <circle cx={screenX(chosen.h)} cy={screenY(chosen.h)} r={chosen.r * scale}
                stroke="#ff5369" strokeWidth="2.3" fill="none" />
              <circle cx={screenX(chosen.h)} cy={screenY(chosen.h)} r="3.5" fill="#ff5369" />
              {showLabels && <text x={screenX(chosen.h)+8} y={screenY(chosen.h)-7}
                fontSize="11" fill="#fecdd3" stroke="#060919" strokeWidth="3" paintOrder="stroke">
                C ({chosen.h}, {chosen.h})
              </text>}
              {showPoints && [chosen.a, chosen.b].flatMap(({ d, dBar }) =>
                (d === dBar ? [[d, d]] : [[d, dBar], [dBar, d]]).map(([x,y]) =>
                  <circle key={x} cx={screenX(x)} cy={screenY(y)} r="7.5"
                    stroke="#ff7589" strokeWidth="1.4" fill="none" />
                )
              )}
            </g>
          )}

          {/* Optional Orthogonal Circle Family Layer: x²+y²=n and (x-c)²+y²=r² */}
          {showOrthogonal && orthFamily && (
            <g pointerEvents="none">
              <circle
                cx={screenX(0)}
                cy={screenY(0)}
                r={orthFamily.referenceRadius * scale}
                fill="rgba(45, 212, 191, 0.04)"
                stroke="#2dd4bf"
                strokeWidth={1.7}
                strokeDasharray="5 4"
                opacity={0.85}
              />
              {orthFamily.circles.map((oc) => {
                const isSel = activePair?.index === oc.pairIndex;
                if (oc.isDegenerate) {
                  return (
                    <circle
                      key={`ort-deg-${oc.a}`}
                      cx={screenX(oc.c)}
                      cy={screenY(0)}
                      r={isSel ? 6 : 4.5}
                      fill="rgba(163, 230, 53, 0.3)"
                      stroke="#a3e635"
                      strokeWidth={1.6}
                    />
                  );
                }
                return (
                  <g key={`ort-${oc.a}-${oc.b}`}>
                    <circle
                      cx={screenX(oc.c)}
                      cy={screenY(0)}
                      r={oc.r * scale}
                      fill="none"
                      stroke={isSel ? "#2dd4bf" : "#38bdf8"}
                      strokeWidth={isSel ? 2.1 : 1.15}
                      strokeDasharray={isSel ? undefined : "4 3"}
                      opacity={isSel ? 0.95 : 0.45}
                    />
                    <circle cx={screenX(oc.c)} cy={screenY(0)} r={isSel ? 3.5 : 2.2} fill="#2dd4bf" />
                    {isSel &&
                      oc.intersections.map(([ix, iy], idx) => (
                        <circle
                          key={`ort-int-${idx}`}
                          cx={screenX(ix)}
                          cy={screenY(iy)}
                          r={4}
                          fill="#fbbf24"
                          stroke="#060919"
                          strokeWidth={1.2}
                        />
                      ))}
                  </g>
                );
              })}
            </g>
          )}

          {/* Concentric divisor circles x² + y² = R — Pythagorean triple circles emphasized in luminous gold */}
          {showCircles &&
            [...pairs]
              .sort((a, b) => Number(a.isPythagorean) - Number(b.isPythagorean))
              .map((pair) => {
                const isSelected = activePair?.index === pair.index;
                const radPx = pair.r * scale;
                const cx0 = screenX(0);
                const cy0 = screenY(0);

                if (pair.isPythagorean && pair.pythagoreanC !== null) {
                  // Place badge cleanly on Q2 arc (~132°) so it never collides with Q1 divisor labels
                  const badgeAngle = (132 * Math.PI) / 180;
                  const bx = screenX(pair.r * Math.cos(badgeAngle)) - 6;
                  const by = screenY(pair.r * Math.sin(badgeAngle)) - 10;
                  return (
                    <g
                      key={`c-${pair.R}`}
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPairIndex(pair.index);
                      }}
                    >
                      {/* Soft luminous golden halo */}
                      <circle
                        cx={cx0}
                        cy={cy0}
                        r={radPx}
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth={isSelected ? 9 : 7}
                        opacity={isSelected ? 0.28 : 0.18}
                      />
                      {/* Primary gleaming golden Pythagorean ring */}
                      <circle
                        cx={cx0}
                        cy={cy0}
                        r={radPx}
                        fill="none"
                        stroke={isSelected ? "#fef08a" : "#fbbf24"}
                        strokeWidth={isSelected ? 3.2 : 2.6}
                        opacity={0.98}
                      />
                      {showLabels && bx > 8 && bx < width - 70 && by > 14 && by < height - 20 && (
                        <text
                          x={bx}
                          y={by}
                          textAnchor="end"
                          fill="#fde047"
                          fontSize="10.5"
                          fontWeight="700"
                          fontFamily="'JetBrains Mono', monospace"
                          pointerEvents="none"
                          style={{
                            paintOrder: "stroke fill",
                            stroke: "#060919",
                            strokeWidth: "3.5px",
                            strokeLinejoin: "round",
                          }}
                        >
                          ★ ({pair.d},{pair.dBar},{pair.pythagoreanC}) · r={pair.pythagoreanC}
                        </text>
                      )}
                    </g>
                  );
                }

                return (
                  <circle
                    key={`c-${pair.R}`}
                    cx={cx0}
                    cy={cy0}
                    r={radPx}
                    fill="none"
                    stroke={isSelected ? "#e2e8f0" : pair.color}
                    strokeWidth={isSelected ? 2.2 : 1.5}
                    opacity={isSelected ? 0.94 : 0.7}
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

              {/* Filled right triangle (gold-accented when forming a Pythagorean triple!) */}
              <polygon
                points={`${triMetrics.ox},${triMetrics.oy} ${triMetrics.px},${triMetrics.oy} ${triMetrics.px},${triMetrics.py}`}
                fill={
                  triMetrics.isPythagoreanTri
                    ? "rgba(250, 204, 21, 0.24)"
                    : "rgba(56, 189, 248, 0.22)"
                }
                stroke={triMetrics.isPythagoreanTri ? "#fde047" : "#38bdf8"}
                strokeWidth={triMetrics.isPythagoreanTri ? 2.3 : 1.8}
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
                    fill={triMetrics.isPythagoreanTri ? "#fde047" : "#5eead4"}
                    textAnchor="middle"
                    fontWeight="700"
                  >
                    {triMetrics.isPythagoreanTri ? `★ r=${triMetrics.rDisplay}` : `r=${triMetrics.rDisplay}`}
                  </text>
                </g>
              )}
            </g>
          )}

          {/* ALL Integer Lattice Points on Every Circle — EVERY point has its (x, y) label! */}
          {showPoints &&
            circlePoints.flatMap(({ pair, points }) => {
              const isSelectedCircle = activePair?.index === pair.index;
              const strokeCol = pair.isPythagorean
                ? "#fde047"
                : isSelectedCircle
                ? "#e2e8f0"
                : pair.color;
              return points.map(([x, y]) => {
                const sx = screenX(x);
                const sy = screenY(y);
                if (sx < -24 || sx > width + 24 || sy < -24 || sy > height + 24) return null;

                const isHyperbolaDivisor =
                  (Math.abs(x) === pair.d && Math.abs(y) === pair.dBar) ||
                  (Math.abs(x) === pair.dBar && Math.abs(y) === pair.d);
                const isCanonical = x === pair.d && y === pair.dBar;
                const isAxisIntercept = pair.isPythagorean && (x === 0 || y === 0);
                const isTriangleAtPoint =
                  Math.abs(trianglePoint.x - x) < 0.05 && Math.abs(trianglePoint.y - y) < 0.05;

                // Outward radial offset with collision separation near axes (e.g., (-1,13) vs (1,13))
                const radLen = Math.hypot(x, y) || 1;
                const ux = x / radLen;
                const uy = y / radLen;
                const labelDist = isCanonical ? 14 : 11;
                const nearVerticalAxis = Math.abs(ux) < 0.22 && x !== 0;
                const nearHorizontalAxis = Math.abs(uy) < 0.22 && y !== 0;
                const lx = sx + ux * labelDist + (nearVerticalAxis ? Math.sign(x) * 6 : 0);
                const ly = sy - uy * labelDist + 3 + (nearHorizontalAxis ? (y > 0 ? -4 : 6) : 0);
                const anchor = nearVerticalAxis
                  ? x > 0
                    ? "start"
                    : "end"
                  : Math.abs(ux) < 0.22
                  ? "middle"
                  : ux > 0
                  ? "start"
                  : "end";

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
                      setHoveredLattice({
                        x,
                        y,
                        R: pair.R,
                        color: strokeCol,
                        isPythagorean: pair.isPythagorean,
                        pythagoreanC: pair.pythagoreanC,
                        isPrimitivePythagorean: pair.isPrimitivePythagorean,
                      })
                    }
                    onMouseLeave={() => setHoveredLattice(null)}
                  >
                    {/* Golden outer accent on Pythagorean circle axis intercepts (±c, 0), (0, ±c) */}
                    {isAxisIntercept && (
                      <circle
                        cx={sx}
                        cy={sy}
                        r={6.8}
                        fill="rgba(250, 204, 21, 0.18)"
                        stroke="#fbbf24"
                        strokeWidth={1.1}
                        pointerEvents="none"
                      />
                    )}
                    <circle
                      cx={sx}
                      cy={sy}
                      r={
                        isTriangleAtPoint
                          ? 5.5
                          : isCanonical
                          ? pair.isPythagorean
                            ? 5.4
                            : 4.8
                          : pair.isPythagorean
                          ? 4.2
                          : 3.6
                      }
                      fill={
                        isTriangleAtPoint
                          ? pair.isPythagorean
                            ? "#fde047"
                            : "#38bdf8"
                          : strokeCol
                      }
                      stroke={
                        isTriangleAtPoint || (pair.isPythagorean && isCanonical)
                          ? "#ffffff"
                          : "none"
                      }
                      strokeWidth={isTriangleAtPoint || (pair.isPythagorean && isCanonical) ? 1.4 : 0}
                    />
                    {showLabels && (
                      <text
                        x={lx}
                        y={ly}
                        textAnchor={anchor}
                        fill={
                          isTriangleAtPoint
                            ? pair.isPythagorean
                              ? "#fef08a"
                              : "#38bdf8"
                            : pair.isPythagorean && isCanonical
                            ? "#fde047"
                            : isAxisIntercept
                            ? "#fcd34d"
                            : isCanonical
                            ? isSelectedCircle
                              ? "#f8fafc"
                              : pair.color
                            : isHyperbolaDivisor
                            ? "#cbd5e1"
                            : "#94a3b8"
                        }
                        fontSize={
                          isCanonical || isTriangleAtPoint
                            ? "11.5"
                            : pair.isPythagorean
                            ? "10.2"
                            : "9.8"
                        }
                        fontWeight={
                          isCanonical || isTriangleAtPoint || isAxisIntercept ? "700" : "500"
                        }
                        fontFamily="'JetBrains Mono', monospace"
                        pointerEvents="none"
                        style={{
                          paintOrder: "stroke fill",
                          stroke: "#060919",
                          strokeWidth: "3px",
                          strokeLinejoin: "round",
                        }}
                      >
                        {pair.isPythagorean && isCanonical ? `★ (${x},${y})` : `(${x},${y})`}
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
          <div
            className={`absolute top-2.5 left-2.5 px-2.5 py-1 rounded bg-slate-950/92 border text-[11px] font-mono pointer-events-none ${
              hoveredLattice.isPythagorean
                ? "border-amber-400/60 text-amber-100"
                : "border-slate-700 text-slate-200"
            }`}
          >
            {hoveredLattice.isPythagorean && hoveredLattice.pythagoreanC !== null && (
              <span className="text-amber-300 font-bold mr-1.5">
                ★ Terno Pitagórico{hoveredLattice.isPrimitivePythagorean ? " Primitivo" : ""} (r ={" "}
                {hoveredLattice.pythagoreanC}) ·
              </span>
            )}
            ({hoveredLattice.x}, {hoveredLattice.y}) · z = {hoveredLattice.x}
            {hoveredLattice.y >= 0 ? "+" : "−"}
            {Math.abs(hoveredLattice.y)}i · xy = {hoveredLattice.x * hoveredLattice.y} · R ={" "}
            {hoveredLattice.R} (r = {formatSqrt(hoveredLattice.R)})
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
      <div className="px-4 py-2 border-t border-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 font-mono">
        <div className="flex flex-wrap items-center gap-2">
          <span>
            {pairs.length} {pairs.length === 1 ? "circunferência" : "circunferências"}
          </span>
          {pairs.some((p) => p.isPythagorean) && (
            <span className="px-2 py-0.5 rounded bg-amber-500/18 border border-amber-400/50 text-amber-300 text-[11px] font-semibold">
              ★{" "}
              {pairs
                .filter((p) => p.isPythagorean)
                .map((p) => `(${p.d}, ${p.dBar}, ${p.pythagoreanC})`)
                .join(" · ")}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span>Zoom {zoom.toFixed(2)}×</span>
          {zoom !== 1 || pan.x !== 0 || pan.y !== 0 ? (
            <button
              type="button"
              onClick={fitView}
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
