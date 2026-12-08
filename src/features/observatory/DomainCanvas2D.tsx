import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  ColorStyle,
  Complex,
  ComplexViewport,
  FunctionId,
  PinnedPoint,
} from "../../types/math";
import { FUNCTION_REGISTRY } from "../../math/functionRegistry";
import {
  type ComplexFieldGrid,
  paintFieldToImageData,
  type ShadingOptions,
} from "../../math/domainColoring";
import {
  findGramPointsInRange,
  findZerosInRange,
} from "../../math/specialFunctions";
import { ComplexWorkerPool } from "../../workers/workerPool";
import type { ObservatoryOverlays } from "../../state/ObservatoryContext";

interface DomainCanvas2DProps {
  functionId: FunctionId;
  viewport: ComplexViewport;
  onViewportChange: (vp: ComplexViewport) => void;
  aspectLock: boolean;
  showMirror: boolean;
  shading: ShadingOptions;
  resolution: number;
  overlays: ObservatoryOverlays;
  selectedPoint: Complex;
  onSelectPoint: (s: Complex) => void;
  onHoverPoint?: (s: Complex | null) => void;
  onPinPoint?: (s: Complex) => void;
  pinnedPoints: PinnedPoint[];
  chartHoverT?: number | null;
  onFieldReady?: (field: ComplexFieldGrid, meta: { elapsedMs: number; workersUsed: number; isPreview: boolean }) => void;
  compact?: boolean;
  label?: string;
}

function niceStep(range: number, maxTicks: number): number {
  if (range <= 0 || !Number.isFinite(range)) return 1;
  const rough = range / maxTicks;
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / mag;
  const step = norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10;
  return step * mag;
}

function formatTick(val: number, step: number): string {
  const decimals = Math.max(0, -Math.floor(Math.log10(step)) + (step < 1 ? 1 : 0));
  return Number(val.toFixed(Math.min(5, decimals))).toString();
}

export const DomainCanvas2D: React.FC<DomainCanvas2DProps> = ({
  functionId,
  viewport,
  onViewportChange,
  aspectLock,
  showMirror,
  shading,
  resolution,
  overlays,
  selectedPoint,
  onSelectPoint,
  onHoverPoint,
  onPinPoint,
  pinnedPoints,
  chartHoverT = null,
  onFieldReady,
  compact = false,
  label,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const domainCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const fieldRef = useRef<ComplexFieldGrid | null>(null);
  const poolRef = useRef<ComplexWorkerPool | null>(null);

  const [progress, setProgress] = useState(0);
  const [isComputing, setIsComputing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Local high-frequency interaction refs (never trigger global React re-renders during drag/hover!)
  const hoverSRef = useRef<Complex | null>(null);
  const dragStateRef = useRef<{
    mode: "none" | "pan" | "box";
    startPx: [number, number];
    panOffset: [number, number];
    boxEnd: [number, number];
    didDrag: boolean;
  }>({
    mode: "none",
    startPx: [0, 0],
    panOffset: [0, 0],
    boxEnd: [0, 0],
    didDrag: false,
  });

  const fnMeta = FUNCTION_REGISTRY[functionId];

  const visibleFeatures = useMemo(() => {
    const zeros = fnMeta.supportsZetaZerosOverlay
      ? findZerosInRange(Math.max(-350, viewport.imMin - 2), Math.min(350, viewport.imMax + 2))
      : [];
    const gramPts = fnMeta.supportsGramPointsOverlay
      ? findGramPointsInRange(Math.max(7, viewport.imMin), Math.min(350, viewport.imMax))
      : [];
    return { zeros, gramPts };
  }, [fnMeta, viewport.imMin, viewport.imMax]);

  // Initialize & dispose Worker Pool
  useEffect(() => {
    const pool = new ComplexWorkerPool(compact ? 4 : undefined);
    poolRef.current = pool;
    return () => {
      pool.dispose();
      poolRef.current = null;
    };
  }, [compact]);

  const blitDomain = useCallback((panDx = 0, panDy = 0) => {
    const canvas = domainCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#060812";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!offscreenRef.current) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(offscreenRef.current, panDx, panDy, canvas.width, canvas.height);
  }, []);

  const drawOverlays = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = canvas.width / dpr;
    const H = canvas.height / dpr;
    if (W <= 0 || H <= 0) return;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const [dx, dy] = dragStateRef.current.panOffset;
    const reSpan = viewport.reMax - viewport.reMin;
    const imSpan = viewport.imMax - viewport.imMin;
    const toX = (re: number) => ((re - viewport.reMin) / reSpan) * W + dx;
    const toY = (im: number) => (1 - (im - viewport.imMin) / imSpan) * H + dy;

    // 1. Critical Strip (only if supported by active function!)
    if (overlays.strip && fnMeta.supportsCriticalStripOverlay) {
      const x0 = toX(0);
      const x1 = toX(1);
      if (x1 > 0 && x0 < W) {
        ctx.fillStyle = "rgba(56, 189, 248, 0.06)";
        ctx.fillRect(Math.max(0, x0), 0, Math.min(W, x1) - Math.max(0, x0), H);
        ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 5]);
        for (const bx of [x0, x1]) {
          if (bx > 0 && bx < W) {
            ctx.beginPath();
            ctx.moveTo(bx, 0);
            ctx.lineTo(bx, H);
            ctx.stroke();
          }
        }
        ctx.setLineDash([]);
      }
      const xHalf = toX(0.5);
      if (xHalf > 0 && xHalf < W) {
        ctx.setLineDash([7, 5]);
        ctx.strokeStyle = "rgba(125, 211, 252, 0.72)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(xHalf, 0);
        ctx.lineTo(xHalf, H);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // 2. Coordinate grid & smart edge ticks
    if (overlays.grid) {
      const reStep = niceStep(reSpan, 8);
      const imStep = niceStep(imSpan, 8);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.07)";
      ctx.lineWidth = 1;

      const reStart = Math.ceil(viewport.reMin / reStep) * reStep;
      for (let r = reStart; r <= viewport.reMax; r += reStep) {
        const x = toX(r);
        if (x < 0 || x > W) continue;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      const imStart = Math.ceil(viewport.imMin / imStep) * imStep;
      for (let im = imStart; im <= viewport.imMax; im += imStep) {
        const y = toY(im);
        if (y < 0 || y > H) continue;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      const xZero = toX(0);
      const yZero = toY(0);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.lineWidth = 1.1;
      if (yZero > 0 && yZero < H) {
        ctx.beginPath();
        ctx.moveTo(0, yZero);
        ctx.lineTo(W, yZero);
        ctx.stroke();
      }
      if (xZero > 0 && xZero < W) {
        ctx.beginPath();
        ctx.moveTo(xZero, 0);
        ctx.lineTo(xZero, H);
        ctx.stroke();
      }

      ctx.font = "10.5px 'JetBrains Mono', monospace";
      const labelY = yZero > 18 && yZero < H - 20 ? yZero + 14 : H - 8;
      const labelX = xZero > 24 && xZero < W - 56 ? xZero + 6 : W - 46;

      for (let r = reStart; r <= viewport.reMax; r += reStep) {
        const x = toX(r);
        if (x < 24 || x > W - 28) continue;
        const txt = formatTick(r, reStep);
        const tw = ctx.measureText(txt).width;
        ctx.fillStyle = "rgba(6, 8, 16, 0.75)";
        ctx.fillRect(x - tw / 2 - 3, labelY - 10, tw + 6, 13);
        ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
        ctx.textAlign = "center";
        ctx.fillText(txt, x, labelY);
      }

      for (let im = imStart; im <= viewport.imMax; im += imStep) {
        if (Math.abs(im) < imStep * 0.1 && yZero > 18 && yZero < H - 20) continue;
        const y = toY(im);
        if (y < 18 || y > H - 20) continue;
        const txt = `${formatTick(im, imStep)}i`;
        const tw = ctx.measureText(txt).width;
        ctx.fillStyle = "rgba(6, 8, 16, 0.75)";
        ctx.fillRect(labelX - 3, y - 8, tw + 6, 13);
        ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
        ctx.textAlign = "left";
        ctx.fillText(txt, labelX, y + 3);
      }
    }

    // 3. Gram points
    if (overlays.gram && fnMeta.supportsGramPointsOverlay) {
      const gx = toX(0.5);
      if (gx > -10 && gx < W + 10) {
        for (const gp of visibleFeatures.gramPts) {
          const gy = toY(gp.t);
          if (gy < -10 || gy > H + 10) continue;
          ctx.save();
          ctx.translate(gx, gy);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = "rgba(251, 191, 36, 0.9)";
          ctx.strokeStyle = "rgba(0,0,0,0.8)";
          ctx.lineWidth = 1;
          ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
          ctx.strokeRect(-3.2, -3.2, 6.4, 6.4);
          ctx.restore();
        }
      }
    }

    // 4. Non-trivial zeros
    if (overlays.zeros && fnMeta.supportsZetaZerosOverlay) {
      const zx = toX(0.5);
      if (zx > -14 && zx < W + 14) {
        for (const t of visibleFeatures.zeros) {
          const zy = toY(t);
          if (zy < -12 || zy > H + 12) continue;
          ctx.beginPath();
          ctx.arc(zx, zy, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(87, 242, 196, 0.92)";
          ctx.fill();
          ctx.strokeStyle = "rgba(6, 8, 16, 0.85)";
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }
    }

    // 5. Trivial zeros
    if (overlays.trivial && fnMeta.supportsTrivialZerosOverlay) {
      const ty = toY(0);
      if (ty > -12 && ty < H + 12) {
        const nMin = Math.ceil(viewport.reMin / 2) * 2;
        for (let n = Math.min(-2, Math.floor(viewport.reMax / 2) * 2); n >= Math.max(-60, nMin); n -= 2) {
          if (n >= 0) continue;
          const tx = toX(n);
          if (tx < -10 || tx > W + 10) continue;
          ctx.beginPath();
          ctx.arc(tx, ty, 3.8, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(251, 191, 36, 0.9)";
          ctx.fill();
          ctx.strokeStyle = "rgba(0,0,0,0.75)";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }
    }

    // 6. Function-specific poles
    for (const pole of fnMeta.poleMarkers) {
      const px = toX(pole.re);
      const py = toY(pole.im);
      if (px > -20 && px < W + 20 && py > -20 && py < H + 20) {
        ctx.beginPath();
        ctx.arc(px, py, 6.5, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(251, 113, 133, 0.95)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.font = "600 10.5px 'JetBrains Mono', monospace";
        ctx.fillStyle = "#fda4af";
        ctx.textAlign = "left";
        ctx.fillText(`pole ${pole.re}`, px + 9, py + 3);
      }
    }

    // 7. Synced hover dot from Critical Line chart
    if (chartHoverT !== null && fnMeta.supportsCriticalStripOverlay) {
      const cx = toX(0.5);
      const cy = toY(chartHoverT);
      if (cx > -15 && cx < W + 15 && cy > -15 && cy < H + 15) {
        ctx.beginPath();
        ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
        ctx.strokeStyle = "#57f2c4";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, 3, 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();
      }
    }

    // 8. Multi-pinned user points
    for (const pin of pinnedPoints) {
      const px = toX(pin.s.re);
      const py = toY(pin.s.im);
      if (px < -20 || px > W + 20 || py < -20 || py > H + 20) continue;
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.strokeStyle = pin.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.font = "600 10px 'JetBrains Mono', monospace";
      ctx.fillStyle = pin.color;
      ctx.textAlign = "left";
      ctx.fillText(pin.label, px + 8, py - 4);
    }

    // 9. Selected point & Functional Equation Mirror (1 - s)
    const fx = toX(selectedPoint.re);
    const fy = toY(selectedPoint.im);

    if (showMirror && fnMeta.supportsFunctionalMirror) {
      const mx = toX(1 - selectedPoint.re);
      const my = toY(-selectedPoint.im);
      const midX = toX(0.5);
      const midY = toY(0);

      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = "rgba(251, 191, 36, 0.72)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(mx, my);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(midX, midY, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = "#fbbf24";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(mx, my, 5.5, 0, Math.PI * 2);
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = "600 10.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#fbbf24";
      ctx.textAlign = "left";
      ctx.fillText("1−s", mx + 8, my + 3);
    }

    if (fx > -20 && fx < W + 20 && fy > -20 && fy < H + 20) {
      ctx.beginPath();
      ctx.arc(fx, fy, 7.5, 0, Math.PI * 2);
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    }

    // Hover crosshair
    if (hoverSRef.current && dragStateRef.current.mode === "none") {
      const hx = toX(hoverSRef.current.re);
      const hy = toY(hoverSRef.current.im);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx - 11, hy);
      ctx.lineTo(hx + 11, hy);
      ctx.moveTo(hx, hy - 11);
      ctx.lineTo(hx, hy + 11);
      ctx.stroke();
    }

    // 10. Box-zoom rectangle
    if (dragStateRef.current.mode === "box") {
      const [sx, sy] = dragStateRef.current.startPx;
      const [ex, ey] = dragStateRef.current.boxEnd;
      const x = Math.min(sx, ex);
      const y = Math.min(sy, ey);
      const w = Math.abs(ex - sx);
      const h = Math.abs(ey - sy);
      ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(x, y, w, h);
      ctx.setLineDash([]);
    }

    ctx.restore();
  }, [viewport, overlays, fnMeta, visibleFeatures, chartHoverT, pinnedPoints, selectedPoint, showMirror]);

  const paintCachedField = useCallback(() => {
    const field = fieldRef.current;
    if (!field) return;
    if (!offscreenRef.current) {
      offscreenRef.current = document.createElement("canvas");
    }
    const bmp = offscreenRef.current;
    bmp.width = field.resX;
    bmp.height = field.resY;
    const bCtx = bmp.getContext("2d");
    if (!bCtx) return;
    const imgData = bCtx.createImageData(field.resX, field.resY);
    paintFieldToImageData(field, shading, imgData.data);
    bCtx.putImageData(imgData, 0, 0);
    blitDomain();
  }, [shading, blitDomain]);

  // Zero-wait recolor when shading changes!
  useEffect(() => {
    paintCachedField();
  }, [paintCachedField]);

  // Redraw vector overlays whenever overlays/selection/pins change
  useEffect(() => {
    drawOverlays();
  }, [drawOverlays]);

  // ResizeObserver for crisp DPR sizing
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (domainCanvasRef.current) {
        domainCanvasRef.current.width = Math.round(rect.width);
        domainCanvasRef.current.height = Math.round(rect.height);
      }
      if (overlayCanvasRef.current) {
        overlayCanvasRef.current.width = Math.round(rect.width * dpr);
        overlayCanvasRef.current.height = Math.round(rect.height * dpr);
      }
      blitDomain();
      drawOverlays();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [blitDomain, drawOverlays, isFullscreen]);

  // Progressive Web Worker dispatch on function / viewport / resolution change
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const pool = poolRef.current;
      const wrap = wrapRef.current;
      if (!pool || !wrap) return;
      const rect = wrap.getBoundingClientRect();
      const aspect = rect.width > 0 && rect.height > 0 ? rect.width / rect.height : 1.4;

      const calcDims = (resLong: number) =>
        aspect >= 1
          ? { resX: resLong, resY: Math.max(40, Math.round(resLong / aspect)) }
          : { resX: Math.max(40, Math.round(resLong * aspect)), resY: resLong };

      setIsComputing(true);
      setProgress(6);

      // Pass 1: Fast progressive preview
      if (resolution > 180) {
        const previewDims = calcDims(Math.min(110, Math.round(resolution * 0.32)));
        const prevRes = await pool.computeField({
          functionId,
          viewport,
          ...previewDims,
          isPreview: true,
        });
        if (!cancelled && prevRes) {
          fieldRef.current = prevRes.field;
          paintCachedField();
          onFieldReady?.(prevRes.field, {
            elapsedMs: prevRes.elapsedMs,
            workersUsed: prevRes.workersUsed,
            isPreview: true,
          });
        }
      }

      if (cancelled) return;

      // Pass 2: Full crisp render
      const fullDims = calcDims(resolution);
      const fullRes = await pool.computeField(
        {
          functionId,
          viewport,
          ...fullDims,
          isPreview: false,
        },
        (pct) => {
          if (!cancelled) setProgress(pct);
        }
      );

      if (!cancelled && fullRes) {
        fieldRef.current = fullRes.field;
        paintCachedField();
        setProgress(100);
        setIsComputing(false);
        onFieldReady?.(fullRes.field, {
          elapsedMs: fullRes.elapsedMs,
          workersUsed: fullRes.workersUsed,
          isPreview: false,
        });
      }
    }, 35);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      poolRef.current?.cancelActive();
    };
  }, [functionId, viewport, resolution, paintCachedField, onFieldReady]);

  // Apply 1:1 conformal aspect lock helper
  const applyConformal = useCallback(
    (vp: ComplexViewport): ComplexViewport => {
      if (!aspectLock) return vp;
      const rect = wrapRef.current?.getBoundingClientRect();
      const aspect = rect && rect.height > 0 ? rect.width / rect.height : 1.4;
      const reSpan = vp.reMax - vp.reMin;
      const imMid = 0.5 * (vp.imMin + vp.imMax);
      const targetImSpan = reSpan / aspect;
      return {
        reMin: vp.reMin,
        reMax: vp.reMax,
        imMin: imMid - 0.5 * targetImSpan,
        imMax: imMid + 0.5 * targetImSpan,
      };
    },
    [aspectLock]
  );

  const zoomByFactor = useCallback(
    (factor: number, normX = 0.5, normY = 0.5) => {
      const reFocus = viewport.reMin + normX * (viewport.reMax - viewport.reMin);
      const imFocus = viewport.imMax - normY * (viewport.imMax - viewport.imMin);
      const newReSpan = Math.max(1e-5, Math.min(80, (viewport.reMax - viewport.reMin) * factor));
      const newImSpan = Math.max(1e-5, Math.min(400, (viewport.imMax - viewport.imMin) * factor));
      const reMin = reFocus - normX * newReSpan;
      const imMax = imFocus + normY * newImSpan;
      onViewportChange(
        applyConformal({
          reMin,
          reMax: reMin + newReSpan,
          imMin: imMax - newImSpan,
          imMax,
        })
      );
    },
    [viewport, onViewportChange, applyConformal]
  );

  // Non-passive native wheel listener (fixes page scroll conflicts cleanly)
  useEffect(() => {
    const el = overlayCanvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = el.getBoundingClientRect();
      const normX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const normY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      const factor = e.deltaY < 0 ? 0.82 : 1.22;
      zoomByFactor(factor, normX, normY);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomByFactor]);

  const pxToComplex = (px: number, py: number, W: number, H: number): Complex => ({
    re: viewport.reMin + (px / W) * (viewport.reMax - viewport.reMin),
    im: viewport.imMax - (py / H) * (viewport.imMax - viewport.imMin),
  });

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    dragStateRef.current = {
      mode: e.shiftKey ? "box" : "pan",
      startPx: [px, py],
      panOffset: [0, 0],
      boxEnd: [px, py],
      didDrag: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const py = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    const ds = dragStateRef.current;

    if (ds.mode === "box") {
      ds.boxEnd = [px, py];
      ds.didDrag = true;
      drawOverlays();
      return;
    }
    if (ds.mode === "pan") {
      const dx = px - ds.startPx[0];
      const dy = py - ds.startPx[1];
      if (Math.hypot(dx, dy) > 3) ds.didDrag = true;
      ds.panOffset = [dx, dy];
      blitDomain(dx, dy);
      drawOverlays();
      return;
    }

    const s = pxToComplex(px, py, rect.width, rect.height);
    hoverSRef.current = s;
    onHoverPoint?.(s);
    drawOverlays();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const py = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    const ds = dragStateRef.current;

    if (ds.mode === "box") {
      const x1 = Math.min(ds.startPx[0], ds.boxEnd[0]);
      const x2 = Math.max(ds.startPx[0], ds.boxEnd[0]);
      const y1 = Math.min(ds.startPx[1], ds.boxEnd[1]);
      const y2 = Math.max(ds.startPx[1], ds.boxEnd[1]);
      ds.mode = "none";
      if (x2 - x1 > 10 && y2 - y1 > 10) {
        const c1 = pxToComplex(x1, y2, rect.width, rect.height);
        const c2 = pxToComplex(x2, y1, rect.width, rect.height);
        onViewportChange(
          applyConformal({ reMin: c1.re, reMax: c2.re, imMin: c1.im, imMax: c2.im })
        );
      } else {
        drawOverlays();
      }
      return;
    }

    if (ds.mode === "pan") {
      const [dx, dy] = ds.panOffset;
      const wasDrag = ds.didDrag;
      ds.mode = "none";
      ds.panOffset = [0, 0];

      if (wasDrag) {
        const reSpan = viewport.reMax - viewport.reMin;
        const imSpan = viewport.imMax - viewport.imMin;
        const shiftRe = -(dx / rect.width) * reSpan;
        const shiftIm = (dy / rect.height) * imSpan;
        onViewportChange({
          reMin: viewport.reMin + shiftRe,
          reMax: viewport.reMax + shiftRe,
          imMin: viewport.imMin + shiftIm,
          imMax: viewport.imMax + shiftIm,
        });
      } else {
        const s = pxToComplex(px, py, rect.width, rect.height);
        onSelectPoint(s);
      }
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const s = pxToComplex(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
    onPinPoint?.(s);
  };

  const handleExportPNG = () => {
    const dCanvas = domainCanvasRef.current;
    const oCanvas = overlayCanvasRef.current;
    if (!dCanvas || !oCanvas) return;
    const out = document.createElement("canvas");
    out.width = dCanvas.width;
    out.height = dCanvas.height;
    const octx = out.getContext("2d");
    if (!octx) return;
    octx.drawImage(dCanvas, 0, 0);
    octx.drawImage(oCanvas, 0, 0, out.width, out.height);

    octx.fillStyle = "rgba(8, 10, 18, 0.78)";
    octx.fillRect(12, out.height - 32, 430, 22);
    octx.font = "11px 'JetBrains Mono', monospace";
    octx.fillStyle = "#e2e8f0";
    octx.fillText(
      `${fnMeta.symbol}  Re[${viewport.reMin.toFixed(2)}, ${viewport.reMax.toFixed(2)}]  Im[${viewport.imMin.toFixed(2)}, ${viewport.imMax.toFixed(2)}]`,
      20,
      out.height - 17
    );

    const a = document.createElement("a");
    a.download = `observatory-${functionId}-${shading.colorStyle}.png`;
    a.href = out.toDataURL("image/png");
    a.click();
  };

  const stageBody = (
    <div
      ref={wrapRef}
      className={`relative w-full overflow-hidden rounded-lg border border-slate-800/90 bg-[#060812] ${
        isFullscreen ? "flex-1 h-full" : compact ? "h-[360px]" : "h-[clamp(380px,56vh,620px)]"
      }`}
    >
      <canvas ref={domainCanvasRef} className="absolute inset-0 w-full h-full block" />
      <canvas
        ref={overlayCanvasRef}
        className="absolute inset-0 w-full h-full block cursor-crosshair touch-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          hoverSRef.current = null;
          onHoverPoint?.(null);
          drawOverlays();
        }}
        onDoubleClick={handleDoubleClick}
      />

      {label && (
        <div className="absolute top-2.5 left-2.5 z-10 px-2.5 py-1 rounded-md bg-slate-950/85 border border-slate-700/70 text-xs font-mono text-cyan-300 pointer-events-none">
          {label}
        </div>
      )}

      {/* Quick viewport controls */}
      <div className="absolute top-2.5 right-2.5 z-10 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => zoomByFactor(0.65)}
          title="Zoom in"
          className="w-7 h-7 rounded-md bg-slate-950/85 border border-slate-700/80 text-slate-200 hover:border-cyan-400 hover:text-cyan-300 text-sm font-mono flex items-center justify-center cursor-pointer transition"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => zoomByFactor(1.5)}
          title="Zoom out"
          className="w-7 h-7 rounded-md bg-slate-950/85 border border-slate-700/80 text-slate-200 hover:border-cyan-400 hover:text-cyan-300 text-sm font-mono flex items-center justify-center cursor-pointer transition"
        >
          −
        </button>
        {fnMeta.supportsCriticalStripOverlay && (
          <button
            type="button"
            onClick={() => {
              const imSpan = viewport.imMax - viewport.imMin;
              const imMid = 0.5 * (viewport.imMin + viewport.imMax);
              onViewportChange(
                applyConformal({
                  reMin: -0.5,
                  reMax: 1.5,
                  imMin: imMid - 0.5 * imSpan,
                  imMax: imMid + 0.5 * imSpan,
                })
              );
            }}
            title="Center critical strip"
            className="w-7 h-7 rounded-md bg-slate-950/85 border border-slate-700/80 text-slate-200 hover:border-cyan-400 hover:text-cyan-300 text-xs font-mono flex items-center justify-center cursor-pointer transition"
          >
            ½
          </button>
        )}
        <button
          type="button"
          onClick={handleExportPNG}
          title="Export PNG"
          className="w-7 h-7 rounded-md bg-slate-950/85 border border-slate-700/80 text-slate-200 hover:border-cyan-400 hover:text-cyan-300 text-xs font-mono flex items-center justify-center cursor-pointer transition"
        >
          ⤓
        </button>
        {!compact && (
          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            title="Toggle fullscreen"
            className="w-7 h-7 rounded-md bg-slate-950/85 border border-slate-700/80 text-slate-200 hover:border-cyan-400 hover:text-cyan-300 text-xs font-mono flex items-center justify-center cursor-pointer transition"
          >
            {isFullscreen ? "✕" : "⛶"}
          </button>
        )}
      </div>

      {/* Progress indicator */}
      <div className="absolute left-0 right-0 bottom-0 h-[2px] bg-white/5 pointer-events-none">
        <div
          className="h-full bg-cyan-400 transition-all duration-100"
          style={{
            width: `${progress}%`,
            opacity: isComputing ? 1 : 0,
          }}
        />
      </div>
    </div>
  );

  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-[#060812]/95 backdrop-blur-md p-4 flex flex-col">
        {stageBody}
      </div>
    );
  }

  return stageBody;
};
