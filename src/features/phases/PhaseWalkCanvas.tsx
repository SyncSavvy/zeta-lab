import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Complex, Language } from "../../types/math";
import { cAbs } from "../../math/complex";
import {
  type ArithmeticKind,
  type EulerMaclaurinSpiralAnalysis,
  type PhaseObservatoryMode,
  type PrimeSemiprimeDecomposition,
  type WalkVertex,
  type ZetaContinuationResult,
  formatPhaseComplex,
} from "../../math/arithmeticPhase";
import {
  type ComplexCameraState,
  type PlotSurfaceMetrics,
  clamp,
  computeNiceGridStep,
  computeNiceRuler,
  createConformalCamera,
  createSurfaceMetrics,
  DEFAULT_DOMAIN_INSETS,
  fitPointsConformal,
  fitRegionConformal,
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

export type OutputCameraMode = "auto" | "fixed" | "lens" | "manual";

const FIXED_HALF_SPANS = [1.5, 3, 6, 12, 25] as const;

const KIND_COLOR: Record<ArithmeticKind, string> = {
  unit: "#94a3b8",
  prime: "#38bdf8",
  semiprime: "#f59e0b",
  higher: "#c084fc",
};

interface PhaseWalkCanvasProps {
  lang: Language;
  mode: PhaseObservatoryMode;
  maxN: number;
  activeN: number;
  isAnimating: boolean;
  analytic: ZetaContinuationResult;
  spiral: EulerMaclaurinSpiralAnalysis;
  walkVertices: WalkVertex[];
  walkResultant: Complex;
  psDecomp: PrimeSemiprimeDecomposition;
  showSpiralOverlay: boolean;
  onToggleSpiralOverlay: () => void;
  showRawDifference: boolean;
  onSelectN?: (n: number) => void;
  heightClass?: string;
  /** When true, suppresses ζ(s)/η(s) analytic markers and E–M spiral (geometric experiment) */
  isExperimentalLaw?: boolean;
  experimentalLabel?: string;
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  size = 7.5
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 4) return;
  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(x2, y2);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, -size * 0.45);
  ctx.lineTo(-size, size * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export const PhaseWalkCanvas: React.FC<PhaseWalkCanvasProps> = ({
  lang,
  mode,
  maxN,
  activeN,
  isAnimating,
  analytic,
  spiral,
  walkVertices,
  walkResultant,
  psDecomp,
  showSpiralOverlay,
  onToggleSpiralOverlay,
  showRawDifference,
  onSelectN,
  heightClass = "h-[clamp(360px,50vh,540px)]",
  isExperimentalLaw = false,
  experimentalLabel,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);

  const [metrics, setMetrics] = useState<PlotSurfaceMetrics>(() =>
    createSurfaceMetrics(520, 420, DEFAULT_DOMAIN_INSETS)
  );
  const metricsRef = useRef<PlotSurfaceMetrics>(metrics);
  metricsRef.current = metrics;

  const [outputMode, setOutputMode] = useState<OutputCameraMode>("auto");
  const [cameraLocked, setCameraLocked] = useState<boolean>(false);
  const [fixedHalfSpan, setFixedHalfSpan] = useState<number>(3);
  const [fixedAnchor, setFixedAnchor] = useState<"origin" | "zeta">("origin");
  const [wheelZoomEnabled, setWheelZoomEnabled] = useState<boolean>(true);
  const [camera, setCamera] = useState<ComplexCameraState>(() =>
    createConformalCamera({ re: 0.5, im: 0 }, 0.006)
  );

  const liveCameraRef = useRef<ComplexCameraState>(camera);
  liveCameraRef.current = camera;

  const hoverRef = useRef<Complex | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    mode: "none" | "pan" | "box" | "pinch";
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

  const spiralApplicable = !isExperimentalLaw && (mode === "dirichlet" || mode === "zeta");
  const renderSpiral = spiralApplicable && showSpiralOverlay && spiral.center !== null;

  // Gather robust trajectory + tip points for auto-fit (13% margin, always including origin!)
  const fitPoints = useMemo(() => {
    const pts: Complex[] = [{ re: 0, im: 0 }];
    let walkExtent = 0;

    if (!isExperimentalLaw && mode === "prime-semiprime") {
      for (const v of psDecomp.primeWalk) {
        pts.push(v.to);
        walkExtent = Math.max(walkExtent, cAbs(v.to));
      }
      for (const v of psDecomp.semiprimeWalk) {
        pts.push(v.to);
        walkExtent = Math.max(walkExtent, cAbs(v.to));
      }
      pts.push(psDecomp.combinedPB);
      if (showRawDifference) pts.push(psDecomp.contrastPB);
    } else {
      for (const v of walkVertices) {
        pts.push(v.to);
        walkExtent = Math.max(walkExtent, cAbs(v.to));
      }
      if (!isExperimentalLaw) {
        const targetLimit = Math.max(12, walkExtent * 4.5);
        if (mode === "eta" && cAbs(analytic.eta) < targetLimit) {
          pts.push(analytic.eta);
        }
        if ((mode === "zeta" || mode === "dirichlet") && analytic.zeta && cAbs(analytic.zeta) < targetLimit) {
          pts.push(analytic.zeta);
          if (renderSpiral && spiral.asymptoticEndpoint && cAbs(spiral.asymptoticEndpoint) < targetLimit) {
            pts.push(spiral.asymptoticEndpoint);
          }
        }
      }
    }
    return pts;
  }, [isExperimentalLaw, mode, psDecomp, walkVertices, showRawDifference, analytic, renderSpiral, spiral]);

  const computeAutoCamera = useCallback(
    (m: PlotSurfaceMetrics): ComplexCameraState => {
      return fitPointsConformal(fitPoints, m, {
        margin: 1.13,
        minSpan: 0.45,
        includeOrigin: true,
      });
    },
    [fitPoints]
  );

  const computeLensCamera = useCallback(
    (m: PlotSurfaceMetrics): ComplexCameraState => {
      const tailPts: Complex[] = [];
      if (!isExperimentalLaw && mode === "prime-semiprime") {
        const pTail = psDecomp.primeWalk.slice(-5).map((v) => v.to);
        const bTail = psDecomp.semiprimeWalk.slice(-5).map((v) => v.to);
        tailPts.push(...pTail, ...bTail, psDecomp.combinedPB);
      } else {
        const sliceCount = Math.min(8, Math.max(4, Math.floor(walkVertices.length * 0.22)));
        for (const v of walkVertices.slice(-sliceCount)) {
          tailPts.push(v.to);
        }
        if (!isExperimentalLaw) {
          if (mode === "eta" && cAbs(analytic.eta) < 100) tailPts.push(analytic.eta);
          else if (analytic.zeta && cAbs(analytic.zeta) < 100) tailPts.push(analytic.zeta);
        }
      }
      return fitPointsConformal(tailPts, m, {
        margin: 1.24,
        minSpan: 0.18,
        includeOrigin: false,
      });
    },
    [isExperimentalLaw, mode, psDecomp, walkVertices, analytic]
  );

  const computeFixedCamera = useCallback(
    (m: PlotSurfaceMetrics): ComplexCameraState => {
      const anchor =
        fixedAnchor === "zeta" && analytic.zeta && cAbs(analytic.zeta) < 1e4
          ? analytic.zeta
          : { re: 0, im: 0 };
      const u = (2 * fixedHalfSpan) / Math.max(20, Math.min(m.width, m.height));
      return createConformalCamera(anchor, u);
    },
    [fixedAnchor, analytic.zeta, fixedHalfSpan]
  );

  // Sync camera automatically ONLY when NOT animating, NOT locked, and NOT manually overridden!
  useEffect(() => {
    if (cameraLocked || isAnimating) return;
    if (outputMode === "auto") {
      setCamera(computeAutoCamera(metrics));
    } else if (outputMode === "lens") {
      setCamera(computeLensCamera(metrics));
    } else if (outputMode === "fixed") {
      setCamera(computeFixedCamera(metrics));
    }
  }, [
    outputMode,
    cameraLocked,
    isAnimating,
    metrics,
    computeAutoCamera,
    computeLensCamera,
    computeFixedCamera,
  ]);

  const drawCanvas = useCallback(
    (camOverride?: ComplexCameraState) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      let m = metricsRef.current;
      const wrap = wrapRef.current;
      if (wrap) {
        const r = wrap.getBoundingClientRect();
        if (r.width > 10 && r.height > 10) {
          const rw = Math.round(r.width);
          const rh = Math.round(r.height);
          if (Math.abs(m.cssWidth - rw) > 1 || Math.abs(m.cssHeight - rh) > 1) {
            m = createSurfaceMetrics(rw, rh, DEFAULT_DOMAIN_INSETS);
            metricsRef.current = m;
          }
        }
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.round(m.cssWidth * dpr));
      const targetH = Math.max(1, Math.round(m.cssHeight * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const cam = camOverride ?? liveCameraRef.current;
      if (
        !Number.isFinite(cam.center.re) ||
        !Number.isFinite(cam.center.im) ||
        !Number.isFinite(cam.unitsPerPx) ||
        cam.unitsPerPx <= 0
      ) {
        return;
      }

      const vp = getCameraViewport(cam, m);
      const sInfo = getCameraScaleInfo(cam);
      const { x0, y0, width: W, height: H } = m;
      const toPt = (pt: Complex) => worldToScreen(cam, m, pt);

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#080d18";
      ctx.fillRect(0, 0, m.cssWidth, m.cssHeight);

      // Inner plot area (crisp dark graphite matching Prime Research Lab instrument)
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, W, H);
      ctx.clip();
      ctx.fillStyle = "#0b1220";
      ctx.fillRect(x0, y0, W, H);

      // Subtle Cartesian grid
      const reStep = computeNiceGridStep(vp.reMax - vp.reMin, Math.max(4, Math.floor(W / 85)));
      const imStep = computeNiceGridStep(vp.imMax - vp.imMin, Math.max(4, Math.floor(H / 65)));
      const reStart = Math.ceil(vp.reMin / reStep) * reStep;
      const imStart = Math.ceil(vp.imMin / imStep) * imStep;

      ctx.strokeStyle = "rgba(148, 163, 184, 0.075)";
      ctx.lineWidth = 1;
      for (let r = reStart; r <= vp.reMax + reStep * 1e-6; r += reStep) {
        const x = toPt({ re: r, im: 0 }).x;
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.lineTo(x, y0 + H);
        ctx.stroke();
      }
      for (let im = imStart; im <= vp.imMax + imStep * 1e-6; im += imStep) {
        const y = toPt({ re: 0, im }).y;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x0 + W, y);
        ctx.stroke();
      }

      // Origin axes & labeled concentric reference modulus rings (|z| = 0.5, 1, ...)
      const orig = toPt({ re: 0, im: 0 });
      const ringStep = reStep;
      const maxCornerDist = Math.max(
        Math.hypot(vp.reMin, vp.imMin),
        Math.hypot(vp.reMax, vp.imMax),
        Math.hypot(vp.reMin, vp.imMax),
        Math.hypot(vp.reMax, vp.imMin)
      );
      ctx.font = "500 9.5px 'JetBrains Mono', monospace";
      ctx.textAlign = "left";
      for (let rad = ringStep, cnt = 0; rad <= maxCornerDist && cnt < 6; rad += ringStep, cnt++) {
        const rPx = rad * sInfo.pxPerUnitRe;
        if (rPx < 14 || rPx > 1800) continue;
        ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.arc(orig.x, orig.y, rPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Label |z| = r cleanly along the real axis (just like Prime Research Lab)
        const lblX = orig.x + rPx + 3;
        const lblY = orig.y - 4;
        if (lblX > x0 + 6 && lblX < x0 + W - 44 && lblY > y0 + 14 && lblY < y0 + H - 10) {
          ctx.fillStyle = "#64748b";
          ctx.fillText(`|z|=${formatAxisTick(rad, ringStep)}`, lblX, lblY);
        }
      }

      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1;
      if (orig.y >= y0 && orig.y <= y0 + H) {
        ctx.beginPath();
        ctx.moveTo(x0, orig.y);
        ctx.lineTo(x0 + W, orig.y);
        ctx.stroke();
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.fillStyle = "#94a3b8";
        ctx.textAlign = "right";
        ctx.fillText("Re", x0 + W - 8, clamp(orig.y - 6, y0 + 14, y0 + H - 8));
      }
      if (orig.x >= x0 && orig.x <= x0 + W) {
        ctx.beginPath();
        ctx.moveTo(orig.x, y0);
        ctx.lineTo(orig.x, y0 + H);
        ctx.stroke();
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.fillStyle = "#94a3b8";
        ctx.textAlign = "left";
        ctx.fillText("Im", clamp(orig.x + 6, x0 + 6, x0 + W - 22), y0 + 14);
      }
      // Crisp origin dot (0, 0)
      ctx.beginPath();
      ctx.arc(orig.x, orig.y, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = "#e2e8f0";
      ctx.fill();
      ctx.strokeStyle = "#0b1220";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 1. Euler–Maclaurin Asymptotic Spiral Layer (distinguishable dashed amber layer)
      if (renderSpiral && spiral.center) {
        const centerPt = toPt(spiral.center);
        if (spiral.theoreticalRadius !== null) {
          const rPx = spiral.theoreticalRadius * sInfo.pxPerUnitRe;
          if (rPx > 2 && rPx < 2200) {
            ctx.strokeStyle = "rgba(251, 191, 36, 0.28)";
            ctx.lineWidth = 1.2;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.arc(centerPt.x, centerPt.y, rPx, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }

        if (spiral.spiralPoints.length >= 2) {
          ctx.strokeStyle = "#fbbf24";
          ctx.lineWidth = 1.8;
          ctx.setLineDash([6, 3]);
          ctx.beginPath();
          spiral.spiralPoints.forEach((pt, idx) => {
            const p = toPt(pt);
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (spiral.asymptoticEndpoint) {
          const endPt = toPt(spiral.asymptoticEndpoint);
          const resPt = toPt(walkResultant);
          // Radius line center -> asymptotic tip
          ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
          ctx.lineWidth = 1.2;
          ctx.setLineDash([2, 3]);
          ctx.beginPath();
          ctx.moveTo(centerPt.x, centerPt.y);
          ctx.lineTo(endPt.x, endPt.y);
          ctx.stroke();
          ctx.setLineDash([]);

          // Discrete deviation segment asymptotic tip <-> S_N(s)
          ctx.strokeStyle = "#fb7185";
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(endPt.x, endPt.y);
          ctx.lineTo(resPt.x, resPt.y);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(endPt.x, endPt.y, 4, 0, Math.PI * 2);
          ctx.fillStyle = "#fbbf24";
          ctx.fill();
          ctx.strokeStyle = "#080b12";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      // 2. Tip-to-tail walks
      if (!isExperimentalLaw && mode === "prime-semiprime") {
        // Prime walk (cyan)
        for (const v of psDecomp.primeWalk.slice(1)) {
          const p0 = toPt(v.from);
          const p1 = toPt(v.to);
          const isSel = v.n === activeN;
          ctx.strokeStyle = isSel ? "#ffffff" : "#38bdf8";
          ctx.lineWidth = isSel ? 3.2 : 1.75;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(p1.x, p1.y, isSel ? 4.2 : 2.1, 0, Math.PI * 2);
          ctx.fillStyle = isSel ? "#ffffff" : "#38bdf8";
          ctx.fill();
        }
        // Semiprime walk (amber)
        for (const v of psDecomp.semiprimeWalk.slice(1)) {
          const p0 = toPt(v.from);
          const p1 = toPt(v.to);
          const isSel = v.n === activeN;
          ctx.strokeStyle = isSel ? "#ffffff" : "#fbbf24";
          ctx.lineWidth = isSel ? 3.2 : 1.75;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(p1.x, p1.y, isSel ? 4.2 : 2.1, 0, Math.PI * 2);
          ctx.fillStyle = isSel ? "#ffffff" : "#fbbf24";
          ctx.fill();
        }

        const pSumPt = toPt(psDecomp.primeSum);
        const bSumPt = toPt(psDecomp.semiprimeSum);
        const combPt = toPt(psDecomp.combinedPB);

        // Resultant arrows
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        ctx.moveTo(orig.x, orig.y);
        ctx.lineTo(pSumPt.x, pSumPt.y);
        ctx.stroke();
        drawArrowHead(ctx, orig.x, orig.y, pSumPt.x, pSumPt.y, "#38bdf8");

        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        ctx.moveTo(orig.x, orig.y);
        ctx.lineTo(bSumPt.x, bSumPt.y);
        ctx.stroke();
        drawArrowHead(ctx, orig.x, orig.y, bSumPt.x, bSumPt.y, "#fbbf24");

        ctx.strokeStyle = "#2dd4bf";
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 3]);
        ctx.beginPath();
        ctx.moveTo(orig.x, orig.y);
        ctx.lineTo(combPt.x, combPt.y);
        ctx.stroke();
        ctx.setLineDash([]);
        drawArrowHead(ctx, orig.x, orig.y, combPt.x, combPt.y, "#2dd4bf");

        if (showRawDifference) {
          const diffPt = toPt(psDecomp.contrastPB);
          ctx.strokeStyle = "#fb7185";
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(orig.x, orig.y);
          ctx.lineTo(diffPt.x, diffPt.y);
          ctx.stroke();
          ctx.setLineDash([]);
          drawArrowHead(ctx, orig.x, orig.y, diffPt.x, diffPt.y, "#fb7185");
        }
      } else {
        // Sequential partial trajectory S_N or η_N
        for (const v of walkVertices.slice(1)) {
          const p0 = toPt(v.from);
          const p1 = toPt(v.to);
          const isSel = v.n === activeN;
          const col = v.kind === "origin" ? "#94a3b8" : KIND_COLOR[v.kind];
          ctx.strokeStyle = isSel ? "#ffffff" : col;
          ctx.lineWidth = isSel ? 3.5 : 1.75;
          ctx.globalAlpha = isSel ? 1 : 0.88;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(p1.x, p1.y, isSel ? 4.4 : 2.1, 0, Math.PI * 2);
          ctx.fillStyle = isSel ? "#ffffff" : col;
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Partial sum resultant vector (crisp emerald-teal arrow)
        const resPt = toPt(walkResultant);
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 2.75;
        ctx.beginPath();
        ctx.moveTo(orig.x, orig.y);
        ctx.lineTo(resPt.x, resPt.y);
        ctx.stroke();
        drawArrowHead(ctx, orig.x, orig.y, resPt.x, resPt.y, "#34d399", 9);

        // Analytic target & Euler–Maclaurin continuation bridge (rose/pink) — suppressed in experimental geometric laws
        const analyticTarget =
          isExperimentalLaw ? null : mode === "eta" ? analytic.eta : analytic.zeta;
        if (analyticTarget && Number.isFinite(analyticTarget.re) && Number.isFinite(analyticTarget.im)) {
          const tPt = toPt(analyticTarget);
          ctx.strokeStyle = "#f472b6";
          ctx.lineWidth = mode === "zeta" ? 2.1 : 1.5;
          ctx.setLineDash([5, 3]);
          ctx.beginPath();
          ctx.moveTo(resPt.x, resPt.y);
          ctx.lineTo(tPt.x, tPt.y);
          ctx.stroke();
          ctx.setLineDash([]);
          drawArrowHead(ctx, resPt.x, resPt.y, tPt.x, tPt.y, "#f472b6", 7.5);

          // Crosshair at analytic center ζ(s) or η(s)
          ctx.strokeStyle = "#f472b6";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(tPt.x - 8, tPt.y);
          ctx.lineTo(tPt.x + 8, tPt.y);
          ctx.moveTo(tPt.x, tPt.y - 8);
          ctx.lineTo(tPt.x, tPt.y + 8);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(tPt.x, tPt.y, 5.2, 0, Math.PI * 2);
          ctx.fillStyle = "#f472b6";
          ctx.fill();
          ctx.strokeStyle = "#0b1220";
          ctx.lineWidth = 1.4;
          ctx.stroke();

          ctx.font = "700 10px 'JetBrains Mono', monospace";
          const lbl = mode === "eta" ? "η(s)" : "ζ(s)";
          const tw = ctx.measureText(lbl).width;
          ctx.fillStyle = "rgba(11, 18, 32, 0.88)";
          ctx.fillRect(tPt.x + 8, tPt.y - 16, tw + 6, 14);
          ctx.fillStyle = "#f9a8d4";
          ctx.textAlign = "left";
          ctx.fillText(lbl, tPt.x + 11, tPt.y - 6);
        }
      }

      // Active selected term beacon
      const selVertex =
        !isExperimentalLaw && mode === "prime-semiprime"
          ? psDecomp.primeWalk.find((v) => v.n === activeN) ??
            psDecomp.semiprimeWalk.find((v) => v.n === activeN) ??
            null
          : walkVertices.find((v) => v.n === activeN) ?? null;

      if (selVertex) {
        const svPt = toPt(selVertex.to);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.arc(svPt.x, svPt.y, 7.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        const tag = `n=${selVertex.n}`;
        const tw = ctx.measureText(tag).width;
        ctx.fillStyle = "rgba(8, 11, 18, 0.88)";
        ctx.fillRect(svPt.x + 9, svPt.y - 7, tw + 6, 14);
        ctx.fillStyle = "#f8fafc";
        ctx.textAlign = "left";
        ctx.fillText(tag, svPt.x + 12, svPt.y + 3);
      }

      // Hover readout
      if (hoverRef.current && gestureRef.current.mode === "none") {
        const hPt = toPt(hoverRef.current);
        ctx.strokeStyle = "rgba(226, 232, 240, 0.3)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hPt.x - 9, hPt.y);
        ctx.lineTo(hPt.x + 9, hPt.y);
        ctx.moveTo(hPt.x, hPt.y - 9);
        ctx.lineTo(hPt.x, hPt.y + 9);
        ctx.stroke();

        const txt = `w = ${formatPhaseComplex(hoverRef.current, 3, lang)}`;
        ctx.font = "500 10px 'JetBrains Mono', monospace";
        const tw = ctx.measureText(txt).width;
        const bx = clamp(hPt.x + 12, x0 + 6, x0 + W - tw - 14);
        const by = clamp(hPt.y - 22, y0 + 6, y0 + H - 20);
        ctx.fillStyle = "rgba(8, 11, 18, 0.88)";
        ctx.fillRect(bx, by, tw + 8, 16);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.3)";
        ctx.strokeRect(bx, by, tw + 8, 16);
        ctx.fillStyle = "#cbd5e1";
        ctx.textAlign = "left";
        ctx.fillText(txt, bx + 4, by + 11.5);
      }

      // Box zoom rectangle
      if (gestureRef.current.mode === "box") {
        const [sx, sy] = gestureRef.current.startPx;
        const [ex, ey] = gestureRef.current.boxEnd;
        const rx = Math.min(sx, ex);
        const ry = Math.min(sy, ey);
        ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
        ctx.fillRect(rx, ry, Math.abs(ex - sx), Math.abs(ey - sy));
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(rx, ry, Math.abs(ex - sx), Math.abs(ey - sy));
        ctx.setLineDash([]);
      }

      // Scale ruler (bottom-left inside plot)
      const ruler = computeNiceRuler(sInfo.unitsPerPxRe, Math.min(82, W * 0.22));
      const rX = x0 + 12;
      const rY = y0 + H - 10;
      ctx.fillStyle = "rgba(8, 11, 18, 0.84)";
      ctx.fillRect(rX - 5, rY - 18, Math.max(ruler.pixels + 18, 92), 22);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
      ctx.lineWidth = 1;
      ctx.strokeRect(rX - 5, rY - 18, Math.max(ruler.pixels + 18, 92), 22);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(rX, rY);
      ctx.lineTo(rX + ruler.pixels, rY);
      ctx.moveTo(rX, rY - 3.5);
      ctx.lineTo(rX, rY + 1);
      ctx.moveTo(rX + ruler.pixels, rY - 3.5);
      ctx.lineTo(rX + ruler.pixels, rY + 1);
      ctx.stroke();
      ctx.font = "600 9.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#e2e8f0";
      ctx.textAlign = "left";
      ctx.fillText(`${ruler.label} u (1:1)`, rX, rY - 6);

      ctx.restore(); // end clip

      // Plot frame border
      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x0, y0, W, H);

      // Exterior axis ticks (never cover origin!)
      ctx.font = "10px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#94a3b8";

      ctx.textAlign = "center";
      let lastX = -999;
      for (let r = reStart; r <= vp.reMax + reStep * 1e-6; r += reStep) {
        const x = toPt({ re: r, im: 0 }).x;
        if (x < x0 + 12 || x > x0 + W - 12 || x - lastX < 38) continue;
        ctx.fillText(formatAxisTick(r, reStep), x, y0 + H + 15);
        lastX = x;
      }

      ctx.textAlign = "right";
      let lastY = -999;
      for (let im = imStart; im <= vp.imMax + imStep * 1e-6; im += imStep) {
        const y = toPt({ re: 0, im }).y;
        if (y < y0 + 8 || y > y0 + H - 8 || Math.abs(y - lastY) < 18) continue;
        ctx.fillText(`${formatAxisTick(im, imStep)}i`, x0 - 6, y + 3);
        lastY = y;
      }

      ctx.restore();
    },
    [
      renderSpiral,
      spiral,
      walkResultant,
      mode,
      psDecomp,
      activeN,
      showRawDifference,
      walkVertices,
      analytic,
      lang,
      isExperimentalLaw,
    ]
  );

  const scheduleDraw = useCallback(
    (camOverride?: ComplexCameraState) => {
      if (camOverride) liveCameraRef.current = camOverride;
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        drawCanvas(liveCameraRef.current);
      });
    },
    [drawCanvas]
  );

  // ResizeObserver for crisp DPR backing store — NEVER leaves canvas blank!
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const resize = () => {
      const r = wrap.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextM = createSurfaceMetrics(Math.round(r.width), Math.round(r.height), DEFAULT_DOMAIN_INSETS);
      metricsRef.current = nextM;
      setMetrics((prev) =>
        prev.cssWidth === nextM.cssWidth && prev.cssHeight === nextM.cssHeight ? prev : nextM
      );
      if (canvasRef.current) {
        const tw = Math.max(1, Math.round(nextM.cssWidth * dpr));
        const th = Math.max(1, Math.round(nextM.cssHeight * dpr));
        if (canvasRef.current.width !== tw || canvasRef.current.height !== th) {
          canvasRef.current.width = tw;
          canvasRef.current.height = th;
        }
      }
      drawCanvas(liveCameraRef.current);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [drawCanvas]);

  useEffect(() => {
    liveCameraRef.current = camera;
    drawCanvas(camera);
  }, [camera, drawCanvas, metrics]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  // Anchor-preserving wheel zoom (suspends auto-fit on manual interaction!)
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!wheelZoomEnabled) return;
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
      setOutputMode("manual");
      setCamera(next);
      scheduleDraw(next);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [wheelZoomEnabled, scheduleDraw]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    e.currentTarget.focus({ preventScroll: true });
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const m = metricsRef.current;
    const cam = liveCameraRef.current;

    activePointersRef.current.set(e.pointerId, { x: px, y: py });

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

    gestureRef.current = {
      mode: e.shiftKey ? "box" : "pan",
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
      const nextCam = pinchCamera(
        g.pinchStartCamera,
        m,
        g.pinchAnchorWorld,
        g.pinchStartDist / dist,
        midX,
        midY
      );
      scheduleDraw(nextCam);
      return;
    }
    if (g.mode === "box") {
      g.boxEnd = [px, py];
      g.didDrag = true;
      scheduleDraw();
      return;
    }
    if (g.mode === "pan") {
      const dx = px - g.startPx[0];
      const dy = py - g.startPx[1];
      if (Math.hypot(dx, dy) > 3) g.didDrag = true;
      scheduleDraw(panCameraByPixels(g.startCamera, dx, dy));
      return;
    }

    if (isInsidePlotArea(m, px, py)) {
      hoverRef.current = screenToWorld(liveCameraRef.current, m, px, py);
      scheduleDraw();
    } else if (hoverRef.current !== null) {
      hoverRef.current = null;
      scheduleDraw();
    }
  };

  const finishGesture = (e: React.PointerEvent<HTMLCanvasElement>, cancelled: boolean) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = clamp(e.clientX - rect.left, 0, rect.width);
    const py = clamp(e.clientY - rect.top, 0, rect.height);
    const m = metricsRef.current;
    activePointersRef.current.delete(e.pointerId);
    const g = gestureRef.current;

    if (g.mode === "pinch") {
      if (activePointersRef.current.size < 2) {
        g.mode = "none";
        if (!cancelled) {
          setOutputMode("manual");
          setCamera(liveCameraRef.current);
        } else {
          scheduleDraw(g.pinchStartCamera);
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
      scheduleDraw(startCam);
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
        const nextCam = fitRegionConformal(
          { reMin: cBL.re, reMax: cTR.re, imMin: cBL.im, imMax: cTR.im },
          m,
          1.03
        );
        setOutputMode("manual");
        setCamera(nextCam);
      } else {
        scheduleDraw();
      }
      return;
    }

    if (prevMode === "pan") {
      if (wasDrag) {
        const nextCam = panCameraByPixels(startCam, px - sx, py - sy);
        setOutputMode("manual");
        setCamera(nextCam);
      } else if (onSelectN && isInsidePlotArea(m, px, py)) {
        // Click near any walk tip selects that n!
        const list =
          mode === "prime-semiprime"
            ? [...psDecomp.primeWalk.slice(1), ...psDecomp.semiprimeWalk.slice(1)]
            : walkVertices.slice(1);
        let bestN: number | null = null;
        let bestDist = 14;
        for (const v of list) {
          const vp = worldToScreen(startCam, m, v.to);
          const d = Math.hypot(px - vp.x, py - vp.y);
          if (d < bestDist) {
            bestDist = d;
            bestN = v.n;
          }
        }
        if (bestN !== null) onSelectN(bestN);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    const m = metricsRef.current;
    if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      setOutputMode("manual");
      setCamera((cPrev) =>
        zoomCameraAtScreenPoint(cPrev, m, 0.75, m.x0 + 0.5 * m.width, m.y0 + 0.5 * m.height)
      );
    } else if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      setOutputMode("manual");
      setCamera((cPrev) =>
        zoomCameraAtScreenPoint(cPrev, m, 1.33, m.x0 + 0.5 * m.width, m.y0 + 0.5 * m.height)
      );
    } else if (e.key === "Home") {
      e.preventDefault();
      setCameraLocked(false);
      setOutputMode("auto");
      setCamera(computeAutoCamera(m));
    } else if (
      e.key === "ArrowLeft" ||
      e.key === "ArrowRight" ||
      e.key === "ArrowUp" ||
      e.key === "ArrowDown"
    ) {
      e.preventDefault();
      const step = 44;
      const dx = e.key === "ArrowLeft" ? step : e.key === "ArrowRight" ? -step : 0;
      const dy = e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0;
      setOutputMode("manual");
      setCamera((cPrev) => panCameraByPixels(cPrev, dx, dy));
    }
  };

  const handleFitFullWalk = () => {
    setCameraLocked(false);
    setOutputMode("auto");
    setCamera(computeAutoCamera(metricsRef.current));
  };

  const handleCenterOnZeta = () => {
    const target = isExperimentalLaw
      ? walkResultant
      : mode === "eta"
      ? analytic.eta
      : analytic.zeta;
    if (!target) return;
    setOutputMode("manual");
    setCamera((prev) => createConformalCamera(target, prev.unitsPerPx));
  };

  const handleLocalLens = () => {
    setCameraLocked(false);
    setOutputMode("lens");
    setCamera(computeLensCamera(metricsRef.current));
  };

  // Compute screen coverage ratio of the walk for automated acceptance telemetry
  const walkCoverage = useMemo(() => {
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    for (const pt of fitPoints) {
      const p = worldToScreen(camera, metrics, pt);
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const covX = Number.isFinite(minX) ? Math.min(1, (maxX - minX) / metrics.width) : 0;
    const covY = Number.isFinite(minY) ? Math.min(1, (maxY - minY) / metrics.height) : 0;
    return Math.max(covX, covY);
  }, [fitPoints, camera, metrics]);

  const sInfo = getCameraScaleInfo(camera);

  return (
    <div className="flex flex-col gap-2 min-w-0">
      {/* Compact output camera toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
        <button
          type="button"
          onClick={handleFitFullWalk}
          className={`px-2 py-1 rounded border cursor-pointer transition ${
            outputMode === "auto" && !cameraLocked
              ? "bg-teal-500/20 text-teal-300 border-teal-500/40 font-semibold"
              : "bg-slate-900 text-slate-300 border-slate-800 hover:border-cyan-500/50"
          }`}
        >
          {lang === "pt" ? "Ajustar trajetória" : "Fit walk"}
        </button>

        <button
          type="button"
          onClick={handleLocalLens}
          className={`px-2 py-1 rounded border cursor-pointer transition ${
            outputMode === "lens"
              ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/40 font-semibold"
              : "bg-slate-900 text-slate-300 border-slate-800 hover:border-cyan-500/50"
          }`}
          title={
            lang === "pt"
              ? "Lente local focando os últimos termos da soma e o alvo analítico"
              : "Local lens focusing the last terms of the sum and analytic target"
          }
        >
          {lang === "pt" ? "Lente local" : "Local lens"}
        </button>

        <button
          type="button"
          onClick={handleCenterOnZeta}
          disabled={!isExperimentalLaw && !analytic.zeta && mode !== "eta"}
          className="px-2 py-1 rounded border bg-slate-900 text-slate-300 border-slate-800 hover:border-rose-400/50 disabled:opacity-35 cursor-pointer transition"
        >
          {isExperimentalLaw
            ? lang === "pt"
              ? "Centrar em P(t)"
              : "Center on P(t)"
            : mode === "eta"
            ? lang === "pt"
              ? "Centrar em η(s)"
              : "Center on η(s)"
            : lang === "pt"
            ? "Centrar em ζ(s)"
            : "Center on ζ(s)"}
        </button>

        <button
          type="button"
          onClick={() => {
            setCameraLocked(false);
            setOutputMode("fixed");
            setCamera(computeFixedCamera(metricsRef.current));
          }}
          className={`px-2 py-1 rounded border cursor-pointer transition ${
            outputMode === "fixed"
              ? "bg-amber-500/20 text-amber-300 border-amber-500/40 font-semibold"
              : "bg-slate-900 text-slate-300 border-slate-800 hover:border-cyan-500/50"
          }`}
        >
          {lang === "pt" ? "Escala fixa" : "Fixed scale"}
        </button>

        {outputMode === "fixed" && (
          <>
            <select
              aria-label={lang === "pt" ? "Amplitude da escala fixa" : "Fixed scale half-span"}
              value={fixedHalfSpan}
              onChange={(e) => setFixedHalfSpan(Number(e.target.value))}
              className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-[11px] text-amber-300 outline-none"
            >
              {FIXED_HALF_SPANS.map((sp) => (
                <option key={sp} value={sp} className="bg-slate-950">
                  ±{sp}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setFixedAnchor((a) => (a === "origin" ? "zeta" : "origin"))}
              className="px-2 py-1 rounded border bg-slate-900 border-slate-700 text-slate-300 hover:border-amber-400 cursor-pointer"
            >
              {fixedAnchor === "zeta" ? "Anchor: ζ(s)" : "Anchor: 0"}
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => setCameraLocked((v) => !v)}
          aria-pressed={cameraLocked}
          className={`px-2 py-1 rounded border cursor-pointer transition ${
            cameraLocked
              ? "bg-amber-500/20 text-amber-300 border-amber-500/45 font-semibold"
              : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
          }`}
        >
          {cameraLocked
            ? lang === "pt"
              ? "Câmera travada"
              : "Camera locked"
            : lang === "pt"
            ? "Travar câmera"
            : "Lock camera"}
        </button>

        <button
          type="button"
          disabled={!spiralApplicable}
          onClick={onToggleSpiralOverlay}
          aria-pressed={showSpiralOverlay && spiralApplicable}
          className={`px-2 py-1 rounded border cursor-pointer transition disabled:opacity-35 ${
            showSpiralOverlay && spiralApplicable
              ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
              : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
          }`}
        >
          {lang === "pt" ? "Camada E–M" : "E–M layer"}
        </button>
      </div>

      {/* Interactive Output Canvas */}
      <div
        ref={wrapRef}
        data-testid="phase-walk-stage"
        data-walk-scale={sInfo.unitsPerPxRe.toPrecision(6)}
        data-walk-distortion={sInfo.distortionRatio.toFixed(6)}
        data-walk-coverage={walkCoverage.toFixed(3)}
        className={`relative w-full overflow-hidden rounded-lg border border-slate-800/90 bg-[#080b12] ${heightClass}`}
      >
        <canvas
          ref={canvasRef}
          tabIndex={0}
          role="application"
          aria-label={
            lang === "pt"
              ? `Plano de saída da soma vetorial (${mode}). Resultante: ${formatPhaseComplex(walkResultant, 3, lang)}.`
              : `Vector sum output plane (${mode}). Resultant: ${formatPhaseComplex(walkResultant, 3, lang)}.`
          }
          className="absolute inset-0 w-full h-full block cursor-grab active:cursor-grabbing touch-none outline-none focus-visible:ring-1 focus-visible:ring-cyan-400/60"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => finishGesture(e, false)}
          onPointerCancel={(e) => finishGesture(e, true)}
          onLostPointerCapture={(e) => finishGesture(e, true)}
          onPointerLeave={() => {
            hoverRef.current = null;
            scheduleDraw();
          }}
          onKeyDown={handleKeyDown}
        />

        {/* Top-left camera state badge */}
        <div className="absolute top-2 left-14 z-10 flex flex-wrap items-center gap-1.5 pointer-events-none">
          <span className="px-2 py-0.5 rounded bg-slate-950/88 border border-slate-700/75 text-[10px] font-mono text-slate-200 tabular-nums">
            {outputMode === "manual"
              ? lang === "pt"
                ? "Manual · autoajuste suspenso"
                : "Manual · auto-fit suspended"
              : outputMode === "lens"
              ? lang === "pt"
                ? "Lente local (últimos termos)"
                : "Local lens (tail terms)"
              : outputMode === "fixed"
              ? `${lang === "pt" ? "Fixa" : "Fixed"} ±${fixedHalfSpan}`
              : isAnimating
              ? lang === "pt"
                ? "Escala congelada na animação"
                : "Scale frozen during animation"
              : lang === "pt"
              ? "Autoajuste 1:1 (+13%)"
              : "1:1 Auto-fit (+13%)"}
          </span>
          {!isExperimentalLaw && analytic.singularity === "pole_s1" && (
            <span className="px-2 py-0.5 rounded bg-rose-950/90 border border-rose-500/60 text-[10px] font-mono text-rose-300">
              {lang === "pt" ? "Polo em s = 1 (sem ζ finito)" : "Pole at s = 1 (no finite ζ)"}
            </span>
          )}
          {isExperimentalLaw && (
            <span className="px-2 py-0.5 rounded bg-amber-950/90 border border-amber-500/60 text-[10px] font-mono text-amber-200">
              {experimentalLabel ?? (lang === "pt" ? "Experimento geométrico (não é ζ)" : "Geometric experiment (not ζ)")}
            </span>
          )}
        </div>

        {/* Right quick zoom controls */}
        <div className="absolute top-2 right-2 z-10 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => {
              const m = metricsRef.current;
              setOutputMode("manual");
              setCamera((p) =>
                zoomCameraAtScreenPoint(p, m, 0.72, m.x0 + 0.5 * m.width, m.y0 + 0.5 * m.height)
              );
            }}
            className="w-6 h-6 rounded bg-slate-950/88 border border-slate-700/80 text-slate-200 hover:border-cyan-400 text-xs font-mono cursor-pointer"
            title="Zoom in (+)"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => {
              const m = metricsRef.current;
              setOutputMode("manual");
              setCamera((p) =>
                zoomCameraAtScreenPoint(p, m, 1.38, m.x0 + 0.5 * m.width, m.y0 + 0.5 * m.height)
              );
            }}
            className="w-6 h-6 rounded bg-slate-950/88 border border-slate-700/80 text-slate-200 hover:border-cyan-400 text-xs font-mono cursor-pointer"
            title="Zoom out (−)"
          >
            −
          </button>
          <button
            type="button"
            onClick={handleFitFullWalk}
            className="w-6 h-6 rounded bg-slate-950/88 border border-slate-700/80 text-slate-200 hover:border-teal-400 text-[11px] font-mono cursor-pointer"
            title={lang === "pt" ? "Ajustar trajetória (Home)" : "Fit walk (Home)"}
          >
            ⌖
          </button>
        </div>

        {/* Wheel scroll escape toggle */}
        <div className="absolute bottom-8 right-2 z-10">
          <button
            type="button"
            onClick={() => setWheelZoomEnabled((v) => !v)}
            className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
              wheelZoomEnabled
                ? "bg-slate-950/88 border-slate-700/80 text-slate-300"
                : "bg-amber-950/90 border-amber-500/50 text-amber-300"
            }`}
          >
            {wheelZoomEnabled
              ? lang === "pt"
                ? "Roda: Zoom"
                : "Wheel: Zoom"
              : lang === "pt"
              ? "Roda: Página"
              : "Wheel: Scroll"}
          </button>
        </div>
      </div>

      {/* Compact legend with symbols + text */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-mono text-slate-400">
        {isExperimentalLaw ? (
          <>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2 rounded-xs bg-teal-400" />
              {lang === "pt"
                ? `Resultante P(t) (${Math.max(0, walkVertices.length - 1)} vetores)`
                : `Resultant P(t) (${Math.max(0, walkVertices.length - 1)} vectors)`}
            </span>
            <span className="text-amber-300/90">
              {lang === "pt"
                ? "Lei experimental — sem sobreposição de ζ(s) ou espiral E–M"
                : "Experimental law — no ζ(s) target or E–M spiral overlay"}
            </span>
          </>
        ) : mode === "prime-semiprime" ? (
          <>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2 rounded-xs bg-sky-400" />
              S_P (Ω=1, {psDecomp.primeCount})
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2 rounded-xs bg-amber-400" />
              S_B (Ω=2, {psDecomp.semiprimeCount})
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2 rounded-xs bg-teal-400" />
              S_P + S_B
            </span>
            {showRawDifference && (
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2 rounded-xs bg-rose-400" />
                S_P − S_B ({lang === "pt" ? "bruta" : "raw"})
              </span>
            )}
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2 rounded-xs bg-teal-400" />
              {mode === "eta" ? `η_${maxN}(s)` : `S_${maxN}(s)`}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2 rounded-xs bg-rose-400" />
              {mode === "eta"
                ? lang === "pt"
                  ? "Alvo η(s)"
                  : "Target η(s)"
                : lang === "pt"
                ? "Centro ζ(s) + ponte E–M"
                : "Center ζ(s) + E–M bridge"}
            </span>
            {renderSpiral && (
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2 rounded-xs bg-amber-400" />
                {lang === "pt"
                  ? "Espiral assintótica ζ + u^(1−s)/(1−s)"
                  : "Asymptotic spiral ζ + u^(1−s)/(1−s)"}
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
};
