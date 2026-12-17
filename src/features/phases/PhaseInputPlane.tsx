import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Complex, Language, PinnedPoint } from "../../types/math";
import { windowZeros, MAX_HEIGHT } from "./phaseCatalog";
import { KNOWN_ZEROS, zetaRaw } from "../../math/specialFunctions";
import { REMOVABLE_PERIOD_T } from "../../math/arithmeticPhase";
import {
  clamp,
  computeNiceGridStep,
  computeNiceRuler,
  createSurfaceMetrics,
  fitRegionFree,
  screenToWorld,
  worldToScreen,
} from "../../math/complexCamera";

export type PhaseInputRangeId = "0_52" | "0_148" | "conj_52";

interface PhaseInputPlaneProps {
  catalog?: readonly number[];
  lang: Language;
  selectedPoint: Complex;
  pinnedPoints: PinnedPoint[];
  includeConjugates: boolean;
  chartHoverT: number | null;
  onSelectPoint: (s: Complex) => void;
  onPinPoint?: (s: Complex) => void;
  onOpenConformalAtPoint: (s: Complex) => void;
  heightClass?: string;
}

const INPUT_INSETS = { top: 16, right: 16, bottom: 36, left: 46 } as const;
const SIGMA_MIN = -2.2;
const SIGMA_MAX = 2.4;

export const PhaseInputPlane: React.FC<PhaseInputPlaneProps> = ({
  catalog = KNOWN_ZEROS,
  lang,
  selectedPoint,
  pinnedPoints,
  includeConjugates,
  chartHoverT,
  onSelectPoint,
  onPinPoint,
  onOpenConformalAtPoint,
  heightClass = "h-[clamp(380px,52vh,540px)]",
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [size, setSize] = useState({ w: 540, h: 440 });
  const [rangeId, setRangeId] = useState<PhaseInputRangeId>("0_52");

  // Automatically honor conjugates toggle or high-t jumps without clipping the active point
  const effectiveBounds = useMemo(() => {
    let tMin = 0;
    let tMax = 52;
    if (includeConjugates || rangeId === "conj_52") {
      tMin = -52;
      tMax = 52;
    } else if (rangeId === "0_148") {
      tMin = -2;
      tMax = 148;
    } else {
      tMin = -2;
      tMax = 52;
    }

    if (selectedPoint.im > tMax - 2) {
      tMax = Math.min(MAX_HEIGHT, Math.ceil((selectedPoint.im + 6) / 10) * 10);
    }
    if (selectedPoint.im < tMin + 2) {
      tMin = Math.max(-MAX_HEIGHT, Math.floor((selectedPoint.im - 6) / 10) * 10);
    }

    if (Math.abs(selectedPoint.im) > 148) {
      const center = Math.round(selectedPoint.im/10)*10;
      tMin = Math.max(-MAX_HEIGHT-2,center-14);
      tMax = Math.min(MAX_HEIGHT+2,center+14);
    }
    const reMin = Math.min(SIGMA_MIN, Math.floor(selectedPoint.re - 0.5));
    const reMax = Math.max(SIGMA_MAX, Math.ceil(selectedPoint.re + 0.5));
    return { reMin, reMax, imMin: tMin, imMax: tMax };
  }, [rangeId, includeConjugates, selectedPoint.re, selectedPoint.im]);

  const metrics = useMemo(
    () => createSurfaceMetrics(size.w, size.h, INPUT_INSETS),
    [size.w, size.h]
  );

  const camera = useMemo(
    () => fitRegionFree(effectiveBounds, metrics),
    [effectiveBounds, metrics]
  );

  // Subtle cached |ζ(s)| shading grid (matching Prime Research Lab's quiet graphite instrument background)
  const fieldGrid = useMemo(() => {
    const cols = 30;
    const rows = 34;
    const cells: { col: number; row: number; fill: string }[] = [];
    if (Math.max(Math.abs(effectiveBounds.imMin),Math.abs(effectiveBounds.imMax))>150)
      return {cols,rows,cells};
    for (let r = 0; r < rows; r++) {
      const tv =
        effectiveBounds.imMax -
        ((r + 0.5) / rows) * (effectiveBounds.imMax - effectiveBounds.imMin);
      for (let c = 0; c < cols; c++) {
        const sg =
          effectiveBounds.reMin +
          ((c + 0.5) / cols) * (effectiveBounds.reMax - effectiveBounds.reMin);
        const [zr, zi] = zetaRaw(sg, tv);
        const mag = Number.isFinite(zr) && Number.isFinite(zi) ? Math.hypot(zr, zi) : 12;
        const intensity = clamp(Math.log1p(mag) / Math.log1p(6), 0, 1);
        const isWell = mag < 0.36;
        const fill = isWell
          ? `rgba(56, 189, 248, ${(0.22 * (1 - mag / 0.36)).toFixed(3)})`
          : `rgba(148, 163, 184, ${(0.035 + 0.125 * intensity).toFixed(3)})`;
        cells.push({ col: c, row: r, fill });
      }
    }
    return { cols, rows, cells };
  }, [effectiveBounds]);

  // Catalogued zeros inside current bounds
  const visibleZeros = useMemo(() =>
    windowZeros(catalog, effectiveBounds.imMin, effectiveBounds.imMax),
    [catalog,effectiveBounds.imMin,effectiveBounds.imMax]);

  // Removable singularities 1 + i·2πk/ln 2 (k != 0)
  const removablePoints = useMemo(() => {
    const out: { k: number; t: number }[] = [];
    const maxK = Math.ceil(
      Math.max(Math.abs(effectiveBounds.imMin), Math.abs(effectiveBounds.imMax)) / REMOVABLE_PERIOD_T
    );
    for (let k = -maxK; k <= maxK; k++) {
      if (k === 0) continue;
      const t = k * REMOVABLE_PERIOD_T;
      if (t >= effectiveBounds.imMin && t <= effectiveBounds.imMax) {
        out.push({ k, t });
      }
    }
    return out;
  }, [effectiveBounds.imMin, effectiveBounds.imMax]);

  // ResizeObserver
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 40 && r.height > 40) {
        const nw = Math.round(r.width);
        const nh = Math.round(r.height);
        setSize((prev) => (prev.w === nw && prev.h === nh ? prev : { w: nw, h: nh }));
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Synchronous crisp Canvas paint (StrictMode-safe!)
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

    const { x0, y0, width: pW, height: pH } = metrics;
    const toPt = (re: number, im: number) => worldToScreen(camera, metrics, { re, im });

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Outer background
    ctx.fillStyle = "#080d18";
    ctx.fillRect(0, 0, W, H);

    // Inner scientific plane
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, pW, pH);
    ctx.clip();

    ctx.fillStyle = "#0b1220";
    ctx.fillRect(x0, y0, pW, pH);

    // 1. Subtle |ζ(s)| magnitude background field
    const cellW = pW / fieldGrid.cols;
    const cellH = pH / fieldGrid.rows;
    for (const cell of fieldGrid.cells) {
      ctx.fillStyle = cell.fill;
      ctx.fillRect(x0 + cell.col * cellW, y0 + cell.row * cellH, cellW + 0.6, cellH + 0.6);
    }

    // 2. Shaded Critical Strip 0 < σ < 1
    const s0 = toPt(0, 0);
    const s1 = toPt(1, 0);
    const sHalf = toPt(0.5, 0);
    ctx.fillStyle = "rgba(56, 189, 248, 0.095)";
    ctx.fillRect(s0.x, y0, s1.x - s0.x, pH);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.24)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(s0.x, y0);
    ctx.lineTo(s0.x, y0 + pH);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. Vertical σ grid lines (-2, -1, 0, 0.5, 1, 1.5, 2)
    const sigmaTicks = [-2, -1, 0, 0.5, 1, 1.5, 2].filter(
      (sg) => sg >= effectiveBounds.reMin - 0.01 && sg <= effectiveBounds.reMax + 0.01
    );
    for (const sg of sigmaTicks) {
      const gx = toPt(sg, 0).x;
      const isCrit = Math.abs(sg - 0.5) < 1e-6;
      const isOne = Math.abs(sg - 1) < 1e-6;
      ctx.strokeStyle = isCrit
        ? "#38bdf8"
        : isOne
        ? "#f59e0b"
        : "rgba(148, 163, 184, 0.22)";
      ctx.lineWidth = isCrit ? 2.2 : isOne ? 1.4 : 1;
      ctx.setLineDash(isOne ? [5, 4] : []);
      ctx.beginPath();
      ctx.moveTo(gx, y0);
      ctx.lineTo(gx, y0 + pH);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 4. Horizontal t grid lines
    const tStep = computeNiceGridStep(effectiveBounds.imMax - effectiveBounds.imMin, 6);
    const tStart = Math.ceil(effectiveBounds.imMin / tStep) * tStep;
    for (let tv = tStart; tv <= effectiveBounds.imMax + 1e-6; tv += tStep) {
      const gy = toPt(0, tv).y;
      ctx.strokeStyle =
        Math.abs(tv) < 1e-6 ? "rgba(148, 163, 184, 0.38)" : "rgba(148, 163, 184, 0.16)";
      ctx.lineWidth = Math.abs(tv) < 1e-6 ? 1.2 : 1;
      ctx.beginPath();
      ctx.moveTo(x0, gy);
      ctx.lineTo(x0 + pW, gy);
      ctx.stroke();
    }

    // 5. Region headers ("Reta crítica σ = 1/2" & "σ > 1 (convergente)")
    ctx.font = "700 10.5px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#38bdf8";
    ctx.textAlign = "center";
    ctx.fillText(
      lang === "pt" ? "Reta crítica σ = 1/2" : "Critical line σ = 1/2",
      clamp(sHalf.x, x0 + 78, x0 + pW - 140),
      y0 + 15
    );

    const convX = toPt(1.72, 0).x;
    if (convX < x0 + pW - 46) {
      ctx.font = "500 9.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#94a3b8";
      ctx.textAlign = "center";
      ctx.fillText(
        lang === "pt" ? "σ > 1 (convergente)" : "σ > 1 (convergent)",
        clamp(convX, s1.x + 62, x0 + pW - 58),
        y0 + 15
      );
    }

    // 6. Trivial zero marker s = -2 (and -4 if in view)
    if (effectiveBounds.imMin <= 0 && effectiveBounds.imMax >= 0) {
      for (const tz of [-2, -4]) {
        if (tz < effectiveBounds.reMin || tz > effectiveBounds.reMax) continue;
        const pt = toPt(tz, 0);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(167, 139, 250, 0.14)";
        ctx.fill();
        ctx.strokeStyle = "#a78bfa";
        ctx.lineWidth = 1.6;
        ctx.stroke();
        if (tz === -2) {
          ctx.font = "500 9.5px 'JetBrains Mono', monospace";
          ctx.fillStyle = "#c4b5fd";
          ctx.textAlign = "left";
          ctx.fillText(
            lang === "pt" ? "zero trivial (−2)" : "trivial zero (−2)",
            pt.x + 7,
            pt.y - 6
          );
        }
      }
    }

    // 7. Removable singularities of η-quotient on σ = 1 (hollow amber rings — NOT zeros of ζ!)
    for (const rm of removablePoints) {
      const pt = toPt(1, rm.t);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(245, 158, 11, 0.16)";
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 1.45;
      ctx.stroke();
    }

    // 8. Genuine simple pole at s = 1 + 0i (rose ring + cross)
    if (effectiveBounds.imMin <= 0 && effectiveBounds.imMax >= 0) {
      const polePt = toPt(1, 0);
      ctx.beginPath();
      ctx.arc(polePt.x, polePt.y, 6.8, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(244, 63, 94, 0.24)";
      ctx.fill();
      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = "700 10px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#fb7185";
      ctx.textAlign = "left";
      ctx.fillText(lang === "pt" ? "polo s = 1" : "pole s = 1", polePt.x + 9, polePt.y - 5);
    }

    // 9. Catalogued Riemann zeros along σ = 1/2 (with collision-free ρ_k labels!)
    let lastLabelY = -999;
    ctx.font = "600 9.5px 'JetBrains Mono', monospace";
    for (const z of visibleZeros) {
      const pt = toPt(0.5, z.gamma);
      const isNear = Math.hypot(selectedPoint.re - 0.5, selectedPoint.im - z.gamma) < 0.55;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isNear ? 5.2 : 3.6, 0, Math.PI * 2);
      ctx.fillStyle = isNear ? "#34d399" : "#38bdf8";
      ctx.fill();
      ctx.strokeStyle = "#020617";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      if (isNear || Math.abs(pt.y - lastLabelY) >= 16) {
        ctx.fillStyle = isNear ? "#5eead4" : "#7dd3fc";
        ctx.textAlign = "right";
        ctx.fillText(z.label, pt.x - 8, pt.y + 3);
        lastLabelY = pt.y;
      }
    }

    // 10. Synced hover dot from Critical Line chart
    if (chartHoverT !== null) {
      const ch = toPt(0.5, chartHoverT);
      if (ch.y >= y0 - 6 && ch.y <= y0 + pH + 6) {
        ctx.beginPath();
        ctx.arc(ch.x, ch.y, 7.5, 0, Math.PI * 2);
        ctx.strokeStyle = "#57f2c4";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }

    // 11. Pinned points (shared ObservatoryContext pins!)
    for (const pin of pinnedPoints) {
      const pp = toPt(pin.s.re, pin.s.im);
      if (pp.x < x0 - 10 || pp.x > x0 + pW + 10 || pp.y < y0 - 10 || pp.y > y0 + pH + 10) continue;
      ctx.save();
      ctx.translate(pp.x, pp.y);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = pin.color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-3.8, -3.8, 7.6, 7.6);
      ctx.restore();
    }

    // 12. Live crosshairs & draggable selected point s = σ + it (emerald-teal)
    const selPt = toPt(selectedPoint.re, selectedPoint.im);
    ctx.strokeStyle = "rgba(52, 211, 153, 0.48)";
    ctx.lineWidth = 1.1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(selPt.x, y0);
    ctx.lineTo(selPt.x, y0 + pH);
    ctx.moveTo(x0, selPt.y);
    ctx.lineTo(x0 + pW, selPt.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(selPt.x, selPt.y, 10.5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(52, 211, 153, 0.22)";
    ctx.fill();
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(selPt.x, selPt.y, 4.8, 0, Math.PI * 2);
    ctx.fillStyle = "#34d399";
    ctx.fill();
    ctx.strokeStyle = "#020617";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 13. Subtle dual Re/Im scale rulers (upper-left quadrant, completely clear of zeros, pole & trivial zero)
    const reRuler = computeNiceRuler(camera.unitsPerPxRe, Math.min(58, pW * 0.14));
    const imRuler = computeNiceRuler(camera.unitsPerPxIm, Math.min(36, pH * 0.1));
    const bx = x0 + 10;
    const by = y0 + 56;
    const rBoxW = Math.max(reRuler.pixels + 56, 108);
    const rBoxH = Math.max(24, imRuler.pixels + 12);
    ctx.fillStyle = "rgba(8, 13, 24, 0.78)";
    ctx.fillRect(bx - 5, by - 12, rBoxW, rBoxH);
    ctx.strokeStyle = "rgba(245, 158, 11, 0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(bx - 5, by - 12, rBoxW, rBoxH);
    ctx.strokeStyle = "#fbbf24";
    ctx.fillStyle = "#fcd34d";
    ctx.lineWidth = 1.25;
    // Re bar
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + reRuler.pixels, by);
    ctx.moveTo(bx, by - 3);
    ctx.lineTo(bx, by + 2);
    ctx.moveTo(bx + reRuler.pixels, by - 3);
    ctx.lineTo(bx + reRuler.pixels, by + 2);
    ctx.stroke();
    ctx.font = "600 8.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillText(`Re ${reRuler.label}`, bx + 1, by - 4);
    // Im bar
    const vx = bx + reRuler.pixels + 14;
    ctx.beginPath();
    ctx.moveTo(vx, by - 6);
    ctx.lineTo(vx, by - 6 + imRuler.pixels);
    ctx.moveTo(vx - 2.5, by - 6);
    ctx.lineTo(vx + 2.5, by - 6);
    ctx.moveTo(vx - 2.5, by - 6 + imRuler.pixels);
    ctx.lineTo(vx + 2.5, by - 6 + imRuler.pixels);
    ctx.stroke();
    ctx.fillText(`Im ${imRuler.label}`, vx + 5, by + 5);

    ctx.restore(); // end clip

    // Frame border
    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x0, y0, pW, pH);

    // Exterior axis ticks & titles (matching Image 3!)
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    for (const sg of sigmaTicks) {
      const gx = toPt(sg, 0).x;
      if (gx < x0 + 6 || gx > x0 + pW - 6) continue;
      const isCrit = Math.abs(sg - 0.5) < 1e-6;
      const isOne = Math.abs(sg - 1) < 1e-6;
      ctx.fillStyle = isCrit ? "#38bdf8" : isOne ? "#f59e0b" : "#94a3b8";
      ctx.font = isCrit ? "700 10.5px 'JetBrains Mono', monospace" : "500 10px 'JetBrains Mono', monospace";
      ctx.fillText(isCrit ? "½" : String(sg), gx, y0 + pH + 15);
    }
    ctx.font = "600 10px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText("σ = Re(s)", x0 + pW * 0.5, H - 5);

    ctx.textAlign = "right";
    ctx.font = "500 10px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#94a3b8";
    for (let tv = tStart; tv <= effectiveBounds.imMax + 1e-6; tv += tStep) {
      const gy = toPt(0, tv).y;
      if (gy < y0 + 6 || gy > y0 + pH - 4) continue;
      ctx.fillText(`${Math.round(tv)}i`, x0 - 7, gy + 3.5);
    }

    ctx.save();
    ctx.translate(12, y0 + pH * 0.5);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.font = "600 10px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText("t = Im(s)", 0, 0);
    ctx.restore();

    ctx.restore();
  }, [
    size,
    metrics,
    camera,
    fieldGrid,
    effectiveBounds,
    visibleZeros,
    removablePoints,
    pinnedPoints,
    selectedPoint,
    chartHoverT,
    lang,
  ]);

  const draggingRef = useRef<boolean>(false);

  const pickPointAtClient = useCallback(
    (clientX: number, clientY: number, snapZero: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const px = clamp(clientX - rect.left, metrics.x0, metrics.x0 + metrics.width);
      const py = clamp(clientY - rect.top, metrics.y0, metrics.y0 + metrics.height);

      // Snap cleanly on click to nearest catalogued zero or pole within 12px
      if (snapZero) {
        let bestTarget: Complex | null = null;
        let bestDist = 12;
        for (const z of visibleZeros) {
          const zp = worldToScreen(camera, metrics, { re: 0.5, im: z.gamma });
          const d = Math.hypot(px - zp.x, py - zp.y);
          if (d < bestDist) {
            bestDist = d;
            bestTarget = { re: 0.5, im: z.gamma };
          }
        }
        const polePt = worldToScreen(camera, metrics, { re: 1, im: 0 });
        if (Math.hypot(px - polePt.x, py - polePt.y) < bestDist) {
          bestTarget = { re: 1, im: 0 };
        }
        if (bestTarget) {
          onSelectPoint(bestTarget);
          return;
        }
      }

      const raw = screenToWorld(camera, metrics, px, py);
      const clampedRe = clamp(raw.re, effectiveBounds.reMin, effectiveBounds.reMax);
      const snappedRe =
        Math.abs(clampedRe - 0.5) < 0.035
          ? 0.5
          : Math.abs(clampedRe - 1.0) < 0.03
          ? 1.0
          : clampedRe;
      const clampedIm = clamp(raw.im, Math.max(-MAX_HEIGHT,effectiveBounds.imMin), Math.min(MAX_HEIGHT,effectiveBounds.imMax));
      onSelectPoint({
        re: Number(snappedRe.toFixed(4)),
        im: Number(clampedIm.toFixed(4)),
      });
    },
    [camera, metrics, visibleZeros, effectiveBounds, onSelectPoint]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    draggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    e.currentTarget.focus({ preventScroll: true });
    pickPointAtClient(e.clientX, e.clientY, true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    pickPointAtClient(e.clientX, e.clientY, false);
  };

  const endDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = clamp(e.clientX - rect.left, metrics.x0, metrics.x0 + metrics.width);
    const py = clamp(e.clientY - rect.top, metrics.y0, metrics.y0 + metrics.height);
    // Double-clicking with Shift pins; normal double-click zooms into conformal 1:1 at this point
    const world = screenToWorld(camera, metrics, px, py);
    if (e.shiftKey && onPinPoint) {
      onPinPoint(world);
      return;
    }
    // Check if double-clicked near a zero
    for (const z of visibleZeros) {
      const zp = worldToScreen(camera, metrics, { re: 0.5, im: z.gamma });
      if (Math.hypot(px - zp.x, py - zp.y) < 14) {
        onOpenConformalAtPoint({ re: 0.5, im: z.gamma });
        return;
      }
    }
    onOpenConformalAtPoint(world);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    const stepRe = e.shiftKey ? 0.1 : 0.02;
    const stepIm = e.shiftKey ? 1.0 : 0.15;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      onSelectPoint({ re: Number(clamp(selectedPoint.re - stepRe, -12, 12).toFixed(4)), im: selectedPoint.im });
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onSelectPoint({ re: Number(clamp(selectedPoint.re + stepRe, -12, 12).toFixed(4)), im: selectedPoint.im });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      onSelectPoint({ re: selectedPoint.re, im: Number(clamp(selectedPoint.im + stepIm, -MAX_HEIGHT, MAX_HEIGHT).toFixed(4)) });
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      onSelectPoint({ re: selectedPoint.re, im: Number(clamp(selectedPoint.im - stepIm, -MAX_HEIGHT, MAX_HEIGHT).toFixed(4)) });
    }
  };

  return (
    <div
      ref={wrapRef}
      data-testid="phase-input-plane"
      className={`relative w-full overflow-hidden rounded-lg border border-slate-800/90 bg-[#0b1220] ${heightClass}`}
    >
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="application"
        aria-label={
          lang === "pt"
            ? `Plano complexo de entrada s = σ + it. Atual: σ = ${selectedPoint.re.toFixed(3)}, t = ${selectedPoint.im.toFixed(3)}. Arraste o ponto ou use as setas.`
            : `Complex input plane s = σ + it. Current: σ = ${selectedPoint.re.toFixed(3)}, t = ${selectedPoint.im.toFixed(3)}. Drag point or use arrow keys.`
        }
        className="absolute inset-0 w-full h-full block cursor-crosshair touch-none outline-none focus-visible:ring-1 focus-visible:ring-cyan-400/60"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onDoubleClick={handleDoubleClick}
        onKeyDown={handleKeyDown}
      />

      {/* Top-left non-conformal badge + compact range switcher (in open upper-left quadrant, zero overlap!) */}
      <div className="absolute top-2.5 left-14 z-10 flex flex-wrap items-center gap-1">
        <span
          className="px-2 py-0.5 rounded bg-slate-950/88 border border-amber-500/40 text-[9.5px] font-mono text-amber-300 pointer-events-none"
          title={
            lang === "pt"
              ? "Vista de sequência vertical com escalas Re e Im independentes. Use Explorar · 1:1 para ângulos e distâncias."
              : "Vertical sequence view with independent Re and Im scales. Use Explore · 1:1 for angles and distances."
          }
        >
          {lang === "pt" ? "Escalas independentes" : "Independent scales"}
        </span>
        <div className="flex items-center gap-0.5 p-0.5 rounded bg-slate-950/88 border border-slate-800 font-mono text-[9.5px]">
          <select aria-label={lang==="pt"?"Ir ao zero":"Jump to zero"}
            className="bg-slate-900 text-cyan-300 rounded px-1 py-0.5 cursor-pointer"
            value="" onChange={e=>{
              const k=Number(e.target.value);
              if(!k) return;
              setRangeId("0_148");
              onSelectPoint({re:0.5,im:catalog[k-1]});
            }}>
            <option disabled value="">{catalog.length.toLocaleString(lang==="pt"?"pt-BR":"en-US")} zeros</option>
            {[1,50,51,100,124,186,200,500,1000,2000,3000,4000,5000,6000,7000,8000,9000,10000].filter(k=>k<=catalog.length).map(k=>
              <option key={k} value={k}>ρ{k} · {catalog[k-1].toFixed(2)}i</option>)}
          </select>
          {(
            [
              ["0_52", "0..52i"],

              ["conj_52", "±52i"],
            ] as [PhaseInputRangeId, string][]
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setRangeId(id);
                if(Math.abs(selectedPoint.im)>52) onSelectPoint({re:.5, im:catalog[0]});
              }}
              className={`px-1.5 py-0.5 rounded cursor-pointer transition ${
                Math.abs(selectedPoint.im)<=52 && (includeConjugates ? "conj_52" : rangeId) === id
                  ? "bg-cyan-500/20 text-cyan-300 font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
