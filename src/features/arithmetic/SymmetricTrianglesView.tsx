import React, { useEffect, useMemo, useState } from "react";
import {
  analyzeSymmetricTriangles,
  compareSymmetricTriangles,
  type SymmetricTriangle,
} from "../../math/symmetricTriangles";
import { SvgZoomToolbar, useSvgCamera } from "./useSvgCamera";
import { SymmetricTrianglesInspector } from "./SymmetricTrianglesInspector";
import type { ContinuousLengthMode } from "../../state/ObservatoryContext";

interface SymmetricTrianglesViewProps {
  n: number;
  selectedPairIndex: number;
  onSelectNatural: (n: number) => void;
  onSelectPairIndex: (idx: number) => void;
  onOpenInPendulums: (lengthMode: ContinuousLengthMode, layerA: number) => void;
  onOpenInLayers: (displayMode: string, layerA: number) => void;
  onOpenInRadii: () => void;
  en: boolean;
}

interface LayerFlags {
  fill: boolean;
  outlines: boolean;
  hyperbola: boolean;
  diagonal: boolean;
  bases: boolean;
  semibases: boolean;
  altitudes: boolean;
  midpoints: boolean;
  radii: boolean;
  originCircles: boolean;
  diagonalCircles: boolean;
  apexAngles: boolean;
  vertexCoords: boolean;
  segmentValues: boolean;
  individualAreas: boolean;
  regions: boolean;
  gridAxes: boolean;
}

type ChartMetric = "area" | "deltaArea" | "radius" | "height" | "angle";

const NOTABLE_PRESETS = [7, 12, 16, 41, 48, 60, 120, 239, 360] as const;

const fmt = (v: number, en: boolean, digits = 3) => {
  if (!Number.isFinite(v)) return "—";
  const clean = Math.abs(v) < 1e-10 ? 0 : v;
  const s = String(+clean.toFixed(digits));
  return en ? s : s.replace(".", ",");
};

export const SymmetricTrianglesView: React.FC<SymmetricTrianglesViewProps> = ({
  n,
  selectedPairIndex,
  onSelectNatural,
  onSelectPairIndex,
  onOpenInPendulums,
  onOpenInLayers,
  onOpenInRadii,
  en,
}) => {
  const t = (pt: string, eng: string) => (en ? eng : pt);

  const [nDraft, setNDraft] = useState<string | null>(null);
  const [animating, setAnimating] = useState(false);
  const [fillOpacity, setFillOpacity] = useState(0.24);
  const [isolationMode, setIsolationMode] = useState<"all" | "single" | "pair">("all");
  const [compareSecondIndex, setCompareSecondIndex] = useState<number | null>(null);
  const [chartMetric, setChartMetric] = useState<ChartMetric>("area");

  // Comparative Mode (two natural numbers n1 vs n2)
  const [compareActive, setCompareActive] = useState(false);
  const [compareN2, setCompareN2] = useState(120);
  const [normalizeBySqrtN, setNormalizeBySqrtN] = useState(false);

  // All 17 independent layer visibility flags (Section 2)
  const [layers, setLayers] = useState<LayerFlags>({
    fill: true,
    outlines: true,
    hyperbola: true,
    diagonal: true,
    bases: true,
    semibases: false,
    altitudes: true,
    midpoints: true,
    radii: true,
    originCircles: false,
    diagonalCircles: false,
    apexAngles: true,
    vertexCoords: true,
    segmentValues: false,
    individualAreas: false,
    regions: false,
    gridAxes: true,
  });

  const toggleLayer = (key: keyof LayerFlags) =>
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));

  // Core analysis
  const analysis = useMemo(() => analyzeSymmetricTriangles(n), [n]);
  const comparison = useMemo(
    () => (compareActive ? compareSymmetricTriangles(n, compareN2) : null),
    [compareActive, n, compareN2]
  );

  // Preserve layer index safely when n changes
  const safeSelectedIndex = Math.min(
    Math.max(0, selectedPairIndex),
    Math.max(0, analysis.triangles.length - 1)
  );
  const selectedTri = analysis.triangles[safeSelectedIndex] ?? analysis.triangles[0];

  // Animation stepping through consecutive natural numbers
  useEffect(() => {
    if (!animating) return;
    const timer = window.setInterval(() => {
      onSelectNatural(n >= 500 ? 1 : n + 1);
    }, 850);
    return () => window.clearInterval(timer);
  }, [animating, n, onSelectNatural]);

  // 1:1 SVG Camera (reusing useSvgCamera — preserves zoom during n changes!)
  const camera = useSvgCamera(165);
  const [lockedWorldMax, setLockedWorldMax] = useState<number | null>(null);

  const norm1 = normalizeBySqrtN && compareActive ? 1 / Math.sqrt(n) : 1;
  const norm2 = normalizeBySqrtN && compareActive ? 1 / Math.sqrt(Math.max(1, compareN2)) : 1;

  const autoWorldMax = useMemo(() => {
    let mx = Math.max(2, n * norm1);
    if (comparison) {
      mx = Math.max(mx, comparison.a2.n * norm2);
    }
    return mx;
  }, [n, norm1, comparison, norm2]);

  useEffect(() => {
    if (camera.hasInteracted && lockedWorldMax === null) {
      setLockedWorldMax(autoWorldMax);
    }
  }, [camera.hasInteracted, lockedWorldMax, autoWorldMax]);

  const worldMax = lockedWorldMax ?? autoWorldMax;
  // Map mathematical first-quadrant [0, worldMax] into SVG [-140, 140] with strict 1:1 scale
  const scale = 250 / Math.max(1.5, worldMax * 1.12);
  const originX = -125;
  const originY = 125;
  const toSvg = (wx: number, wy: number) => ({
    x: originX + wx * scale,
    y: originY - wy * scale,
  });

  // Visible triangles based on isolation mode
  const visibleTriangles = useMemo(() => {
    if (isolationMode === "single" && selectedTri) return [selectedTri];
    if (isolationMode === "pair") {
      const list: SymmetricTriangle[] = [];
      if (selectedTri) list.push(selectedTri);
      if (
        compareSecondIndex !== null &&
        compareSecondIndex !== safeSelectedIndex &&
        analysis.triangles[compareSecondIndex]
      ) {
        list.push(analysis.triangles[compareSecondIndex]);
      }
      return list;
    }
    return analysis.triangles;
  }, [isolationMode, selectedTri, compareSecondIndex, safeSelectedIndex, analysis.triangles]);

  // Hyperbola xy = n polyline in first quadrant
  const hyperbolaPoints = useMemo(() => {
    const pts: string[] = [];
    const maxCoord = worldMax * 1.18;
    const minCoord = Math.max(0.2, (n * norm1 * norm1) / maxCoord);
    const steps = 90;
    for (let i = 0; i <= steps; i++) {
      const u = minCoord * Math.pow(maxCoord / minCoord, i / steps);
      const wx = u;
      const wy = (n * norm1 * norm1) / u;
      if (wy <= maxCoord * 1.05 && wx <= maxCoord * 1.05) {
        const p = toSvg(wx, wy);
        pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
      }
    }
    return pts.join(" ");
  }, [n, norm1, worldMax, scale]);

  // Dynamic nice Cartesian grid step covering the visible 1:1 viewBox
  const gridTicks = useMemo(() => {
    const rough = worldMax / 6;
    const pow10 = Math.pow(10, Math.floor(Math.log10(Math.max(1e-6, rough))));
    const norm = rough / pow10;
    const step = (norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10) * pow10;
    const minWx = Math.floor((camera.cam.cx - camera.half - originX) / scale / step) - 1;
    const maxWx = Math.ceil((camera.cam.cx + camera.half - originX) / scale / step) + 1;
    const minWy = Math.floor((originY - (camera.cam.cy + camera.half)) / scale / step) - 1;
    const maxWy = Math.ceil((originY - (camera.cam.cy - camera.half)) / scale / step) + 1;
    const xs: number[] = [];
    const ys: number[] = [];
    if (maxWx - minWx <= 45) {
      for (let i = minWx; i <= maxWx; i++) xs.push(i * step);
    }
    if (maxWy - minWy <= 45) {
      for (let i = minWy; i <= maxWy; i++) ys.push(i * step);
    }
    return { xs, ys, step };
  }, [worldMax, camera.cam.cx, camera.cam.cy, camera.half, scale]);

  const handleFitContent = () => {
    setLockedWorldMax(autoWorldMax);
    const pts = [{ x: originX, y: originY }];
    for (const tri of visibleTriangles) {
      pts.push(
        toSvg(tri.a * norm1, tri.b * norm1),
        toSvg(tri.b * norm1, tri.a * norm1)
      );
    }
    camera.fitBounds(pts, 1.18);
  };

  const handleResetCamera = () => {
    setLockedWorldMax(null);
    camera.reset();
  };

  // Export SVG & PNG cleanly
  const exportSvg = () => {
    const svg = camera.svgRef.current;
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const blob = new Blob([new XMLSerializer().serializeToString(clone)], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `symmetric-triangles-n${n}.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportPng = () => {
    const svg = camera.svgRef.current;
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", "1200");
    clone.setAttribute("height", "1200");
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(clone)], {
        type: "image/svg+xml;charset=utf-8",
      })
    );
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 1200;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#070b13";
        ctx.fillRect(0, 0, 1200, 1200);
        ctx.drawImage(img, 0, 0, 1200, 1200);
        const link = document.createElement("a");
        link.href = canvas.toDataURL("image/png");
        link.download = `symmetric-triangles-n${n}.png`;
        link.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const commitN = (raw: string) => {
    const parsed = parseInt(raw.trim(), 10);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 1_000_000) {
      setAnimating(false);
      onSelectNatural(parsed);
    }
    setNDraft(null);
  };

  // Helper to build apex opening-angle arc at O(0,0) between ray OA and ray OB
  const makeApexArc = (tri: SymmetricTriangle, rPx: number) => {
    if (tri.isDegenerate) return "";
    const angB = Math.atan2(tri.a, tri.b); // lower angle
    const angA = Math.atan2(tri.b, tri.a); // upper angle
    const sx = originX + rPx * Math.cos(angB);
    const sy = originY - rPx * Math.sin(angB);
    const ex = originX + rPx * Math.cos(angA);
    const ey = originY - rPx * Math.sin(angA);
    return `M ${sx.toFixed(1)} ${sy.toFixed(1)} A ${rPx.toFixed(1)} ${rPx.toFixed(1)} 0 0 0 ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  };

  // Bottom chart values for active metric
  const chartBars = useMemo(() => {
    return analysis.triangles.map((tri, idx) => {
      const row = analysis.areaRows[idx];
      const val =
        chartMetric === "area"
          ? tri.area
          : chartMetric === "deltaArea"
          ? row.deltaNextArea
          : chartMetric === "radius"
          ? tri.sideR
          : chartMetric === "height"
          ? tri.heightH
          : tri.openingAngleDeg;
      return { tri, val };
    });
  }, [analysis, chartMetric]);

  const maxBarVal = Math.max(1e-6, ...chartBars.map((b) => b.val));

  return (
    <section
      data-testid="symmetric-triangles-view"
      className="space-y-4 text-xs text-slate-200"
    >
      {/* Top Header & Navigation Controls */}
      <div className="rounded-xl border border-slate-800/90 bg-[#0b101b] p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-white">
              {t("Triângulos simétricos", "Symmetric Triangles")}
            </h3>
            <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700/80 font-mono text-[10.5px] text-cyan-300">
              O=(0,0) · A=(a,b) · B=(b,a) · ab = {n}
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              {analysis.nonDegenerateCount}{" "}
              {t(
                analysis.nonDegenerateCount === 1 ? "triângulo" : "triângulos",
                analysis.nonDegenerateCount === 1 ? "triangle" : "triangles"
              )}
              {analysis.hasDegenerate ? ` + 1 ${t("degenerado", "degenerate")}` : ""} · τ({n}) ={" "}
              {analysis.tau}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => {
                setAnimating(false);
                onSelectNatural(Math.max(1, n - 1));
              }}
              className="px-2 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
              aria-label={t("Número anterior", "Previous number")}
            >
              ◀
            </button>
            <form
              className="inline-flex items-center gap-1"
              onSubmit={(e) => {
                e.preventDefault();
                commitN(nDraft ?? String(n));
              }}
            >
              <label className="inline-flex items-center gap-1">
                <span>n =</span>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label={t("Número natural n", "Natural number n")}
                  value={nDraft ?? String(n)}
                  onChange={(e) => setNDraft(e.target.value)}
                  onBlur={() => {
                    if (nDraft !== null) commitN(nDraft);
                  }}
                  className="w-16 rounded border border-slate-600 bg-slate-950 px-1.5 py-0.5 text-center text-white focus:border-cyan-400 focus:outline-none"
                />
              </label>
            </form>
            <button
              type="button"
              onClick={() => {
                setAnimating(false);
                onSelectNatural(n + 1);
              }}
              className="px-2 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
              aria-label={t("Próximo número", "Next number")}
            >
              ▶
            </button>
            <button
              type="button"
              onClick={() => setAnimating((v) => !v)}
              aria-pressed={animating}
              className={`px-2.5 py-1 rounded border cursor-pointer transition ${
                animating
                  ? "bg-amber-500/20 border-amber-400 text-amber-200 font-semibold"
                  : "bg-cyan-500/15 border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/25"
              }`}
            >
              {animating ? t("Pausar", "Pause") : t("Animar", "Animate")}
            </button>
            <button
              type="button"
              onClick={exportSvg}
              className="px-2 py-1 rounded border border-slate-700 bg-slate-900 hover:border-cyan-400 text-slate-300 cursor-pointer"
            >
              SVG
            </button>
            <button
              type="button"
              onClick={exportPng}
              className="px-2 py-1 rounded border border-slate-700 bg-slate-900 hover:border-cyan-400 text-slate-300 cursor-pointer"
            >
              PNG
            </button>
          </div>
        </div>

        {/* Notable presets + Comparative Mode Controls (Section 8) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-[11px]">
          <div className="flex flex-wrap items-center gap-1 font-mono">
            <span className="text-slate-400 mr-1">{t("Exemplos:", "Examples:")}</span>
            {NOTABLE_PRESETS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setAnimating(false);
                  onSelectNatural(k);
                }}
                className={`px-1.5 py-0.5 rounded border cursor-pointer transition ${
                  n === k
                    ? "bg-cyan-500/25 border-cyan-400 text-cyan-100 font-semibold"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-100"
                }`}
              >
                {k}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono">
            <label className="inline-flex items-center gap-1.5 text-amber-200 cursor-pointer font-sans">
              <input
                type="checkbox"
                className="accent-amber-400"
                checked={compareActive}
                onChange={(e) => setCompareActive(e.target.checked)}
              />
              <span>{t("Modo comparativo (n₁ vs n₂)", "Comparative mode (n₁ vs n₂)")}</span>
            </label>

            {compareActive && (
              <>
                <label className="inline-flex items-center gap-1 text-slate-300">
                  <span>n₂ =</span>
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    aria-label={t("Segundo número n2", "Second number n2")}
                    value={compareN2}
                    onChange={(e) => setCompareN2(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-16 rounded border border-amber-500/50 bg-slate-950 px-1.5 py-0.5 text-center text-amber-200"
                  />
                </label>
                {(
                  [
                    [7, 41],
                    [12, 48],
                    [60, 120],
                    [Math.max(1, n - 1), n],
                  ] as [number, number][]
                ).map(([p1, p2], idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      onSelectNatural(p1);
                      setCompareN2(p2);
                    }}
                    className="px-1.5 py-0.5 rounded border border-slate-700 bg-slate-950 hover:border-amber-400 text-slate-300 hover:text-amber-200 cursor-pointer text-[10px]"
                  >
                    {idx === 3 ? "n−1 vs n" : `${p1} vs ${p2}`}
                  </button>
                ))}
                <label className="inline-flex items-center gap-1 text-slate-300 cursor-pointer font-sans text-[11px]">
                  <input
                    type="checkbox"
                    className="accent-teal-400"
                    checked={normalizeBySqrtN}
                    onChange={(e) => setNormalizeBySqrtN(e.target.checked)}
                  />
                  <span>÷ √n</span>
                </label>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main 2-Column Stage: Left 1:1 Interactive Canvas + Controls | Right Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.42fr)_minmax(310px,0.88fr)] gap-4 items-start">
        <div className="space-y-3 min-w-0">
          {/* Canvas Card */}
          <div className="rounded-xl border border-slate-800/90 bg-[#0b101b] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SvgZoomToolbar
                zoom={camera.cam.zoom}
                onZoomIn={camera.zoomIn}
                onZoomOut={camera.zoomOut}
                onFit={handleFitContent}
                onReset={handleResetCamera}
                en={en}
              />

              <label className="inline-flex items-center gap-2 font-mono text-[10.5px] text-slate-400">
                <span>{t("Opacidade", "Opacity")}</span>
                <input
                  type="range"
                  min={0.05}
                  max={0.75}
                  step={0.02}
                  value={fillOpacity}
                  onChange={(e) => setFillOpacity(parseFloat(e.target.value))}
                  className="w-20 accent-cyan-400"
                />
                <span className="tabular-nums text-slate-300">{Math.round(fillOpacity * 100)}%</span>
              </label>
            </div>

            {/* 1:1 Interactive SVG Plane */}
            <svg
              ref={camera.svgRef}
              viewBox={camera.viewBox}
              preserveAspectRatio="xMidYMid meet"
              data-testid="symmetric-triangles-svg"
              data-zoom={camera.cam.zoom.toFixed(3)}
              className="w-full h-[clamp(340px,54vh,520px)] block rounded-lg bg-[#070b13] border border-slate-800/80 touch-none select-none cursor-grab active:cursor-grabbing"
              role="img"
              aria-label={t(
                `Triângulos simétricos para n = ${n}`,
                `Symmetric triangles for n = ${n}`
              )}
              {...camera.svgEventHandlers}
            >
              {/* Cartesian Grid & Axes */}
              {layers.gridAxes && (
                <g pointerEvents="none">
                  {gridTicks.xs.map((wx) => {
                    const sx = originX + wx * scale;
                    const isAxis = Math.abs(wx) < 1e-9;
                    return (
                      <g key={`gx-${wx}`}>
                        <line
                          x1={sx}
                          y1={camera.cam.cy - camera.half - 40}
                          x2={sx}
                          y2={camera.cam.cy + camera.half + 40}
                          stroke={isAxis ? "#475569" : "#162033"}
                          strokeWidth={(isAxis ? 1.1 : 0.65) / Math.max(1, camera.cam.zoom * 0.55)}
                        />
                        {!isAxis && wx > 0 && (
                          <text
                            x={sx}
                            y={originY + 11 / Math.max(1, camera.cam.zoom * 0.5)}
                            textAnchor="middle"
                            fontSize={7.5 / Math.max(1, camera.cam.zoom * 0.5)}
                            fontFamily="monospace"
                            fill="#64748b"
                          >
                            {fmt(wx, en, 1)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                  {gridTicks.ys.map((wy) => {
                    const sy = originY - wy * scale;
                    const isAxis = Math.abs(wy) < 1e-9;
                    return (
                      <g key={`gy-${wy}`}>
                        <line
                          x1={camera.cam.cx - camera.half - 40}
                          y1={sy}
                          x2={camera.cam.cx + camera.half + 40}
                          y2={sy}
                          stroke={isAxis ? "#475569" : "#162033"}
                          strokeWidth={(isAxis ? 1.1 : 0.65) / Math.max(1, camera.cam.zoom * 0.55)}
                        />
                        {!isAxis && wy > 0 && (
                          <text
                            x={originX - 5 / Math.max(1, camera.cam.zoom * 0.5)}
                            y={sy + 2.5 / Math.max(1, camera.cam.zoom * 0.5)}
                            textAnchor="end"
                            fontSize={7.5 / Math.max(1, camera.cam.zoom * 0.5)}
                            fontFamily="monospace"
                            fill="#64748b"
                          >
                            {fmt(wy, en, 1)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Diagonal y = x */}
              {layers.diagonal && (
                <line
                  x1={originX}
                  y1={originY}
                  x2={originX + worldMax * 1.25 * scale}
                  y2={originY - worldMax * 1.25 * scale}
                  stroke="#64748b"
                  strokeWidth={0.9 / Math.max(1, camera.cam.zoom * 0.5)}
                  strokeDasharray="4 4"
                  opacity={0.7}
                  pointerEvents="none"
                />
              )}

              {/* Hyperbola xy = n */}
              {layers.hyperbola && hyperbolaPoints && (
                <polyline
                  points={hyperbolaPoints}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth={1.25 / Math.max(1, camera.cam.zoom * 0.5)}
                  opacity={0.55}
                  pointerEvents="none"
                />
              )}

              {/* Origin-Centered Circles x² + y² = R² */}
              {layers.originCircles &&
                visibleTriangles.map((tri) => (
                  <circle
                    key={`oc-${tri.a}`}
                    cx={originX}
                    cy={originY}
                    r={tri.sideR * norm1 * scale}
                    fill="none"
                    stroke={tri.color}
                    strokeWidth={0.8 / Math.max(1, camera.cam.zoom * 0.5)}
                    strokeDasharray="3 4"
                    opacity={tri.index === safeSelectedIndex ? 0.65 : 0.25}
                    pointerEvents="none"
                  />
                ))}

              {/* Diagonal Circles reused from Raios tab */}
              {layers.diagonalCircles &&
                analysis.diagonalCircles.map((dc, idx) => {
                  const c = toSvg(dc.h * norm1, dc.h * norm1);
                  return (
                    <circle
                      key={`dc-${idx}`}
                      cx={c.x}
                      cy={c.y}
                      r={dc.r * norm1 * scale}
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth={0.85 / Math.max(1, camera.cam.zoom * 0.5)}
                      strokeDasharray="5 3"
                      opacity={0.42}
                      pointerEvents="none"
                    />
                  );
                })}

              {/* Comparative Overlay for n₂ (dashed amber triangles) */}
              {comparison &&
                comparison.a2.triangles.map((t2) => {
                  if (t2.isDegenerate) return null;
                  const pO = toSvg(0, 0);
                  const pA = toSvg(t2.a * norm2, t2.b * norm2);
                  const pB = toSvg(t2.b * norm2, t2.a * norm2);
                  return (
                    <polygon
                      key={`cmp-${t2.a}`}
                      points={`${pO.x},${pO.y} ${pA.x},${pA.y} ${pB.x},${pB.y}`}
                      fill="#fbbf24"
                      fillOpacity={fillOpacity * 0.45}
                      stroke="#fbbf24"
                      strokeWidth={1.1 / Math.max(1, camera.cam.zoom * 0.55)}
                      strokeDasharray="4 3"
                      opacity={0.78}
                      pointerEvents="none"
                    />
                  );
                })}

              {/* Mode: Disjoint Regions Between Consecutive Triangles (T_i \ T_{i+1}) via evenodd */}
              {layers.regions &&
                analysis.triangles.map((tri, i) => {
                  if (tri.isDegenerate) return null;
                  const pO = toSvg(0, 0);
                  const pA = toSvg(tri.a * norm1, tri.b * norm1);
                  const pB = toSvg(tri.b * norm1, tri.a * norm1);
                  const next = analysis.triangles[i + 1];
                  let d = `M ${pO.x} ${pO.y} L ${pA.x} ${pA.y} L ${pB.x} ${pB.y} Z`;
                  if (next && !next.isDegenerate) {
                    const nA = toSvg(next.a * norm1, next.b * norm1);
                    const nB = toSvg(next.b * norm1, next.a * norm1);
                    d += ` M ${pO.x} ${pO.y} L ${nA.x} ${nA.y} L ${nB.x} ${nB.y} Z`;
                  }
                  return (
                    <path
                      key={`reg-${tri.a}`}
                      d={d}
                      fill={tri.color}
                      fillRule="evenodd"
                      fillOpacity={Math.min(0.65, fillOpacity + 0.14)}
                      stroke="none"
                      onClick={() => onSelectPairIndex(tri.index)}
                      style={{ cursor: "pointer" }}
                    >
                      <title>
                        {t(
                          `Região ${i + 1} (${tri.a},${tri.b}): ΔA = ${fmt(analysis.areaRows[i].deltaNextArea, en, 2)}`,
                          `Region ${i + 1} (${tri.a},${tri.b}): ΔA = ${fmt(analysis.areaRows[i].deltaNextArea, en, 2)}`
                        )}
                      </title>
                    </path>
                  );
                })}

              {/* Nested Symmetric Triangles (drawn outermost first -> innermost on top for clean clicking) */}
              {visibleTriangles.map((tri) => {
                const isSel = tri.index === safeSelectedIndex;
                const pO = toSvg(0, 0);
                const pA = toSvg(tri.a * norm1, tri.b * norm1);
                const pB = toSvg(tri.b * norm1, tri.a * norm1);
                const pM = toSvg(tri.midpointC * norm1, tri.midpointC * norm1);
                const sw = (isSel ? 2.1 : 1.15) / Math.max(1, camera.cam.zoom * 0.55);

                if (tri.isDegenerate) {
                  return (
                    <g
                      key={`tri-${tri.a}`}
                      onClick={() => onSelectPairIndex(tri.index)}
                      style={{ cursor: "pointer" }}
                    >
                      <title>{`(${tri.a}, ${tri.b}) · ${t("Degenerado · D=0 · A=0", "Degenerate · D=0 · A=0")}`}</title>
                      <line
                        x1={pO.x}
                        y1={pO.y}
                        x2={pA.x}
                        y2={pA.y}
                        stroke="#fbbf24"
                        strokeWidth={sw * 1.1}
                        strokeDasharray="3 2"
                      />
                      <circle
                        cx={pA.x}
                        cy={pA.y}
                        r={(isSel ? 5 : 3.6) / Math.max(1, camera.cam.zoom * 0.5)}
                        fill="#fbbf24"
                        stroke="#ffffff"
                        strokeWidth={0.9 / Math.max(1, camera.cam.zoom * 0.5)}
                      />
                    </g>
                  );
                }

                return (
                  <g
                    key={`tri-${tri.a}`}
                    onClick={() => onSelectPairIndex(tri.index)}
                    style={{ cursor: "pointer" }}
                  >
                    <title>
                      {`(${tri.a}, ${tri.b}) · R=${tri.sideRExact.text} · D=${tri.baseExact.text} · A=${fmt(tri.area, en, 2)}`}
                    </title>

                    {/* Triangle Fill & Outline */}
                    {(layers.fill || layers.outlines) && (
                      <polygon
                        points={`${pO.x},${pO.y} ${pA.x},${pA.y} ${pB.x},${pB.y}`}
                        fill={layers.fill && !layers.regions ? tri.color : "transparent"}
                        fillOpacity={isSel ? Math.min(0.7, fillOpacity + 0.14) : fillOpacity}
                        stroke={layers.outlines ? (isSel ? "#ffffff" : tri.color) : "none"}
                        strokeWidth={sw}
                        strokeOpacity={isSel ? 0.95 : 0.72}
                      />
                    )}

                    {/* Equal Euclidean Radii OA & OB */}
                    {layers.radii && (
                      <g stroke={tri.color} strokeWidth={sw} opacity={isSel ? 1 : 0.6}>
                        <line x1={pO.x} y1={pO.y} x2={pA.x} y2={pA.y} />
                        <line x1={pO.x} y1={pO.y} x2={pB.x} y2={pB.y} />
                      </g>
                    )}

                    {/* Base AB */}
                    {layers.bases && (
                      <line
                        x1={pA.x}
                        y1={pA.y}
                        x2={pB.x}
                        y2={pB.y}
                        stroke={isSel ? "#fbbf24" : tri.color}
                        strokeWidth={isSel ? sw * 1.2 : sw * 0.95}
                      />
                    )}

                    {/* Semibases AM and MB */}
                    {layers.semibases && (
                      <g stroke="#f472b6" strokeWidth={sw * 1.15} strokeDasharray="3 2">
                        <line x1={pA.x} y1={pA.y} x2={pM.x} y2={pM.y} />
                      </g>
                    )}

                    {/* Altitude OM */}
                    {layers.altitudes && (isSel || visibleTriangles.length <= 6) && (
                      <line
                        x1={pO.x}
                        y1={pO.y}
                        x2={pM.x}
                        y2={pM.y}
                        stroke={isSel ? "#2dd4bf" : tri.color}
                        strokeWidth={sw * 0.9}
                        strokeDasharray="2.5 2.5"
                        opacity={isSel ? 0.95 : 0.45}
                      />
                    )}

                    {/* Apex Opening Angle Arc at O */}
                    {layers.apexAngles && (isSel || visibleTriangles.length <= 5) && (
                      <path
                        d={makeApexArc(tri, (16 + tri.index * 6) / Math.max(1, camera.cam.zoom * 0.45))}
                        fill="none"
                        stroke={isSel ? "#ffffff" : tri.color}
                        strokeWidth={1.1 / Math.max(1, camera.cam.zoom * 0.5)}
                        opacity={isSel ? 0.9 : 0.55}
                        pointerEvents="none"
                      />
                    )}

                    {/* Midpoint M */}
                    {layers.midpoints && (
                      <circle
                        cx={pM.x}
                        cy={pM.y}
                        r={(isSel ? 3.4 : 2.1) / Math.max(1, camera.cam.zoom * 0.5)}
                        fill="#a78bfa"
                        stroke="#070b13"
                        strokeWidth={0.7 / Math.max(1, camera.cam.zoom * 0.5)}
                      />
                    )}

                    {/* Vertices A and B */}
                    <circle
                      cx={pA.x}
                      cy={pA.y}
                      r={(isSel ? 4.1 : 2.6) / Math.max(1, camera.cam.zoom * 0.5)}
                      fill={isSel ? "#ffffff" : tri.color}
                      stroke="#070b13"
                      strokeWidth={0.8 / Math.max(1, camera.cam.zoom * 0.5)}
                    />
                    <circle
                      cx={pB.x}
                      cy={pB.y}
                      r={(isSel ? 4.1 : 2.6) / Math.max(1, camera.cam.zoom * 0.5)}
                      fill={isSel ? "#ffffff" : tri.color}
                      stroke="#070b13"
                      strokeWidth={0.8 / Math.max(1, camera.cam.zoom * 0.5)}
                    />

                    {/* Vertex Coordinates Labels */}
                    {layers.vertexCoords && (isSel || visibleTriangles.length <= 5) && (
                      <g
                        fontFamily="monospace"
                        fontSize={7.8 / Math.max(1, camera.cam.zoom * 0.45)}
                        fill={isSel ? "#ffffff" : tri.color}
                        pointerEvents="none"
                      >
                        <text x={pA.x + 4 / Math.max(1, camera.cam.zoom * 0.5)} y={pA.y - 3 / Math.max(1, camera.cam.zoom * 0.5)}>
                          ({tri.a},{tri.b})
                        </text>
                        <text x={pB.x + 4 / Math.max(1, camera.cam.zoom * 0.5)} y={pB.y + 9 / Math.max(1, camera.cam.zoom * 0.5)}>
                          ({tri.b},{tri.a})
                        </text>
                      </g>
                    )}

                    {/* Segment Values (R, D, h) */}
                    {layers.segmentValues && isSel && (
                      <g
                        fontFamily="monospace"
                        fontSize={7.5 / Math.max(1, camera.cam.zoom * 0.45)}
                        fill="#fde68a"
                        pointerEvents="none"
                      >
                        <text x={(pO.x + pA.x) / 2 - 14 / Math.max(1, camera.cam.zoom * 0.5)} y={(pO.y + pA.y) / 2}>
                          R={tri.sideRExact.text}
                        </text>
                        <text x={pM.x + 5 / Math.max(1, camera.cam.zoom * 0.5)} y={pM.y - 4 / Math.max(1, camera.cam.zoom * 0.5)}>
                          D={tri.baseExact.text}
                        </text>
                      </g>
                    )}

                    {/* Individual Area Label */}
                    {layers.individualAreas && (isSel || visibleTriangles.length <= 4) && (
                      <text
                        x={(pO.x + pA.x + pB.x) / 3}
                        y={(pO.y + pA.y + pB.y) / 3}
                        textAnchor="middle"
                        fontFamily="monospace"
                        fontSize={7.8 / Math.max(1, camera.cam.zoom * 0.45)}
                        fill="#e2e8f0"
                        pointerEvents="none"
                      >
                        A={fmt(tri.area, en, 1)}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Origin O(0,0) */}
              <circle
                cx={originX}
                cy={originY}
                r={3.2 / Math.max(1, camera.cam.zoom * 0.5)}
                fill="#ffffff"
              />
            </svg>

            {/* All 17 Independent Layer Toggles (Section 2) */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 border-t border-slate-800/70 text-[11px] text-slate-300">
              {(
                [
                  ["fill", t("Preenchimento", "Fill")],
                  ["outlines", t("Contornos", "Outlines")],
                  ["hyperbola", "xy = n"],
                  ["diagonal", "y = x"],
                  ["bases", t("Bases", "Bases")],
                  ["semibases", t("Semibases", "Semibases")],
                  ["altitudes", t("Alturas", "Altitudes")],
                  ["midpoints", t("Pontos médios", "Midpoints")],
                  ["radii", t("Raios R", "Radii R")],
                  ["originCircles", t("Círculos na origem", "Origin circles")],
                  ["diagonalCircles", t("Círculos diagonais (Raios)", "Diagonal circles")],
                  ["apexAngles", t("Ângulos na origem", "Apex angles")],
                  ["vertexCoords", t("Coordenadas", "Coordinates")],
                  ["segmentValues", t("Valores segmentos", "Segment values")],
                  ["individualAreas", t("Áreas individuais", "Individual areas")],
                  ["regions", t("Regiões entre triângulos", "Regions between triangles")],
                  ["gridAxes", t("Grade e eixos", "Grid & axes")],
                ] as [keyof LayerFlags, string][]
              ).map(([key, lbl]) => (
                <label key={key} className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    className={key === "regions" ? "accent-amber-400" : "accent-cyan-400"}
                    checked={layers[key]}
                    onChange={() => toggleLayer(key)}
                  />
                  <span className={key === "regions" && layers.regions ? "text-amber-200 font-medium" : ""}>
                    {lbl}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Comparative Shared Invariants Panel (Section 8) */}
          {comparison && (
            <div
              data-testid="symmetric-triangles-comparison"
              className="rounded-xl border border-amber-500/35 bg-[#0b101b] p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-semibold text-amber-200 text-xs">
                  {t(
                    `Comparação: n₁ = ${n} (cores das camadas) vs n₂ = ${compareN2} (âmbar tracejado)`,
                    `Comparison: n₁ = ${n} (layer colors) vs n₂ = ${compareN2} (dashed amber)`
                  )}
                </h4>
                <span className="font-mono text-[10.5px] text-slate-400">
                  {comparison.matches.length}{" "}
                  {t("coincidências estruturais", "shared invariants")}
                </span>
              </div>
              {comparison.matches.length === 0 ? (
                <p className="text-[11px] text-slate-400">
                  {t(
                    "Nenhum par não degenerado compartilha mesma base, raio, área ou abertura entre esses dois números.",
                    "No non-degenerate pair shares the same base, radius, area, or opening angle between these two numbers."
                  )}
                </p>
              ) : (
                <div className="space-y-1 max-h-36 overflow-y-auto font-mono text-[10.5px]">
                  {comparison.matches.map((m, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap items-center justify-between gap-2 px-2 py-1 rounded bg-slate-950/80 border border-slate-800"
                    >
                      <span className="text-slate-200">
                        <strong style={{ color: m.t1.color }}>
                          {n} = {m.t1.a}×{m.t1.b}
                        </strong>{" "}
                        ↔{" "}
                        <strong className="text-amber-300">
                          {compareN2} = {m.t2.a}×{m.t2.b}
                        </strong>
                      </span>
                      <span className="flex flex-wrap gap-1 text-[9.5px]">
                        {m.invariants.includes("same_base_k") && (
                          <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/40 text-cyan-200">
                            k={m.t1.k} · D={m.t1.baseExact.text} · {m.t1.arcExact.text}
                          </span>
                        )}
                        {m.invariants.includes("same_radius") && (
                          <span className="px-1.5 py-0.5 rounded bg-teal-500/15 border border-teal-500/40 text-teal-200">
                            R={m.t1.sideRExact.text}
                          </span>
                        )}
                        {m.invariants.includes("same_area") && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-200">
                            A={fmt(m.t1.area, en, 2)}
                          </span>
                        )}
                        {m.invariants.includes("same_angle") && (
                          <span className="px-1.5 py-0.5 rounded bg-violet-500/15 border border-violet-500/40 text-violet-200">
                            θ={fmt(m.t1.openingAngleDeg, en, 2)}°
                          </span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Side Inspector */}
        <SymmetricTrianglesInspector
          analysis={analysis}
          selectedIndex={safeSelectedIndex}
          compareSecondIndex={compareSecondIndex}
          isolationMode={isolationMode}
          onSelectIndex={onSelectPairIndex}
          onSetCompareSecondIndex={setCompareSecondIndex}
          onSetIsolationMode={setIsolationMode}
          onOpenInPendulums={onOpenInPendulums}
          onOpenInLayers={onOpenInLayers}
          onOpenInRadii={onOpenInRadii}
          en={en}
        />
      </div>

      {/* Bottom Synchronized Areas, Regions & Layer Metrics Panel (Section 5) */}
      <div
        data-testid="symmetric-triangles-areas-panel"
        className="rounded-xl border border-slate-800/90 bg-[#0b101b] p-3 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-semibold text-slate-100">
              {t("Áreas, regiões consecutivas e grandezas por camada", "Areas, consecutive regions & layer metrics")}
            </h4>
            <p className="text-[10.5px] text-slate-400">
              {t(
                "Como os triângulos são estritamente encaixados (T₁ ⊃ T₂ ⊃ …), a soma das áreas individuais S(n) inclui sobreposição, enquanto a área da união geométrica é exatamente A₁.",
                "Because the triangles are strictly nested (T₁ ⊃ T₂ ⊃ …), the sum of individual areas S(n) includes overlap, while the geometric union area equals A₁."
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 font-mono text-[11px] tabular-nums">
            <span className="px-2 py-1 rounded bg-cyan-500/12 border border-cyan-500/35 text-cyan-200">
              S({n}) = Σ Aᵢ = <strong data-testid="total-area-sum">{fmt(analysis.totalIndividualAreaSum, en, 2)}</strong>
            </span>
            <span className="px-2 py-1 rounded bg-amber-500/12 border border-amber-500/35 text-amber-200">
              {t("União", "Union")} ⋃Tᵢ = <strong>{fmt(analysis.geometricUnionArea, en, 2)}</strong>
            </span>
            <span className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300">
              Σ(Aᵢ/n) = <strong>{fmt(analysis.totalNormalizedAreaSum, en, 4)}</strong>
            </span>
          </div>
        </div>

        {/* Synchronized Metric Bar Chart */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1 font-mono text-[10.5px]">
            {(
              [
                ["area", t("Áreas Aᵢ", "Areas Aᵢ")],
                ["deltaArea", t("Diferenças ΔAᵢ", "Diffs ΔAᵢ")],
                ["radius", t("Raios Rᵢ", "Radii Rᵢ")],
                ["height", t("Alturas hᵢ", "Heights hᵢ")],
                ["angle", t("Ângulos θᵢ", "Angles θᵢ")],
              ] as [ChartMetric, string][]
            ).map(([mId, lbl]) => (
              <button
                key={mId}
                type="button"
                onClick={() => setChartMetric(mId)}
                className={`px-2 py-0.5 rounded border cursor-pointer transition ${
                  chartMetric === mId
                    ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-200 font-semibold"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="flex items-end gap-2 h-28 px-2 pt-3 pb-1 rounded-lg bg-[#070b13] border border-slate-800 overflow-x-auto">
            {chartBars.map(({ tri, val }) => {
              const pct = Math.max(3, (val / maxBarVal) * 100);
              const isSel = tri.index === safeSelectedIndex;
              return (
                <button
                  key={tri.a}
                  type="button"
                  onClick={() => onSelectPairIndex(tri.index)}
                  className="flex flex-col items-center justify-end gap-1 min-w-[52px] flex-1 h-full cursor-pointer group"
                >
                  <span className="font-mono text-[9.5px] text-slate-300 tabular-nums">
                    {fmt(val, en, chartMetric === "area" || chartMetric === "deltaArea" ? 1 : 2)}
                  </span>
                  <div
                    className="w-full max-w-[36px] rounded-t transition-all"
                    style={{
                      height: `${pct}%`,
                      backgroundColor: tri.color,
                      opacity: isSel ? 1 : 0.6,
                      outline: isSel ? "1.5px solid #ffffff" : "none",
                    }}
                  />
                  <span
                    className={`font-mono text-[9.5px] ${
                      isSel ? "text-white font-semibold" : "text-slate-400"
                    }`}
                  >
                    ({tri.a},{tri.b})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Area Breakdown Table */}
        <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#080d16]">
          <table className="w-full border-collapse font-mono text-[10.5px] tabular-nums">
            <thead className="bg-[#10192b] text-[10px] text-slate-400">
              <tr className="border-b border-slate-800">
                <th className="py-1.5 px-2 text-left">{t("Camada / Par", "Layer / Pair")}</th>
                <th className="py-1.5 px-2 text-right">Aᵢ</th>
                <th className="py-1.5 px-2 text-right">{t("Acumulada", "Cumulative")}</th>
                <th className="py-1.5 px-2 text-right">ΔAᵢ = Aᵢ − Aᵢ₊₁</th>
                <th className="py-1.5 px-2 text-right">Aᵢ / Aᵢ₊₁</th>
                <th className="py-1.5 px-2 text-right">Aᵢ / n</th>
              </tr>
            </thead>
            <tbody>
              {analysis.areaRows.map((row) => {
                const tri = analysis.triangles[row.index];
                const isSel = row.index === safeSelectedIndex;
                return (
                  <tr
                    key={row.a}
                    onClick={() => onSelectPairIndex(row.index)}
                    className={`border-b border-slate-800/60 cursor-pointer transition ${
                      isSel ? "bg-cyan-950/50 text-cyan-100" : "hover:bg-slate-800/40 text-slate-300"
                    }`}
                  >
                    <td className="py-1 px-2 whitespace-nowrap">
                      <span style={{ color: tri.color }} className="font-semibold">
                        ● a={row.a} ({row.a},{row.b})
                      </span>
                    </td>
                    <td className="py-1 px-2 text-right">{fmt(row.area, en, 2)}</td>
                    <td className="py-1 px-2 text-right">{fmt(row.cumulativeArea, en, 2)}</td>
                    <td className="py-1 px-2 text-right text-amber-200">{fmt(row.deltaNextArea, en, 2)}</td>
                    <td className="py-1 px-2 text-right text-slate-400">
                      {row.ratioNextArea === null ? "—" : fmt(row.ratioNextArea, en, 3)}
                    </td>
                    <td className="py-1 px-2 text-right text-teal-200">{fmt(row.normalizedArea, en, 4)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
