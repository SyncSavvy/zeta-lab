import React, { useCallback, useEffect, useRef, useState } from "react";
import { getLayerColor } from "../../math/arithmeticLayers";
import {
  classifyArithmeticNumber,
  collectLayerEvents,
  computeTrailIntervals,
  evaluateRollingPoint,
  layerQuarterPeriod,
  layerSynchronizationPeriods,
  type CycloidLaw,
  type CycloidViewMode,
  type SpatialIntersection,
  type TrailWindowMode,
  type TrajectoryType,
} from "../../math/cycloidalKinematics";

export interface CycloidEventsConfig {
  cusps: boolean;
  maxHeights: boolean;
  lateralPoints?: boolean;
  alignments: boolean;
  collapses: boolean;
  synchronizations: boolean;
  intersections: boolean;
}

export interface CycloidalCamera {
  centerX: number;
  centerY: number;
  pxPerUnit: number;
}

interface CycloidalCanvasProps {
  en: boolean;
  t: number;
  law: CycloidLaw;
  viewMode: CycloidViewMode;
  trajectoryType: TrajectoryType;
  activeLayers: number[];
  highlightedLayer: number | null;
  bound: number;
  trailMode: TrailWindowMode;
  direction: 1 | -1;
  trailLength: number;
  trailOpacity: number;
  trailWidth: number;
  showPrebirth: boolean;
  showGrid: boolean;
  showRuler: boolean;
  referenceFrame: "fixed" | "moving";
  events: CycloidEventsConfig;
  intersections: SpatialIntersection[];
  camera: CycloidalCamera;
  onCameraChange: React.Dispatch<React.SetStateAction<CycloidalCamera>>;
  onFitAll: () => void;
  onCenterOrigin: () => void;
  onCenterCurrent: () => void;
  onSelectLayer: (a: number) => void;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
}

function niceStep(rawStep: number): number {
  if (!Number.isFinite(rawStep) || rawStep <= 0) return 1;
  const exp = Math.floor(Math.log10(rawStep));
  const pow = Math.pow(10, exp);
  const frac = rawStep / pow;
  if (frac <= 1) return pow;
  if (frac <= 2) return 2 * pow;
  if (frac <= 5) return 5 * pow;
  return 10 * pow;
}

export const CycloidalCanvas: React.FC<CycloidalCanvasProps> = ({
  en,
  t,
  law,
  viewMode,
  trajectoryType,
  activeLayers,
  highlightedLayer,
  bound,
  trailMode,
  direction,
  trailLength,
  trailOpacity,
  trailWidth,
  showPrebirth,
  showGrid,
  showRuler,
  referenceFrame,
  events,
  intersections,
  camera,
  onCameraChange,
  onFitAll,
  onCenterOrigin,
  onCenterCurrent,
  onSelectLayer,
  fullscreen,
  onToggleFullscreen,
}) => {
  const tr = (pt: string, eng: string) => (en ? eng : pt);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = useState({ w: 920, h: 420 });
  const dragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startCamX: number;
    startCamY: number;
    moved: boolean;
  } | null>(null);

  // Effective camera center: in moving frame, horizontally tracks t while preserving zoom and vertical pan
  const effectiveCenterX = referenceFrame === "moving" ? t : camera.centerX;
  const effectiveCenterY = camera.centerY;
  const pxPerUnit = Math.max(2, Math.min(240, camera.pxPerUnit));

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(280, Math.round(rect.width));
      const h = fullscreen
        ? Math.max(360, Math.round(window.innerHeight - 170))
        : Math.max(340, Math.min(520, Math.round(rect.width < 640 ? 350 : 440)));
      setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [fullscreen]);

  // Isotropic 1:1 world <-> screen transforms
  const worldToScreen = useCallback(
    (wx: number, wy: number) => ({
      sx: size.w / 2 + (wx - effectiveCenterX) * pxPerUnit,
      sy: size.h / 2 - (wy - effectiveCenterY) * pxPerUnit,
    }),
    [size.w, size.h, effectiveCenterX, effectiveCenterY, pxPerUnit]
  );

  const screenToWorld = useCallback(
    (sx: number, sy: number) => ({
      wx: effectiveCenterX + (sx - size.w / 2) / pxPerUnit,
      wy: effectiveCenterY - (sy - size.h / 2) / pxPerUnit,
    }),
    [size.w, size.h, effectiveCenterX, effectiveCenterY, pxPerUnit]
  );

  // Wheel zoom anchored at cursor (non-passive so page does not scroll while zooming canvas)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const normDelta =
        e.deltaMode === 1 ? e.deltaY * 18 : e.deltaMode === 2 ? e.deltaY * 240 : e.deltaY;
      const factor = Math.exp(-normDelta * 0.0016);
      onCameraChange((prev) => {
        const oldScale = Math.max(2, Math.min(240, prev.pxPerUnit));
        const newScale = Math.max(2, Math.min(240, oldScale * factor));
        const cx = referenceFrame === "moving" ? t : prev.centerX;
        const wx = cx + (sx - size.w / 2) / oldScale;
        const wy = prev.centerY - (sy - size.h / 2) / oldScale;
        const nextCenterX =
          referenceFrame === "moving" ? prev.centerX : wx - (sx - size.w / 2) / newScale;
        const nextCenterY = wy + (sy - size.h / 2) / newScale;
        return {
          centerX: nextCenterX,
          centerY: nextCenterY,
          pxPerUnit: newScale,
        };
      });
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [onCameraChange, referenceFrame, size.w, size.h, t]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCamX: effectiveCenterX,
      startCamY: effectiveCenterY,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    if (Math.hypot(dx, dy) > 3) drag.moved = true;
    onCameraChange((prev) => ({
      ...prev,
      centerX: referenceFrame === "moving" ? prev.centerX : drag.startCamX - dx / pxPerUnit,
      centerY: drag.startCamY + dy / pxPerUnit,
    }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (drag && !drag.moved) {
      // Check if user clicked near a rolling tip to select that layer
      const rect = e.currentTarget.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const { wx, wy } = screenToWorld(sx, sy);
      const useVar = trajectoryType === "variable";
      let bestA: number | null = null;
      let bestDistPx = 18;
      for (const a of activeLayers) {
        const pt = evaluateRollingPoint(t, a, law, useVar);
        const distPx = Math.hypot(pt.x - wx, pt.y - wy) * pxPerUnit;
        if (distPx < bestDistPx) {
          bestDistPx = distPx;
          bestA = a;
        }
      }
      if (bestA !== null) onSelectLayer(bestA);
    }
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleZoomStep = (mult: number) => {
    onCameraChange((prev) => ({
      ...prev,
      pxPerUnit: Math.max(2, Math.min(240, prev.pxPerUnit * mult)),
    }));
  };

  // Main DPR-scaled Canvas draw pass
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(size.w * dpr);
    canvas.height = Math.round(size.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background
    ctx.fillStyle = "#080e19";
    ctx.fillRect(0, 0, size.w, size.h);

    const wMinX = effectiveCenterX - size.w / (2 * pxPerUnit);
    const wMaxX = effectiveCenterX + size.w / (2 * pxPerUnit);
    const wMinY = effectiveCenterY - size.h / (2 * pxPerUnit);
    const wMaxY = effectiveCenterY + size.h / (2 * pxPerUnit);

    const toSX = (wx: number) => size.w / 2 + (wx - effectiveCenterX) * pxPerUnit;
    const toSY = (wy: number) => size.h / 2 - (wy - effectiveCenterY) * pxPerUnit;

    const showCircles =
      viewMode === "circles" ||
      viewMode === "circles_pointers" ||
      viewMode === "circles_trails" ||
      viewMode === "full";
    const showPointers =
      viewMode === "pointers" ||
      viewMode === "circles_pointers" ||
      viewMode === "pointers_trails" ||
      viewMode === "full";
    const showTrails =
      viewMode === "trails" ||
      viewMode === "circles_trails" ||
      viewMode === "pointers_trails" ||
      viewMode === "full";
    const isTrailsOnly = viewMode === "trails";

    // 1. Optional Cartesian Grid
    if (showGrid) {
      const gridStep = niceStep(64 / pxPerUnit);
      ctx.strokeStyle = "rgba(51, 65, 85, 0.32)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      const gx0 = Math.floor(wMinX / gridStep) * gridStep;
      for (let gx = gx0; gx <= wMaxX; gx += gridStep) {
        const sx = Math.round(toSX(gx)) + 0.5;
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, size.h);
      }
      const gy0 = Math.floor(wMinY / gridStep) * gridStep;
      for (let gy = gy0; gy <= wMaxY; gy += gridStep) {
        const sy = Math.round(toSY(gy)) + 0.5;
        ctx.moveTo(0, sy);
        ctx.lineTo(size.w, sy);
      }
      ctx.stroke();
    }

    // 2. Vertical origin axis (x = 0) & Ground horizontal line (y = 0)
    const originX = toSX(0);
    const groundY = toSY(0);

    if (originX >= -2 && originX <= size.w + 2) {
      ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(originX, 0);
      ctx.lineTo(originX, size.h);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (groundY >= -2 && groundY <= size.h + 2) {
      ctx.strokeStyle = "rgba(148, 163, 184, 0.62)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(size.w, groundY);
      ctx.stroke();
    }

    // 3. Horizontal integer ruler along y = 0
    if (showRuler && groundY >= -24 && groundY <= size.h + 24) {
      const labelStep = Math.max(1, Math.round(niceStep(48 / pxPerUnit)));
      const tickStep = pxPerUnit >= 14 ? 1 : labelStep;
      const startInt = Math.ceil(wMinX);
      const endInt = Math.floor(wMaxX);
      ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";

      const firstTick = Math.ceil(startInt / tickStep) * tickStep;
      const clampedLabelY = Math.min(size.h - 15, Math.max(4, groundY + 6));
      for (let k = firstTick; k <= endInt; k += tickStep) {
        const sx = toSX(k);
        const isMajor = k % labelStep === 0;
        const cls = Math.abs(k) <= 100_000 ? classifyArithmeticNumber(k) : null;
        ctx.strokeStyle =
          k === 0
            ? "#38bdf8"
            : cls?.isPrime
            ? "rgba(52, 211, 153, 0.8)"
            : isMajor
            ? "rgba(148, 163, 184, 0.65)"
            : "rgba(100, 116, 139, 0.35)";
        ctx.lineWidth = k === 0 ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(sx, groundY - (isMajor ? 4 : 2.5));
        ctx.lineTo(sx, groundY + (isMajor ? 4 : 2.5));
        ctx.stroke();

        if (isMajor) {
          ctx.fillStyle =
            k === 0
              ? "#7dd3fc"
              : cls?.isPrime
              ? "#6ee7b7"
              : "rgba(148, 163, 184, 0.82)";
          ctx.fillText(String(k), sx, clampedLabelY);
        }
      }
    }

    // 4. Current parameter vertical reference line (x = t), omitted in ultra-clean trails-only mode unless near
    if (!isTrailsOnly) {
      const curX = toSX(t);
      if (curX >= -2 && curX <= size.w + 2) {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.38)";
        ctx.lineWidth = 1.1;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(curX, 0);
        ctx.lineTo(curX, size.h);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Helper: draw sampled parametric curve clipped to visible horizontal pad
    const drawCurve = (
      a: number,
      tStart: number,
      tEnd: number,
      variableCurve: boolean,
      color: string,
      alpha: number,
      width: number,
      dashed: boolean
    ) => {
      if (tEnd <= tStart + 1e-9) return;
      // Viewport culling margin accounts for horizontal lever arm
      const q = layerQuarterPeriod(a, law);
      const radiusPad = (2 * q) / Math.PI;
      const armPad = variableCurve
        ? Math.SQRT2 * (Math.max(Math.abs(wMinX), Math.abs(wMaxX)) / a + a) + 4
        : radiusPad + 2;
      const clipStart = Math.max(tStart, wMinX - armPad);
      const clipEnd = Math.min(tEnd, wMaxX + armPad);
      if (clipEnd <= clipStart + 1e-9) return;

      const span = clipEnd - clipStart;
      // Adaptive sampling based on pixel scale and layer frequency
      const samplesPerUnit = Math.max(4, Math.min(28, (pxPerUnit * 0.65) / Math.max(1, q * 0.25)));
      const steps = Math.max(24, Math.min(2200, Math.ceil(span * samplesPerUnit)));

      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = width;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      if (dashed) ctx.setLineDash([5, 4]);
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= steps; i++) {
        const u = clipStart + (span * i) / steps;
        const p = evaluateRollingPoint(u, a, law, variableCurve);
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
        const sx = toSX(p.x);
        const sy = toSY(p.y);
        if (!started) {
          ctx.moveTo(sx, sy);
          started = true;
        } else {
          ctx.lineTo(sx, sy);
        }
      }
      ctx.stroke();
      ctx.restore();
    };

    const intervals = computeTrailIntervals(t, -bound, bound, trailMode, direction, trailLength);

    // 5. Render trajectories (trails) first so circles/pointers sit crisply on top
    if (showTrails) {
      for (const a of activeLayers) {
        const color = getLayerColor(a);
        const born = t === 0 || Math.abs(t) >= a * a;
        if (!born && !showPrebirth) continue;

        const isHighlighted = highlightedLayer === null || highlightedLayer === a;
        const dimMult = isHighlighted ? 1 : 0.22;
        const prebirthMult = born ? 1 : 0.55;
        const baseAlpha = trailOpacity * dimMult * prebirthMult;
        const lw = highlightedLayer === a ? trailWidth + 0.8 : trailWidth;

        const drawPair = (useVar: boolean, styleDashed: boolean, alphaScale: number) => {
          if (intervals.future) {
            drawCurve(
              a,
              intervals.future.start,
              intervals.future.end,
              useVar,
              color,
              baseAlpha * 0.34 * alphaScale,
              Math.max(1, lw * 0.85),
              true
            );
          }
          if (intervals.past) {
            drawCurve(
              a,
              intervals.past.start,
              intervals.past.end,
              useVar,
              color,
              baseAlpha * alphaScale,
              lw,
              styleDashed || !born
            );
          }
        };

        if (trajectoryType === "cycloid") {
          drawPair(false, false, 1);
        } else if (trajectoryType === "variable") {
          drawPair(true, false, 1);
        } else {
          // Compare both: classical cycloid slightly subtler solid, variable generalized trajectory crisp bright dashed/distinct
          drawPair(false, false, 0.72);
          drawPair(true, true, 1);
        }
      }
    }

    // 6. Special geometric events overlay (cusps, max heights, collapses, alignments, synchronizations, intersections)
    const eventWindowMin = Math.max(-bound, wMinX - 4);
    const eventWindowMax = Math.min(bound, wMaxX + 4);

    if (
      events.cusps ||
      events.maxHeights ||
      events.lateralPoints ||
      events.collapses ||
      events.alignments
    ) {
      for (const a of activeLayers) {
        const born = t === 0 || Math.abs(t) >= a * a;
        if (!born && !showPrebirth) continue;
        const color = getLayerColor(a);
        const dim = highlightedLayer !== null && highlightedLayer !== a ? 0.25 : 0.92;
        const ev = collectLayerEvents(a, eventWindowMin, eventWindowMax, law, 120);

        ctx.save();
        ctx.globalAlpha = dim;

        // Classical cusps (on y = 0); omitted in ultra-clean trails-only mode for crisp pure cycloid arcs
        if (events.cusps && trajectoryType !== "variable" && !isTrailsOnly) {
          for (const tc of ev.cusps) {
            const p = evaluateRollingPoint(tc, a, law, false);
            const sx = toSX(p.x);
            const sy = toSY(p.y);
            if (sx < -10 || sx > size.w + 10) continue;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(sx, sy - 5);
            ctx.lineTo(sx - 4, sy + 3);
            ctx.lineTo(sx + 4, sy + 3);
            ctx.closePath();
            ctx.fill();
          }
        }

        // Maximum heights (H_a = 2R_a)
        if (events.maxHeights && trajectoryType !== "variable") {
          for (const tm of ev.maxHeights) {
            const p = evaluateRollingPoint(tm, a, law, false);
            const sx = toSX(p.x);
            const sy = toSY(p.y);
            if (sx < -10 || sx > size.w + 10 || sy < -10 || sy > size.h + 10) continue;
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(sx, sy, 4, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        // Lateral cardinal states (90° ascending and 270° descending, height Y = R_a!)
        if (events.lateralPoints && trajectoryType !== "variable" && !isTrailsOnly) {
          const q = layerQuarterPeriod(a, law);
          const period = 4 * q;
          const k0 = Math.ceil((eventWindowMin - q) / period);
          const k1 = Math.floor((eventWindowMax + q) / period);
          if (k1 - k0 <= 80) {
            for (let k = k0; k <= k1; k++) {
              for (const offset of [q, 3 * q]) {
                const tl = k * period + offset;
                if (tl < eventWindowMin || tl > eventWindowMax) continue;
                const p = evaluateRollingPoint(tl, a, law, false);
                const sx = toSX(p.x);
                const sy = toSY(p.y);
                if (sx < -10 || sx > size.w + 10 || sy < -10 || sy > size.h + 10) continue;
                ctx.fillStyle = "#38BDF8";
                ctx.strokeStyle = "#080e19";
                ctx.lineWidth = 1;
                ctx.fillRect(sx - 3, sy - 3, 6, 6);
                ctx.strokeRect(sx - 3, sy - 3, 6, 6);
              }
            }
          }
        }

        // Radial collapses (L_a = 0 at t = ±a², at wheel center y = R_a — NOT a classical cusp!)
        // Shown only when variable pendulum trajectory is active (never cluttering pure classical cycloids).
        if (events.collapses && trajectoryType !== "cycloid" && !isTrailsOnly) {
          for (const trc of ev.radialCollapses) {
            const p = evaluateRollingPoint(trc, a, law, true);
            const sx = toSX(p.x);
            const sy = toSY(p.y);
            if (sx < -14 || sx > size.w + 14 || sy < -14 || sy > size.h + 14) continue;
            ctx.strokeStyle = "#fbbf24";
            ctx.fillStyle = "rgba(251, 191, 36, 0.22)";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(sx, sy - 6);
            ctx.lineTo(sx + 6, sy);
            ctx.lineTo(sx, sy + 6);
            ctx.lineTo(sx - 6, sy);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        }

        // Cardinal alignments along horizontal axis for the highlighted layer (or when <= 3 active)
        if (events.alignments && (highlightedLayer === a || activeLayers.length <= 3)) {
          const q = layerQuarterPeriod(a, law);
          const k0 = Math.ceil(eventWindowMin / q);
          const k1 = Math.floor(eventWindowMax / q);
          if (k1 - k0 <= 120) {
            for (let k = k0; k <= k1; k++) {
              const ta = k * q;
              const p = evaluateRollingPoint(ta, a, law, trajectoryType === "variable");
              const sx = toSX(p.x);
              const sy = toSY(p.y);
              if (sx < -10 || sx > size.w + 10 || sy < -10 || sy > size.h + 10) continue;
              ctx.fillStyle = "#e2e8f0";
              ctx.beginPath();
              ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        ctx.restore();
      }
    }

    // Simultaneous synchronizations (lcm of first two active layers or highlighted + neighbor)
    if (events.synchronizations && activeLayers.length >= 2) {
      const a1 = highlightedLayer ?? activeLayers[0];
      const a2 = activeLayers.find((x) => x !== a1) ?? activeLayers[1];
      const sync = layerSynchronizationPeriods(a1, a2, law);
      const step = sync.cardinalPeriod;
      if (step > 0) {
        const k0 = Math.ceil(eventWindowMin / step);
        const k1 = Math.floor(eventWindowMax / step);
        if (k1 - k0 <= 80) {
          ctx.save();
          for (let k = k0; k <= k1; k++) {
            const ts = k * step;
            const sx = toSX(ts);
            if (sx < -10 || sx > size.w + 10) continue;
            const isFullReturn = ts % sync.fullReturnPeriod === 0;
            ctx.strokeStyle = isFullReturn
              ? "rgba(250, 204, 21, 0.45)"
              : "rgba(56, 189, 248, 0.25)";
            ctx.lineWidth = isFullReturn ? 1.4 : 1;
            ctx.setLineDash(isFullReturn ? [3, 3] : [2, 5]);
            ctx.beginPath();
            ctx.moveTo(sx, 0);
            ctx.lineTo(sx, size.h);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    }

    // Spatial vs simultaneous trajectory intersections
    if (events.intersections && intersections.length > 0) {
      ctx.save();
      for (const inter of intersections) {
        const sx = toSX(inter.x);
        const sy = toSY(inter.y);
        if (sx < -12 || sx > size.w + 12 || sy < -12 || sy > size.h + 12) continue;
        if (inter.isSimultaneous) {
          // Simultaneous temporal coincidence: bright emerald ring
          ctx.strokeStyle = "#34d399";
          ctx.fillStyle = "rgba(52, 211, 153, 0.28)";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(sx, sy, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          // Pure spatial crossing (tA != tB): rose X marker
          ctx.strokeStyle = "#fb7185";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(sx - 4, sy - 4);
          ctx.lineTo(sx + 4, sy + 4);
          ctx.moveTo(sx + 4, sy - 4);
          ctx.lineTo(sx - 4, sy + 4);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 7. Rolling circles & pointers at current parameter t
    if (showCircles || showPointers) {
      for (const a of activeLayers) {
        const born = t === 0 || Math.abs(t) >= a * a;
        if (!born && !showPrebirth) continue;

        const color = getLayerColor(a);
        const isHighlighted = highlightedLayer === null || highlightedLayer === a;
        const alpha = (isHighlighted ? 1 : 0.26) * (born ? 1 : 0.52);

        const cyc = evaluateRollingPoint(t, a, law, false);
        const vari = evaluateRollingPoint(t, a, law, true);
        const cx = toSX(cyc.centerX);
        const cy = toSY(cyc.centerY);
        const rPx = cyc.r * pxPerUnit;

        ctx.save();
        ctx.globalAlpha = alpha;

        // Rolling circle (always constant radius R_a, independent of variable pendulum length!)
        if (showCircles && rPx > 0.5) {
          ctx.strokeStyle = color;
          ctx.lineWidth = highlightedLayer === a ? 1.8 : 1.15;
          if (!born) ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Wheel hub center
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Pointers
        if (showPointers) {
          const drawPointer = (
            ptX: number,
            ptY: number,
            len: number,
            dashed: boolean,
            tipRadius: number,
            strokeAlpha: number
          ) => {
            const tx = toSX(ptX);
            const ty = toSY(ptY);
            ctx.save();
            ctx.globalAlpha = alpha * strokeAlpha;
            ctx.strokeStyle = color;
            ctx.fillStyle = color;
            ctx.lineWidth = highlightedLayer === a ? 2.4 : 1.8;
            if (dashed) ctx.setLineDash([4, 3]);
            if (len > 1e-9) {
              ctx.beginPath();
              ctx.moveTo(cx, cy);
              ctx.lineTo(tx, ty);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.beginPath();
              ctx.arc(tx, ty, tipRadius, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = "#080e19";
              ctx.lineWidth = 1;
              ctx.stroke();
            } else {
              // Exact radial collapse L_a = 0 at wheel center
              ctx.setLineDash([]);
              ctx.strokeStyle = "#fbbf24";
              ctx.fillStyle = "#fbbf24";
              ctx.beginPath();
              ctx.arc(cx, cy, 4.8, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = "#080e19";
              ctx.lineWidth = 1.4;
              ctx.stroke();
            }
            ctx.restore();
          };

          if (trajectoryType === "cycloid") {
            drawPointer(cyc.x, cyc.y, cyc.length, !born, 4.2, 1);
          } else if (trajectoryType === "variable") {
            drawPointer(vari.x, vari.y, vari.length, !born, 4.4, 1);
          } else {
            drawPointer(cyc.x, cyc.y, cyc.length, false, 3.4, 0.65);
            drawPointer(vari.x, vari.y, vari.length, true, 4.5, 1);
          }
        }

        ctx.restore();
      }
    }

    // 8. Minimal bottom-left scale bar (1:1 isotropic calibration indicator)
    const barUnits = niceStep(60 / pxPerUnit);
    const barPx = barUnits * pxPerUnit;
    ctx.save();
    ctx.fillStyle = "rgba(8, 14, 25, 0.72)";
    ctx.fillRect(10, size.h - 28, Math.max(88, barPx + 46), 20);
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(16, size.h - 15);
    ctx.lineTo(16 + barPx, size.h - 15);
    ctx.moveTo(16, size.h - 19);
    ctx.lineTo(16, size.h - 12);
    ctx.moveTo(16 + barPx, size.h - 19);
    ctx.lineTo(16 + barPx, size.h - 12);
    ctx.stroke();
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`${barUnits} u (1:1)`, 22 + barPx, size.h - 16);
    ctx.restore();
  }, [
    size,
    effectiveCenterX,
    effectiveCenterY,
    pxPerUnit,
    t,
    law,
    viewMode,
    trajectoryType,
    activeLayers,
    highlightedLayer,
    bound,
    trailMode,
    direction,
    trailLength,
    trailOpacity,
    trailWidth,
    showPrebirth,
    showGrid,
    showRuler,
    events,
    intersections,
  ]);

  const btnCls =
    "px-2 py-1 rounded border border-slate-700/80 bg-slate-950/90 hover:border-cyan-400/60 text-[11px] font-mono text-slate-200 cursor-pointer";

  return (
    <div ref={containerRef} className="space-y-1.5">
      {/* Camera toolbar strictly OUTSIDE the drawing canvas */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            className={btnCls}
            onClick={() => handleZoomStep(1.3)}
            aria-label={tr("Aproximar zoom", "Zoom in")}
          >
            +
          </button>
          <button
            type="button"
            className={btnCls}
            onClick={() => handleZoomStep(1 / 1.3)}
            aria-label={tr("Afastar zoom", "Zoom out")}
          >
            −
          </button>
          <button type="button" className={btnCls} onClick={onCenterOrigin}>
            {tr("Centralizar origem", "Center origin")}
          </button>
          <button type="button" className={btnCls} onClick={onCenterCurrent}>
            {tr("Centralizar t", "Center current")}
          </button>
          <button type="button" className={btnCls} onClick={onFitAll}>
            {tr("Ajustar curvas", "Fit curves")}
          </button>
          <button type="button" className={btnCls} onClick={onToggleFullscreen}>
            {fullscreen ? tr("Sair tela cheia", "Exit fullscreen") : tr("Tela cheia", "Fullscreen")}
          </button>
        </div>
        <div className="flex items-center gap-2 text-slate-400">
          <span>
            1:1 · {pxPerUnit.toFixed(1)} px/u ·{" "}
            {referenceFrame === "moving"
              ? tr("Referencial móvel", "Moving frame")
              : tr("Referencial fixo", "Fixed frame")}
          </span>
          <span className="hidden sm:inline text-slate-500">
            {tr("Roda: zoom · Arraste: mover", "Wheel: zoom · Drag: pan")}
          </span>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        role="img"
        aria-label={tr("Circunferências rolantes e cicloides", "Rolling circles and cycloids")}
        style={{ width: `${size.w}px`, height: `${size.h}px`, touchAction: "none" }}
        className="block w-full rounded-lg border border-slate-800/90 cursor-grab active:cursor-grabbing"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      />
    </div>
  );
};
