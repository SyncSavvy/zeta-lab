import React, { useMemo, useRef, useState, useEffect, useCallback } from "react";
import { getCircles, getIntegerPoints, getDivisores } from "../math/divisor";

type CircleDivisorPlotProps = {
  n: number;
};

const COLORS = [
  "#B6DB00",
  "#E5F0FE",
  "#4B75FF",
  "#FF94DB",
  "#566700",
  "#F59E0B",
  "#00D4FF",
  "#A855F7",
];

interface PointData {
  x: number;
  y: number;
  r2: number;
  radius: number;
  color: string;
  circleA: number;
  circleB: number;
  isDirectDivisor: boolean;
}

export function CircleDivisorPlot({ n }: CircleDivisorPlotProps) {
  const circles = useMemo(() => getCircles(n), [n]);
  const divisores = useMemo(() => getDivisores(n), [n]);

  const width = 700;
  const height = 700;

  const maxRadius = Math.max(
    ...circles.map((circle) => circle.radius),
    1
  );

  const initialRange = maxRadius + 2;

  // View state: Pan & Zoom
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hoveredPoint, setHoveredPoint] = useState<PointData | null>(null);
  const [selectedPoint, setSelectedPoint] = useState<PointData | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Ativação da Cruz e Modo Tela Cheia
  const [showCross, setShowCross] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);

  const minSliderX = 0.5;
  const maxSliderX = Math.max(n + 1, Math.ceil(maxRadius) + 2);

  // Posição de x ao longo da hipérbole y = n/x
  const [sliderX, setSliderX] = useState<number>(() => {
    return Number(Math.sqrt(n).toFixed(2));
  });

  const sliderY = sliderX !== 0 ? n / sliderX : 0;

  const containerRef = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const panStartRef = useRef({ x: 0, y: 0 });
  const isDraggingRef = useRef(false);
  const isDraggingARef = useRef(false);

  const baseScale = Math.min(width, height) / (2 * initialRange);
  const scale = baseScale * zoom;

  const cx = width / 2;
  const cy = height / 2;

  // Ref mutável para sincronizar transforms e listeners nativos
  const stateRef = useRef({
    zoom: 1,
    pan: { x: 0, y: 0 },
    baseScale,
    width,
    height,
    cx,
    cy,
    minSliderX,
    maxSliderX,
    scale,
  });

  useEffect(() => {
    stateRef.current = {
      zoom,
      pan,
      baseScale,
      width,
      height,
      cx,
      cy,
      minSliderX,
      maxSliderX,
      scale,
    };
  }, [zoom, pan, baseScale, width, height, cx, cy, minSliderX, maxSliderX, scale]);

  // Reset de transformações e posição de A quando n muda
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setHoveredPoint(null);
    setSelectedPoint(null);
    const initialX = Number(Math.sqrt(n).toFixed(2));
    setSliderX(initialX);
    stateRef.current.zoom = 1;
    stateRef.current.pan = { x: 0, y: 0 };
  }, [n]);

  // Tecla Escape para fechar Modo Tela Cheia
  useEffect(() => {
    if (!isExpanded) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setIsExpanded(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isExpanded]);

  const screenX = useCallback(
    (x: number) => {
      return cx + (x - pan.x) * scale;
    },
    [cx, pan.x, scale]
  );

  const screenY = useCallback(
    (y: number) => {
      return cy - (y - pan.y) * scale;
    },
    [cy, pan.y, scale]
  );

  /* ─── Listener Nativo de Wheel com { passive: false } (Zero conflito de scroll) ─── */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const mouseX = ((e.clientX - rect.left) / rect.width) * width;
      const mouseY = ((e.clientY - rect.top) / rect.height) * height;

      const { zoom: currZoom, pan: currPan, baseScale: currBaseScale, cx: currentCx, cy: currentCy } = stateRef.current;
      const currentScale = currBaseScale * currZoom;
      if (currentScale <= 0) return;

      const worldX = currPan.x + (mouseX - currentCx) / currentScale;
      const worldY = currPan.y - (mouseY - currentCy) / currentScale;

      const delta = e.deltaMode === 1 ? e.deltaY * 22 : e.deltaY;
      const rawFactor = Math.exp(-delta * 0.0018);
      const factor = Math.max(0.75, Math.min(1.35, rawFactor));

      const minZoom = 0.15;
      const maxZoom = 60;
      const newZoom = Math.max(minZoom, Math.min(maxZoom, currZoom * factor));

      if (newZoom === currZoom) return;

      const newScale = currBaseScale * newZoom;

      const newPanX = worldX - (mouseX - currentCx) / newScale;
      const newPanY = worldY + (mouseY - currentCy) / newScale;

      const nextPan = { x: newPanX, y: newPanY };

      stateRef.current.zoom = newZoom;
      stateRef.current.pan = nextPan;

      setZoom(newZoom);
      setPan(nextPan);
    };

    container.addEventListener("wheel", handleNativeWheel, { passive: false });

    return () => {
      container.removeEventListener("wheel", handleNativeWheel);
    };
  }, [width, height, isExpanded]);

  /* ─── Arraste do Plano com Pointer Capture ─── */
  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    if (isDraggingARef.current) return;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // fallback
    }
    isDraggingRef.current = true;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    panStartRef.current = { ...stateRef.current.pan };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isDraggingARef.current) {
      handlePointADragMove(e.clientX);
      return;
    }

    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;

    const currentScale = stateRef.current.baseScale * stateRef.current.zoom;
    if (currentScale <= 0) return;

    const worldDx = dx / currentScale;
    const worldDy = dy / currentScale;

    const nextPan = {
      x: panStartRef.current.x - worldDx,
      y: panStartRef.current.y + worldDy,
    };

    stateRef.current.pan = nextPan;
    setPan(nextPan);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isDraggingARef.current) {
      isDraggingARef.current = false;
    }
    if (isDraggingRef.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // fallback
      }
      isDraggingRef.current = false;
      setIsDragging(false);
    }
  };

  /* ─── Arraste Direto do Ponto A sobre a Hipérbole ─── */
  const handlePointADragMove = (clientX: number) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width === 0) return;

    const mouseX = ((clientX - rect.left) / rect.width) * width;
    const currentScale = stateRef.current.baseScale * stateRef.current.zoom;
    if (currentScale <= 0) return;

    const worldX = stateRef.current.pan.x + (mouseX - stateRef.current.cx) / currentScale;
    const clampedX = Math.max(stateRef.current.minSliderX, Math.min(stateRef.current.maxSliderX, worldX));
    setSliderX(Number(clampedX.toFixed(2)));
  };

  const handlePointADown = (e: React.PointerEvent<SVGElement>) => {
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    isDraggingARef.current = true;
  };

  const handlePointAUp = (e: React.PointerEvent<SVGElement>) => {
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    isDraggingARef.current = false;
  };

  function resetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSelectedPoint(null);
    stateRef.current.zoom = 1;
    stateRef.current.pan = { x: 0, y: 0 };
  }

  const visibleRange = Math.max(width, height) / (2 * scale);
  const gridStartX = Math.floor(pan.x - visibleRange);
  const gridEndX = Math.ceil(pan.x + visibleRange);
  const gridStartY = Math.floor(pan.y - visibleRange);
  const gridEndY = Math.ceil(pan.y + visibleRange);

  // Dynamic grid step based on zoom
  const step = scale > 80 ? 1 : scale > 30 ? 2 : scale > 10 ? 5 : scale > 3 ? 10 : 25;

  // Memoized: Pontos inteiros não recalculam durante zoom ou pan
  const circlePoints = useMemo(() => {
    return circles.map((circle) => ({
      circle,
      points: getIntegerPoints(circle.r2),
    }));
  }, [circles]);

  /* ─── Identificação de Interseção Próxima com Divisor ─── */
  const nearestDivisor = useMemo(() => {
    for (const d of divisores) {
      if (Math.abs(sliderX - d) <= 0.15) {
        const complement = n / d;
        const r2 = d * d + complement * complement;
        return {
          d,
          complement,
          r2,
          radius: Math.sqrt(r2),
          isExact: Math.abs(sliderX - d) < 0.03,
        };
      }
    }
    return null;
  }, [sliderX, divisores, n]);

  /* ─── Traçado da Função Hiperbólica y = n/x (Quadrantes 1 e 3) ─── */
  const hyperbolaPaths = useMemo(() => {
    const vRange = Math.max(width, height) / (2 * scale);
    const worldXMin = pan.x - vRange * 1.6;
    const worldXMax = pan.x + vRange * 1.6;
    const worldYMin = pan.y - vRange * 1.6;
    const worldYMax = pan.y + vRange * 1.6;

    const numSamples = 160;

    // Ramo 1: Quadrante 1 (x > 0, y > 0)
    const effectiveYMax = Math.max(25, worldYMax * 1.5);
    const q1Start = Math.max(0.015, n / effectiveYMax);
    const q1End = Math.max(q1Start + 0.1, Math.max(n * 2.5, worldXMax * 1.5));

    let q1D = "";
    if (q1End > q1Start && effectiveYMax > 0) {
      for (let i = 0; i <= numSamples; i++) {
        const t = i / numSamples;
        const x = q1Start * Math.pow(q1End / q1Start, t);
        const y = n / x;
        const sx = screenX(x);
        const sy = screenY(y);

        if (i === 0) {
          q1D += `M ${sx.toFixed(1)} ${sy.toFixed(1)}`;
        } else {
          q1D += ` L ${sx.toFixed(1)} ${sy.toFixed(1)}`;
        }
      }
    }

    // Ramo 2: Quadrante 3 (x < 0, y < 0)
    let q3D = "";
    if (q1End > q1Start) {
      for (let i = 0; i <= numSamples; i++) {
        const t = i / numSamples;
        const x = -(q1End * Math.pow(q1Start / q1End, t));
        const y = n / x;
        const sx = screenX(x);
        const sy = screenY(y);

        if (i === 0) {
          q3D += `M ${sx.toFixed(1)} ${sy.toFixed(1)}`;
        } else {
          q3D += ` L ${sx.toFixed(1)} ${sy.toFixed(1)}`;
        }
      }
    }

    return { q1: q1D, q3: q3D };
  }, [width, height, scale, pan.x, pan.y, n, screenX, screenY]);

  /* ─── Informações Matemáticas do Ponto Ativo (Sintético e Preciso) ─── */
  const activePoint = hoveredPoint || selectedPoint;

  const activeStats = useMemo(() => {
    if (!activePoint) return null;
    const { x, y, r2, isDirectDivisor, color } = activePoint;
    const absX = Math.abs(x);
    const absY = Math.abs(y);
    const product = absX * absY;

    // Inteiro de Gauss z = x + yi
    let gaussStr = `${x}`;
    if (y === 1) gaussStr = x === 0 ? "i" : `${x}+i`;
    else if (y === -1) gaussStr = x === 0 ? "-i" : `${x}-i`;
    else if (y > 0) gaussStr = x === 0 ? `${y}i` : `${x}+${y}i`;
    else if (y < 0) gaussStr = x === 0 ? `${y}i` : `${x}-${Math.abs(y)}i`;

    // Ângulo polar
    let deg = (Math.atan2(y, x) * 180) / Math.PI;
    if (deg < 0) deg += 360;

    // Raio geométrico r = √R
    const sqrtR2 = Math.sqrt(r2);
    const isExactInt = Number.isInteger(sqrtR2);
    const radiusStr = isExactInt ? `${sqrtR2}` : `√${r2}`;

    // Rótulo sintético
    let relationship = "";
    let badgeColor = "";
    if (isDirectDivisor) {
      relationship = `★ Par Canônico`;
      badgeColor = "bg-amber-500/20 text-amber-300 border-amber-500/50";
    } else if (absX === 0 || absY === 0) {
      relationship = "○ Eixo";
      badgeColor = "bg-zinc-800 text-zinc-300 border-zinc-700";
    } else {
      relationship = `◈ Gauss`;
      badgeColor = "bg-cyan-500/20 text-cyan-300 border-cyan-500/40";
    }

    return {
      x,
      y,
      r2,
      radiusStr,
      gaussStr,
      deg: deg.toFixed(1),
      product,
      relationship,
      badgeColor,
      color,
    };
  }, [activePoint]);

  // Coordenadas em tela do ponto A e das retas ortogonais
  const pointScreenX = screenX(sliderX);
  const pointScreenY = screenY(sliderY);

  // Posição segura do distintivo flutuante de A (proporções calibradas)
  const badgeWidth = nearestDivisor ? 245 : 205;
  const badgeHeight = nearestDivisor ? 70 : 54;
  let floatingBadgeX = pointScreenX + 18;
  let floatingBadgeY = pointScreenY - badgeHeight - 14;

  if (floatingBadgeX + badgeWidth > width - 15) {
    floatingBadgeX = pointScreenX - badgeWidth - 18;
  }
  if (floatingBadgeY < 20) {
    floatingBadgeY = pointScreenY + 20;
  }

  /* ─── Renderizador do Gráfico SVG e Controles Embutidos ─── */
  const renderCanvas = (inFullScreenModal: boolean) => (
    <div
      ref={containerRef}
      className={`relative overflow-hidden border border-zinc-800 bg-[#000422]/95 shadow-2xl select-none w-full ${
        inFullScreenModal ? "flex-1 h-full rounded-b-2xl border-t-0" : "rounded-2xl"
      }`}
      style={{
        touchAction: "none",
      }}
    >
      {/* BOTÕES DISCRETOS NO TOPO DIREITO DO GRÁFICO */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShowCross(!showCross)}
          className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition cursor-pointer border flex items-center gap-1 shadow-md backdrop-blur-md ${
            showCross
              ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/50 hover:bg-cyan-500/30"
              : "bg-zinc-900/90 text-zinc-400 border-zinc-700/80 hover:bg-zinc-800 hover:text-white"
          }`}
          title={showCross ? "Ocultar a cruz ortogonal da hipérbole" : "Ativar a cruz ortogonal da hipérbole"}
        >
          <span>{showCross ? "✛ Cruz" : "✛ Cruz"}</span>
        </button>

        {!inFullScreenModal ? (
          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-700/80 transition cursor-pointer shadow-md backdrop-blur-md flex items-center gap-1"
            title="Expandir para modo tela cheia"
          >
            <span>⛶</span>
            <span className="hidden sm:inline">Tela Cheia</span>
          </button>
        ) : null}
      </div>

      <svg
        width="100%"
        viewBox={`0 0 ${width} ${height}`}
        className="select-none block"
        style={{
          height: inFullScreenModal ? "100%" : "550px",
          cursor: isDragging ? "grabbing" : "grab",
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <defs>
          <radialGradient id="originGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="targetGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
          </radialGradient>
          <filter id="hyperbolaGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="#10b981" floodOpacity="0.65" />
          </filter>
        </defs>

        {/* ============================= */}
        {/* GRID VERTICAL (13px)          */}
        {/* ============================= */}
        {Array.from(
          { length: Math.ceil((gridEndX - gridStartX) / step) + 1 },
          (_, i) => {
            const x = Math.floor(gridStartX / step) * step + i * step;
            const sx = screenX(x);

            if (sx < -50 || sx > width + 50) return null;

            return (
              <g key={`x-${x}`}>
                <line
                  x1={sx}
                  y1={0}
                  x2={sx}
                  y2={height}
                  stroke={x === 0 ? "#71717a" : "#1b1b2d"}
                  strokeWidth={x === 0 ? 1.5 : 0.6}
                  strokeDasharray={x === 0 ? "" : "3,3"}
                />
                {x !== 0 && (
                  <text
                    x={sx + 4}
                    y={screenY(0) > height - 20 ? height - 10 : screenY(0) < 20 ? 20 : screenY(0) - 6}
                    fill="#8e8e9a"
                    fontSize="13"
                    fontWeight="600"
                    fontFamily="monospace"
                    style={{
                      paintOrder: "stroke fill",
                      stroke: "#000422",
                      strokeWidth: "2.5px",
                    }}
                  >
                    {x}
                  </text>
                )}
              </g>
            );
          }
        )}

        {/* ============================= */}
        {/* GRID HORIZONTAL (13px)        */}
        {/* ============================= */}
        {Array.from(
          { length: Math.ceil((gridEndY - gridStartY) / step) + 1 },
          (_, i) => {
            const y = Math.floor(gridStartY / step) * step + i * step;
            const sy = screenY(y);

            if (sy < -50 || sy > height + 50) return null;

            return (
              <g key={`y-${y}`}>
                <line
                  x1={0}
                  y1={sy}
                  x2={width}
                  y2={sy}
                  stroke={y === 0 ? "#71717a" : "#1b1b2d"}
                  strokeWidth={y === 0 ? 1.5 : 0.6}
                  strokeDasharray={y === 0 ? "" : "3,3"}
                />
                {y !== 0 && (
                  <text
                    x={screenX(0) < 22 ? 10 : screenX(0) > width - 38 ? width - 38 : screenX(0) + 6}
                    y={sy - 4}
                    fill="#8e8e9a"
                    fontSize="13"
                    fontWeight="600"
                    fontFamily="monospace"
                    style={{
                      paintOrder: "stroke fill",
                      stroke: "#000422",
                      strokeWidth: "2.5px",
                    }}
                  >
                    {y}
                  </text>
                )}
              </g>
            );
          }
        )}

        {/* EIXO X */}
        <line
          x1={0}
          y1={screenY(0)}
          x2={width}
          y2={screenY(0)}
          stroke="#a1a1aa"
          strokeWidth={1.5}
        />

        {/* EIXO Y */}
        <line
          x1={screenX(0)}
          y1={0}
          x2={screenX(0)}
          y2={height}
          stroke="#a1a1aa"
          strokeWidth={1.5}
        />

        {/* ============================= */}
        {/* CÍRCULOS DOS DIVISORES (15px) */}
        {/* ============================= */}
        {circles.map((circle, index) => {
          const color = COLORS[index % COLORS.length];
          const angle45 = Math.SQRT1_2;
          const labelX = screenX(circle.radius * angle45);
          const labelY = screenY(circle.radius * angle45);

          const isHighlightedCircle = showCross && nearestDivisor?.r2 === circle.r2;

          return (
            <g key={`${circle.r2}-${index}`}>
              <circle
                cx={screenX(0)}
                cy={screenY(0)}
                r={circle.radius * scale}
                fill="none"
                stroke={isHighlightedCircle ? "#fbbf24" : color}
                strokeWidth={isHighlightedCircle ? 3.5 : 2}
                opacity={isHighlightedCircle ? 1 : 0.85}
              />

              {/* Distintivo com tipografia balanceada (15px) */}
              <g transform={`translate(${labelX}, ${labelY - 18})`}>
                <rect
                  x={-3}
                  y={-18}
                  width={185}
                  height={27}
                  rx={6}
                  fill="#060618"
                  fillOpacity={0.93}
                  stroke={isHighlightedCircle ? "#fbbf24" : color}
                  strokeWidth={isHighlightedCircle ? 2 : 1.2}
                />
                <text
                  x={8}
                  y={1}
                  fill={isHighlightedCircle ? "#fbbf24" : color}
                  fontSize="15"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  r²={circle.r2} [{circle.a}, {circle.b}]
                </text>
              </g>
            </g>
          );
        })}

        {/* =====================================================
            FUNÇÃO HIPERBÓLICA f: y = n/x (16px)
            ===================================================== */}
        <g filter="url(#hyperbolaGlow)">
          {hyperbolaPaths.q1 && (
            <path
              d={hyperbolaPaths.q1}
              fill="none"
              stroke="#10b981"
              strokeWidth={2.8}
              strokeLinecap="round"
              opacity={0.95}
            />
          )}

          {hyperbolaPaths.q3 && (
            <path
              d={hyperbolaPaths.q3}
              fill="none"
              stroke="#10b981"
              strokeWidth={2.2}
              strokeDasharray="5,4"
              strokeLinecap="round"
              opacity={0.65}
            />
          )}

          <text
            x={screenX(Math.max(1, n / 1.5)) + 12}
            y={screenY(1.5) - 10}
            fill="#34d399"
            fontSize="16"
            fontWeight="bold"
            fontFamily="monospace"
            style={{
              paintOrder: "stroke fill",
              stroke: "#000422",
              strokeWidth: "3.5px",
            }}
          >
            f: y = {n}/x
          </text>
        </g>

        {/* =====================================================
            CRUZ ORTOGONAL E PONTO A (CONDICIONAIS)
            ===================================================== */}
        {showCross && (
          <>
            {/* Retângulo de Área Constante x_A · y_A = n */}
            {sliderX > 0 && sliderY > 0 && (
              <g>
                <polygon
                  points={`${screenX(0)},${screenY(0)} ${pointScreenX},${screenY(0)} ${pointScreenX},${pointScreenY} ${screenX(0)},${pointScreenY}`}
                  fill="#10b981"
                  fillOpacity={0.1}
                  stroke="#10b981"
                  strokeWidth={1.2}
                  strokeDasharray="4,4"
                />
                <text
                  x={(screenX(0) + pointScreenX) / 2}
                  y={(screenY(0) + pointScreenY) / 2}
                  fill="#34d399"
                  fontSize="15"
                  fontWeight="bold"
                  fontFamily="monospace"
                  textAnchor="middle"
                  style={{
                    paintOrder: "stroke fill",
                    stroke: "#000422",
                    strokeWidth: "3.5px",
                  }}
                >
                  Área = {n}
                </text>
              </g>
            )}

            {/* Reta Vertical eq1: x = x_A */}
            <line
              x1={pointScreenX}
              y1={0}
              x2={pointScreenX}
              y2={height}
              stroke="#60a5fa"
              strokeWidth={1.8}
              strokeDasharray="5,4"
              opacity={0.85}
            />

            <g transform={`translate(${Math.max(10, Math.min(width - 115, pointScreenX - 52))}, 20)`}>
              <rect
                x={0}
                y={-15}
                width={105}
                height={23}
                rx={5}
                fill="#070c1e"
                fillOpacity={0.92}
                stroke="#3b82f6"
                strokeWidth={1.2}
              />
              <text
                x={52}
                y={1}
                fill="#93c5fd"
                fontSize="13"
                fontWeight="bold"
                fontFamily="monospace"
                textAnchor="middle"
              >
                eq1: x={sliderX.toFixed(2)}
              </text>
            </g>

            {/* Reta Horizontal g: y = y_A */}
            <line
              x1={0}
              y1={pointScreenY}
              x2={width}
              y2={pointScreenY}
              stroke="#c084fc"
              strokeWidth={1.8}
              strokeDasharray="5,4"
              opacity={0.85}
            />

            <g transform={`translate(10, ${Math.max(22, Math.min(height - 14, pointScreenY + 5))})`}>
              <rect
                x={0}
                y={-15}
                width={105}
                height={23}
                rx={5}
                fill="#150726"
                fillOpacity={0.92}
                stroke="#a855f7"
                strokeWidth={1.2}
              />
              <text
                x={52}
                y={1}
                fill="#d8b4fe"
                fontSize="13"
                fontWeight="bold"
                fontFamily="monospace"
                textAnchor="middle"
              >
                g: y={sliderY.toFixed(2)}
              </text>
            </g>

            {/* PONTO A(x_A, y_A) SOBRE A HIPÉRBOLE */}
            <g>
              {nearestDivisor && (
                <circle
                  cx={pointScreenX}
                  cy={pointScreenY}
                  r={24}
                  fill="#fbbf24"
                  fillOpacity={0.25}
                  stroke="#f59e0b"
                  strokeWidth={2}
                  strokeDasharray="4,3"
                  className="animate-pulse"
                />
              )}

              <circle
                cx={pointScreenX}
                cy={pointScreenY}
                r={14}
                fill="url(#targetGlow)"
                stroke="#38bdf8"
                strokeWidth={2}
              />

              <circle
                cx={pointScreenX}
                cy={pointScreenY}
                r={7}
                fill={nearestDivisor ? "#f59e0b" : "#0284c7"}
                stroke="#ffffff"
                strokeWidth={2}
              />
              <circle
                cx={pointScreenX}
                cy={pointScreenY}
                r={2.5}
                fill="#ffffff"
              />

              <text
                x={pointScreenX - 16}
                y={pointScreenY - 14}
                fill="#38bdf8"
                fontSize="17"
                fontWeight="bold"
                fontFamily="monospace"
                style={{
                  paintOrder: "stroke fill",
                  stroke: "#000422",
                  strokeWidth: "3.5px",
                }}
              >
                A
              </text>

              {/* Área para toque / arraste direto de A */}
              <circle
                cx={pointScreenX}
                cy={pointScreenY}
                r={32}
                fill="transparent"
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={handlePointADown}
                onPointerUp={handlePointAUp}
                onPointerCancel={handlePointAUp}
              />

              <line
                x1={pointScreenX}
                y1={pointScreenY}
                x2={floatingBadgeX > pointScreenX ? floatingBadgeX : floatingBadgeX + badgeWidth}
                y2={floatingBadgeY > pointScreenY ? floatingBadgeY : floatingBadgeY + badgeHeight / 2}
                stroke={nearestDivisor ? "#f59e0b" : "#38bdf8"}
                strokeWidth={1.2}
                strokeDasharray="3,2"
                opacity={0.8}
              />

              {/* Distintivo Flutuante de A */}
              <g transform={`translate(${floatingBadgeX}, ${floatingBadgeY})`}>
                <rect
                  x={0}
                  y={0}
                  width={badgeWidth}
                  height={badgeHeight}
                  rx={8}
                  fill="#050a1d"
                  fillOpacity={0.95}
                  stroke={nearestDivisor ? "#f59e0b" : "#10b981"}
                  strokeWidth={1.6}
                  filter="drop-shadow(0 4px 6px rgba(0,0,0,0.5))"
                />

                <text x={10} y={19} fill="#ffffff" fontSize="15" fontWeight="bold" fontFamily="monospace">
                  A({sliderX.toFixed(2)}, {sliderY.toFixed(2)})
                  <tspan fill="#34d399" fontSize="13" dx={6}>
                    xy = {n}
                  </tspan>
                </text>

                <text x={10} y={38} fill="#cbd5e1" fontSize="12" fontFamily="monospace">
                  r² = {(sliderX * sliderX + sliderY * sliderY).toFixed(1)} (r ≈ {Math.sqrt(sliderX * sliderX + sliderY * sliderY).toFixed(2)})
                </text>

                {nearestDivisor && (
                  <text x={10} y={56} fill="#fbbf24" fontSize="12" fontWeight="bold" fontFamily="monospace">
                    ★ Par [{nearestDivisor.d}, {nearestDivisor.complement}] (Circ. r²={nearestDivisor.r2})
                  </text>
                )}
              </g>
            </g>
          </>
        )}

        {/* ============================= */}
        {/* PONTOS INTEIROS (BOLINHAS)    */}
        {/* ============================= */}
        {circlePoints.flatMap(({ circle, points }, circleIndex) => {
          const color = COLORS[circleIndex % COLORS.length];

          return points.map(([x, y]) => {
            const sx = screenX(x);
            const sy = screenY(y);

            if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) {
              return null;
            }

            const isDirectDivisor =
              (Math.abs(x) === circle.a && Math.abs(y) === circle.b) ||
              (Math.abs(x) === circle.b && Math.abs(y) === circle.a);

            const isHovered = hoveredPoint?.x === x && hoveredPoint?.y === y;
            const isSelected = selectedPoint?.x === x && selectedPoint?.y === y;
            const isHighlighted = isHovered || isSelected;

            const pointObj: PointData = {
              x,
              y,
              r2: circle.r2,
              radius: circle.radius,
              color,
              circleA: circle.a,
              circleB: circle.b,
              isDirectDivisor,
            };

            const offsetX = x >= 0 ? 11 : -11;
            const offsetY = y >= 0 ? -11 : 18;
            const anchor = x >= 0 ? "start" : "end";

            return (
              <g
                key={`${circle.r2}-${x}-${y}`}
                onMouseEnter={() => setHoveredPoint(pointObj)}
                onMouseLeave={() => setHoveredPoint(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedPoint(isSelected ? null : pointObj);
                  if (Math.abs(x) > 0) {
                    setSliderX(Math.abs(x));
                  }
                }}
                className="cursor-pointer"
              >
                {isHighlighted && (
                  <circle
                    cx={sx}
                    cy={sy}
                    r={16}
                    fill={color}
                    opacity={0.35}
                  />
                )}

                <circle
                  cx={sx}
                  cy={sy}
                  r={isHighlighted ? 10 : 6.5}
                  fill={color}
                  opacity={isHighlighted ? 1 : 0.9}
                />

                <circle
                  cx={sx}
                  cy={sy}
                  r={isHighlighted ? 4.5 : 2.5}
                  fill="#ffffff"
                />

                {/* Coordenadas em escala visual ideal (15px / 17px) */}
                <text
                  x={sx + offsetX}
                  y={sy + offsetY}
                  textAnchor={anchor}
                  fill={isHighlighted ? "#ffffff" : isDirectDivisor ? "#fbbf24" : "#f1f1f5"}
                  fontSize={isHighlighted ? "17" : "15"}
                  fontWeight={isDirectDivisor || isHighlighted ? "bold" : "600"}
                  fontFamily="monospace"
                  style={{
                    paintOrder: "stroke fill",
                    stroke: "#03030d",
                    strokeWidth: "4px",
                    strokeLinejoin: "round",
                  }}
                >
                  ({x}, {y})
                </text>
              </g>
            );
          });
        })}

        {/* ORIGEM (0, 0) */}
        <circle
          cx={screenX(0)}
          cy={screenY(0)}
          r={11}
          fill="url(#originGlow)"
        />
        <circle
          cx={screenX(0)}
          cy={screenY(0)}
          r={4.5}
          fill="#ffffff"
        />
        <text
          x={screenX(0) + 8}
          y={screenY(0) + 16}
          fill="#ffffff"
          fontSize="14"
          fontWeight="bold"
          fontFamily="monospace"
          opacity={0.88}
          style={{
            paintOrder: "stroke fill",
            stroke: "#03030d",
            strokeWidth: "3.5px",
          }}
        >
          (0,0)
        </text>
      </svg>

      {/* Tooltip Compacto ao passar o mouse sobre pontos */}
      {hoveredPoint && (
        <div
          className="absolute pointer-events-none z-20 px-3 py-1.5 rounded-lg bg-black/90 backdrop-blur-md border border-cyan-500/40 text-sm font-mono text-zinc-100 shadow-xl"
          style={{
            left: Math.max(12, Math.min(width - 200, screenX(hoveredPoint.x) + 14)),
            top: Math.max(12, Math.min(height - 50, screenY(hoveredPoint.y) - 36)),
          }}
        >
          <div className="flex items-center gap-2 font-bold">
            <span style={{ color: hoveredPoint.color }}>
              ({hoveredPoint.x}, {hoveredPoint.y})
            </span>
            <span className="text-zinc-500">•</span>
            <span className="text-cyan-300">
              z = {hoveredPoint.x}{hoveredPoint.y >= 0 ? `+${hoveredPoint.y}i` : `${hoveredPoint.y}i`}
            </span>
            {hoveredPoint.isDirectDivisor && (
              <span className="text-amber-400 font-semibold" title={`Par divisor de n=${n}`}>
                ★ Par de {n}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Barra Inferior Discreta e Sem Textos Longos */}
      <div className="absolute bottom-2 left-2 right-2 px-3.5 py-2 bg-black/85 backdrop-blur-md rounded-xl border border-zinc-800/90 text-xs sm:text-sm font-mono text-zinc-300 shadow-md">
        {activeStats ? (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-white font-bold text-xs sm:text-sm">
                ({activeStats.x}, {activeStats.y})
              </span>
              <span className="text-cyan-300 font-bold" title="Inteiro de Gauss correspondente">
                z = {activeStats.gaussStr}
              </span>
              <span className="text-zinc-600">•</span>
              <span className="text-zinc-200 font-bold" title="Norma quadrática R = x² + y²">
                R = {activeStats.r2}
              </span>
              <span className="text-zinc-400 text-xs" title="Raio geométrico r = √R">
                ({activeStats.radiusStr})
              </span>
              <span className="text-zinc-600">•</span>
              <span className="text-emerald-300 text-xs" title="Ângulo polar θ">
                θ = {activeStats.deg}°
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className={`px-2 py-0.5 rounded border text-xs font-semibold ${activeStats.badgeColor}`}>
                {activeStats.relationship}
              </span>
              {selectedPoint && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPoint(null);
                  }}
                  className="text-zinc-400 hover:text-white text-xs underline cursor-pointer ml-1"
                >
                  Desafixar
                </button>
              )}
              <button
                type="button"
                onClick={resetView}
                className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-semibold transition cursor-pointer border border-zinc-700 ml-1"
                title="Restaurar zoom e posição original"
              >
                Resetar
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="font-mono">
              n = {n} • {circles.length} {circles.length === 1 ? 'circunferência' : 'circunferências'}
            </span>
            <div className="flex items-center gap-2.5">
              <span className="text-cyan-300 font-bold text-xs">
                Zoom: {zoom.toFixed(2)}x
              </span>
              <button
                type="button"
                onClick={resetView}
                className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-semibold transition cursor-pointer border border-zinc-700"
                title="Restaurar zoom e posição original"
              >
                Resetar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="w-full select-none">
      {/* Visualização Normal */}
      {renderCanvas(false)}

      {/* Modo Tela Cheia: Box moderna com foco exclusivo no gráfico e botão de fechar */}
      {isExpanded && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-xl animate-fade-in"
          onClick={() => setIsExpanded(false)}
        >
          <div
            className="relative w-full max-w-6xl h-[92vh] bg-[#000422] border border-zinc-800/90 rounded-2xl overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Topo Limpo da Box Moderna: Identificação e Botão Fechar */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-zinc-800 bg-zinc-950/90 flex-shrink-0">
              <div className="flex items-center gap-2 font-mono text-sm">
                <span className="text-zinc-200 font-bold">Circunferências & Hipérbole</span>
                <span className="px-2.5 py-0.5 rounded-full bg-zinc-800 text-cyan-300 font-bold text-xs">
                  n = {n}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                className="w-8 h-8 rounded-lg bg-zinc-800/80 hover:bg-red-500/20 hover:text-red-400 text-zinc-300 flex items-center justify-center text-sm font-bold transition cursor-pointer border border-zinc-700"
                title="Fechar Tela Cheia (Esc)"
              >
                ✕
              </button>
            </div>

            {/* Conteúdo do Gráfico em Altura Integral */}
            <div className="flex-1 relative overflow-hidden flex flex-col">
              {renderCanvas(true)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
