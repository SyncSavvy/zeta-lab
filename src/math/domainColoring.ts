/**
 * Perceptual Domain Colouring Engine (migrated & modularized from older.html).
 *
 * Separates numerical complex-field evaluation from visual shading so changing
 * palettes, contours, phase rays, contrast, or relief lighting is instant (zero recompute).
 */

import type { ColorStyle } from "../types/math";

export interface ComplexFieldGrid {
  resX: number;
  resY: number;
  reMin: number;
  reMax: number;
  imMin: number;
  imMax: number;
  re: Float64Array;
  im: Float64Array;
}

export interface ShadingOptions {
  colorStyle: ColorStyle;
  modContours: boolean;
  phaseRays: boolean;
  reliefLighting: boolean;
  contrast: number;
}

const MAGMA_STOPS: [number, number, number][] = [
  [5, 4, 18],
  [36, 15, 76],
  [92, 22, 110],
  [154, 42, 99],
  [214, 74, 70],
  [248, 136, 58],
  [254, 202, 108],
  [252, 253, 191],
];

export function hsl2rgb(h: number, s: number, l: number): [number, number, number] {
  const hh = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hh < 60) {
    r = c;
    g = x;
  } else if (hh < 120) {
    r = x;
    g = c;
  } else if (hh < 180) {
    g = c;
    b = x;
  } else if (hh < 240) {
    g = x;
    b = c;
  } else if (hh < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

export function phaseColorRGB(
  theta: number,
  lightness: number,
  saturation: number
): [number, number, number] {
  const hue = ((theta * 180) / Math.PI + 360) % 360;
  const rad = (hue * Math.PI) / 180;
  const lumShift = -0.055 * Math.sin(rad - 0.5) + 0.045 * Math.cos(2 * rad);
  const lAdj = Math.max(
    0.02,
    Math.min(0.98, lightness + lumShift * (1 - Math.abs(2 * lightness - 1)))
  );
  return hsl2rgb(hue, saturation, lAdj);
}

export function magmaRGB(t: number): [number, number, number] {
  const u = Math.max(0, Math.min(1, t)) * (MAGMA_STOPS.length - 1);
  const idx = Math.min(MAGMA_STOPS.length - 2, Math.floor(u));
  const f = u - idx;
  const a = MAGMA_STOPS[idx];
  const b = MAGMA_STOPS[idx + 1];
  return [
    a[0] + (b[0] - a[0]) * f,
    a[1] + (b[1] - a[1]) * f,
    a[2] + (b[2] - a[2]) * f,
  ];
}

function wrapAngleDiff(a: number, b: number): number {
  let d = a - b;
  if (d > Math.PI) d -= 2 * Math.PI;
  else if (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function sampleFieldPixelRGB(
  field: ComplexFieldGrid,
  i: number,
  j: number,
  opts: ShadingOptions
): [number, number, number] {
  const { resX, resY, re, im } = field;
  const idx = j * resX + i;
  const zr = re[idx];
  const zi = im[idx];

  if (!Number.isFinite(zr) || !Number.isFinite(zi)) {
    return Number.isNaN(zr) && Number.isNaN(zi) ? [20, 22, 32] : [250, 250, 255];
  }

  const r = Math.hypot(zr, zi);
  const theta = Math.atan2(zi, zr);
  const log2r = Math.log2(r + 1e-16);

  const iR = Math.min(resX - 1, i + 1);
  const iL = Math.max(0, i - 1);
  const jD = Math.min(resY - 1, j + 1);
  const jU = Math.max(0, j - 1);

  const idxR = j * resX + iR;
  const idxL = j * resX + iL;
  const idxD = jD * resX + i;
  const idxU = jU * resX + i;

  const rR = Math.hypot(re[idxR], im[idxR]);
  const rL = Math.hypot(re[idxL], im[idxL]);
  const rD = Math.hypot(re[idxD], im[idxD]);
  const rU = Math.hypot(re[idxU], im[idxU]);

  const thR = Math.atan2(im[idxR], re[idxR]);
  const thD = Math.atan2(im[idxD], re[idxD]);

  const style = opts.colorStyle;
  const gain = opts.contrast;
  let rgb: [number, number, number];

  if (style === "magma") {
    const t = Math.max(0, Math.min(1, ((Math.log10(r + 1e-6) + 2.2) / 4.2) * gain));
    rgb = magmaRGB(t);
  } else if (style === "phase") {
    rgb = phaseColorRGB(theta, 0.5, 0.9);
  } else {
    const u = (2 / Math.PI) * Math.atan(0.62 * Math.pow(r, 0.42 * gain));
    let l = 0.06 + 0.88 * u;
    if (style === "wegert") {
      const frac = log2r - Math.floor(log2r);
      l *= 0.9 + 0.14 * frac;
    }
    const sat = r > 12 ? Math.max(0.25, 0.92 - 0.15 * Math.log10(r)) : 0.9;
    rgb = phaseColorRGB(theta, Math.min(0.97, l), sat);
  }

  // Anti-aliased modulus isolines (|f| = 2^k)
  if (opts.modContours && Number.isFinite(rR) && Number.isFinite(rD)) {
    const l2R = Math.log2(rR + 1e-16);
    const l2D = Math.log2(rD + 1e-16);
    const grad = Math.hypot(l2R - log2r, l2D - log2r);
    const frac = log2r - Math.floor(log2r);
    const distPx = Math.min(frac, 1 - frac) / (grad + 1e-5);
    const lineAlpha =
      (1 - smoothstep(0.35, 1.35, distPx)) * (style === "phase" ? 0.55 : 0.36);
    const target = style === "magma" ? 255 : 10;
    rgb[0] = rgb[0] * (1 - lineAlpha) + target * lineAlpha;
    rgb[1] = rgb[1] * (1 - lineAlpha) + target * lineAlpha;
    rgb[2] = rgb[2] * (1 - lineAlpha) + target * lineAlpha;
  }

  // Anti-aliased phase rays (arg(f) = k * pi / 6)
  if (opts.phaseRays && Number.isFinite(thR) && Number.isFinite(thD)) {
    const step = Math.PI / 6;
    const p = theta / step;
    const dpX = wrapAngleDiff(thR, theta) / step;
    const dpY = wrapAngleDiff(thD, theta) / step;
    const gradP = Math.hypot(dpX, dpY);
    const fracP = p - Math.floor(p);
    const distPx = Math.min(fracP, 1 - fracP) / (gradP + 1e-5);
    const rayAlpha =
      (1 - smoothstep(0.3, 1.25, distPx)) * (style === "magma" ? 0.22 : 0.24);
    rgb[0] = rgb[0] * (1 - rayAlpha) + 245 * rayAlpha;
    rgb[1] = rgb[1] * (1 - rayAlpha) + 248 * rayAlpha;
    rgb[2] = rgb[2] * (1 - rayAlpha) + 255 * rayAlpha;
  }

  // 3D Directional Relief Lighting
  if (
    (opts.reliefLighting || style === "relief") &&
    Number.isFinite(rR) &&
    Number.isFinite(rL) &&
    Number.isFinite(rD) &&
    Number.isFinite(rU)
  ) {
    const hR = Math.asinh(rR * 0.9);
    const hL = Math.asinh(rL * 0.9);
    const hD = Math.asinh(rD * 0.9);
    const hU = Math.asinh(rU * 0.9);
    const dhdx = (hR - hL) * 0.5 * 2.4 * gain;
    const dhdy = (hD - hU) * 0.5 * 2.4 * gain;
    const invLen = 1 / Math.sqrt(dhdx * dhdx + dhdy * dhdy + 1);
    const nx = -dhdx * invLen;
    const ny = dhdy * invLen;
    const nz = invLen;
    const lx = -0.52,
      ly = 0.6,
      lz = 0.608;
    const diff = Math.max(0, nx * lx + ny * ly + nz * lz);
    const hx = -0.295,
      hy = 0.34,
      hz = 0.893;
    const spec = Math.pow(Math.max(0, nx * hx + ny * hy + nz * hz), 24);
    const shade = 0.62 + 0.56 * diff;
    const specAdd = 48 * spec;
    rgb[0] = Math.min(255, rgb[0] * shade + specAdd);
    rgb[1] = Math.min(255, rgb[1] * shade + specAdd);
    rgb[2] = Math.min(255, rgb[2] * shade + specAdd);
  }

  return rgb;
}

/** Paint a ComplexFieldGrid into an RGBA Uint8ClampedArray buffer. */
export function paintFieldToImageData(
  field: ComplexFieldGrid,
  opts: ShadingOptions,
  target: Uint8ClampedArray
): void {
  const { resX, resY } = field;
  for (let j = 0; j < resY; j++) {
    for (let i = 0; i < resX; i++) {
      const rgb = sampleFieldPixelRGB(field, i, j, opts);
      const p = (j * resX + i) * 4;
      target[p] = rgb[0];
      target[p + 1] = rgb[1];
      target[p + 2] = rgb[2];
      target[p + 3] = 255;
    }
  }
}

/** Render the circular phase/modulus legend wheel onto a 2D canvas. */
export function drawPhaseLegendWheel(
  canvas: HTMLCanvasElement,
  colorStyle: ColorStyle,
  size = 128
): void {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.35;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > R) continue;
      const angle = Math.atan2(-dy, dx);
      const frac = dist / R;
      const rgb =
        colorStyle === "magma"
          ? magmaRGB(frac)
          : phaseColorRGB(
              angle,
              colorStyle === "phase" ? 0.5 : 0.08 + 0.82 * Math.pow(frac, 0.85),
              0.9
            );
      const edgeAlpha = dist > R - 1.2 ? Math.max(0, (R - dist) / 1.2) : 1;
      ctx.fillStyle = `rgba(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0},${edgeAlpha})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();

  ctx.font = "10px 'JetBrains Mono', monospace";
  ctx.fillStyle = "#cbd5e1";
  ctx.textAlign = "center";
  ctx.fillText("0", cx + R + 9, cy + 3);
  ctx.fillText("+π/2", cx, cy - R - 5);
  ctx.fillText("−π/2", cx, cy + R + 12);
  ctx.fillText("±π", cx - R - 11, cy + 3);
}
