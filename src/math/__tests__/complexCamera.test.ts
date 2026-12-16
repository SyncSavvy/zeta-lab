import { describe, expect, it } from "vitest";
import {
  DEFAULT_DOMAIN_INSETS,
  computeNiceRuler,
  createConformalCamera,
  createFreeCamera,
  createSurfaceMetrics,
  fitPointsConformal,
  fitRegionConformal,
  getCameraScaleInfo,
  getCameraViewport,
  panCameraByPixels,
  pinchCamera,
  screenToWorld,
  wheelEventToZoomFactor,
  worldToScreen,
  zoomCameraAtScreenPoint,
} from "../complexCamera";

describe("Unified Complex Camera & 1:1 Conformal Geometry Regressions", () => {
  const metrics1920 = createSurfaceMetrics(1195, 520, DEFAULT_DOMAIN_INSETS);
  const metricsMobile = createSurfaceMetrics(366, 340, DEFAULT_DOMAIN_INSETS);

  it("maintains exact 1:1 conformal circle roundness (< 1% axis distortion; actually 0%)", () => {
    const cam = fitRegionConformal(
      { reMin: -1.1, reMax: 2.1, imMin: 11.7, imMax: 16.6 },
      metrics1920,
      1.06
    );
    const info = getCameraScaleInfo(cam);
    expect(info.isConformal).toBe(true);
    expect(info.relativeScaleDiff).toBeLessThan(1e-12);
    expect(info.distortionRatio).toBeCloseTo(1.0, 12);

    // Verify a world circle of radius 1 maps to equal CSS pixel radius along Re and Im
    const c0 = worldToScreen(cam, metrics1920, { re: 0.5, im: 14.134725 });
    const cRe = worldToScreen(cam, metrics1920, { re: 1.5, im: 14.134725 });
    const cIm = worldToScreen(cam, metrics1920, { re: 0.5, im: 15.134725 });
    const rxPx = Math.abs(cRe.x - c0.x);
    const ryPx = Math.abs(cIm.y - c0.y);
    expect(Math.abs(rxPx - ryPx) / rxPx).toBeLessThan(1e-12);
    // Imaginary axis inverted on screen (+Im -> smaller y)
    expect(cIm.y).toBeLessThan(c0.y);

    // Verify ΔRe = W * u and ΔIm = H * u
    const vp = getCameraViewport(cam, metrics1920);
    expect(vp.reMax - vp.reMin).toBeCloseTo(metrics1920.width * cam.unitsPerPx, 10);
    expect(vp.imMax - vp.imMin).toBeCloseTo(metrics1920.height * cam.unitsPerPx, 10);
  });

  it("inverts worldToScreen <-> screenToWorld exactly across conformal & free cameras", () => {
    const cams = [
      createConformalCamera({ re: 0.5, im: 14.13472514 }, 0.0092),
      createFreeCamera({ re: 0.5, im: 2.0 }, 0.0087, 0.148),
    ];
    const pts = [
      { re: 0.5, im: 14.13472514 },
      { re: 1, im: 0 },
      { re: -2.75, im: 21.0220396 },
      { re: 0, im: 0 },
    ];
    for (const cam of cams) {
      for (const s of pts) {
        const px = worldToScreen(cam, metrics1920, s);
        const back = screenToWorld(cam, metrics1920, px.x, px.y);
        expect(back.re).toBeCloseTo(s.re, 11);
        expect(back.im).toBeCloseTo(s.im, 11);
      }
    }
  });

  it("keeps cursor complex anchor within <= 1 CSS pixel during wheel zoom and pinch", () => {
    let cam = createConformalCamera({ re: 0.5, im: 14.134725 }, 0.011);
    const cursorX = metrics1920.x0 + metrics1920.width * 0.72;
    const cursorY = metrics1920.y0 + metrics1920.height * 0.28;
    const anchorBefore = screenToWorld(cam, metrics1920, cursorX, cursorY);

    // Repeated zoom-in and zoom-out steps away from scale clamps
    for (const factor of [0.82, 0.76, 0.91, 1.18, 1.27, 0.85]) {
      cam = zoomCameraAtScreenPoint(cam, metrics1920, factor, cursorX, cursorY);
      const pxAfter = worldToScreen(cam, metrics1920, anchorBefore);
      const driftPx = Math.hypot(pxAfter.x - cursorX, pxAfter.y - cursorY);
      expect(driftPx).toBeLessThan(1e-9);
      // Scale remains strictly 1:1 conformal
      expect(getCameraScaleInfo(cam).relativeScaleDiff).toBeLessThan(1e-12);
    }

    // Two-finger pinch keeping anchor under moving midpoint
    const midStart = { x: metricsMobile.x0 + 120, y: metricsMobile.y0 + 110 };
    const midEnd = { x: metricsMobile.x0 + 152, y: metricsMobile.y0 + 88 };
    const pinchAnchor = screenToWorld(cam, metricsMobile, midStart.x, midStart.y);
    const pinched = pinchCamera(cam, metricsMobile, pinchAnchor, 0.65, midEnd.x, midEnd.y);
    const pxPinched = worldToScreen(pinched, metricsMobile, pinchAnchor);
    expect(Math.hypot(pxPinched.x - midEnd.x, pxPinched.y - midEnd.y)).toBeLessThan(1e-9);
    expect(getCameraScaleInfo(pinched).relativeScaleDiff).toBeLessThan(1e-12);
  });

  it("reflows immediately without distortion when surface resizes (inspector toggle / fullscreen)", () => {
    const cam = createConformalCamera({ re: 0.5, im: 14.134725 }, 0.01);
    const mWide = createSurfaceMetrics(1480, 760, DEFAULT_DOMAIN_INSETS);
    const mNarrow = createSurfaceMetrics(740, 480, DEFAULT_DOMAIN_INSETS);

    const vpWide = getCameraViewport(cam, mWide);
    const vpNarrow = getCameraViewport(cam, mNarrow);

    // Both preserve center and 1:1 scale ratio exactly
    expect(0.5 * (vpWide.reMin + vpWide.reMax)).toBeCloseTo(0.5, 12);
    expect(0.5 * (vpNarrow.reMin + vpNarrow.reMax)).toBeCloseTo(0.5, 12);
    expect((vpWide.reMax - vpWide.reMin) / mWide.width).toBeCloseTo(
      (vpWide.imMax - vpWide.imMin) / mWide.height,
      12
    );
    expect((vpNarrow.reMax - vpNarrow.reMin) / mNarrow.width).toBeCloseTo(
      (vpNarrow.imMax - vpNarrow.imMin) / mNarrow.height,
      12
    );
  });

  it("normalizes wheel deltaMode, pans accurately, and auto-fits trajectories with margin", () => {
    // deltaMode 0 (pixel), 1 (line), 2 (page)
    expect(wheelEventToZoomFactor(-100, 0)).toBeLessThan(1);
    expect(wheelEventToZoomFactor(100, 0)).toBeGreaterThan(1);
    expect(wheelEventToZoomFactor(-3, 1)).toBeLessThan(1);
    expect(wheelEventToZoomFactor(1, 2)).toBeGreaterThan(1);
    // Small trackpad delta gives gentle continuous zoom
    const gentle = wheelEventToZoomFactor(-6, 0);
    expect(gentle).toBeGreaterThan(0.95);
    expect(gentle).toBeLessThan(1.0);

    // Pan by +dx, +dy moves previous world point by exactly (+dx, +dy) on screen
    const cam0 = createConformalCamera({ re: 0.5, im: 14.135 }, 0.01);
    const refWorld = { re: 0.5, im: 14.135 };
    const before = worldToScreen(cam0, metrics1920, refWorld);
    const cam1 = panCameraByPixels(cam0, 80, -45);
    const after = worldToScreen(cam1, metrics1920, refWorld);
    expect(after.x - before.x).toBeCloseTo(80, 10);
    expect(after.y - before.y).toBeCloseTo(-45, 10);

    // Fit points conformal (output trajectory near zero ζ(ρ₁) = 0)
    const walkPts = [
      { re: 0, im: 0 },
      { re: 1, im: 0 },
      { re: 1.2, im: -0.6 },
      { re: 0.4, im: 0.9 },
    ];
    const walkCam = fitPointsConformal(walkPts, metricsMobile, { margin: 1.14, includeOrigin: true });
    const walkVp = getCameraViewport(walkCam, metricsMobile);
    expect(walkVp.reMin).toBeLessThan(0);
    expect(walkVp.reMax).toBeGreaterThan(1.2);
    expect(walkVp.imMin).toBeLessThan(-0.6);
    expect(walkVp.imMax).toBeGreaterThan(0.9);

    // Nice scale ruler stays within sensible pixel bounds
    const ruler = computeNiceRuler(0.01, 84);
    expect(ruler.units).toBe(1);
    expect(ruler.pixels).toBeCloseTo(100, 6);
  });
});
