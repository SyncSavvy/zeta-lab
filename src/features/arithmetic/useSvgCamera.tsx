import React, { useCallback, useEffect, useRef, useState } from "react";

export interface SvgCameraState {
  /** Center X in SVG base coordinates */
  cx: number;
  /** Center Y in SVG base coordinates */
  cy: number;
  /** Uniform zoom factor (>= 0.35, <= 25). 1 = default baseHalfSpan */
  zoom: number;
}

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 25;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Maps client pixel coordinates (clientX, clientY) to exact SVG user-space coordinates
 * using the SVG element's ScreenCTM (respects 1:1 preserveAspectRatio="xMidYMid meet").
 */
function clientToSvgPoint(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number
): { x: number; y: number } {
  const ctm = svg.getScreenCTM();
  if (ctm) {
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const inv = pt.matrixTransform(ctm.inverse());
    if (Number.isFinite(inv.x) && Number.isFinite(inv.y)) {
      return { x: inv.x, y: inv.y };
    }
  }
  const rect = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  const side = Math.min(rect.width, rect.height);
  const offX = rect.left + (rect.width - side) / 2;
  const offY = rect.top + (rect.height - side) / 2;
  return {
    x: vb.x + ((clientX - offX) / Math.max(1, side)) * vb.width,
    y: vb.y + ((clientY - offY) / Math.max(1, side)) * vb.height,
  };
}

/**
 * Reusable 1:1 geometric SVG camera supporting:
 * - Cursor-centered mouse wheel zoom
 * - Two-finger pinch zoom (mobile)
 * - Single-pointer drag pan (preserving click-to-select for <3px drags)
 * - +, -, Reset, Fit-to-content, and optional Follow-tip tracking
 * - Preserves zoom across animation and parameter changes!
 */
export function useSvgCamera(baseHalfSpan = 146) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [cam, setCam] = useState<SvgCameraState>({ cx: 0, cy: 0, zoom: 1 });
  const [followTip, setFollowTip] = useState<boolean>(false);
  const [hasInteracted, setHasInteracted] = useState<boolean>(false);

  const camRef = useRef<SvgCameraState>(cam);
  camRef.current = cam;

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    mode: "none" | "pan" | "pinch";
    startClientX: number;
    startClientY: number;
    startCam: SvgCameraState;
    startDist: number;
    anchorSvg: { x: number; y: number };
    didDrag: boolean;
  }>({
    mode: "none",
    startClientX: 0,
    startClientY: 0,
    startCam: cam,
    startDist: 1,
    anchorSvg: { x: 0, y: 0 },
    didDrag: false,
  });

  // Wheel zoom centered at mouse cursor (strictly non-passive to prevent page scroll)
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const cur = camRef.current;
      const anchor = clientToSvgPoint(svg, e.clientX, e.clientY);
      const normDelta =
        e.deltaMode === 1
          ? e.deltaY * 18
          : e.deltaMode === 2
          ? e.deltaY * 120
          : e.deltaY;
      const factor = Math.exp(-clamp(normDelta, -220, 220) * (e.ctrlKey ? 0.008 : 0.0024));
      const nextZoom = clamp(cur.zoom * factor, MIN_ZOOM, MAX_ZOOM);
      const ratio = cur.zoom / nextZoom;

      const next: SvgCameraState = {
        cx: anchor.x - (anchor.x - cur.cx) * ratio,
        cy: anchor.y - (anchor.y - cur.cy) * ratio,
        zoom: nextZoom,
      };
      camRef.current = next;
      setHasInteracted(true);
      setCam(next);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);

  const onPointerDown = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const svg = svgRef.current;
    if (!svg) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.max(8, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const midX = 0.5 * (pts[0].x + pts[1].x);
      const midY = 0.5 * (pts[0].y + pts[1].y);
      gestureRef.current = {
        mode: "pinch",
        startClientX: midX,
        startClientY: midY,
        startCam: camRef.current,
        startDist: dist,
        anchorSvg: clientToSvgPoint(svg, midX, midY),
        didDrag: true,
      };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }

    if (pointersRef.current.size > 2) return;
    gestureRef.current = {
      mode: "pan",
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCam: camRef.current,
      startDist: 1,
      anchorSvg: { x: 0, y: 0 },
      didDrag: false,
    };
  }, []);

  const onPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const svg = svgRef.current;
      if (!svg || !pointersRef.current.has(e.pointerId)) return;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const g = gestureRef.current;

      if (g.mode === "pinch" && pointersRef.current.size >= 2) {
        const pts = Array.from(pointersRef.current.values());
        const dist = Math.max(8, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const midX = 0.5 * (pts[0].x + pts[1].x);
        const midY = 0.5 * (pts[0].y + pts[1].y);
        const nextZoom = clamp(g.startCam.zoom * (dist / g.startDist), MIN_ZOOM, MAX_ZOOM);

        const rect = svg.getBoundingClientRect();
        const side = Math.max(1, Math.min(rect.width, rect.height));
        const viewSize = (2 * baseHalfSpan) / nextZoom;
        const offX = rect.left + (rect.width - side) / 2;
        const offY = rect.top + (rect.height - side) / 2;
        const fracX = (midX - offX) / side - 0.5;
        const fracY = (midY - offY) / side - 0.5;

        const next: SvgCameraState = {
          cx: g.anchorSvg.x - fracX * viewSize,
          cy: g.anchorSvg.y - fracY * viewSize,
          zoom: nextZoom,
        };
        camRef.current = next;
        setHasInteracted(true);
        setCam(next);
        return;
      }

      if (g.mode === "pan") {
        const dxPx = e.clientX - g.startClientX;
        const dyPx = e.clientY - g.startClientY;
        if (!g.didDrag && Math.hypot(dxPx, dyPx) < 3.5) return;
        if (!g.didDrag) {
          g.didDrag = true;
          setFollowTip(false);
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }
        const rect = svg.getBoundingClientRect();
        const side = Math.max(1, Math.min(rect.width, rect.height));
        const unitsPerPx = (2 * baseHalfSpan) / g.startCam.zoom / side;
        const next: SvgCameraState = {
          cx: g.startCam.cx - dxPx * unitsPerPx,
          cy: g.startCam.cy - dyPx * unitsPerPx,
          zoom: g.startCam.zoom,
        };
        camRef.current = next;
        setHasInteracted(true);
        setCam(next);
      }
    },
    [baseHalfSpan]
  );

  const finishPointer = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2 && gestureRef.current.mode === "pinch") {
      gestureRef.current.mode = "none";
    } else if (pointersRef.current.size === 0) {
      gestureRef.current.mode = "none";
    }
  }, []);

  const zoomIn = useCallback(() => {
    setHasInteracted(true);
    setCam((c) => ({ ...c, zoom: clamp(c.zoom * 1.35, MIN_ZOOM, MAX_ZOOM) }));
  }, []);

  const zoomOut = useCallback(() => {
    setHasInteracted(true);
    setCam((c) => ({ ...c, zoom: clamp(c.zoom / 1.35, MIN_ZOOM, MAX_ZOOM) }));
  }, []);

  const reset = useCallback(() => {
    setFollowTip(false);
    setHasInteracted(false);
    setCam({ cx: 0, cy: 0, zoom: 1 });
  }, []);

  const fitBounds = useCallback(
    (points: { x: number; y: number }[], padding = 1.15) => {
      if (points.length === 0) {
        reset();
        return;
      }
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of points) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      const cx = 0.5 * (minX + maxX);
      const cy = 0.5 * (minY + maxY);
      const span = Math.max(24, Math.max(maxX - minX, maxY - minY) * padding);
      const nextZoom = clamp((2 * baseHalfSpan) / span, MIN_ZOOM, MAX_ZOOM);
      setFollowTip(false);
      setHasInteracted(true);
      setCam({ cx, cy, zoom: nextZoom });
    },
    [baseHalfSpan, reset]
  );

  const half = baseHalfSpan / cam.zoom;
  const viewBox = `${(cam.cx - half).toFixed(2)} ${(cam.cy - half).toFixed(2)} ${(2 * half).toFixed(2)} ${(2 * half).toFixed(2)}`;

  return {
    svgRef,
    cam,
    setCam,
    half,
    viewBox,
    followTip,
    setFollowTip,
    hasInteracted,
    setHasInteracted,
    zoomIn,
    zoomOut,
    reset,
    fitBounds,
    svgEventHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishPointer,
      onPointerCancel: finishPointer,
      onLostPointerCapture: finishPointer,
    },
  };
}

interface SvgZoomToolbarProps {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  onFit: () => void;
  followTip?: boolean;
  onToggleFollowTip?: () => void;
  en: boolean;
}

export const SvgZoomToolbar: React.FC<SvgZoomToolbarProps> = ({
  zoom,
  onZoomIn,
  onZoomOut,
  onReset,
  onFit,
  followTip,
  onToggleFollowTip,
  en,
}) => {
  const t = (pt: string, eng: string) => (en ? eng : pt);
  const btnCls =
    "px-1.5 py-0.5 rounded border border-slate-700/90 bg-slate-950/90 hover:border-cyan-400 hover:text-cyan-200 text-slate-300 font-mono text-[10.5px] cursor-pointer transition leading-tight";

  return (
    <div className="flex flex-wrap items-center gap-1 text-[10.5px] font-mono">
      <button
        type="button"
        onClick={onZoomIn}
        className={btnCls}
        aria-label={t("Aumentar zoom", "Zoom in")}
        title={t("Aumentar zoom", "Zoom in")}
      >
        +
      </button>
      <button
        type="button"
        onClick={onZoomOut}
        className={btnCls}
        aria-label={t("Diminuir zoom", "Zoom out")}
        title={t("Diminuir zoom", "Zoom out")}
      >
        −
      </button>
      <button
        type="button"
        onClick={onFit}
        className={btnCls}
        title={t("Ajustar ao conteúdo", "Fit to content")}
      >
        {t("Ajustar", "Fit")}
      </button>
      <button
        type="button"
        onClick={onReset}
        className={btnCls}
        title={t("Restaurar câmera (1:1)", "Reset camera (1:1)")}
      >
        {t("Restaurar", "Reset")}
      </button>
      {onToggleFollowTip && (
        <button
          type="button"
          onClick={onToggleFollowTip}
          aria-pressed={Boolean(followTip)}
          className={`px-1.5 py-0.5 rounded border font-mono text-[10.5px] cursor-pointer transition leading-tight ${
            followTip
              ? "bg-teal-500/20 border-teal-400/60 text-teal-200 font-semibold"
              : "bg-slate-950/90 border-slate-700/90 text-slate-400 hover:text-slate-200 hover:border-slate-500"
          }`}
          title={t(
            "Acompanhar automaticamente a ponta preservando o zoom",
            "Automatically follow tip while preserving zoom"
          )}
        >
          ⌖ {t("Acompanhar ponta", "Follow tip")}
        </button>
      )}
      <span className="text-[10px] text-slate-500 ml-0.5 tabular-nums">
        {zoom.toFixed(2).replace(".", en ? "." : ",")}× · 1:1
      </span>
    </div>
  );
};
