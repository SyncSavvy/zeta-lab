import { windowZeros, MAX_HEIGHT } from "../phases/phaseCatalog";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Complex, ComplexViewport, Language, PinnedPoint } from "../../types/math";
import { KNOWN_ZEROS } from "../../math/specialFunctions";
import {
  type ComplexCameraState,
  clamp,
  computeNiceRuler,
  createConformalCamera,
  createFreeCamera,
  createSurfaceMetrics,
  fitRegionFree,
  screenToWorld,
  worldToScreen,
} from "../../math/complexCamera";

const REMOVABLE_PERIOD_T = (2 * Math.PI) / Math.LN2;

interface ZeroPanoramaStripProps {
  lang: Language;
  phaseCatalog?: readonly number[];
  camera: ComplexCameraState;
  detailedViewport: ComplexViewport;
  selectedPoint: Complex;
  pinnedPoints: PinnedPoint[];
  onCameraChange: (next: ComplexCameraState, pushHistory?: boolean) => void;
  onSelectPoint: (s: Complex) => void;
  onJumpToPoint?: (s: Complex, halfSpan?: number) => void;
  showRemovableEta?: boolean;
  expanded?: boolean;
  className?: string;
}

type PanoramaRangeId = "first15" | "all50" | "conjugates";

const RANGES: Record<
  PanoramaRangeId,
  { reMin: number; reMax: number; imMin: number; imMax: number; labelPt: string; labelEn: string }
> = {
  first15: {
    reMin: -1.5,
    reMax: 2.5,
    imMin: -4,
    imMax: 68,
    labelPt: "0..68",
    labelEn: "0..68",
  },
  all50: {
    reMin: -1.5,
    reMax: 2.5,
    imMin: -4,
    imMax: 148,
    labelPt: "ρ1–50",
    labelEn: "ρ1–50",
  },
  conjugates: {
    reMin: -1.5,
    reMax: 2.5,
    imMin: -54,
    imMax: 54,
    labelPt: "±54 (conj.)",
    labelEn: "±54 (conj.)",
  },
};

export const ZeroPanoramaStrip: React.FC<ZeroPanoramaStripProps> = ({
  lang,
  phaseCatalog,
  camera,
  detailedViewport,
  selectedPoint,
  pinnedPoints,
  onCameraChange,
  onSelectPoint,
  onJumpToPoint,
  showRemovableEta = true,
  expanded = false,
  className = "",
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rangeId, setRangeId] = useState<PanoramaRangeId>("first15");
  const [size, setSize] = useState({ w: expanded ? 220 : 148, h: 460 });

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startClientX: number;
    startClientY: number;
    startCenter: Complex;
    mode: "rect" | "click";
    didDrag: boolean;
  }>({
    active: false,
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    startCenter: { re: 0.5, im: KNOWN_ZEROS[0] },
    mode: "click",
    didDrag: false,
  });

  const centerT = Math.round(selectedPoint.im/10)*10;
  const follow = !!phaseCatalog && Math.abs(selectedPoint.im)>148;
  const rangeSpec = useMemo(()=>follow ? {...RANGES.all50,imMin:centerT-14,imMax:centerT+14}:RANGES[rangeId],[rangeId,follow,centerT]);

  const metrics = useMemo(
    () =>
      createSurfaceMetrics(size.w, size.h, {
        top: 10,
        right: 8,
        bottom: 22,
        left: 34,
      }),
    [size.w, size.h]
  );

  const panoCamera = useMemo(
    () => fitRegionFree(rangeSpec, metrics),
    [rangeSpec, metrics]
  );

  const rulers = useMemo(() => {
    const reRuler = computeNiceRuler(panoCamera.unitsPerPxRe, Math.min(46, metrics.width * 0.42));
    const imRuler = computeNiceRuler(panoCamera.unitsPerPxIm, Math.min(54, metrics.height * 0.16));
    return { reRuler, imRuler };
  }, [panoCamera, metrics]);

  const visibleZeros = useMemo(() =>
    windowZeros(phaseCatalog ?? KNOWN_ZEROS,rangeSpec.imMin,rangeSpec.imMax)
      .map(z=>({...z,idx:z.signedIdx})),[phaseCatalog,rangeSpec]);

  const removablePoints = useMemo(() => {
    if (!showRemovableEta) return [];
    const pts: { k: number; t: number }[] = [];
    const maxK = Math.ceil(Math.max(Math.abs(rangeSpec.imMin), Math.abs(rangeSpec.imMax)) / REMOVABLE_PERIOD_T);
    for (let k = -maxK; k <= maxK; k++) {
      if (k === 0) continue;
      const t = k * REMOVABLE_PERIOD_T;
      if (t >= rangeSpec.imMin && t <= rangeSpec.imMax) pts.push({ k, t });
    }
    return pts;
  }, [rangeSpec, showRemovableEta]);

  // Observe container resize
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 20 && r.height > 40) {
        setSize({ w: Math.round(r.width), h: Math.round(r.height) });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Draw panorama canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = size.w;
    const H = size.h;
    const tw = Math.max(1, Math.round(W * dpr));
    const th = Math.max(1, Math.round(H * dpr));
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = "#080b13";
    ctx.fillRect(0, 0, W, H);

    const { x0, y0, width: pW, height: pH } = metrics;

    // Plot area background
    ctx.fillStyle = "#0b0f1a";
    ctx.fillRect(x0, y0, pW, pH);

    // Clip to inner plot
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, pW, pH);
    ctx.clip();

    // Critical strip 0 <= Re <= 1
    const s0 = worldToScreen(panoCamera, metrics, { re: 0, im: 0 });
    const s1 = worldToScreen(panoCamera, metrics, { re: 1, im: 0 });
    const sHalf = worldToScreen(panoCamera, metrics, { re: 0.5, im: 0 });
    ctx.fillStyle = "rgba(56, 189, 248, 0.08)";
    ctx.fillRect(s0.x, y0, s1.x - s0.x, pH);

    ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    for (const bx of [s0.x, s1.x]) {
      ctx.beginPath();
      ctx.moveTo(bx, y0);
      ctx.lineTo(bx, y0 + pH);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Critical line Re = 1/2
    ctx.strokeStyle = "rgba(56, 189, 248, 0.72)";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(sHalf.x, y0);
    ctx.lineTo(sHalf.x, y0 + pH);
    ctx.stroke();
    ctx.setLineDash([]);

    // Real axis Im = 0
    if (rangeSpec.imMin <= 0 && rangeSpec.imMax >= 0) {
      const yZero = worldToScreen(panoCamera, metrics, { re: 0, im: 0 }).y;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, yZero);
      ctx.lineTo(x0 + pW, yZero);
      ctx.stroke();
    }

    // Horizontal t grid lines
    const tStep = rangeSpec.imMax - rangeSpec.imMin > 100 ? 20 : 10;
    const tStart = Math.ceil(rangeSpec.imMin / tStep) * tStep;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.1)";
    ctx.lineWidth = 1;
    for (let tv = tStart; tv <= rangeSpec.imMax; tv += tStep) {
      const py = worldToScreen(panoCamera, metrics, { re: 0, im: tv }).y;
      ctx.beginPath();
      ctx.moveTo(x0, py);
      ctx.lineTo(x0 + pW, py);
      ctx.stroke();
    }

    // Removable singularities of eta quotient (hollow amber diamonds - NOT zeros of zeta!)
    for (const rm of removablePoints) {
      const pt = worldToScreen(panoCamera, metrics, { re: 1, im: rm.t });
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "rgba(251, 191, 36, 0.15)";
      ctx.strokeStyle = "rgba(251, 191, 36, 0.85)";
      ctx.lineWidth = 1.1;
      ctx.fillRect(-2.6, -2.6, 5.2, 5.2);
      ctx.strokeRect(-2.6, -2.6, 5.2, 5.2);
      ctx.restore();
    }

    // Simple pole at s = 1 (rose cross + ring)
    if (rangeSpec.imMin <= 0 && rangeSpec.imMax >= 0) {
      const polePt = worldToScreen(panoCamera, metrics, { re: 1, im: 0 });
      ctx.beginPath();
      ctx.arc(polePt.x, polePt.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(251, 113, 133, 0.25)";
      ctx.fill();
      ctx.strokeStyle = "#fb7185";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(polePt.x - 3, polePt.y - 3);
      ctx.lineTo(polePt.x + 3, polePt.y + 3);
      ctx.moveTo(polePt.x + 3, polePt.y - 3);
      ctx.lineTo(polePt.x - 3, polePt.y + 3);
      ctx.stroke();
      ctx.font = "600 9px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#fda4af";
      ctx.textAlign = "left";
      ctx.fillText("s=1", polePt.x + 6, polePt.y - 6);
    }

    // Catalogued zeros with collision-free labels
    let lastLabelY = -999;
    ctx.font = "500 9px 'JetBrains Mono', monospace";
    for (const z of visibleZeros) {
      const pt = worldToScreen(panoCamera, metrics, { re: 0.5, im: z.gamma });
      const isSelected = Math.hypot(selectedPoint.re - 0.5, selectedPoint.im - z.gamma) < 0.25;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isSelected ? 4.2 : 2.9, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? "#57f2c4" : "#38bdf8";
      ctx.fill();
      ctx.strokeStyle = "#060812";
      ctx.lineWidth = 1;
      ctx.stroke();

      if (Math.abs(pt.y - lastLabelY) >= 13 || isSelected) {
        ctx.fillStyle = isSelected ? "#57f2c4" : "#7dd3fc";
        ctx.textAlign = "left";
        const lbl = expanded ? `${z.label} (${Math.abs(z.gamma).toFixed(1)})` : z.label;
        ctx.fillText(lbl, pt.x + 6, pt.y + 3);
        lastLabelY = pt.y;
      }
    }

    // Pinned points
    for (const pin of pinnedPoints) {
      const pt = worldToScreen(panoCamera, metrics, pin.s);
      if (pt.y < y0 - 8 || pt.y > y0 + pH + 8) continue;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = pin.color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-3, -3, 6, 6);
      ctx.restore();
    }

    // Active selected point (teal target)
    const selPt = worldToScreen(panoCamera, metrics, selectedPoint);
    if (selPt.y >= y0 - 10 && selPt.y <= y0 + pH + 10) {
      ctx.beginPath();
      ctx.arc(selPt.x, selPt.y, 5.5, 0, Math.PI * 2);
      ctx.strokeStyle = "#2dd4bf";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(selPt.x, selPt.y, 2, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    }

    // Detailed camera footprint rectangle (draggable!)
    const topLeft = worldToScreen(panoCamera, metrics, {
      re: detailedViewport.reMin,
      im: detailedViewport.imMax,
    });
    const botRight = worldToScreen(panoCamera, metrics, {
      re: detailedViewport.reMax,
      im: detailedViewport.imMin,
    });
    const rx = Math.min(topLeft.x, botRight.x);
    const ry = Math.min(topLeft.y, botRight.y);
    const rw = Math.max(8, Math.abs(botRight.x - topLeft.x));
    const rh = Math.max(8, Math.abs(botRight.y - topLeft.y));

    ctx.fillStyle = "rgba(45, 212, 191, 0.14)";
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = "#2dd4bf";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(rx, ry, rw, rh);

    ctx.restore();

    // Outer frame border
    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x0, y0, pW, pH);

    // Axis ticks outside inner plot (zero overlap!)
    ctx.font = "9.5px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#94a3b8";
    ctx.textAlign = "right";
    for (let tv = tStart; tv <= rangeSpec.imMax; tv += tStep) {
      const py = worldToScreen(panoCamera, metrics, { re: 0, im: tv }).y;
      if (py < y0 + 6 || py > y0 + pH - 4) continue;
      ctx.fillText(`${tv}i`, x0 - 4, py + 3);
    }

    ctx.textAlign = "center";
    for (const rv of [-1, 0, 1, 2]) {
      const px = worldToScreen(panoCamera, metrics, { re: rv, im: 0 }).x;
      if (px < x0 + 6 || px > x0 + pW - 6) continue;
      ctx.fillText(String(rv), px, y0 + pH + 13);
    }

    // Dual rulers (Re horizontal at top-right + Im vertical at bottom-left, never touching s=1)
    const rPadX = x0 + pW - 6;
    const rTopY = y0 + 16;
    const rPadY = y0 + pH - 8;
    ctx.strokeStyle = "#fbbf24";
    ctx.fillStyle = "#fbbf24";
    ctx.lineWidth = 1.4;
    // Horizontal Re bar (top-right inside plot)
    ctx.beginPath();
    ctx.moveTo(rPadX - rulers.reRuler.pixels, rTopY);
    ctx.lineTo(rPadX, rTopY);
    ctx.moveTo(rPadX - rulers.reRuler.pixels, rTopY - 3);
    ctx.lineTo(rPadX - rulers.reRuler.pixels, rTopY + 1);
    ctx.moveTo(rPadX, rTopY - 3);
    ctx.lineTo(rPadX, rTopY + 1);
    ctx.stroke();
    ctx.textAlign = "right";
    ctx.font = "8.5px 'JetBrains Mono', monospace";
    ctx.fillText(`Re ${rulers.reRuler.label}`, rPadX, rTopY - 4);

    // Vertical Im bar (bottom-left inside plot)
    const imBarX = x0 + 7;
    const imBarTop = Math.max(y0 + 18, rPadY - rulers.imRuler.pixels);
    ctx.beginPath();
    ctx.moveTo(imBarX, imBarTop);
    ctx.lineTo(imBarX, rPadY);
    ctx.moveTo(imBarX - 2.5, imBarTop);
    ctx.lineTo(imBarX + 2.5, imBarTop);
    ctx.moveTo(imBarX - 2.5, rPadY);
    ctx.lineTo(imBarX + 2.5, rPadY);
    ctx.stroke();
    ctx.textAlign = "left";
    ctx.fillText(`Im ${rulers.imRuler.label}`, imBarX + 4, imBarTop + 7);
  }, [
    size,
    metrics,
    panoCamera,
    rangeSpec,
    visibleZeros,
    removablePoints,
    pinnedPoints,
    selectedPoint,
    detailedViewport,
    rulers,
    expanded,
  ]);

  const moveCameraCenterTo = useCallback(
    (nextCenter: Complex, pushHistory: boolean) => {
      const clampedCenter: Complex = {
        re: clamp(nextCenter.re, -30, 30),
        im: clamp(nextCenter.im, phaseCatalog ? -MAX_HEIGHT : -340, phaseCatalog ? MAX_HEIGHT : 340),
      };
      const nextCam =
        camera.kind === "conformal"
          ? createConformalCamera(clampedCenter, camera.unitsPerPx)
          : createFreeCamera(clampedCenter, camera.unitsPerPxRe, camera.unitsPerPxIm);
      onCameraChange(nextCam, pushHistory);
    },
    [camera, onCameraChange, phaseCatalog]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    // Check if pointer is inside the camera footprint rect
    const tl = worldToScreen(panoCamera, metrics, {
      re: detailedViewport.reMin,
      im: detailedViewport.imMax,
    });
    const br = worldToScreen(panoCamera, metrics, {
      re: detailedViewport.reMax,
      im: detailedViewport.imMin,
    });
    const inRect =
      px >= Math.min(tl.x, br.x) - 6 &&
      px <= Math.max(tl.x, br.x) + 6 &&
      py >= Math.min(tl.y, br.y) - 6 &&
      py <= Math.max(tl.y, br.y) + 6;

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCenter: { ...camera.center },
      mode: inRect ? "rect" : "click",
      didDrag: false,
    };

    if (!inRect) {
      const worldPt = screenToWorld(panoCamera, metrics, px, py);
      // Immediately center detailed camera at clicked/dragged height while keeping Re sensible
      dragRef.current.startCenter = worldPt;
      moveCameraCenterTo(worldPt, false);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ds = dragRef.current;
    if (!ds.active || ds.pointerId !== e.pointerId) return;
    const dx = e.clientX - ds.startClientX;
    const dy = e.clientY - ds.startClientY;
    if (Math.hypot(dx, dy) > 3) ds.didDrag = true;

    const nextCenter: Complex = {
      re: ds.startCenter.re + dx * panoCamera.unitsPerPxRe,
      im: ds.startCenter.im - dy * panoCamera.unitsPerPxIm,
    };
    moveCameraCenterTo(nextCenter, false);
  };

  const finishGesture = (e: React.PointerEvent<HTMLCanvasElement>, cancelled: boolean) => {
    const ds = dragRef.current;
    if (!ds.active || ds.pointerId !== e.pointerId) return;
    ds.active = false;
    ds.pointerId = null;

    if (cancelled) {
      moveCameraCenterTo(ds.startCenter, false);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    if (!ds.didDrag) {
      // Hit-test nearest zero or pole within 12px for crisp 1-click study
      let bestTarget: Complex | null = null;
      let bestDist = 13;

      for (const z of visibleZeros) {
        const pt = worldToScreen(panoCamera, metrics, { re: 0.5, im: z.gamma });
        const d = Math.hypot(px - pt.x, py - pt.y);
        if (d < bestDist) {
          bestDist = d;
          bestTarget = { re: 0.5, im: z.gamma };
        }
      }

      const polePt = worldToScreen(panoCamera, metrics, { re: 1, im: 0 });
      if (Math.hypot(px - polePt.x, py - polePt.y) < bestDist) {
        bestTarget = { re: 1, im: 0 };
      }

      if (bestTarget) {
        onSelectPoint(bestTarget);
        if (onJumpToPoint) onJumpToPoint(bestTarget);
        else moveCameraCenterTo(bestTarget, true);
        return;
      }

      const worldPt = screenToWorld(panoCamera, metrics, px, py);
      moveCameraCenterTo(worldPt, true);
    } else {
      const dx = e.clientX - ds.startClientX;
      const dy = e.clientY - ds.startClientY;
      moveCameraCenterTo(
        {
          re: ds.startCenter.re + dx * panoCamera.unitsPerPxRe,
          im: ds.startCenter.im - dy * panoCamera.unitsPerPxIm,
        },
        true
      );
    }
  };

  return (
    <div
      data-testid="zero-panorama-strip"
      className={`flex flex-col bg-[#0c101a] border border-slate-800/90 rounded-lg overflow-hidden shrink-0 ${
        expanded ? "w-[228px]" : "w-[156px]"
      } ${className}`}
    >
      {/* Header + explicit non-conformal warning */}
      <div className="px-2 py-1.5 border-b border-slate-800/80 bg-[#0f1421] space-y-1">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[10.5px] font-mono font-semibold text-cyan-300 truncate">
            {lang === "pt" ? "Panorama dos zeros" : "Zero Panorama"}
          </span>
        </div>
        <div
          className="px-1.5 py-0.5 rounded bg-amber-500/12 border border-amber-500/35 text-[9.5px] font-mono text-amber-300 leading-tight"
          title={
            lang === "pt"
              ? "Os eixos Re e Im possuem escalas independentes neste panorama. Use a vista 1:1 principal para ângulos e distâncias."
              : "Re and Im axes have independent scales in this panorama. Use the main 1:1 view for angles and distances."
          }
        >
          {lang === "pt" ? "Escalas independentes" : "Independent scales"}
        </div>
        <div className="flex items-center gap-0.5 font-mono text-[9.5px]">
          {(Object.keys(RANGES) as PanoramaRangeId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {setRangeId(id); if(follow) {const pt={re:.5,im:KNOWN_ZEROS[0]}; onSelectPoint(pt); onJumpToPoint?.(pt);}}}
              className={`flex-1 px-1 py-0.5 rounded cursor-pointer transition ${
                !follow && rangeId === id
                  ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/35"
                  : "text-slate-400 hover:text-slate-200 border border-transparent"
              }`}
            >
              {lang === "pt" ? RANGES[id].labelPt : RANGES[id].labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive vertical strip */}
      <div ref={wrapRef} className="relative flex-1 min-h-[260px] w-full">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full block cursor-grab active:cursor-grabbing touch-none"
          aria-label={
            lang === "pt"
              ? "Panorama vertical dos zeros de zeta com retângulo arrastável da câmera"
              : "Vertical panorama of zeta zeros with draggable camera rectangle"
          }
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => finishGesture(e, false)}
          onPointerCancel={(e) => finishGesture(e, true)}
          onLostPointerCapture={(e) => finishGesture(e, true)}
        />
      </div>

      {/* Footer note */}
      <div className="px-2 py-1 border-t border-slate-800/80 bg-[#0a0d16] text-[9px] font-mono text-slate-400 leading-tight">
        {lang === "pt"
          ? "Arraste o quadro · Não ler ângulos"
          : "Drag frame · Do not read angles"}
      </div>
    </div>
  );
};
