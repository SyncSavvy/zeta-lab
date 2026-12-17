import { windowZeros, MAX_HEIGHT } from "../phases/phaseCatalog";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  Complex,
  ComplexViewport,
  FunctionId,
  Language,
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
  KNOWN_ZEROS,
} from "../../math/specialFunctions";
import { ComplexWorkerPool } from "../../workers/workerPool";
import type { ObservatoryOverlays } from "../../state/ObservatoryContext";
import {
  type ComplexCameraState,
  type PlotSurfaceMetrics,
  clamp,
  computeNiceGridStep,
  computeNiceRuler,
  createConformalCamera,
  createSurfaceMetrics,
  DEFAULT_DOMAIN_INSETS,
  fitRegionConformal,
  fitRegionFree,
  formatAxisTick,
  getCameraScaleInfo,
  getCameraViewport,
  isInsidePlotArea,
  panCameraByPixels,
  pinchCamera,
  screenToWorld,
  wheelEventToZoomFactor,
  worldToScreen,
  zoomCameraAtScreenPoint,
} from "../../math/complexCamera";

const REMOVABLE_PERIOD_T = (2 * Math.PI) / Math.LN2;
const MAX_KNOWN_ZERO = KNOWN_ZEROS[KNOWN_ZEROS.length - 1];

export interface DomainCanvas2DProps {
  functionId: FunctionId;
  camera: ComplexCameraState;
  onCameraChange: (cam: ComplexCameraState, options?: { pushHistory?: boolean }) => void;
  onMetricsChange?: (metrics: PlotSurfaceMetrics) => void;
  onResetView?: () => void;
  onFitSelection?: () => void;
  canGoBackView?: boolean;
  canGoForwardView?: boolean;
  onGoBackView?: () => void;
  onGoForwardView?: () => void;
  showCalibrationCircle?: boolean;
  onToggleCalibrationCircle?: () => void;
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
  onFieldReady?: (
    field: ComplexFieldGrid,
    meta: { elapsedMs: number; workersUsed: number; isPreview: boolean }
  ) => void;
  lang?: Language;
  compact?: boolean;
  label?: string;
  heightClass?: string;
  phaseCatalog?: readonly number[];
  showRemovableEtaMarkers?: boolean;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return false;
}

export const DomainCanvas2D: React.FC<DomainCanvas2DProps> = ({
  functionId,
  camera,
  onCameraChange,
  onMetricsChange,
  onResetView,
  onFitSelection,
  canGoBackView = false,
  canGoForwardView = false,
  onGoBackView,
  onGoForwardView,
  showCalibrationCircle = false,
  onToggleCalibrationCircle,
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
  lang = "pt",
  compact = false,
  label,
  heightClass,
  phaseCatalog,
  showRemovableEtaMarkers = false,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const domainCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const fieldRef = useRef<ComplexFieldGrid | null>(null);
  const poolRef = useRef<ComplexWorkerPool | null>(null);
  const jobGenRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const isVisibleRef = useRef(true);

  const [progress, setProgress] = useState(0);
  const [isComputing, setIsComputing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [wheelZoomEnabled, setWheelZoomEnabled] = useState(true);
  const [metrics, setMetrics] = useState<PlotSurfaceMetrics>(() =>
    createSurfaceMetrics(800, 480, DEFAULT_DOMAIN_INSETS)
  );

  // Transient interactive camera during drag/pinch/wheel gestures (zero React lag!)
  const liveCameraRef = useRef<ComplexCameraState>(camera);
  liveCameraRef.current = camera;
  const metricsRef = useRef<PlotSurfaceMetrics>(metrics);
  metricsRef.current = metrics;

  const hoverSRef = useRef<Complex | null>(null);
  const hoverPxRef = useRef<{ x: number; y: number } | null>(null);
  const hoverThrottleRef = useRef<number>(0);

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    mode: "none" | "pan" | "box" | "drag_s" | "pinch";
    startPx: [number, number];
    startCamera: ComplexCameraState;
    boxEnd: [number, number];
    didDrag: boolean;
    pinchStartDist: number;
    pinchAnchorWorld: Complex;
    pinchStartCamera: ComplexCameraState;
  }>({
    mode: "none",
    startPx: [0, 0],
    startCamera: camera,
    boxEnd: [0, 0],
    didDrag: false,
    pinchStartDist: 1,
    pinchAnchorWorld: { re: 0, im: 0 },
    pinchStartCamera: camera,
  });

  const fnMeta = FUNCTION_REGISTRY[functionId];
  const scaleInfo = useMemo(() => getCameraScaleInfo(camera), [camera]);
  const viewport = useMemo(() => getCameraViewport(camera, metrics), [camera, metrics]);

  const visibleFeatures = useMemo(() => {
    const limit = phaseCatalog ? MAX_HEIGHT : 350;
    const tLo = Math.max(-limit, viewport.imMin - 2);
    const tHi = Math.min(limit, viewport.imMax + 2);
    const rawZeros = !phaseCatalog && fnMeta.supportsZetaZerosOverlay ? findZerosInRange(tLo, tHi) : [];
    const zeros = phaseCatalog && fnMeta.supportsZetaZerosOverlay ? windowZeros(phaseCatalog,tLo,tHi).map(({gamma,signedIdx})=>({t:gamma,isCatalogued:true,signedIdx})) : rawZeros.map((t) => {
      const absT = Math.abs(t);
      const catalogIdx = KNOWN_ZEROS.findIndex((g) => Math.abs(g - absT) < 1e-4);
      const isCatalogued = catalogIdx >= 0;
      const signedIdx = isCatalogued ? (t >= 0 ? catalogIdx + 1 : -(catalogIdx + 1)) : null;
      return { t, isCatalogued, signedIdx };
    });

    const gramPts = fnMeta.supportsGramPointsOverlay
      ? findGramPointsInRange(Math.max(7, viewport.imMin), Math.min(limit, viewport.imMax))
      : [];

    const removableEta: { k: number; t: number }[] = [];
    if (showRemovableEtaMarkers || functionId === "eta") {
      const kMin = Math.floor(tLo / REMOVABLE_PERIOD_T);
      const kMax = Math.ceil(tHi / REMOVABLE_PERIOD_T);
      for (let k = kMin; k <= kMax; k++) {
        if (k === 0) continue;
        const t = k * REMOVABLE_PERIOD_T;
        if (t >= tLo && t <= tHi) removableEta.push({ k, t });
      }
    }

    return { zeros, gramPts, removableEta };
  }, [phaseCatalog, fnMeta, viewport.imMin, viewport.imMax, showRemovableEtaMarkers, functionId]);

  // Initialize & dispose Worker Pool
  useEffect(() => {
    const pool = new ComplexWorkerPool(compact ? 4 : undefined);
    poolRef.current = pool;
    return () => {
      pool.dispose();
      poolRef.current = null;
    };
  }, [compact]);

  // Track visibility (pause offscreen work cleanly)
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const onVis = () => {
      isVisibleRef.current = !document.hidden;
    };
    document.addEventListener("visibilitychange", onVis);
    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) isVisibleRef.current = entry.isIntersecting && !document.hidden;
        },
        { threshold: 0.01 }
      );
      io.observe(wrap);
    }
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      io?.disconnect();
    };
  }, []);

  /**
   * Projects cached domain field onto the domain canvas using the exact unified
   * worldToScreen camera transform. DPR scales ONLY the backing store.
   * Never applies independent non-world scaleX/scaleY distortion to the bitmap!
   */
  const blitDomain = useCallback((camOverride?: ComplexCameraState) => {
    const canvas = domainCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const m = metricsRef.current;
    const cam = camOverride ?? liveCameraRef.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#080b12";
    ctx.fillRect(0, 0, m.cssWidth, m.cssHeight);

    // Clip bitmap strictly to inner usable plot rect (margins stay crisp for ticks)
    ctx.beginPath();
    ctx.rect(m.x0, m.y0, m.width, m.height);
    ctx.clip();
    ctx.fillStyle = "#060812";
    ctx.fillRect(m.x0, m.y0, m.width, m.height);

    const field = fieldRef.current;
    const bmp = offscreenRef.current;
    if (field && bmp) {
      const tl = worldToScreen(cam, m, { re: field.reMin, im: field.imMax });
      const br = worldToScreen(cam, m, { re: field.reMax, im: field.imMin });
      const dstX = tl.x;
      const dstY = tl.y;
      const dstW = br.x - tl.x;
      const dstH = br.y - tl.y;
      if (dstW > 1 && dstH > 1) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(bmp, dstX, dstY, dstW, dstH);
      }
    }

    ctx.restore();
  }, []);

  const drawOverlays = useCallback(
    (camOverride?: ComplexCameraState) => {
      const canvas = overlayCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const m = metricsRef.current;
      const cam = camOverride ?? liveCameraRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vp = getCameraViewport(cam, m);
      const sInfo = getCameraScaleInfo(cam);

      const { x0, y0, width: W, height: H } = m;
      const toPt = (re: number, im: number) => worldToScreen(cam, m, { re, im });

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, m.cssWidth, m.cssHeight);

      // Clip interior features to inner usable plot area
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, W, H);
      ctx.clip();

      // 1. Critical Strip (only if supported)
      if (overlays.strip && fnMeta.supportsCriticalStripOverlay) {
        const sx0 = toPt(0, 0).x;
        const sx1 = toPt(1, 0).x;
        if (sx1 > x0 && sx0 < x0 + W) {
          ctx.fillStyle = "rgba(56, 189, 248, 0.065)";
          ctx.fillRect(
            Math.max(x0, sx0),
            y0,
            Math.min(x0 + W, sx1) - Math.max(x0, sx0),
            H
          );
          ctx.strokeStyle = "rgba(56, 189, 248, 0.28)";
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 5]);
          for (const bx of [sx0, sx1]) {
            if (bx >= x0 && bx <= x0 + W) {
              ctx.beginPath();
              ctx.moveTo(bx, y0);
              ctx.lineTo(bx, y0 + H);
              ctx.stroke();
            }
          }
          ctx.setLineDash([]);
        }
        const sxHalf = toPt(0.5, 0).x;
        if (sxHalf >= x0 && sxHalf <= x0 + W) {
          ctx.setLineDash([7, 5]);
          ctx.strokeStyle = "rgba(56, 189, 248, 0.78)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(sxHalf, y0);
          ctx.lineTo(sxHalf, y0 + H);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // 2. Interior Grid lines & Real/Imaginary axes
      const reSpan = vp.reMax - vp.reMin;
      const imSpan = vp.imMax - vp.imMin;
      const reStep = computeNiceGridStep(reSpan, Math.max(4, Math.floor(W / 95)));
      const imStep = computeNiceGridStep(imSpan, Math.max(4, Math.floor(H / 65)));
      const reStart = Math.ceil(vp.reMin / reStep) * reStep;
      const imStart = Math.ceil(vp.imMin / imStep) * imStep;

      if (overlays.grid) {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.07)";
        ctx.lineWidth = 1;

        for (let r = reStart; r <= vp.reMax + reStep * 1e-6; r += reStep) {
          const x = toPt(r, 0).x;
          ctx.beginPath();
          ctx.moveTo(x, y0);
          ctx.lineTo(x, y0 + H);
          ctx.stroke();
        }
        for (let im = imStart; im <= vp.imMax + imStep * 1e-6; im += imStep) {
          const y = toPt(0, im).y;
          ctx.beginPath();
          ctx.moveTo(x0, y);
          ctx.lineTo(x0 + W, y);
          ctx.stroke();
        }

        const originPt = toPt(0, 0);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
        ctx.lineWidth = 1.1;
        if (originPt.y >= y0 && originPt.y <= y0 + H) {
          ctx.beginPath();
          ctx.moveTo(x0, originPt.y);
          ctx.lineTo(x0 + W, originPt.y);
          ctx.stroke();
        }
        if (originPt.x >= x0 && originPt.x <= x0 + W) {
          ctx.beginPath();
          ctx.moveTo(originPt.x, y0);
          ctx.lineTo(originPt.x, y0 + H);
          ctx.stroke();
        }
      }

      // 3. Optional 1:1 Calibration Circle (world-space radius!)
      if (showCalibrationCircle) {
        const ruler = computeNiceRuler(sInfo.unitsPerPxRe, 76);
        const radWorld = ruler.units;
        const centerWorld =
          selectedPoint.re >= vp.reMin &&
          selectedPoint.re <= vp.reMax &&
          selectedPoint.im >= vp.imMin &&
          selectedPoint.im <= vp.imMax
            ? selectedPoint
            : cam.center;
        const cPt = toPt(centerWorld.re, centerWorld.im);
        const rx = radWorld * sInfo.pxPerUnitRe;
        const ry = radWorld * sInfo.pxPerUnitIm;
        ctx.save();
        ctx.strokeStyle = sInfo.isConformal
          ? "rgba(45, 212, 191, 0.85)"
          : "rgba(251, 191, 36, 0.85)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.ellipse(cPt.x, cPt.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.fillStyle = sInfo.isConformal ? "#5eead4" : "#fcd34d";
        ctx.textAlign = "center";
        ctx.fillText(`r = ${ruler.label}`, cPt.x, cPt.y - ry - 5);
        ctx.restore();
      }

      // 4. Gram points (amber diamonds ◆)
      if (overlays.gram && fnMeta.supportsGramPointsOverlay) {
        const gx = toPt(0.5, 0).x;
        if (gx >= x0 - 10 && gx <= x0 + W + 10) {
          for (const gp of visibleFeatures.gramPts) {
            const gy = toPt(0.5, gp.t).y;
            if (gy < y0 - 10 || gy > y0 + H + 10) continue;
            ctx.save();
            ctx.translate(gx, gy);
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = "rgba(251, 191, 36, 0.9)";
            ctx.strokeStyle = "rgba(6, 8, 16, 0.85)";
            ctx.lineWidth = 1;
            ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
            ctx.strokeRect(-3.2, -3.2, 6.4, 6.4);
            ctx.restore();
          }
        }
      }

      // 5. Removable singularities of η-quotient on Re(s) = 1 (hollow amber diamond ◇ — NOT zeros of ζ!)
      if (visibleFeatures.removableEta.length > 0) {
        const rx = toPt(1, 0).x;
        if (rx >= x0 - 12 && rx <= x0 + W + 12) {
          for (const rm of visibleFeatures.removableEta) {
            const ry = toPt(1, rm.t).y;
            if (ry < y0 - 10 || ry > y0 + H + 10) continue;
            ctx.save();
            ctx.translate(rx, ry);
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = "rgba(251, 191, 36, 0.16)";
            ctx.strokeStyle = "#fbbf24";
            ctx.lineWidth = 1.4;
            ctx.fillRect(-3.6, -3.6, 7.2, 7.2);
            ctx.strokeRect(-3.6, -3.6, 7.2, 7.2);
            ctx.restore();
          }
        }
      }

      // 6. Non-trivial zeros (cyan ● catalogued vs hollow dashed ◌ numerical estimate)
      if (overlays.zeros && fnMeta.supportsZetaZerosOverlay) {
        const zx = toPt(0.5, 0).x;
        if (zx >= x0 - 14 && zx <= x0 + W + 14) {
          let lastLblY = -999;
          ctx.font = "600 10px 'JetBrains Mono', monospace";
          for (const z of visibleFeatures.zeros) {
            const zy = toPt(0.5, z.t).y;
            if (zy < y0 - 12 || zy > y0 + H + 12) continue;
            ctx.beginPath();
            ctx.arc(zx, zy, 4.6, 0, Math.PI * 2);
            if (z.isCatalogued) {
              ctx.fillStyle = "rgba(56, 189, 248, 0.94)";
              ctx.fill();
              ctx.strokeStyle = "rgba(6, 8, 16, 0.9)";
              ctx.lineWidth = 1.4;
              ctx.stroke();
            } else {
              ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
              ctx.fill();
              ctx.setLineDash([2, 2]);
              ctx.strokeStyle = "#7dd3fc";
              ctx.lineWidth = 1.4;
              ctx.stroke();
              ctx.setLineDash([]);
            }

            // Avoid overlapping a pinned-point label sitting on the exact same coordinate
            const hasPinHere = pinnedPoints.some(
              (pin) => Math.hypot(pin.s.re - 0.5, pin.s.im - z.t) < 0.04
            );
            if (!hasPinHere && Math.abs(zy - lastLblY) >= 18) {
              const lbl = z.signedIdx
                ? z.signedIdx > 0
                  ? `ρ${z.signedIdx}`
                  : `ρ̄${-z.signedIdx}`
                : `~${z.t.toFixed(1)}i`;
              ctx.fillStyle = "rgba(6, 8, 16, 0.78)";
              const tw = ctx.measureText(lbl).width;
              ctx.fillRect(zx + 7, zy - 7, tw + 6, 13);
              ctx.fillStyle = z.isCatalogued ? "#7dd3fc" : "#bae6fd";
              ctx.textAlign = "left";
              ctx.fillText(lbl, zx + 10, zy + 3);
              lastLblY = zy;
            }
          }
        }
      }

      // 7. Trivial zeros (amber hollow circle ○)
      if (overlays.trivial && fnMeta.supportsTrivialZerosOverlay) {
        const ty = toPt(0, 0).y;
        if (ty >= y0 - 12 && ty <= y0 + H + 12) {
          const nMin = Math.ceil(vp.reMin / 2) * 2;
          for (
            let n = Math.min(-2, Math.floor(vp.reMax / 2) * 2);
            n >= Math.max(-60, nMin);
            n -= 2
          ) {
            if (n >= 0) continue;
            const tx = toPt(n, 0).x;
            if (tx < x0 - 10 || tx > x0 + W + 10) continue;
            ctx.beginPath();
            ctx.arc(tx, ty, 4, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(251, 191, 36, 0.25)";
            ctx.fill();
            ctx.strokeStyle = "#fbbf24";
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }
      }

      // 8. Function-specific poles (rose × + ring)
      for (const pole of fnMeta.poleMarkers) {
        const pPt = toPt(pole.re, pole.im);
        if (
          pPt.x >= x0 - 20 &&
          pPt.x <= x0 + W + 20 &&
          pPt.y >= y0 - 20 &&
          pPt.y <= y0 + H + 20
        ) {
          ctx.beginPath();
          ctx.arc(pPt.x, pPt.y, 7, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(251, 113, 133, 0.22)";
          ctx.fill();
          ctx.strokeStyle = "#fb7185";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(pPt.x - 3.5, pPt.y - 3.5);
          ctx.lineTo(pPt.x + 3.5, pPt.y + 3.5);
          ctx.moveTo(pPt.x + 3.5, pPt.y - 3.5);
          ctx.lineTo(pPt.x - 3.5, pPt.y + 3.5);
          ctx.stroke();

          ctx.font = "600 10px 'JetBrains Mono', monospace";
          const txt = `${lang === "pt" ? "polo" : "pole"} ${pole.re}`;
          const tw = ctx.measureText(txt).width;
          ctx.fillStyle = "rgba(6, 8, 16, 0.82)";
          ctx.fillRect(pPt.x + 9, pPt.y - 7, tw + 6, 14);
          ctx.fillStyle = "#fda4af";
          ctx.textAlign = "left";
          ctx.fillText(txt, pPt.x + 12, pPt.y + 3);
        }
      }

      // 9. Synced hover dot from Critical Line chart
      if (chartHoverT !== null && fnMeta.supportsCriticalStripOverlay) {
        const cPt = toPt(0.5, chartHoverT);
        if (cPt.x >= x0 - 15 && cPt.x <= x0 + W + 15 && cPt.y >= y0 - 15 && cPt.y <= y0 + H + 15) {
          ctx.beginPath();
          ctx.arc(cPt.x, cPt.y, 8.5, 0, Math.PI * 2);
          ctx.strokeStyle = "#57f2c4";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cPt.x, cPt.y, 3, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
        }
      }

      // 10. Multi-pinned points (distinct diamond marker + tag)
      for (const pin of pinnedPoints) {
        const pPt = toPt(pin.s.re, pin.s.im);
        if (pPt.x < x0 - 20 || pPt.x > x0 + W + 20 || pPt.y < y0 - 20 || pPt.y > y0 + H + 20) {
          continue;
        }
        ctx.save();
        ctx.translate(pPt.x, pPt.y);
        ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = pin.color;
        ctx.fillStyle = "rgba(6, 8, 16, 0.7)";
        ctx.lineWidth = 1.8;
        ctx.fillRect(-4.5, -4.5, 9, 9);
        ctx.strokeRect(-4.5, -4.5, 9, 9);
        ctx.restore();

        ctx.font = "600 10px 'JetBrains Mono', monospace";
        const tw = ctx.measureText(pin.label).width;
        ctx.fillStyle = "rgba(6, 8, 16, 0.8)";
        ctx.fillRect(pPt.x + 8, pPt.y - 16, tw + 6, 13);
        ctx.fillStyle = pin.color;
        ctx.textAlign = "left";
        ctx.fillText(pin.label, pPt.x + 11, pPt.y - 6);
      }

      // 11. Selected point (teal ◎ handle) & Functional Mirror (1 - s)
      const selPt = toPt(selectedPoint.re, selectedPoint.im);

      if (showMirror && fnMeta.supportsFunctionalMirror) {
        const mPt = toPt(1 - selectedPoint.re, -selectedPoint.im);
        const midPt = toPt(0.5, 0);

        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = "rgba(251, 191, 36, 0.72)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(selPt.x, selPt.y);
        ctx.lineTo(mPt.x, mPt.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(midPt.x, midPt.y, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = "#fbbf24";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(mPt.x, mPt.y, 5.5, 0, Math.PI * 2);
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = "600 10.5px 'JetBrains Mono', monospace";
        ctx.fillStyle = "#fbbf24";
        ctx.textAlign = "left";
        ctx.fillText("1−s", mPt.x + 8, mPt.y + 3);
      }

      if (
        selPt.x >= x0 - 20 &&
        selPt.x <= x0 + W + 20 &&
        selPt.y >= y0 - 20 &&
        selPt.y <= y0 + H + 20
      ) {
        ctx.beginPath();
        ctx.arc(selPt.x, selPt.y, 8.5, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(45, 212, 191, 0.14)";
        ctx.fill();
        ctx.strokeStyle = "#2dd4bf";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(selPt.x, selPt.y, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
      }

      // 12. Subtle hover crosshair (distinct from selection and pinned points!)
      if (hoverSRef.current && hoverPxRef.current && gestureRef.current.mode === "none") {
        const hPt = toPt(hoverSRef.current.re, hoverSRef.current.im);
        ctx.strokeStyle = "rgba(226, 232, 240, 0.35)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hPt.x - 10, hPt.y);
        ctx.lineTo(hPt.x + 10, hPt.y);
        ctx.moveTo(hPt.x, hPt.y - 10);
        ctx.lineTo(hPt.x, hPt.y + 10);
        ctx.stroke();

        // Compact floating coordinate chip kept clear of edges
        const txt = `s = ${hoverSRef.current.re.toFixed(3)} ${hoverSRef.current.im >= 0 ? "+" : "−"} ${Math.abs(hoverSRef.current.im).toFixed(3)}i`;
        ctx.font = "500 10px 'JetBrains Mono', monospace";
        const tw = ctx.measureText(txt).width;
        const bx = clamp(hPt.x + 12, x0 + 6, x0 + W - tw - 16);
        const by = clamp(hPt.y - 24, y0 + 6, y0 + H - 22);
        ctx.fillStyle = "rgba(8, 11, 18, 0.86)";
        ctx.fillRect(bx, by, tw + 10, 17);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.3)";
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, tw + 10, 17);
        ctx.fillStyle = "#cbd5e1";
        ctx.textAlign = "left";
        ctx.fillText(txt, bx + 5, by + 12);
      }

      // 13. Box-zoom rectangle
      if (gestureRef.current.mode === "box") {
        const [sx, sy] = gestureRef.current.startPx;
        const [ex, ey] = gestureRef.current.boxEnd;
        const rx = Math.min(sx, ex);
        const ry = Math.min(sy, ey);
        const rw = Math.abs(ex - sx);
        const rh = Math.abs(ey - sy);
        ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.setLineDash([]);
      }

      // 14. On-canvas Scale Ruler (1 bar in 1:1 mode; dual Re + Im bars in independent-scales mode!)
      const reRuler = computeNiceRuler(sInfo.unitsPerPxRe, Math.min(92, W * 0.2));
      const imRuler = computeNiceRuler(sInfo.unitsPerPxIm, Math.min(72, H * 0.2));
      const rBaseX = x0 + 12;
      const rBaseY = y0 + H - 12;

      ctx.fillStyle = "rgba(8, 11, 18, 0.82)";
      const boxW = Math.max(reRuler.pixels + 26, sInfo.isConformal ? 104 : 138);
      const boxH = sInfo.isConformal ? 24 : Math.max(36, imRuler.pixels + 24);
      ctx.fillRect(rBaseX - 6, rBaseY - boxH + 6, boxW, boxH);
      ctx.strokeStyle = sInfo.isConformal
        ? "rgba(148, 163, 184, 0.28)"
        : "rgba(251, 191, 36, 0.5)";
      ctx.lineWidth = 1;
      ctx.strokeRect(rBaseX - 6, rBaseY - boxH + 6, boxW, boxH);

      ctx.strokeStyle = sInfo.isConformal ? "#e2e8f0" : "#fbbf24";
      ctx.lineWidth = 1.6;
      // Horizontal Re ruler
      ctx.beginPath();
      ctx.moveTo(rBaseX, rBaseY);
      ctx.lineTo(rBaseX + reRuler.pixels, rBaseY);
      ctx.moveTo(rBaseX, rBaseY - 4);
      ctx.lineTo(rBaseX, rBaseY + 1);
      ctx.moveTo(rBaseX + reRuler.pixels, rBaseY - 4);
      ctx.lineTo(rBaseX + reRuler.pixels, rBaseY + 1);
      ctx.stroke();

      ctx.font = "600 9.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = sInfo.isConformal ? "#e2e8f0" : "#fcd34d";
      ctx.textAlign = "left";
      ctx.fillText(
        sInfo.isConformal ? `${reRuler.label} u (1:1)` : `Re: ${reRuler.label}`,
        rBaseX,
        rBaseY - 6
      );

      if (!sInfo.isConformal) {
        // Vertical Im ruler
        const vx = rBaseX + boxW - 18;
        const vyTop = rBaseY - imRuler.pixels;
        ctx.beginPath();
        ctx.moveTo(vx, vyTop);
        ctx.lineTo(vx, rBaseY);
        ctx.moveTo(vx - 3, vyTop);
        ctx.lineTo(vx + 3, vyTop);
        ctx.moveTo(vx - 3, rBaseY);
        ctx.lineTo(vx + 3, rBaseY);
        ctx.stroke();
        ctx.textAlign = "right";
        ctx.fillText(`Im: ${imRuler.label}`, vx - 6, vyTop + 8);
      }

      ctx.restore(); // End inner plot clip

      // Plot frame border
      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x0, y0, W, H);

      // Exterior Axis Ticks (in margins — never cover origin or math!)
      ctx.font = "10px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#94a3b8";

      ctx.textAlign = "center";
      let lastTickX = -999;
      for (let r = reStart; r <= vp.reMax + reStep * 1e-6; r += reStep) {
        const x = toPt(r, 0).x;
        if (x < x0 + 12 || x > x0 + W - 12) continue;
        if (x - lastTickX < 36) continue;
        ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
        ctx.beginPath();
        ctx.moveTo(x, y0 + H);
        ctx.lineTo(x, y0 + H + 4);
        ctx.stroke();
        ctx.fillText(formatAxisTick(r, reStep), x, y0 + H + 16);
        lastTickX = x;
      }

      ctx.textAlign = "right";
      let lastTickY = -999;
      for (let im = imStart; im <= vp.imMax + imStep * 1e-6; im += imStep) {
        const y = toPt(0, im).y;
        if (y < y0 + 8 || y > y0 + H - 8) continue;
        if (Math.abs(y - lastTickY) < 18) continue;
        ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
        ctx.beginPath();
        ctx.moveTo(x0 - 4, y);
        ctx.lineTo(x0, y);
        ctx.stroke();
        ctx.fillText(`${formatAxisTick(im, imStep)}i`, x0 - 6, y + 3);
        lastTickY = y;
      }

      ctx.restore();
    },
    [
      overlays,
      fnMeta,
      visibleFeatures,
      chartHoverT,
      pinnedPoints,
      selectedPoint,
      showMirror,
      showCalibrationCircle,
      lang,
    ]
  );

  // Coalesced requestAnimationFrame draw scheduler
  const scheduleRedraw = useCallback(
    (camOverride?: ComplexCameraState) => {
      if (camOverride) liveCameraRef.current = camOverride;
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        blitDomain(liveCameraRef.current);
        drawOverlays(liveCameraRef.current);
      });
    },
    [blitDomain, drawOverlays]
  );

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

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
    scheduleRedraw();
  }, [shading, scheduleRedraw]);

  // Zero-wait recolor when shading changes
  useEffect(() => {
    paintCachedField();
  }, [paintCachedField]);

  // Redraw vector overlays & re-project cached bitmap immediately when camera/selection/pins change
  useEffect(() => {
    liveCameraRef.current = camera;
    scheduleRedraw(camera);
  }, [camera, drawOverlays, scheduleRedraw]);

  // ResizeObserver for crisp DPR sizing + immediate metrics update
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextMetrics = createSurfaceMetrics(rect.width, rect.height, DEFAULT_DOMAIN_INSETS);
      metricsRef.current = nextMetrics;
      setMetrics((prev) =>
        prev.cssWidth === nextMetrics.cssWidth && prev.cssHeight === nextMetrics.cssHeight
          ? prev
          : nextMetrics
      );
      onMetricsChange?.(nextMetrics);

      const tw = Math.max(1, Math.round(rect.width * dpr));
      const th = Math.max(1, Math.round(rect.height * dpr));
      if (domainCanvasRef.current && (domainCanvasRef.current.width !== tw || domainCanvasRef.current.height !== th)) {
        domainCanvasRef.current.width = tw;
        domainCanvasRef.current.height = th;
      }
      if (overlayCanvasRef.current && (overlayCanvasRef.current.width !== tw || overlayCanvasRef.current.height !== th)) {
        overlayCanvasRef.current.width = tw;
        overlayCanvasRef.current.height = th;
      }
      scheduleRedraw();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [onMetricsChange, scheduleRedraw, isFullscreen]);

  // Progressive Web Worker dispatch with monotonic generation ID discarding stale frames
  useEffect(() => {
    if (!isVisibleRef.current) return;
    const gen = ++jobGenRef.current;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const pool = poolRef.current;
      const m = metricsRef.current;
      if (!pool || m.width <= 4 || m.height <= 4) return;
      const vp = getCameraViewport(camera, m);
      const aspect = m.width / m.height;

      const calcDims = (resLong: number) =>
        aspect >= 1
          ? { resX: resLong, resY: Math.max(40, Math.round(resLong / aspect)) }
          : { resX: Math.max(40, Math.round(resLong * aspect)), resY: resLong };

      setIsComputing(true);
      setProgress(6);

      // Pass 1: Fast progressive preview
      if (resolution > 180) {
        const previewDims = calcDims(Math.min(120, Math.round(resolution * 0.34)));
        const prevRes = await pool.computeField({
          functionId,
          viewport: vp,
          ...previewDims,
          isPreview: true,
        });
        if (!cancelled && jobGenRef.current === gen && prevRes) {
          fieldRef.current = prevRes.field;
          paintCachedField();
          onFieldReady?.(prevRes.field, {
            elapsedMs: prevRes.elapsedMs,
            workersUsed: prevRes.workersUsed,
            isPreview: true,
          });
        }
      }

      if (cancelled || jobGenRef.current !== gen) return;

      // Pass 2: Full crisp render
      const fullDims = calcDims(resolution);
      const fullRes = await pool.computeField(
        {
          functionId,
          viewport: vp,
          ...fullDims,
          isPreview: false,
        },
        (pct) => {
          if (!cancelled && jobGenRef.current === gen) setProgress(pct);
        }
      );

      if (!cancelled && jobGenRef.current === gen && fullRes) {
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
    }, 45);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      poolRef.current?.cancelActive();
    };
  }, [functionId, camera, metrics, resolution, paintCachedField, onFieldReady]);

  const zoomAtCenter = useCallback(
    (factor: number) => {
      const m = metricsRef.current;
      const next = zoomCameraAtScreenPoint(
        liveCameraRef.current,
        m,
        factor,
        m.x0 + 0.5 * m.width,
        m.y0 + 0.5 * m.height
      );
      onCameraChange(next, { pushHistory: true });
    },
    [onCameraChange]
  );

  // Native non-passive wheel listener with anchor preservation, deltaMode normalization, & toggleable exit
  useEffect(() => {
    const el = overlayCanvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!wheelZoomEnabled) return; // Allows normal page scrolling when user toggles wheel zoom off!
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const m = metricsRef.current;
      if (!isInsidePlotArea(m, px, py)) return;

      e.preventDefault();
      e.stopPropagation();

      const factor = wheelEventToZoomFactor(e.deltaY, e.deltaMode, e.ctrlKey);
      const next = zoomCameraAtScreenPoint(liveCameraRef.current, m, factor, px, py);
      liveCameraRef.current = next;
      scheduleRedraw(next);
      onCameraChange(next, { pushHistory: false });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [wheelZoomEnabled, onCameraChange, scheduleRedraw]);

  // Escape exits fullscreen cleanly
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFullscreen]);

  // Hit-test selectable markers within pixel tolerance
  const hitTestMarker = useCallback(
    (px: number, py: number, cam: ComplexCameraState, m: PlotSurfaceMetrics): Complex | null => {
      let best: Complex | null = null;
      let bestDist = 12;

      for (const pin of pinnedPoints) {
        const pt = worldToScreen(cam, m, pin.s);
        const d = Math.hypot(px - pt.x, py - pt.y);
        if (d < bestDist) {
          bestDist = d;
          best = pin.s;
        }
      }

      for (const pole of fnMeta.poleMarkers) {
        const pt = worldToScreen(cam, m, pole);
        const d = Math.hypot(px - pt.x, py - pt.y);
        if (d < bestDist) {
          bestDist = d;
          best = pole;
        }
      }

      if (overlays.zeros && fnMeta.supportsZetaZerosOverlay) {
        for (const z of visibleFeatures.zeros) {
          const pt = worldToScreen(cam, m, { re: 0.5, im: z.t });
          const d = Math.hypot(px - pt.x, py - pt.y);
          if (d < bestDist) {
            bestDist = d;
            best = { re: 0.5, im: z.t };
          }
        }
      }

      return best;
    },
    [pinnedPoints, fnMeta, overlays.zeros, visibleFeatures.zeros]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const el = e.currentTarget;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
    el.focus({ preventScroll: true });

    const rect = el.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const m = metricsRef.current;
    const cam = liveCameraRef.current;

    activePointersRef.current.set(e.pointerId, { x: px, y: py });

    // Two-finger pinch start!
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.max(8, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const midX = 0.5 * (pts[0].x + pts[1].x);
      const midY = 0.5 * (pts[0].y + pts[1].y);
      gestureRef.current = {
        mode: "pinch",
        startPx: [midX, midY],
        startCamera: cam,
        boxEnd: [midX, midY],
        didDrag: true,
        pinchStartDist: dist,
        pinchAnchorWorld: screenToWorld(cam, m, midX, midY),
        pinchStartCamera: cam,
      };
      return;
    }

    if (activePointersRef.current.size > 2) return;

    if (e.shiftKey) {
      gestureRef.current = {
        mode: "box",
        startPx: [px, py],
        startCamera: cam,
        boxEnd: [px, py],
        didDrag: false,
        pinchStartDist: 1,
        pinchAnchorWorld: cam.center,
        pinchStartCamera: cam,
      };
      return;
    }

    // Separate dragging the active point handle `s` vs dragging the background!
    const selPt = worldToScreen(cam, m, selectedPoint);
    const hitSelectedHandle = Math.hypot(px - selPt.x, py - selPt.y) <= 13;

    gestureRef.current = {
      mode: hitSelectedHandle ? "drag_s" : "pan",
      startPx: [px, py],
      startCamera: cam,
      boxEnd: [px, py],
      didDrag: false,
      pinchStartDist: 1,
      pinchAnchorWorld: cam.center,
      pinchStartCamera: cam,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = clamp(e.clientX - rect.left, 0, rect.width);
    const py = clamp(e.clientY - rect.top, 0, rect.height);
    const m = metricsRef.current;

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: px, y: py });
    }

    const g = gestureRef.current;

    if (g.mode === "pinch" && activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.max(8, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const midX = 0.5 * (pts[0].x + pts[1].x);
      const midY = 0.5 * (pts[0].y + pts[1].y);
      const scaleFactor = g.pinchStartDist / dist;
      const nextCam = pinchCamera(
        g.pinchStartCamera,
        m,
        g.pinchAnchorWorld,
        scaleFactor,
        midX,
        midY
      );
      scheduleRedraw(nextCam);
      return;
    }

    if (g.mode === "box") {
      g.boxEnd = [px, py];
      g.didDrag = true;
      scheduleRedraw();
      return;
    }

    if (g.mode === "drag_s") {
      const dx = px - g.startPx[0];
      const dy = py - g.startPx[1];
      if (Math.hypot(dx, dy) > 2) g.didDrag = true;
      const nextS = screenToWorld(liveCameraRef.current, m, px, py);
      onSelectPoint(nextS);
      scheduleRedraw();
      return;
    }

    if (g.mode === "pan") {
      const dx = px - g.startPx[0];
      const dy = py - g.startPx[1];
      if (Math.hypot(dx, dy) > 3) g.didDrag = true;
      const previewCam = panCameraByPixels(g.startCamera, dx, dy);
      scheduleRedraw(previewCam);
      return;
    }

    // Pure hover — ref-only redraw, zero React cascade!
    if (isInsidePlotArea(m, px, py)) {
      const s = screenToWorld(liveCameraRef.current, m, px, py);
      hoverSRef.current = s;
      hoverPxRef.current = { x: px, y: py };
      scheduleRedraw();
      const now = performance.now();
      if (onHoverPoint && now - hoverThrottleRef.current > 45) {
        hoverThrottleRef.current = now;
        onHoverPoint(s);
      }
    } else if (hoverSRef.current !== null) {
      hoverSRef.current = null;
      hoverPxRef.current = null;
      scheduleRedraw();
      onHoverPoint?.(null);
    }
  };

  const finalizeGesture = (
    e: React.PointerEvent<HTMLCanvasElement>,
    cancelled: boolean
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = clamp(e.clientX - rect.left, 0, rect.width);
    const py = clamp(e.clientY - rect.top, 0, rect.height);
    const m = metricsRef.current;

    activePointersRef.current.delete(e.pointerId);
    const g = gestureRef.current;

    if (g.mode === "pinch") {
      if (activePointersRef.current.size < 2) {
        const committed = liveCameraRef.current;
        g.mode = "none";
        if (!cancelled) {
          onCameraChange(committed, { pushHistory: true });
        } else {
          scheduleRedraw(g.pinchStartCamera);
        }
      }
      return;
    }

    if (g.mode === "none") return;

    const prevMode = g.mode;
    const wasDrag = g.didDrag;
    const startCam = g.startCamera;
    const [sx, sy] = g.startPx;
    const [ex, ey] = g.boxEnd;
    g.mode = "none";

    if (cancelled) {
      scheduleRedraw(startCam);
      return;
    }

    if (prevMode === "box") {
      const x1 = Math.min(sx, ex);
      const x2 = Math.max(sx, ex);
      const y1 = Math.min(sy, ey);
      const y2 = Math.max(sy, ey);
      if (x2 - x1 > 10 && y2 - y1 > 10) {
        const cBL = screenToWorld(startCam, m, x1, y2);
        const cTR = screenToWorld(startCam, m, x2, y1);
        const boxRegion: ComplexViewport = {
          reMin: cBL.re,
          reMax: cTR.re,
          imMin: cBL.im,
          imMax: cTR.im,
        };
        const nextCam =
          startCam.kind === "conformal"
            ? fitRegionConformal(boxRegion, m, 1.02)
            : fitRegionFree(boxRegion, m);
        onCameraChange(nextCam, { pushHistory: true });
      } else {
        scheduleRedraw();
      }
      return;
    }

    if (prevMode === "drag_s") {
      if (!wasDrag) {
        onSelectPoint(screenToWorld(liveCameraRef.current, m, px, py));
      }
      return;
    }

    if (prevMode === "pan") {
      if (wasDrag) {
        const dx = px - sx;
        const dy = py - sy;
        const nextCam = panCameraByPixels(startCam, dx, dy);
        onCameraChange(nextCam, { pushHistory: true });
      } else if (isInsidePlotArea(m, px, py)) {
        // Click picks nearest marker cleanly, otherwise selects exact clicked complex s
        const pickedMarker = hitTestMarker(px, py, startCam, m);
        onSelectPoint(pickedMarker ?? screenToWorld(startCam, m, px, py));
      }
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const m = metricsRef.current;
    if (!isInsidePlotArea(m, px, py)) return;
    const s = screenToWorld(liveCameraRef.current, m, px, py);
    onPinPoint?.(s);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (isEditableElement(e.target)) return;

    if (e.altKey && e.key === "[") {
      e.preventDefault();
      onGoBackView?.();
      return;
    }
    if (e.altKey && e.key === "]") {
      e.preventDefault();
      onGoForwardView?.();
      return;
    }

    if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      zoomAtCenter(0.75);
      return;
    }
    if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      zoomAtCenter(1.33);
      return;
    }
    if (e.key === "Home") {
      e.preventDefault();
      onResetView?.();
      return;
    }
    if (e.key === "f" || e.key === "F") {
      e.preventDefault();
      onFitSelection?.();
      return;
    }
    if (e.key === "Escape") {
      if (gestureRef.current.mode === "box") {
        gestureRef.current.mode = "none";
        scheduleRedraw();
      } else if (isFullscreen) {
        setIsFullscreen(false);
      }
      return;
    }

    if (
      e.key === "ArrowLeft" ||
      e.key === "ArrowRight" ||
      e.key === "ArrowUp" ||
      e.key === "ArrowDown"
    ) {
      e.preventDefault();
      const cam = liveCameraRef.current;
      const stepPx = e.ctrlKey ? 18 : 54;
      if (e.shiftKey) {
        // Shift+Arrow moves selected point s cleanly
        const stepRe = cam.unitsPerPxRe * 18;
        const stepIm = cam.unitsPerPxIm * 18;
        onSelectPoint({
          re:
            selectedPoint.re +
            (e.key === "ArrowRight" ? stepRe : e.key === "ArrowLeft" ? -stepRe : 0),
          im:
            selectedPoint.im +
            (e.key === "ArrowUp" ? stepIm : e.key === "ArrowDown" ? -stepIm : 0),
        });
      } else {
        // Arrow keys pan the camera
        const dx = e.key === "ArrowLeft" ? stepPx : e.key === "ArrowRight" ? -stepPx : 0;
        const dy = e.key === "ArrowUp" ? stepPx : e.key === "ArrowDown" ? -stepPx : 0;
        onCameraChange(panCameraByPixels(cam, dx, dy), { pushHistory: true });
      }
    }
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

    const a = document.createElement("a");
    a.download = `observatory-${functionId}-${shading.colorStyle}.png`;
    a.href = out.toDataURL("image/png");
    a.click();
  };

  const stageBody = (
    <div
      ref={wrapRef}
      data-testid="domain-canvas-stage"
      data-camera-kind={camera.kind}
      data-scale-re={scaleInfo.unitsPerPxRe.toPrecision(8)}
      data-scale-im={scaleInfo.unitsPerPxIm.toPrecision(8)}
      data-distortion-ratio={scaleInfo.distortionRatio.toFixed(6)}
      data-inner-width={metrics.width}
      data-inner-height={metrics.height}
      className={`relative w-full overflow-hidden rounded-lg border border-slate-800/90 bg-[#080b12] ${
        isFullscreen
          ? "flex-1 h-full"
          : heightClass ?? (compact ? "h-[360px]" : "h-[clamp(360px,54vh,600px)]")
      }`}
    >
      <canvas ref={domainCanvasRef} className="absolute inset-0 w-full h-full block" />
      <canvas
        ref={overlayCanvasRef}
        tabIndex={0}
        role="application"
        aria-label={
          lang === "pt"
            ? `Plano complexo ${fnMeta.symbol}. Arraste para mover, arraste o ponto selecionado para mover s, Shift+arraste para enquadrar, duplo clique para fixar, setas e +/- no teclado.`
            : `Complex plane ${fnMeta.symbol}. Drag to pan, drag selected point to move s, Shift+drag to box-zoom, double-click to pin, arrow and +/- keys.`
        }
        className="absolute inset-0 w-full h-full block cursor-crosshair touch-none outline-none focus-visible:ring-1 focus-visible:ring-cyan-400/60"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finalizeGesture(e, false)}
        onPointerCancel={(e) => finalizeGesture(e, true)}
        onLostPointerCapture={(e) => finalizeGesture(e, true)}
        onPointerLeave={() => {
          hoverSRef.current = null;
          hoverPxRef.current = null;
          onHoverPoint?.(null);
          scheduleRedraw();
        }}
        onDoubleClick={handleDoubleClick}
        onKeyDown={handleKeyDown}
      />

      {/* Top-left Status Pills (never cover origin!) */}
      <div className="absolute top-2.5 left-14 z-10 flex flex-wrap items-center gap-1.5 pointer-events-none">
        {label && (
          <span className="px-2 py-0.5 rounded bg-slate-950/85 border border-slate-700/70 text-[11px] font-mono text-cyan-300">
            {label}
          </span>
        )}
        <span
          className={`px-2 py-0.5 rounded text-[10px] font-mono border tabular-nums ${
            scaleInfo.isConformal
              ? "bg-slate-950/85 border-teal-500/40 text-teal-300"
              : "bg-amber-950/90 border-amber-500/60 text-amber-300"
          }`}
        >
          {scaleInfo.isConformal
            ? "1:1"
            : `${lang === "pt" ? "Escalas independentes" : "Independent scales"} (${scaleInfo.distortionRatio.toFixed(1)}×)`}
        </span>
      </div>

      {/* Quick viewport controls */}
      <div className="absolute top-2.5 right-2.5 z-10 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => zoomAtCenter(0.72)}
          title={lang === "pt" ? "Aproximar (+)" : "Zoom in (+)"}
          className="w-7 h-7 rounded-md bg-slate-950/88 border border-slate-700/80 text-slate-200 hover:border-cyan-400 hover:text-cyan-300 text-sm font-mono flex items-center justify-center cursor-pointer transition"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => zoomAtCenter(1.38)}
          title={lang === "pt" ? "Afastar (−)" : "Zoom out (−)"}
          className="w-7 h-7 rounded-md bg-slate-950/88 border border-slate-700/80 text-slate-200 hover:border-cyan-400 hover:text-cyan-300 text-sm font-mono flex items-center justify-center cursor-pointer transition"
        >
          −
        </button>
        {onGoBackView && (
          <button
            type="button"
            disabled={!canGoBackView}
            onClick={onGoBackView}
            title={lang === "pt" ? "Vista anterior (Alt+[)" : "Previous view (Alt+[)"}
            className="w-7 h-7 rounded-md bg-slate-950/88 border border-slate-700/80 text-slate-200 disabled:opacity-35 hover:border-cyan-400 hover:text-cyan-300 text-xs font-mono flex items-center justify-center cursor-pointer transition"
          >
            ↶
          </button>
        )}
        {onGoForwardView && (
          <button
            type="button"
            disabled={!canGoForwardView}
            onClick={onGoForwardView}
            title={lang === "pt" ? "Avançar vista (Alt+])" : "Next view (Alt+])"}
            className="w-7 h-7 rounded-md bg-slate-950/88 border border-slate-700/80 text-slate-200 disabled:opacity-35 hover:border-cyan-400 hover:text-cyan-300 text-xs font-mono flex items-center justify-center cursor-pointer transition"
          >
            ↷
          </button>
        )}
        {fnMeta.supportsCriticalStripOverlay && (
          <button
            type="button"
            onClick={() => {
              const next = createConformalCamera(
                { re: 0.5, im: camera.center.im },
                camera.unitsPerPx
              );
              onCameraChange(next, { pushHistory: true });
            }}
            title={lang === "pt" ? "Centrar na linha crítica Re = ½" : "Center on critical line Re = ½"}
            className="w-7 h-7 rounded-md bg-slate-950/88 border border-slate-700/80 text-slate-200 hover:border-cyan-400 hover:text-cyan-300 text-xs font-mono flex items-center justify-center cursor-pointer transition"
          >
            ½
          </button>
        )}
        {onFitSelection && (
          <button
            type="button"
            onClick={onFitSelection}
            title={lang === "pt" ? "Ajustar ao ponto (F)" : "Fit to point (F)"}
            className="w-7 h-7 rounded-md bg-slate-950/88 border border-slate-700/80 text-slate-200 hover:border-cyan-400 hover:text-cyan-300 text-xs font-mono flex items-center justify-center cursor-pointer transition"
          >
            ⌖
          </button>
        )}
        {onToggleCalibrationCircle && (
          <button
            type="button"
            onClick={onToggleCalibrationCircle}
            aria-pressed={showCalibrationCircle}
            title={lang === "pt" ? "Círculo de calibração 1:1" : "1:1 calibration circle"}
            className={`w-7 h-7 rounded-md border text-xs font-mono flex items-center justify-center cursor-pointer transition ${
              showCalibrationCircle
                ? "bg-teal-500/20 border-teal-400 text-teal-300"
                : "bg-slate-950/88 border-slate-700/80 text-slate-200 hover:border-cyan-400"
            }`}
          >
            ◯
          </button>
        )}
        <button
          type="button"
          onClick={handleExportPNG}
          title={lang === "pt" ? "Exportar PNG" : "Export PNG"}
          className="w-7 h-7 rounded-md bg-slate-950/88 border border-slate-700/80 text-slate-200 hover:border-cyan-400 hover:text-cyan-300 text-xs font-mono flex items-center justify-center cursor-pointer transition"
        >
          ⤓
        </button>
        {!compact && (
          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            title={lang === "pt" ? "Tela cheia (Esc sai)" : "Fullscreen (Esc exits)"}
            className="w-7 h-7 rounded-md bg-slate-950/88 border border-slate-700/80 text-slate-200 hover:border-cyan-400 hover:text-cyan-300 text-xs font-mono flex items-center justify-center cursor-pointer transition"
          >
            {isFullscreen ? "✕" : "⛶"}
          </button>
        )}
      </div>

      {/* Explicit wheel zoom / page scroll toggle pill (bottom-right) */}
      <div className="absolute bottom-8 right-2.5 z-10 flex items-center gap-1">
        <button
          type="button"
          onClick={() => setWheelZoomEnabled((v) => !v)}
          aria-pressed={wheelZoomEnabled}
          title={
            lang === "pt"
              ? "Alternar roda do mouse entre zoom no plano e rolagem da página"
              : "Toggle mouse wheel between plane zoom and page scrolling"
          }
          className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer transition ${
            wheelZoomEnabled
              ? "bg-slate-950/88 border-slate-700/80 text-slate-300 hover:border-cyan-400"
              : "bg-amber-950/90 border-amber-500/50 text-amber-300"
          }`}
        >
          {wheelZoomEnabled
            ? lang === "pt"
              ? "Roda: Zoom"
              : "Wheel: Zoom"
            : lang === "pt"
            ? "Roda: Rolar página"
            : "Wheel: Page scroll"}
        </button>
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
      <div className="fixed inset-0 z-50 bg-[#060812]/96 backdrop-blur-md p-3 flex flex-col">
        {stageBody}
      </div>
    );
  }

  return stageBody;
};
