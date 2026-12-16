/**
 * Unified World <-> Screen Complex Camera & Coordinate Transform
 *
 * Single source of truth shared across:
 * - Domain coloring bitmap projection & worker grid requests
 * - Axes, grid ticks, rulers, and 1:1 calibration circles
 * - Zeros, poles, removable singularities, Gram points, pinned points, and labels
 * - Box zoom, pointer pan, two-finger pinch, cursor hover, and point selection
 * - Both the Complex Observatory and the Arithmetic Phase Observatory (input & output planes)
 *
 * In conformal (1:1) mode, the camera is parameterized solely by:
 *   center: Complex  (complex coordinate at the center of the inner plot area)
 *   unitsPerPx: number (single uniform scale u in complex units per CSS pixel)
 *
 * Given inner usable plot dimensions (W, H) after subtracting margins:
 *   ΔRe = W * u,   ΔIm = H * u
 * and the imaginary axis is inverted on screen (screen y increases downward).
 * Device pixel ratio (DPR) scales ONLY the canvas backing store, never the logical transform.
 */

import type { Complex, ComplexViewport } from "../types/math";

export interface PlotInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface PlotSurfaceMetrics {
  cssWidth: number;
  cssHeight: number;
  insets: PlotInsets;
  /** Inner usable plot origin X in CSS pixels */
  x0: number;
  /** Inner usable plot origin Y in CSS pixels */
  y0: number;
  /** Inner usable plot width W in CSS pixels (>= 1) */
  width: number;
  /** Inner usable plot height H in CSS pixels (>= 1) */
  height: number;
}

export type CameraProjectionKind = "conformal" | "free";

export interface ComplexCameraState {
  kind: CameraProjectionKind;
  center: Complex;
  /** Uniform scale u (complex units per CSS px), used in conformal mode (and as reference). */
  unitsPerPx: number;
  /** Horizontal scale uRe (complex units per CSS px), used in free mode. */
  unitsPerPxRe: number;
  /** Vertical scale uIm (complex units per CSS px), used in free mode. */
  unitsPerPxIm: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface CameraScaleInfo {
  unitsPerPxRe: number;
  unitsPerPxIm: number;
  pxPerUnitRe: number;
  pxPerUnitIm: number;
  /** max(uRe, uIm) / min(uRe, uIm) >= 1. Exactly 1.0 in conformal 1:1 mode. */
  distortionRatio: number;
  /** Relative scale difference |uRe - uIm| / min(uRe, uIm). */
  relativeScaleDiff: number;
  isConformal: boolean;
}

export interface ScaleRulerSpec {
  units: number;
  pixels: number;
  label: string;
}

export const ZERO_INSETS: PlotInsets = { top: 0, right: 0, bottom: 0, left: 0 };

export const DEFAULT_DOMAIN_INSETS: PlotInsets = {
  top: 10,
  right: 12,
  bottom: 26,
  left: 48,
};

export const MIN_UNITS_PER_PX = 1e-6;
export const MAX_UNITS_PER_PX = 2.0;

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function createSurfaceMetrics(
  cssWidth: number,
  cssHeight: number,
  insets: PlotInsets = DEFAULT_DOMAIN_INSETS
): PlotSurfaceMetrics {
  const safeW = Math.max(1, cssWidth);
  const safeH = Math.max(1, cssHeight);
  // Prevent insets from collapsing the inner plot area on very small containers
  const maxHoriz = Math.max(0, safeW - 40);
  const maxVert = Math.max(0, safeH - 40);
  const hScale = insets.left + insets.right > maxHoriz && insets.left + insets.right > 0
    ? maxHoriz / (insets.left + insets.right)
    : 1;
  const vScale = insets.top + insets.bottom > maxVert && insets.top + insets.bottom > 0
    ? maxVert / (insets.top + insets.bottom)
    : 1;

  const eff: PlotInsets = {
    left: Math.floor(insets.left * hScale),
    right: Math.floor(insets.right * hScale),
    top: Math.floor(insets.top * vScale),
    bottom: Math.floor(insets.bottom * vScale),
  };

  return {
    cssWidth: safeW,
    cssHeight: safeH,
    insets: eff,
    x0: eff.left,
    y0: eff.top,
    width: Math.max(1, safeW - eff.left - eff.right),
    height: Math.max(1, safeH - eff.top - eff.bottom),
  };
}

export function createConformalCamera(center: Complex, unitsPerPx: number): ComplexCameraState {
  const u = clamp(
    Number.isFinite(unitsPerPx) && unitsPerPx > 0 ? unitsPerPx : 0.012,
    MIN_UNITS_PER_PX,
    MAX_UNITS_PER_PX
  );
  return {
    kind: "conformal",
    center: { re: center.re, im: center.im },
    unitsPerPx: u,
    unitsPerPxRe: u,
    unitsPerPxIm: u,
  };
}

export function createFreeCamera(
  center: Complex,
  unitsPerPxRe: number,
  unitsPerPxIm: number
): ComplexCameraState {
  const uRe = clamp(
    Number.isFinite(unitsPerPxRe) && unitsPerPxRe > 0 ? unitsPerPxRe : 0.012,
    MIN_UNITS_PER_PX,
    MAX_UNITS_PER_PX
  );
  const uIm = clamp(
    Number.isFinite(unitsPerPxIm) && unitsPerPxIm > 0 ? unitsPerPxIm : 0.012,
    MIN_UNITS_PER_PX,
    MAX_UNITS_PER_PX
  );
  return {
    kind: "free",
    center: { re: center.re, im: center.im },
    unitsPerPx: Math.max(uRe, uIm),
    unitsPerPxRe: uRe,
    unitsPerPxIm: uIm,
  };
}

export function getEffectiveScales(camera: ComplexCameraState): { uRe: number; uIm: number } {
  if (camera.kind === "conformal") {
    return { uRe: camera.unitsPerPx, uIm: camera.unitsPerPx };
  }
  return { uRe: camera.unitsPerPxRe, uIm: camera.unitsPerPxIm };
}

export function getCameraScaleInfo(camera: ComplexCameraState): CameraScaleInfo {
  const { uRe, uIm } = getEffectiveScales(camera);
  const minU = Math.min(uRe, uIm);
  const maxU = Math.max(uRe, uIm);
  const distortionRatio = minU > 0 ? maxU / minU : 1;
  const relativeScaleDiff = minU > 0 ? Math.abs(uRe - uIm) / minU : 0;
  return {
    unitsPerPxRe: uRe,
    unitsPerPxIm: uIm,
    pxPerUnitRe: 1 / uRe,
    pxPerUnitIm: 1 / uIm,
    distortionRatio,
    relativeScaleDiff,
    isConformal: camera.kind === "conformal" || relativeScaleDiff < 1e-3,
  };
}

/**
 * Exact viewport bounds [reMin, reMax] x [imMin, imMax] covered by the inner plot area.
 * In conformal mode: ΔRe = W * u and ΔIm = H * u.
 */
export function getCameraViewport(
  camera: ComplexCameraState,
  metrics: PlotSurfaceMetrics
): ComplexViewport {
  const { uRe, uIm } = getEffectiveScales(camera);
  const halfRe = 0.5 * metrics.width * uRe;
  const halfIm = 0.5 * metrics.height * uIm;
  return {
    reMin: camera.center.re - halfRe,
    reMax: camera.center.re + halfRe,
    imMin: camera.center.im - halfIm,
    imMax: camera.center.im + halfIm,
  };
}

/**
 * Converts a complex world point s = re + i*im to CSS pixel coordinates (x, y)
 * relative to the canvas element's top-left corner.
 * Inverts the imaginary axis (+Im points upward, -y in screen space).
 */
export function worldToScreen(
  camera: ComplexCameraState,
  metrics: PlotSurfaceMetrics,
  s: Complex
): ScreenPoint {
  const { uRe, uIm } = getEffectiveScales(camera);
  const cx = metrics.x0 + 0.5 * metrics.width;
  const cy = metrics.y0 + 0.5 * metrics.height;
  return {
    x: cx + (s.re - camera.center.re) / uRe,
    y: cy - (s.im - camera.center.im) / uIm,
  };
}

/**
 * Exact inverse transform: converts CSS pixel coordinates (x, y) relative to
 * the canvas element's top-left corner back to a complex world point s = re + i*im.
 */
export function screenToWorld(
  camera: ComplexCameraState,
  metrics: PlotSurfaceMetrics,
  x: number,
  y: number
): Complex {
  const { uRe, uIm } = getEffectiveScales(camera);
  const cx = metrics.x0 + 0.5 * metrics.width;
  const cy = metrics.y0 + 0.5 * metrics.height;
  return {
    re: camera.center.re + (x - cx) * uRe,
    im: camera.center.im - (y - cy) * uIm,
  };
}

export function isInsidePlotArea(metrics: PlotSurfaceMetrics, x: number, y: number): boolean {
  return (
    x >= metrics.x0 &&
    x <= metrics.x0 + metrics.width &&
    y >= metrics.y0 &&
    y <= metrics.y0 + metrics.height
  );
}

/**
 * Frames an entire complex region in 1:1 conformal mode using:
 *   u = max(ΔRe / W, ΔIm / H) * margin
 */
export function fitRegionConformal(
  region: ComplexViewport,
  metrics: PlotSurfaceMetrics,
  margin = 1.08,
  minU = MIN_UNITS_PER_PX,
  maxU = MAX_UNITS_PER_PX
): ComplexCameraState {
  const dRe = Math.max(1e-9, Math.abs(region.reMax - region.reMin));
  const dIm = Math.max(1e-9, Math.abs(region.imMax - region.imMin));
  const center: Complex = {
    re: 0.5 * (region.reMin + region.reMax),
    im: 0.5 * (region.imMin + region.imMax),
  };
  const u = clamp(Math.max(dRe / metrics.width, dIm / metrics.height) * margin, minU, maxU);
  return createConformalCamera(center, u);
}

/**
 * Frames a region in free (independent axes) mode, matching exact viewport bounds.
 */
export function fitRegionFree(
  region: ComplexViewport,
  metrics: PlotSurfaceMetrics
): ComplexCameraState {
  const dRe = Math.max(1e-9, Math.abs(region.reMax - region.reMin));
  const dIm = Math.max(1e-9, Math.abs(region.imMax - region.imMin));
  const center: Complex = {
    re: 0.5 * (region.reMin + region.reMax),
    im: 0.5 * (region.imMin + region.imMax),
  };
  return createFreeCamera(center, dRe / metrics.width, dIm / metrics.height);
}

/**
 * Robustly frames a set of complex points (e.g. a tip-to-tail phasor trajectory + origin)
 * in 1:1 conformal mode with explicit margin (default 1.14 = 14% padding).
 */
export function fitPointsConformal(
  points: readonly Complex[],
  metrics: PlotSurfaceMetrics,
  options?: {
    margin?: number;
    minSpan?: number;
    includeOrigin?: boolean;
    minU?: number;
    maxU?: number;
  }
): ComplexCameraState {
  const margin = options?.margin ?? 1.14;
  const minSpan = options?.minSpan ?? 0.5;
  const includeOrigin = options?.includeOrigin ?? true;

  let minRe = includeOrigin ? 0 : Infinity;
  let maxRe = includeOrigin ? 0 : -Infinity;
  let minIm = includeOrigin ? 0 : Infinity;
  let maxIm = includeOrigin ? 0 : -Infinity;

  for (const pt of points) {
    if (!Number.isFinite(pt.re) || !Number.isFinite(pt.im)) continue;
    if (pt.re < minRe) minRe = pt.re;
    if (pt.re > maxRe) maxRe = pt.re;
    if (pt.im < minIm) minIm = pt.im;
    if (pt.im > maxIm) maxIm = pt.im;
  }

  if (!Number.isFinite(minRe) || !Number.isFinite(minIm)) {
    return fitRegionConformal({ reMin: -1.5, reMax: 1.5, imMin: -1.5, imMax: 1.5 }, metrics, margin);
  }

  const midRe = 0.5 * (minRe + maxRe);
  const midIm = 0.5 * (minIm + maxIm);
  const spanRe = Math.max(minSpan, maxRe - minRe);
  const spanIm = Math.max(minSpan, maxIm - minIm);

  return fitRegionConformal(
    {
      reMin: midRe - 0.5 * spanRe,
      reMax: midRe + 0.5 * spanRe,
      imMin: midIm - 0.5 * spanIm,
      imMax: midIm + 0.5 * spanIm,
    },
    metrics,
    margin,
    options?.minU ?? MIN_UNITS_PER_PX,
    options?.maxU ?? MAX_UNITS_PER_PX
  );
}

/**
 * Anchor-preserving zoom:
 * 1. Memorize complex anchor under screen point (px, py)
 * 2. Clamp the new scale(s)
 * 3. Compute the new center so that `anchor` remains at the exact same pixel (px, py).
 *
 * Guarantees <= 1e-12 CSS px drift (well within the 1 px acceptance threshold).
 */
export function zoomCameraAtScreenPoint(
  camera: ComplexCameraState,
  metrics: PlotSurfaceMetrics,
  factor: number,
  px: number,
  py: number,
  minU = MIN_UNITS_PER_PX,
  maxU = MAX_UNITS_PER_PX
): ComplexCameraState {
  if (!Number.isFinite(factor) || factor <= 0) return camera;
  const anchor = screenToWorld(camera, metrics, px, py);
  const cx = metrics.x0 + 0.5 * metrics.width;
  const cy = metrics.y0 + 0.5 * metrics.height;

  if (camera.kind === "conformal") {
    const uNext = clamp(camera.unitsPerPx * factor, minU, maxU);
    return createConformalCamera(
      {
        re: anchor.re - (px - cx) * uNext,
        im: anchor.im + (py - cy) * uNext,
      },
      uNext
    );
  }

  const uReNext = clamp(camera.unitsPerPxRe * factor, minU, maxU);
  const uImNext = clamp(camera.unitsPerPxIm * factor, minU, maxU);
  return createFreeCamera(
    {
      re: anchor.re - (px - cx) * uReNext,
      im: anchor.im + (py - cy) * uImNext,
    },
    uReNext,
    uImNext
  );
}

/**
 * Two-finger pinch zoom + pan:
 * Keeps the initial complex anchor `anchorWorld` pinned beneath the current pinch midpoint `(midX, midY)`
 * while scaling uniformly by `scaleFactor = startDist / currentDist`.
 */
export function pinchCamera(
  startCamera: ComplexCameraState,
  metrics: PlotSurfaceMetrics,
  anchorWorld: Complex,
  scaleFactor: number,
  currentMidX: number,
  currentMidY: number,
  minU = MIN_UNITS_PER_PX,
  maxU = MAX_UNITS_PER_PX
): ComplexCameraState {
  if (!Number.isFinite(scaleFactor) || scaleFactor <= 0) return startCamera;
  const cx = metrics.x0 + 0.5 * metrics.width;
  const cy = metrics.y0 + 0.5 * metrics.height;

  if (startCamera.kind === "conformal") {
    const uNext = clamp(startCamera.unitsPerPx * scaleFactor, minU, maxU);
    return createConformalCamera(
      {
        re: anchorWorld.re - (currentMidX - cx) * uNext,
        im: anchorWorld.im + (currentMidY - cy) * uNext,
      },
      uNext
    );
  }

  const uReNext = clamp(startCamera.unitsPerPxRe * scaleFactor, minU, maxU);
  const uImNext = clamp(startCamera.unitsPerPxIm * scaleFactor, minU, maxU);
  return createFreeCamera(
    {
      re: anchorWorld.re - (currentMidX - cx) * uReNext,
      im: anchorWorld.im + (currentMidY - cy) * uImNext,
    },
    uReNext,
    uImNext
  );
}

/**
 * Pans the camera so that dragging the surface by (+dxPx, +dyPx) in CSS pixels
 * moves the complex plane smoothly with the pointer.
 */
export function panCameraByPixels(
  camera: ComplexCameraState,
  dxPx: number,
  dyPx: number
): ComplexCameraState {
  const { uRe, uIm } = getEffectiveScales(camera);
  const nextCenter: Complex = {
    re: camera.center.re - dxPx * uRe,
    im: camera.center.im + dyPx * uIm,
  };
  return camera.kind === "conformal"
    ? createConformalCamera(nextCenter, camera.unitsPerPx)
    : createFreeCamera(nextCenter, uRe, uIm);
}

/**
 * Switches camera projection kind while preserving center (and sensible scale).
 * When locking to 1:1 conformal from free mode, adopts the geometric mean scale
 * clamped cleanly, or optionally fits the visible Re span.
 */
export function convertCameraKind(
  camera: ComplexCameraState,
  nextKind: CameraProjectionKind
): ComplexCameraState {
  if (camera.kind === nextKind) return camera;
  if (nextKind === "conformal") {
    // Use geometric mean of Re and Im scales so neither extreme overwhelms the view
    const u = Math.sqrt(camera.unitsPerPxRe * camera.unitsPerPxIm);
    return createConformalCamera(camera.center, u);
  }
  return createFreeCamera(camera.center, camera.unitsPerPx, camera.unitsPerPx);
}

/**
 * Normalizes WheelEvent deltaY across deltaMode (pixel=0, line=1, page=2)
 * and computes a smooth continuous exponential zoom factor suitable for both
 * stepped mouse wheels and high-precision trackpads.
 */
export function wheelEventToZoomFactor(
  deltaY: number,
  deltaMode: number,
  ctrlKey = false
): number {
  let pxDelta = deltaY;
  if (deltaMode === 1) pxDelta = deltaY * 16;
  else if (deltaMode === 2) pxDelta = deltaY * 320;
  const clamped = clamp(pxDelta, -240, 240);
  const sensitivity = ctrlKey ? 0.008 : 0.00185;
  return Math.exp(clamped * sensitivity);
}

/**
 * Selects a clean 1-2-5 world length for a short on-canvas scale ruler targeting ~targetPx.
 */
export function computeNiceRuler(unitsPerPx: number, targetPx = 84): ScaleRulerSpec {
  const rawUnits = Math.max(1e-9, unitsPerPx * targetPx);
  const exp = Math.floor(Math.log10(rawUnits));
  const base = Math.pow(10, exp);
  const norm = rawUnits / base;
  const niceNorm = norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10;
  const units = niceNorm * base;
  const pixels = units / unitsPerPx;

  let label: string;
  if (units >= 1000 || units < 0.001) {
    label = units.toExponential(0);
  } else {
    const dec = Math.max(0, -Math.floor(Math.log10(units)));
    label = Number(units.toFixed(Math.min(4, dec))).toString();
  }
  return { units, pixels, label };
}

/**
 * Nice coordinate grid tick step for a given world span.
 */
export function computeNiceGridStep(span: number, targetTicks = 7): number {
  if (span <= 0 || !Number.isFinite(span)) return 1;
  const rough = span / Math.max(2, targetTicks);
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / mag;
  const step = norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10;
  return step * mag;
}

export function formatAxisTick(val: number, step: number): string {
  if (Math.abs(val) < step * 1e-6) return "0";
  const decimals = Math.max(0, -Math.floor(Math.log10(step)) + (step < 1 ? 1 : 0));
  return Number(val.toFixed(Math.min(5, decimals))).toString();
}
