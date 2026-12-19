import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getOrthogonalCircleFamily,
  invertPointInReferenceCircle,
  type OrthogonalCircleItem,
} from "../../math/unifiedArithmeticGeometry";
import { MathView } from "../../components/MathView";
import type { TrianglePoint2D } from "./DivisorGeometry2D";

interface OrthogonalCircleFamilyViewProps {
  n: number;
  selectedPairIndex: number;
  onSelectPairIndex: (idx: number) => void;
  onTrianglePointChange: (pt: TrianglePoint2D) => void;
  en?: boolean;
}

export const OrthogonalCircleFamilyView: React.FC<OrthogonalCircleFamilyViewProps> = ({
  n,
  selectedPairIndex,
  onSelectPairIndex,
  onTrianglePointChange,
  en = false,
}) => {
  const family = useMemo(() => getOrthogonalCircleFamily(n), [n]);
  const activeCircle: OrthogonalCircleItem | undefined =
    family.circles[selectedPairIndex] ?? family.circles[0];

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [hovered, setHovered] = useState<OrthogonalCircleItem | null>(null);

  // Per-layer visibility and opacity controls
  const [showRefCircle, setShowRefCircle] = useState(true);
  const [refOpacity, setRefOpacity] = useState(0.9);
  const [showFamily, setShowFamily] = useState(true);
  const [familyOpacity, setFamilyOpacity] = useState(0.85);
  const [showIntersections, setShowIntersections] = useState(true);
  const [showCenters, setShowCenters] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showLayerControls, setShowLayerControls] = useState(false);

  // Geometric inversion d <-> n/d animation state (u ∈ [0, 1])
  const [invAnimating, setInvAnimating] = useState(false);
  const [invPhase, setInvPhase] = useState(0);

  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef({ active: false, sx: 0, sy: 0, px: 0, py: 0 });

  const width = 620;
  const height = 470;

  // Conformal 1:1 world bounds fitting reference circle (-√n..√n) and outermost circle (0..n)
  const sqrtN = family.referenceRadius;
  const maxX = Math.max(n * 1.08, sqrtN * 1.4, 2.5);
  const minX = -Math.max(sqrtN * 1.25, 1.5);
  const maxY = Math.max(
    sqrtN * 1.35,
    ...family.circles.map((c) => c.r * 1.15),
    1.8
  );
  const centerWorldX = (minX + maxX) / 2;
  const baseScale = Math.min(
    (width - 64) / Math.max(maxX - minX, 1),
    (height - 64) / Math.max(2 * maxY, 1)
  );

  const stateRef = useRef({ zoom, pan, baseScale, centerWorldX });
  stateRef.current = { zoom, pan, baseScale, centerWorldX };

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setInvPhase(0);
    setInvAnimating(false);
  }, [n]);

  useEffect(() => {
    if (!isExpanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isExpanded]);

  // Smooth inversion d <-> n/d animation along the active orthogonal circle
  useEffect(() => {
    if (!invAnimating) return;
    let rafId = 0;
    const t0 = performance.now();
    const duration = 2600;
    const tick = (now: number) => {
      const p = ((now - t0) % duration) / duration;
      // Smooth back-and-forth cosine ease: 0 -> 1 -> 0
      const u = 0.5 - 0.5 * Math.cos(p * Math.PI * 2);
      setInvPhase(u);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [invAnimating]);

  // Non-passive anchor-preserving 1:1 wheel zoom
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
      const { zoom: cz, pan: cp, baseScale: bs, centerWorldX: cwx } = stateRef.current;
      const cs = bs * cz;
      const wx = cwx + cp.x + (mx - width / 2) / cs;
      const wy = cp.y - (my - height / 2) / cs;
      const delta = e.deltaMode === 1 ? e.deltaY * 22 : e.deltaY;
      const factor = Math.max(0.75, Math.min(1.35, Math.exp(-delta * 0.0018)));
      const nz = Math.max(0.35, Math.min(40, cz * factor));
      const ns = bs * nz;
      setZoom(nz);
      setPan({
        x: wx - cwx - (mx - width / 2) / ns,
        y: wy + (my - height / 2) / ns,
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [isExpanded]);

  const scale = baseScale * zoom;
  const sx = useCallback(
    (x: number) => width / 2 + (x - centerWorldX - pan.x) * scale,
    [centerWorldX, pan.x, scale]
  );
  const sy = useCallback(
    (y: number) => height / 2 - (y - pan.y) * scale,
    [pan.y, scale]
  );

  // Nice 1:1 grid step
  const gridStep = useMemo(() => {
    const raw = 56 / scale;
    const pow10 = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-6))));
    const norm = raw / pow10;
    const nice = norm <= 1.2 ? 1 : norm <= 2.4 ? 2 : norm <= 5.5 ? 5 : 10;
    return nice * pow10;
  }, [scale]);

  const visHalfW = width / (2 * scale);
  const visHalfH = height / (2 * scale);
  const gX0 = Math.floor((centerWorldX + pan.x - visHalfW) / gridStep) * gridStep;
  const gX1 = Math.ceil((centerWorldX + pan.x + visHalfW) / gridStep) * gridStep;
  const gY0 = Math.floor((pan.y - visHalfH) / gridStep) * gridStep;
  const gY1 = Math.ceil((pan.y + visHalfH) / gridStep) * gridStep;

  const gridXs: number[] = [];
  for (let x = gX0; x <= gX1 + gridStep * 1e-6; x += gridStep) gridXs.push(Number(x.toPrecision(10)));
  const gridYs: number[] = [];
  for (let y = gY0; y <= gY1 + gridStep * 1e-6; y += gridStep) gridYs.push(Number(y.toPrecision(10)));

  // Animated inversion point on the active orthogonal circle:
  // Angle θ goes from π (point (a, 0)) along upper arc to 0 (point (b, 0)),
  // and its inverse I_n(P) travels simultaneously from (b, 0) along upper arc to (a, 0) on the SAME circle!
  const invPair = useMemo(() => {
    if (!activeCircle || activeCircle.isDegenerate) return null;
    const theta = Math.PI * (1 - invPhase);
    const px = activeCircle.c + activeCircle.r * Math.cos(theta);
    const py = activeCircle.r * Math.sin(theta);
    const inv = invertPointInReferenceCircle(px, py, n);
    return { p: { x: px, y: py }, q: inv };
  }, [activeCircle, invPhase, n]);

  const t = (pt: string, eng: string) => (en ? eng : pt);

  const exportSVG = () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `orthogonal-circles-n${n}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderCard = (expanded: boolean) => (
    <div
      data-testid="orthogonal-circle-family-view"
      className={`bg-[#0e121b] border border-slate-800/90 rounded-xl flex flex-col overflow-hidden ${
        expanded ? "w-full h-full" : ""
      }`}
    >
      {/* Header */}
      <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-slate-100">
            {t("Família de Circunferências Ortogonais", "Orthogonal Circle Family")}
          </span>
          <span className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/35">
            (x − c)² + y² = r² · c² − r² = {n}
          </span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-800">
            1:1
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 text-[11px] font-mono">
          <button
            type="button"
            disabled={!activeCircle || activeCircle.isDegenerate}
            onClick={() => setInvAnimating((v) => !v)}
            className={`px-2 py-0.5 rounded border cursor-pointer transition disabled:opacity-35 ${
              invAnimating
                ? "bg-amber-500/20 text-amber-200 border-amber-400/60 font-semibold"
                : "bg-teal-500/15 text-teal-200 border-teal-500/40 hover:bg-teal-500/25"
            }`}
            title={t("Animar inversão geométrica d ↔ n/d na circunferência de referência", "Animate geometric inversion d ↔ n/d")}
          >
            {invAnimating ? "⏸ d ↔ n/d" : "▶ d ↔ n/d"}
          </button>
          <button
            type="button"
            onClick={() => setShowLayerControls((v) => !v)}
            className={`px-2 py-0.5 rounded border cursor-pointer transition ${
              showLayerControls
                ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/45"
                : "bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600"
            }`}
          >
            {t("Camadas", "Layers")}
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:text-cyan-300 cursor-pointer"
            title={t("Enquadrar 1:1", "Fit 1:1")}
          >
            ⌖
          </button>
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
            title={expanded ? t("Fechar tela cheia", "Exit fullscreen") : t("Tela cheia", "Fullscreen")}
          >
            {expanded ? "✕" : "⤢"}
          </button>
        </div>
      </div>

      {/* Collapsible Layer Visibility & Opacity Controls */}
      {showLayerControls && (
        <div className="px-3.5 py-2 bg-slate-950/75 border-b border-slate-800/70 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-mono text-slate-300">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showRefCircle} onChange={(e) => setShowRefCircle(e.target.checked)} className="accent-teal-400" />
            <span>x²+y²={n}</span>
            <input
              type="range"
              min={0.15}
              max={1}
              step={0.05}
              value={refOpacity}
              onChange={(e) => setRefOpacity(parseFloat(e.target.value))}
              className="w-14 accent-teal-400"
              aria-label="Opacidade círculo de referência"
            />
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showFamily} onChange={(e) => setShowFamily(e.target.checked)} className="accent-cyan-400" />
            <span>{t("Família (c,r)", "Family (c,r)")}</span>
            <input
              type="range"
              min={0.15}
              max={1}
              step={0.05}
              value={familyOpacity}
              onChange={(e) => setFamilyOpacity(parseFloat(e.target.value))}
              className="w-14 accent-cyan-400"
              aria-label="Opacidade família de circunferências"
            />
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showIntersections} onChange={(e) => setShowIntersections(e.target.checked)} className="accent-amber-400" />
            <span>{t("Ortogonalidade 90°", "90° Orthogonality")}</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showCenters} onChange={(e) => setShowCenters(e.target.checked)} className="accent-sky-400" />
            <span>{t("Centros & Raios", "Centers & Radii")}</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showLabels} onChange={(e) => setShowLabels(e.target.checked)} className="accent-slate-400" />
            <span>{t("Rótulos", "Labels")}</span>
          </label>
        </div>
      )}

      {/* Interactive 1:1 Conformal SVG Stage */}
      <div
        ref={wrapRef}
        className={`relative bg-[#060919] select-none overflow-hidden ${
          expanded ? "flex-1" : "aspect-[620/440] w-full"
        }`}
        style={{ touchAction: "none" }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full block"
          style={{ cursor: isDragging ? "grabbing" : "grab" }}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            dragRef.current = { active: true, sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
            setIsDragging(true);
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active) return;
            const dx = e.clientX - dragRef.current.sx;
            const dy = e.clientY - dragRef.current.sy;
            setPan({
              x: dragRef.current.px - dx / scale,
              y: dragRef.current.py + dy / scale,
            });
          }}
          onPointerUp={() => {
            dragRef.current.active = false;
            setIsDragging(false);
          }}
          onPointerCancel={() => {
            dragRef.current.active = false;
            setIsDragging(false);
          }}
        >
          <rect width={width} height={height} fill="#060919" />

          {/* 1:1 Grid */}
          {gridXs.map((x) => (
            <line
              key={`gx-${x}`}
              x1={sx(x)}
              y1={0}
              x2={sx(x)}
              y2={height}
              stroke={Math.abs(x) < 1e-9 ? "rgba(148,163,184,0.45)" : "rgba(148,163,184,0.08)"}
              strokeWidth={Math.abs(x) < 1e-9 ? 1.2 : 0.7}
            />
          ))}
          {gridYs.map((y) => (
            <line
              key={`gy-${y}`}
              x1={0}
              y1={sy(y)}
              x2={width}
              y2={sy(y)}
              stroke={Math.abs(y) < 1e-9 ? "rgba(148,163,184,0.45)" : "rgba(148,163,184,0.08)"}
              strokeWidth={Math.abs(y) < 1e-9 ? 1.2 : 0.7}
            />
          ))}

          {/* Axis ticks */}
          <g fontSize="9.5" fontFamily="'JetBrains Mono', monospace" fill="#94a3b8" pointerEvents="none">
            {gridXs.map((x) => {
              const px = sx(x);
              if (Math.abs(x) < 1e-9 || px < 20 || px > width - 20) return null;
              return (
                <text key={`tx-${x}`} x={px} y={Math.min(height - 8, Math.max(16, sy(0) + 14))} textAnchor="middle">
                  {Number(x.toFixed(2))}
                </text>
              );
            })}
            {gridYs.map((y) => {
              const py = sy(y);
              if (Math.abs(y) < 1e-9 || py < 16 || py > height - 18) return null;
              return (
                <text key={`ty-${y}`} x={Math.max(26, Math.min(width - 8, sx(0) - 6))} y={py + 3} textAnchor="end">
                  {Number(y.toFixed(2))}
                </text>
              );
            })}
          </g>

          {/* Reference Circle x^2 + y^2 = n (centered at origin, radius √n) */}
          {showRefCircle && (
            <g opacity={refOpacity}>
              <circle
                cx={sx(0)}
                cy={sy(0)}
                r={sqrtN * scale}
                fill="rgba(45, 212, 191, 0.05)"
                stroke="#2dd4bf"
                strokeWidth={2}
                strokeDasharray="6 4"
              />
              {showLabels && (() => {
                const rawX = sx(0) - sqrtN * scale * 0.72;
                const clamped = rawX < 130;
                return (
                  <text
                    x={clamped ? 12 : rawX}
                    y={Math.max(18, sy(0) - sqrtN * scale * 0.72 - 6)}
                    textAnchor={clamped ? "start" : "end"}
                    fill="#5eead4"
                    fontSize="10"
                    fontWeight="600"
                    fontFamily="'JetBrains Mono', monospace"
                    style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
                  >
                    x² + y² = {n} (r = √{n})
                  </text>
                );
              })()}
            </g>
          )}

          {/* Orthogonal Circle Family (x - c)^2 + y^2 = r^2 */}
          {showFamily &&
            family.circles.map((circ) => {
              const isSel = activeCircle?.pairIndex === circ.pairIndex;
              const col = circ.isPythagorean ? "#fde047" : circ.color;
              const cxPx = sx(circ.c);
              const cyPx = sy(0);

              if (circ.isDegenerate) {
                // Explicit degenerate point circle at (√n, 0) with r = 0
                return (
                  <g
                    key={`deg-${circ.a}`}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectPairIndex(circ.pairIndex);
                      onTrianglePointChange({ x: circ.a, y: circ.b });
                    }}
                    onMouseEnter={() => setHovered(circ)}
                    onMouseLeave={() => setHovered(null)}
                  >
                    <circle
                      cx={cxPx}
                      cy={cyPx}
                      r={isSel ? 11 : 8}
                      fill="rgba(163, 230, 53, 0.18)"
                      stroke="#a3e635"
                      strokeWidth={1.8}
                      strokeDasharray="2 2"
                    />
                    <circle cx={cxPx} cy={cyPx} r={4} fill="#a3e635" stroke="#060919" strokeWidth={1.2} />
                    {showLabels && (
                      <text
                        x={cxPx + 10}
                        y={cyPx - 12}
                        fill="#bef264"
                        fontSize="10"
                        fontWeight="700"
                        fontFamily="'JetBrains Mono', monospace"
                        style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
                      >
                        ({circ.a},{circ.b}) r=0 (degenerada)
                      </text>
                    )}
                  </g>
                );
              }

              const rPx = circ.r * scale;
              return (
                <g
                  key={`oc-${circ.a}-${circ.b}`}
                  opacity={isSel ? 1 : familyOpacity * 0.72}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectPairIndex(circ.pairIndex);
                    onTrianglePointChange({ x: circ.a, y: circ.b });
                  }}
                  onMouseEnter={() => setHovered(circ)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <circle
                    cx={cxPx}
                    cy={cyPx}
                    r={rPx}
                    fill={isSel ? `${col}12` : "none"}
                    stroke={col}
                    strokeWidth={isSel ? 2.4 : 1.4}
                  />
                  {/* Divisor endpoints (a, 0) and (b, 0) on x-axis */}
                  <circle cx={sx(circ.a)} cy={cyPx} r={isSel ? 4.4 : 3} fill={col} stroke="#060919" strokeWidth={1} />
                  <circle cx={sx(circ.b)} cy={cyPx} r={isSel ? 4.4 : 3} fill={col} stroke="#060919" strokeWidth={1} />

                  {showCenters && (
                    <>
                      <circle cx={cxPx} cy={cyPx} r={isSel ? 4 : 2.6} fill={isSel ? "#ffffff" : col} stroke="#060919" strokeWidth={1} />
                      {isSel && (
                        <line
                          x1={cxPx}
                          y1={cyPx}
                          x2={sx(circ.b)}
                          y2={cyPx}
                          stroke={col}
                          strokeWidth={1.6}
                          strokeDasharray="3 3"
                          pointerEvents="none"
                        />
                      )}
                    </>
                  )}

                  {showLabels && isSel && (
                    <g fontFamily="'JetBrains Mono', monospace" fontSize="10" pointerEvents="none">
                      <text
                        x={sx(circ.a)}
                        y={cyPx + 24}
                        textAnchor="middle"
                        fill={col}
                        fontWeight="700"
                        style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
                      >
                        a={circ.a}
                      </text>
                      <text
                        x={sx(circ.b)}
                        y={cyPx + 24}
                        textAnchor="middle"
                        fill={col}
                        fontWeight="700"
                        style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
                      >
                        b={circ.b}
                      </text>
                      <text
                        x={cxPx}
                        y={cyPx - rPx - 6}
                        textAnchor="middle"
                        fill={col}
                        fontWeight="700"
                        style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
                      >
                        c={circ.c} · r={circ.r}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

          {/* Orthogonal Intersection Points & 90° Right-Angle Triangle for Active Non-Degenerate Circle */}
          {showIntersections &&
            activeCircle &&
            !activeCircle.isDegenerate &&
            (() => {
              const [ix, iy] = activeCircle.intersections[0];
              const ixPx = sx(ix);
              const iyPx = sy(iy);
              const iyNegPx = sy(-iy);
              const oxPx = sx(0);
              const oyPx = sy(0);
              const cxPx = sx(activeCircle.c);

              // Unit vectors along the two perpendicular radii at (ix, iy) for crisp 90° square marker
              const u1x = (oxPx - ixPx) / Math.max(1, Math.hypot(oxPx - ixPx, oyPx - iyPx));
              const u1y = (oyPx - iyPx) / Math.max(1, Math.hypot(oxPx - ixPx, oyPx - iyPx));
              const u2x = (cxPx - ixPx) / Math.max(1, Math.hypot(cxPx - ixPx, oyPx - iyPx));
              const u2y = (oyPx - iyPx) / Math.max(1, Math.hypot(cxPx - ixPx, oyPx - iyPx));
              const sq = 10;
              const p1x = ixPx + u1x * sq;
              const p1y = iyPx + u1y * sq;
              const p2x = p1x + u2x * sq;
              const p2y = p1y + u2y * sq;
              const p3x = ixPx + u2x * sq;
              const p3y = iyPx + u2y * sq;

              return (
                <g pointerEvents="none">
                  {/* Right triangle (0,0) - (ix, iy) - (c, 0) demonstrating √n² + r² = c² */}
                  <polygon
                    points={`${oxPx},${oyPx} ${ixPx},${iyPx} ${cxPx},${oyPx}`}
                    fill="rgba(251, 191, 36, 0.12)"
                    stroke="#fbbf24"
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                  />
                  {/* Exact 90° orthogonality marker */}
                  <polyline
                    points={`${p1x.toFixed(1)},${p1y.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)} ${p3x.toFixed(1)},${p3y.toFixed(1)}`}
                    fill="none"
                    stroke="#fde047"
                    strokeWidth={1.6}
                  />
                  <circle cx={ixPx} cy={iyPx} r={4.8} fill="#fbbf24" stroke="#060919" strokeWidth={1.4} />
                  <circle cx={ixPx} cy={iyNegPx} r={3.8} fill="#fbbf24" opacity={0.7} stroke="#060919" strokeWidth={1.2} />
                  {showLabels && (
                    <text
                      x={ixPx + 8}
                      y={iyPx - 8}
                      fill="#fde047"
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="'JetBrains Mono', monospace"
                      style={{ paintOrder: "stroke fill", stroke: "#060919", strokeWidth: "3px" }}
                    >
                      90° ({ix.toFixed(2)}, {iy.toFixed(2)})
                    </text>
                  )}
                </g>
              );
            })()}

          {/* Animated Inversion Pair P <-> I_n(P) on the Active Orthogonal Circle */}
          {invPair && invPair.q && (
            <g pointerEvents="none">
              <line
                x1={sx(0)}
                y1={sy(0)}
                x2={sx(invPair.q.x)}
                y2={sy(invPair.q.y)}
                stroke="rgba(244, 114, 182, 0.55)"
                strokeWidth={1.2}
                strokeDasharray="3 3"
              />
              <circle cx={sx(invPair.p.x)} cy={sy(invPair.p.y)} r={5.5} fill="#38bdf8" stroke="#ffffff" strokeWidth={1.5} />
              <circle cx={sx(invPair.q.x)} cy={sy(invPair.q.y)} r={5.5} fill="#f472b6" stroke="#ffffff" strokeWidth={1.5} />
            </g>
          )}

          {/* Origin */}
          <circle cx={sx(0)} cy={sy(0)} r={3.5} fill="#f8fafc" pointerEvents="none" />
        </svg>

        {/* Hover tooltip */}
        {hovered && (
          <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded bg-slate-950/92 border border-slate-700 text-[10.5px] font-mono text-slate-200 pointer-events-none">
            ({hovered.a}, {hovered.b}) · c = {hovered.c} · r = {hovered.r} · c² − r² = {n}{" "}
            {hovered.isDegenerate ? "· Degenerada (a = b)" : `· x_int = ${hovered.intersectionX.toFixed(3)}`}
          </div>
        )}
      </div>

      {/* Exact Algebraic & Orthogonality Summary Footer */}
      {activeCircle && (
        <div className="px-4 py-2.5 border-t border-slate-800/70 bg-[#0a0d14] space-y-1.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <MathView
              math={
                activeCircle.isDegenerate
                  ? `(x - ${activeCircle.c})^2 + y^2 = 0 \\quad (\\text{circunferência degenerada em } (\\sqrt{${n}}, 0))`
                  : `(x - ${activeCircle.c})^2 + y^2 = ${activeCircle.r}^2 \\;\\Longleftrightarrow\\; x^2 + y^2 - ${2 * activeCircle.c}x + ${n} = 0`
              }
              className="text-cyan-200 text-xs"
            />
            <span className="font-mono text-[11px] text-emerald-300">
              {activeCircle.exactIdentityHolds ? "✓ BigInt: (2c)² − (2r)² = 4n" : ""}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-slate-400">
            <span>
              {activeCircle.isDegenerate
                ? t(
                    `Caso degenerado: a = b = ${activeCircle.a} ⇒ r = 0, tangente ao círculo de referência em (${activeCircle.a}, 0).`,
                    `Degenerate case: a = b = ${activeCircle.a} ⇒ r = 0, tangent point on reference circle at (${activeCircle.a}, 0).`
                  )
                : t(
                    `Ortogonalidade verificada: c² = r² + n ⇒ (x_int, y_int) · (x_int − c, y_int) = ${activeCircle.orthogonalityDot.toExponential(1)} (90°).`,
                    `Verified orthogonality: c² = r² + n ⇒ radial dot = ${activeCircle.orthogonalityDot.toExponential(1)} (90°).`
                  )}
            </span>
            <span className="text-amber-300">
              t = ½ ln({activeCircle.b}/{activeCircle.a}) = {activeCircle.t.toFixed(4)}
            </span>
          </div>
        </div>
      )}
    </div>
  );

  if (isExpanded) {
    return (
      <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md p-4">
        {renderCard(true)}
      </div>
    );
  }
  return renderCard(false);
};
