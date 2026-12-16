import React, { useEffect, useRef, useState } from "react";

export interface ChartSeries {
  id: string;
  label: string;
  color: string;
  xs: number[];
  ys: (number | null)[];
  mode?: "line" | "markers" | "bars";
  lineWidth?: number;
  dash?: number[];
  markerRadius?: number;
  markerShape?: "circle" | "diamond" | "cross";
  opacity?: number;
}

interface ScientificChartProps {
  series: ChartSeries[];
  xLabel?: string;
  yLabel?: string;
  height?: number;
  equalAspect?: boolean;
  highlightX?: number | null;
  highlightPoint?: { x: number; y: number; color?: string; label?: string } | null;
  onHoverX?: (x: number | null) => void;
  onClickPoint?: (x: number, y: number) => void;
  onDragRangeX?: (xMin: number, xMax: number) => void;
  className?: string;
}

function niceStep(range: number, maxTicks: number): number {
  if (range <= 0 || !Number.isFinite(range)) return 1;
  const rough = range / maxTicks;
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / mag;
  const step = norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10;
  return step * mag;
}

function formatTick(v: number, step: number): string {
  if (Math.abs(v) < step * 1e-6) return "0";
  const dec = Math.max(0, -Math.floor(Math.log10(step)) + (step < 1 ? 1 : 0));
  return Number(v.toFixed(Math.min(4, dec))).toString();
}

/**
 * Crisp, zero-bloat high-DPI Canvas 2D scientific chart supporting multi-series lines,
 * scatter markers, histograms, 1:1 conformal aspect lock, and synchronized hover crosshairs.
 */
export const ScientificChart: React.FC<ScientificChartProps> = ({
  series,
  xLabel,
  yLabel,
  height = 240,
  equalAspect = false,
  highlightX = null,
  highlightPoint = null,
  onHoverX,
  onClickPoint,
  onDragRangeX,
  className = "",
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 500, h: height });
  const [hoverInfo, setHoverInfo] = useState<{
    px: number;
    py: number;
    x: number;
    y: number;
  } | null>(null);
  const [brushPx, setBrushPx] = useState<{ start: number; end: number } | null>(null);
  const brushRef = useRef<{ active: boolean; pointerId: number | null; startPx: number; endPx: number }>({
    active: false,
    pointerId: null,
    startPx: 0,
    endPx: 0,
  });

  const boundsRef = useRef({ xMin: -1, xMax: 1, yMin: -1, yMax: 1, padL: 48, padR: 16, padT: 14, padB: 32 });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.floor(entry.contentRect.width);
        if (w > 20) setSize({ w, h: height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [height]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = size.w;
    const H = size.h;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#080b16";
    ctx.fillRect(0, 0, W, H);

    const padL = 48;
    const padR = 16;
    const padT = 14;
    const padB = xLabel ? 32 : 24;
    const plotW = Math.max(20, W - padL - padR);
    const plotH = Math.max(20, H - padT - padB);

    // Compute data bounds
    let xMin = Infinity;
    let xMax = -Infinity;
    let yMin = Infinity;
    let yMax = -Infinity;

    for (const s of series) {
      for (let i = 0; i < s.xs.length; i++) {
        const xv = s.xs[i];
        const yv = s.ys[i];
        if (Number.isFinite(xv)) {
          if (xv < xMin) xMin = xv;
          if (xv > xMax) xMax = xv;
        }
        if (yv !== null && Number.isFinite(yv)) {
          if (yv < yMin) yMin = yv;
          if (yv > yMax) yMax = yv;
        }
      }
    }

    if (!Number.isFinite(xMin) || !Number.isFinite(yMin)) {
      ctx.fillStyle = "#64748b";
      ctx.font = "12px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText("No data in range", W / 2, H / 2);
      return;
    }

    if (xMax === xMin) {
      xMin -= 1;
      xMax += 1;
    }
    if (yMax === yMin) {
      yMin -= 1;
      yMax += 1;
    }

    const yPad = (yMax - yMin) * 0.08;
    yMin -= yPad;
    yMax += yPad;

    if (equalAspect) {
      const cx = 0.5 * (xMin + xMax);
      const cy = 0.5 * (yMin + yMax);
      const scaleX = (xMax - xMin) / plotW;
      const scaleY = (yMax - yMin) / plotH;
      const scale = Math.max(scaleX, scaleY) * 1.06;
      xMin = cx - 0.5 * scale * plotW;
      xMax = cx + 0.5 * scale * plotW;
      yMin = cy - 0.5 * scale * plotH;
      yMax = cy + 0.5 * scale * plotH;
    }

    boundsRef.current = { xMin, xMax, yMin, yMax, padL, padR, padT, padB };

    const toPx = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
    const toPy = (y: number) => padT + (1 - (y - yMin) / (yMax - yMin)) * plotH;

    // Gridlines
    const xStep = niceStep(xMax - xMin, Math.max(4, Math.floor(plotW / 72)));
    const yStep = niceStep(yMax - yMin, Math.max(3, Math.floor(plotH / 42)));

    ctx.strokeStyle = "rgba(148, 163, 184, 0.09)";
    ctx.lineWidth = 1;
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#64748b";

    const xStart = Math.ceil(xMin / xStep) * xStep;
    for (let x = xStart; x <= xMax + xStep * 1e-6; x += xStep) {
      const px = toPx(x);
      ctx.beginPath();
      ctx.moveTo(px, padT);
      ctx.lineTo(px, padT + plotH);
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillText(formatTick(x, xStep), px, padT + plotH + 13);
    }

    const yStart = Math.ceil(yMin / yStep) * yStep;
    for (let y = yStart; y <= yMax + yStep * 1e-6; y += yStep) {
      const py = toPy(y);
      ctx.beginPath();
      ctx.moveTo(padL, py);
      ctx.lineTo(padL + plotW, py);
      ctx.stroke();
      ctx.textAlign = "right";
      ctx.fillText(formatTick(y, yStep), padL - 6, py + 3);
    }

    // Zero axes
    ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
    ctx.lineWidth = 1;
    if (yMin <= 0 && yMax >= 0) {
      const zy = toPy(0);
      ctx.beginPath();
      ctx.moveTo(padL, zy);
      ctx.lineTo(padL + plotW, zy);
      ctx.stroke();
    }
    if (xMin <= 0 && xMax >= 0) {
      const zx = toPx(0);
      ctx.beginPath();
      ctx.moveTo(zx, padT);
      ctx.lineTo(zx, padT + plotH);
      ctx.stroke();
    }

    // Clip to plot area for series
    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, plotW, plotH);
    ctx.clip();

    for (const s of series) {
      ctx.save();
      ctx.globalAlpha = s.opacity ?? 1;

      if (s.mode === "bars") {
        const barW =
          s.xs.length > 1
            ? Math.max(4, Math.abs(toPx(s.xs[1]) - toPx(s.xs[0])) * 0.78)
            : 12;
        ctx.fillStyle = s.color;
        const baseY = toPy(Math.max(yMin, 0));
        for (let i = 0; i < s.xs.length; i++) {
          const yv = s.ys[i];
          if (yv === null || !Number.isFinite(yv)) continue;
          const px = toPx(s.xs[i]);
          const py = toPy(yv);
          ctx.fillRect(px - barW / 2, Math.min(py, baseY), barW, Math.abs(baseY - py));
        }
      } else if (s.mode === "markers") {
        const r = s.markerRadius ?? 4;
        ctx.fillStyle = s.color;
        ctx.strokeStyle = "#080b16";
        ctx.lineWidth = 1.2;
        for (let i = 0; i < s.xs.length; i++) {
          const yv = s.ys[i];
          if (yv === null || !Number.isFinite(yv)) continue;
          const px = toPx(s.xs[i]);
          const py = toPy(yv);
          if (s.markerShape === "diamond") {
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(Math.PI / 4);
            ctx.fillRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
            ctx.strokeRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
            ctx.restore();
          } else if (s.markerShape === "cross") {
            ctx.strokeStyle = s.color;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(px - r, py);
            ctx.lineTo(px + r, py);
            ctx.moveTo(px, py - r);
            ctx.lineTo(px, py + r);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
      } else {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.lineWidth ?? 1.8;
        if (s.dash) ctx.setLineDash(s.dash);
        ctx.beginPath();
        let penDown = false;
        for (let i = 0; i < s.xs.length; i++) {
          const yv = s.ys[i];
          if (yv === null || !Number.isFinite(yv)) {
            penDown = false;
            continue;
          }
          const px = toPx(s.xs[i]);
          const py = toPy(yv);
          if (!penDown) {
            ctx.moveTo(px, py);
            penDown = true;
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // External vertical highlight (e.g. synced hover t)
    const activeX = hoverInfo?.x ?? highlightX;
    if (activeX !== null && Number.isFinite(activeX) && activeX >= xMin && activeX <= xMax) {
      const px = toPx(activeX);
      ctx.strokeStyle = "rgba(87, 242, 196, 0.45)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(px, padT);
      ctx.lineTo(px, padT + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (highlightPoint && Number.isFinite(highlightPoint.x) && Number.isFinite(highlightPoint.y)) {
      const hx = toPx(highlightPoint.x);
      const hy = toPy(highlightPoint.y);
      ctx.beginPath();
      ctx.arc(hx, hy, 6, 0, Math.PI * 2);
      ctx.strokeStyle = highlightPoint.color ?? "#57f2c4";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hx, hy, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    }

    // Active horizontal range drag brush
    if (brushPx && Math.abs(brushPx.end - brushPx.start) > 4) {
      const bx1 = Math.max(padL, Math.min(brushPx.start, brushPx.end));
      const bx2 = Math.min(padL + plotW, Math.max(brushPx.start, brushPx.end));
      ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
      ctx.fillRect(bx1, padT, Math.max(0, bx2 - bx1), plotH);
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx1, padT, Math.max(0, bx2 - bx1), plotH);
    }

    ctx.restore();

    // Axis labels
    ctx.fillStyle = "#94a3b8";
    ctx.font = "10px 'Inter', sans-serif";
    if (xLabel) {
      ctx.textAlign = "center";
      ctx.fillText(xLabel, padL + plotW / 2, H - 5);
    }
    if (yLabel) {
      ctx.save();
      ctx.translate(12, padT + plotH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.fillText(yLabel, 0, 0);
      ctx.restore();
    }
  }, [series, size, equalAspect, highlightX, highlightPoint, hoverInfo, brushPx, xLabel, yLabel]);

  const pxToData = (px: number, py: number, rectW: number, rectH: number) => {
    const { xMin, xMax, yMin, yMax, padL, padR, padT, padB } = boundsRef.current;
    const plotW = Math.max(1, rectW - padL - padR);
    const plotH = Math.max(1, rectH - padT - padB);
    const x = xMin + ((px - padL) / plotW) * (xMax - xMin);
    const y = yMax - ((py - padT) / plotH) * (yMax - yMin);
    return { x, y, padL, padR, padT, padB };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const { padL, padR } = boundsRef.current;
    if (px < padL || px > rect.width - padR) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    brushRef.current = { active: true, pointerId: e.pointerId, startPx: px, endPx: px };
    if (onDragRangeX) {
      setBrushPx({ start: px, end: px });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const { x, y, padL, padR, padT, padB } = pxToData(px, py, rect.width, rect.height);

    if (brushRef.current.active && brushRef.current.pointerId === e.pointerId && onDragRangeX) {
      const clampedPx = Math.max(padL, Math.min(rect.width - padR, px));
      brushRef.current.endPx = clampedPx;
      setBrushPx({ start: brushRef.current.startPx, end: clampedPx });
      return;
    }

    if (px < padL || px > rect.width - padR || py < padT || py > rect.height - padB) {
      setHoverInfo(null);
      onHoverX?.(null);
      return;
    }
    setHoverInfo({ px, py, x, y });
    onHoverX?.(x);
  };

  const finishPointer = (e: React.PointerEvent<HTMLCanvasElement>, cancelled: boolean) => {
    const b = brushRef.current;
    if (!b.active || b.pointerId !== e.pointerId) return;
    b.active = false;
    b.pointerId = null;
    setBrushPx(null);
    if (cancelled) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    if (onDragRangeX && Math.abs(b.endPx - b.startPx) > 10) {
      const x1 = pxToData(Math.min(b.startPx, b.endPx), py, rect.width, rect.height).x;
      const x2 = pxToData(Math.max(b.startPx, b.endPx), py, rect.width, rect.height).x;
      if (x2 > x1 + 1e-4) {
        onDragRangeX(x1, x2);
        return;
      }
    }
    const { x, y, padL, padR, padT, padB } = pxToData(px, py, rect.width, rect.height);
    if (px >= padL && px <= rect.width - padR && py >= padT && py <= rect.height - padB) {
      onClickPoint?.(x, y);
    }
  };

  const handlePointerLeave = () => {
    if (!brushRef.current.active) {
      setHoverInfo(null);
      onHoverX?.(null);
    }
  };

  return (
    <div ref={wrapRef} className={`relative w-full select-none ${className}`}>
      <canvas
        ref={canvasRef}
        className="w-full block rounded-lg border border-slate-800/80 cursor-crosshair touch-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishPointer(e, false)}
        onPointerCancel={(e) => finishPointer(e, true)}
        onLostPointerCapture={(e) => finishPointer(e, true)}
        onPointerLeave={handlePointerLeave}
      />
      {/* Compact inline legend */}
      {series.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 px-1 text-[11px] font-mono text-slate-400">
          {series.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-2.5 h-2 rounded-xs"
                style={{ backgroundColor: s.color }}
              />
              <span>{s.label}</span>
            </span>
          ))}
          {hoverInfo && (
            <span className="ml-auto text-cyan-300">
              ({hoverInfo.x.toFixed(3)}, {hoverInfo.y.toFixed(3)})
            </span>
          )}
        </div>
      )}
    </div>
  );
};
