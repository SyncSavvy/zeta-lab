import { useEffect, useId, useMemo, useRef, useState } from "react";
import { MathView } from "../../components/MathView";
import {
  buildInnerStaircasePolyline,
  buildOuterStaircasePolyline,
  compareConsecutiveStaircases,
  computeLayerPairCircle,
  evaluateContinuousStaircase,
  evaluateHelixPoint,
  evaluateStaircaseLayer,
  formatFrac,
  getStaircaseSnapshot,
  HELIX_RADIUS,
  mod360,
  type StaircaseCircleInfo,
  type StaircaseLayerItem,
} from "../../math/staircaseHelix";
import "./StaircaseLayersExplorer.css";

export interface StaircaseLayersExplorerProps {
  n: number;
  en: boolean;
  selectNatural: (n: number) => void;
  back?: () => void;
  onOpenRadiusZeta?: () => void;
  onOpenPendulumZeta?: (n: number, count?: number) => void;
}

type PhaseReference = "birth" | "universal";

const PRESETS = [1, 4, 6, 12, 19, 20, 21, 36];
const CYAN = "#57e2ea";
const GOLD = "#fbbf24";
const VIOLET = "#a78bfa";
const EMERALD = "#34d399";
const ROSE = "#fb7185";

function clampZoom(z: number) {
  return Math.max(0.45, Math.min(48, z));
}

function niceTicks(from: number, to: number, targetGap: number): number[] {
  const safeGap = Math.max(targetGap, 1e-4);
  const power = 10 ** Math.floor(Math.log10(safeGap));
  const step = ([1, 2, 5, 10].find((m) => power * m >= safeGap) ?? 10) * power;
  const out: number[] = [];
  const start = Math.ceil(from / step);
  const end = Math.floor(to / step);
  for (let i = start; i <= end && out.length < 40; i++) {
    out.push(Number((i * step).toPrecision(10)));
  }
  return out;
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

export function StaircaseLayersExplorer({
  n,
  en,
  selectNatural,
  back,
  onOpenRadiusZeta,
  onOpenPendulumZeta,
}: StaircaseLayersExplorerProps) {
  const t = (pt: string, english: string) => (en ? english : pt);
  const reducedMotion = useReducedMotion();
  const clipId = useId();

  const fmt3 = useMemo(
    () =>
      new Intl.NumberFormat(en ? "en-US" : "pt-BR", {
        useGrouping: false,
        maximumFractionDigits: 3,
      }),
    [en]
  );
  const fmt4 = useMemo(
    () =>
      new Intl.NumberFormat(en ? "en-US" : "pt-BR", {
        useGrouping: false,
        maximumFractionDigits: 4,
      }),
    [en]
  );
  const show3 = (v: number) => fmt3.format(v);
  const show4 = (v: number) => fmt4.format(v);
  const coordPair = (x: number, y: number) =>
    `(${show3(x)}${!en && (x % 1 || y % 1) ? "; " : ", "}${show3(y)})`;

  // Core interactive state
  const [revealIntermediate, setRevealIntermediate] = useState(false);
  const [phaseRef, setPhaseRef] = useState<PhaseReference>("birth");
  const [selectedLayerA, setSelectedLayerA] = useState<number>(1);
  const [selectedCirclePair, setSelectedCirclePair] = useState<[number, number] | null>(null);
  const [showInnerStaircases, setShowInnerStaircases] = useState(true);
  const [showCircles, setShowCircles] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);

  // Diagonal transport animation τ ∈ [0, 1]
  const [transportTau, setTransportTau] = useState<number>(1);
  const [playingTransport, setPlayingTransport] = useState(false);

  // Continuous evolution x ∈ [n, n + 1]
  const [evolutionAlpha, setEvolutionAlpha] = useState<number>(0);
  const [playingEvolution, setPlayingEvolution] = useState(false);

  // 2D Stage zoom/pan state
  const plotFrameRef = useRef<HTMLDivElement>(null);
  const plotSvgRef = useRef<SVGSVGElement>(null);
  const [plotSize, setPlotSize] = useState({ w: 680, h: 510 });
  const [view, setView] = useState({ x: 0, y: 0, zoom: 1 });
  const dragRef = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);

  // 3D Helix interactive camera
  const [helixYaw, setHelixYaw] = useState(0.72);
  const [helixPitch, setHelixPitch] = useState(0.38);
  const helixDragRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  const snapshot = useMemo(() => getStaircaseSnapshot(n), [n]);
  const comparison = useMemo(() => compareConsecutiveStaircases(n), [n]);

  // Keep selected layer valid when n changes or revealIntermediate toggles
  const visibleLayers = revealIntermediate ? snapshot.allBornLayers : snapshot.divisorLayers;
  const activeLayer: StaircaseLayerItem = useMemo(() => {
    const exact = visibleLayers.find((l) => l.a === selectedLayerA);
    if (exact) return exact;
    const anyBorn = snapshot.allBornLayers.find((l) => l.a === selectedLayerA);
    if (anyBorn && revealIntermediate) return anyBorn;
    return snapshot.divisorLayers[0] ?? evaluateStaircaseLayer(n, 1, 0);
  }, [visibleLayers, snapshot, selectedLayerA, revealIntermediate, n]);

  // Selected real circle (never silently invented when chord has multiple incident circles!)
  const selectedCircle: StaircaseCircleInfo | null = useMemo(() => {
    if (!selectedCirclePair) return null;
    const [a1, a2] = selectedCirclePair;
    return (
      snapshot.realCircleInfos.find((c) => c.a1 === a1 && c.a2 === a2) ??
      (revealIntermediate && a1 <= snapshot.maxLayerA && a2 <= snapshot.maxLayerA && a1 !== a2
        ? computeLayerPairCircle(n, a1, a2, snapshot.realCircles)
        : null)
    );
  }, [selectedCirclePair, snapshot, revealIntermediate, n]);

  // Incident real circles for currently selected chord layer
  const incidentCircles = useMemo(() => {
    if (!activeLayer.isDivisor) return [];
    return snapshot.realCircleInfos.filter(
      (c) => c.a1 === activeLayer.a || c.a2 === activeLayer.a
    );
  }, [snapshot.realCircleInfos, activeLayer]);

  // Reset evolution alpha & invalid circle selection when n changes
  useEffect(() => {
    setEvolutionAlpha(0);
    setPlayingEvolution(false);
    setSelectedCirclePair((prev) => {
      if (!prev) return null;
      const [a1, a2] = prev;
      const validReal = snapshot.realCircleInfos.some((c) => c.a1 === a1 && c.a2 === a2);
      return validReal ? prev : null;
    });
  }, [n, snapshot.realCircleInfos]);

  useEffect(() => {
    if (!fullscreen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [fullscreen]);

  // Transport animation loop (respects reduced motion)
  useEffect(() => {
    if (!playingTransport) return;
    if (reducedMotion) {
      setTransportTau((prev) => (prev < 0.5 ? 1 : 0));
      setPlayingTransport(false);
      return;
    }
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setTransportTau((prev) => {
        const next = prev + dt * 0.45;
        if (next >= 1) {
          setPlayingTransport(false);
          return 1;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playingTransport, reducedMotion]);

  // Continuous evolution n -> n + 1 animation loop (respects reduced motion)
  useEffect(() => {
    if (!playingEvolution) return;
    if (reducedMotion) {
      setEvolutionAlpha((prev) => (prev < 0.5 ? 1 : 0));
      setPlayingEvolution(false);
      return;
    }
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setEvolutionAlpha((prev) => {
        const next = prev + dt * 0.28;
        if (next >= 1) {
          setPlayingEvolution(false);
          return 1;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playingEvolution, reducedMotion]);

  // ResizeObserver for strict 1:1 conformal SVG coordinates
  useEffect(() => {
    const el = plotFrameRef.current;
    if (!el) return;
    const obs = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 100 && height > 100) {
        setPlotSize({ w: Math.round(width), h: Math.round(height) });
      }
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Reset pan/zoom when n changes
  useEffect(() => {
    setView({ x: 0, y: 0, zoom: 1 });
  }, [n]);

  // Wheel zoom around pointer
  useEffect(() => {
    const el = plotSvgRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.deltaY || event.shiftKey) return;
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const dx = event.clientX - rect.left - rect.width / 2;
      const dy = event.clientY - rect.top - rect.height / 2;
      const delta = Math.max(-160, Math.min(160, event.deltaY));
      setView((v) => {
        const nextZoom = clampZoom(v.zoom * Math.exp(-delta * 0.002));
        return {
          zoom: nextZoom,
          x: dx + ((v.x - dx) * nextZoom) / v.zoom,
          y: dy + ((v.y - dy) * nextZoom) / v.zoom,
        };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // Continuous evaluation at x = n + evolutionAlpha
  const xLive = n + evolutionAlpha;
  const isContinuousMoving = evolutionAlpha > 1e-4;
  const continuousState = useMemo(() => evaluateContinuousStaircase(xLive), [xLive]);
  const continuousByA = useMemo(() => {
    const map = new Map<number, (typeof continuousState.layers)[number]>();
    for (const item of continuousState.layers) map.set(item.a, item);
    return map;
  }, [continuousState]);

  // 1:1 conformal bounding box
  const { lo, hi } = useMemo(() => {
    const pad = Math.max(1.2, n * 0.08);
    let maxCoord = Math.max(2.5, n + 1.5);
    let minCoord = Math.min(0, 1 - pad * 0.5);
    if (showCircles && selectedCircle) {
      maxCoord = Math.max(maxCoord, selectedCircle.h + selectedCircle.r + 0.5);
      minCoord = Math.min(minCoord, selectedCircle.h - selectedCircle.r - 0.5);
    }
    return { lo: minCoord, hi: maxCoord + pad * 0.4 };
  }, [n, showCircles, selectedCircle]);

  const { w, h } = plotSize;
  const span = Math.max(hi - lo, 2);
  const baseScale = (Math.min(w, h) - 64) / span;
  const scale = baseScale * view.zoom;
  const mid = (lo + hi) / 2;
  const x0 = mid - (w / 2 + view.x) / scale;
  const y0 = mid - (h / 2 - view.y) / scale;
  const x1 = x0 + w / scale;
  const y1 = y0 + h / scale;
  const X = (xv: number) => (xv - x0) * scale;
  const Y = (yv: number) => h - (yv - y0) * scale;

  const gridGap = 62 / scale;
  const gridX = niceTicks(x0, x1, gridGap);
  const gridY = niceTicks(y0, y1, gridGap);

  // Outer staircase (viewport-culled / sampled for large n)
  const outerStair = useMemo(
    () =>
      buildOuterStaircasePolyline(
        n,
        { xMin: x0 - 1, xMax: x1 + 1, yMin: y0 - 1, yMax: y1 + 1 },
        380
      ),
    [n, x0, x1, y0, y1]
  );

  const outerStairPath = useMemo(
    () =>
      outerStair.points
        .map(([px, py], idx) => `${idx === 0 ? "M" : "L"}${X(px).toFixed(2)},${Y(py).toFixed(2)}`)
        .join(" "),
    [outerStair, x0, y0, scale, h]
  );

  // Hyperbola xy = xLive
  const hyperbolaPath = useMemo(() => {
    if (x1 <= 0 || y1 <= 0) return "";
    const minX = Math.max(xLive / y1, x0, 1e-3);
    const maxX = y0 > 0 ? Math.min(xLive / y0, x1) : x1;
    if (maxX <= minX) return "";
    return Array.from({ length: 220 }, (_, i) => {
      const xv = minX * (maxX / minX) ** (i / 219);
      const yv = xLive / xv;
      return `${i === 0 ? "M" : "L"}${X(xv).toFixed(2)},${Y(yv).toFixed(2)}`;
    }).join(" ");
  }, [xLive, x0, x1, y0, y1, scale, h]);

  // Synchronized Arithmetic Table window around n
  const tableStart = Math.max(1, n - 4);
  const tableCols = useMemo(
    () => Array.from({ length: 9 }, (_, i) => tableStart + i),
    [tableStart]
  );
  const tableMaxA = Math.max(1, Math.min(16, Math.floor(Math.sqrt(tableStart + 8))));
  const tableRows = useMemo(
    () => Array.from({ length: tableMaxA }, (_, i) => i + 1),
    [tableMaxA]
  );
  const tableCellsRef = useRef<Map<string, HTMLButtonElement>>(new Map());

  const handleTableKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    colM: number,
    rowA: number
  ) => {
    let nextM = colM;
    let nextA = rowA;
    if (e.key === "ArrowRight") nextM = colM + 1;
    else if (e.key === "ArrowLeft") nextM = Math.max(1, colM - 1);
    else if (e.key === "ArrowDown") nextA = Math.min(tableMaxA, rowA + 1);
    else if (e.key === "ArrowUp") nextA = Math.max(1, rowA - 1);
    else return;
    e.preventDefault();
    const btn = tableCellsRef.current.get(`${nextM}:${nextA}`);
    if (btn) {
      btn.focus();
      if (nextM <= Math.max(1, nextA * nextA) && !revealIntermediate) return;
      if (nextM >= nextA * nextA && (revealIntermediate || nextM % nextA === 0)) {
        selectNatural(nextM);
        setSelectedLayerA(nextA);
        setSelectedCirclePair(null);
      }
    }
  };

  // Select a chord (layer a) WITHOUT silently overriding selectedCircle when ambiguous
  const selectChordLayer = (a: number) => {
    setSelectedLayerA(a);
    setSelectedCirclePair((prev) => {
      if (!prev) return null;
      return prev[0] === a || prev[1] === a ? prev : null;
    });
  };

  // Select a circle: highlights BOTH generating rows/chords!
  const selectCirclePair = (a1: number, a2: number) => {
    const loA = Math.min(a1, a2);
    const hiA = Math.max(a1, a2);
    setSelectedCirclePair([loA, hiA]);
    setSelectedLayerA(loA);
  };

  // Export SVG / PNG of the 2D staircase plot
  function saveSVG() {
    if (!plotSvgRef.current) return;
    const clone = plotSvgRef.current.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("width", String(w));
    clone.setAttribute("height", String(h));
    const xml = new XMLSerializer().serializeToString(clone);
    const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `escada-camadas-n${n}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function savePNG() {
    if (!plotSvgRef.current) return;
    const clone = plotSvgRef.current.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("width", String(w));
    clone.setAttribute("height", String(h));
    const xml = new XMLSerializer().serializeToString(clone);
    const img = new Image();
    const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }));
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = w * 2;
      canvas.height = h * 2;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.scale(2, 2);
        ctx.drawImage(img, 0, 0, w, h);
        const link = document.createElement("a");
        link.href = canvas.toDataURL("image/png");
        link.download = `escada-camadas-n${n}.png`;
        link.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  // 3D Auxiliary Helix projection helper
  const helixGeometry = useMemo(() => {
    const tMax = Math.max(0.5, xLive - 1);
    const zMid = tMax / 8;
    const cosY = Math.cos(helixYaw);
    const sinY = Math.sin(helixYaw);
    const cosP = Math.cos(helixPitch);
    const sinP = Math.sin(helixPitch);

    // Scale z gently when n is large so the helix remains readable
    const zScale = tMax > 12 ? 3.2 / (tMax / 4) : 1.05;
    const proj = (px: number, py: number, pz: number) => {
      const zCentered = (pz - zMid) * zScale;
      const rx = px * cosY - py * sinY;
      const ry = px * sinY + py * cosY;
      const rz = zCentered * cosP - ry * sinP;
      const depth = ry * cosP + zCentered * sinP;
      const persp = 4.6 / (4.6 - depth * 0.28);
      return {
        sx: 170 + rx * 76 * persp,
        sy: 118 - rz * 42 * persp,
        depth,
      };
    };

    const samples = Math.min(260, Math.max(48, Math.round(tMax * 16)));
    const backbone = Array.from({ length: samples + 1 }, (_, i) => {
      const tv = (tMax * i) / samples;
      const hp = evaluateHelixPoint(tv);
      return proj(hp.x, hp.y, hp.z);
    });
    const backbonePath = backbone
      .map((p, i) => `${i === 0 ? "M" : "L"}${p.sx.toFixed(1)},${p.sy.toFixed(1)}`)
      .join(" ");

    const liveFocus = continuousByA.get(activeLayer.a);
    const tStart = liveFocus ? liveFocus.rMinus / 2 : activeLayer.rMinus / 2;
    const tEnd = liveFocus ? liveFocus.rPlus / 2 : activeLayer.rPlus / 2;
    const arcSamples = Math.max(12, Math.min(140, Math.round((tEnd - tStart) * 18)));
    const activeArc = Array.from({ length: arcSamples + 1 }, (_, i) => {
      const tv = tStart + ((tEnd - tStart) * i) / arcSamples;
      const hp = evaluateHelixPoint(tv);
      return proj(hp.x, hp.y, hp.z);
    });
    const activeArcPath = activeArc
      .map((p, i) => `${i === 0 ? "M" : "L"}${p.sx.toFixed(1)},${p.sy.toFixed(1)}`)
      .join(" ");

    const startPt = evaluateHelixPoint(tStart);
    const endPt = evaluateHelixPoint(tEnd);
    const start2d = proj(startPt.x, startPt.y, startPt.z);
    const end2d = proj(endPt.x, endPt.y, endPt.z);
    const axisBot = proj(0, 0, 0);
    const axisTop = proj(0, 0, tMax / 4);

    // Base projected circle at z = 0 (radius 2√2/π)
    const baseCircle = Array.from({ length: 65 }, (_, i) => {
      const ang = (2 * Math.PI * i) / 64;
      return proj(HELIX_RADIUS * Math.cos(ang), HELIX_RADIUS * Math.sin(ang), 0);
    })
      .map((p, i) => `${i === 0 ? "M" : "L"}${p.sx.toFixed(1)},${p.sy.toFixed(1)}`)
      .join(" ");

    return {
      backbonePath,
      activeArcPath,
      baseCircle,
      start2d,
      end2d,
      axisBot,
      axisTop,
      tStart,
      tEnd,
      deltaZ: (tEnd - tStart) / 4,
    };
  }, [xLive, helixYaw, helixPitch, continuousByA, activeLayer]);

  const liveSelected = continuousByA.get(activeLayer.a);
  const shownPhaseBirth = liveSelected ? liveSelected.birthPhaseDeg : activeLayer.birthPhaseDeg;
  const shownPhaseBirthMod = liveSelected
    ? liveSelected.birthPhaseMod360
    : activeLayer.birthPhaseMod360;
  const shownPhaseUniv = liveSelected
    ? liveSelected.universalPhaseDeg
    : activeLayer.universalPhaseDeg;
  const shownPhaseUnivMod = liveSelected
    ? liveSelected.universalPhaseMod360
    : activeLayer.universalPhaseMod360;
  const dialAngleDeg = phaseRef === "birth" ? shownPhaseBirthMod : shownPhaseUnivMod;
  const dialRad = (dialAngleDeg * Math.PI) / 180;
  const ghostDeg = phaseRef === "birth" ? shownPhaseUnivMod : shownPhaseBirthMod;
  const ghostRad = (ghostDeg * Math.PI) / 180;

  return (
    <section
      className={`sl-lab${fullscreen ? " sl-full" : ""}`}
      data-testid="staircase-layers-explorer"
      aria-label={t("Escada de 90° e camadas aritméticas", "90° Staircase and arithmetic layers")}
    >
      {/* Top Toolbar */}
      <header className="sl-head">
        {back && (
          <button type="button" className="sl-btn" onClick={back}>
            ← {t("Raios", "Radii")}
          </button>
        )}
        <h3>
          {t("Escada de 90° e camadas", "90° Staircase & layers")}
          <span className="sl-pill sl-pill-real">
            {snapshot.divisorLayers.length}{" "}
            {snapshot.divisorLayers.length === 1 ? t("divisor canônico", "canonical pair") : t("divisores canônicos", "canonical pairs")}
          </span>
        </h3>

        <div className="sl-presets">
          <button
            type="button"
            className="sl-btn"
            disabled={n <= 1}
            onClick={() => selectNatural(Math.max(1, n - 1))}
            aria-label={t("Natural anterior", "Previous natural")}
          >
            ← n−1
          </button>
          <span className="sl-n-badge" data-testid="staircase-n-badge">
            n = {n}
            {isContinuousMoving ? ` → ${show3(xLive)}` : ""}
          </span>
          <button
            type="button"
            className="sl-btn"
            disabled={n >= 1000000}
            onClick={() => selectNatural(n + 1)}
            aria-label={t("Próximo natural", "Next natural")}
          >
            n+1 →
          </button>
        </div>

        <div className="sl-presets" role="group" aria-label={t("Exemplos rápidos", "Quick examples")}>
          {PRESETS.map((val) => (
            <button
              key={val}
              type="button"
              className="sl-btn sl-btn-amber"
              aria-pressed={n === val}
              onClick={() => selectNatural(val)}
            >
              {val}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="sl-btn sl-btn-violet"
          aria-pressed={revealIntermediate}
          data-testid="toggle-reveal-intermediate"
          onClick={() => setRevealIntermediate((v) => !v)}
        >
          {revealIntermediate
            ? t("✦ Intermediárias visíveis", "✦ Intermediates visible")
            : t("Revelar intermediárias", "Reveal intermediates")}
        </button>

        <div className="sl-presets" role="group" aria-label={t("Referencial de fase", "Phase reference")}>
          <button
            type="button"
            className="sl-btn"
            aria-pressed={phaseRef === "birth"}
            onClick={() => setPhaseRef("birth")}
          >
            {t("Nascimento (90°k)", "Birth (90°k)")}
          </button>
          <button
            type="button"
            className="sl-btn"
            aria-pressed={phaseRef === "universal"}
            onClick={() => setPhaseRef("universal")}
          >
            {t("Zero universal (90°b)", "Universal zero (90°b)")}
          </button>
        </div>

        {onOpenRadiusZeta && (
          <button type="button" className="sl-btn" onClick={onOpenRadiusZeta}>
            {t("Raios e ζ(2) →", "Radii & ζ(2) →")}
          </button>
        )}
        {onOpenPendulumZeta && (
          <button
            type="button"
            className="sl-btn"
            onClick={() => onOpenPendulumZeta(n, Math.max(4, snapshot.maxLayerA))}
          >
            {t("Pêndulos e ζ →", "Pendulums & ζ →")}
          </button>
        )}
        <button type="button" className="sl-btn" onClick={saveSVG}>
          SVG
        </button>
        <button type="button" className="sl-btn" onClick={savePNG}>
          PNG
        </button>
        <button type="button" className="sl-btn" onClick={() => setFullscreen((v) => !v)}>
          {fullscreen ? t("Recolher", "Collapse") : t("Tela cheia", "Fullscreen")}
        </button>
      </header>

      {/* Main Stage (Left) + 3D Auxiliary Helix & Selected Entity Inspector (Right) */}
      <div className="sl-main-grid">
        {/* LEFT: 2D Conformal 1:1 Staircase & Chords Stage */}
        <div className="sl-card">
          <div className="sl-card-head">
            <h4>
              {t(
                "Escada externa de 90°, escadas interiores e transporte diagonal",
                "Outer 90° staircase, inner staircases & diagonal transport"
              )}
            </h4>
            <span className="font-mono text-[11px] text-slate-400">
              xy = {isContinuousMoving ? show3(xLive) : n} ·{" "}
              {outerStair.sampled
                ? t(`Amostra (${outerStair.points.length} pts / ${outerStair.totalSteps} degraus)`, `Sampled (${outerStair.points.length} pts / ${outerStair.totalSteps} steps)`)
                : `${outerStair.totalSteps} ${outerStair.totalSteps === 1 ? t("degrau", "step") : t("degraus", "steps")}`}
            </span>
          </div>

          <div className="sl-plot-wrap" ref={plotFrameRef}>
            <div className="sl-zoom-bar">
              <button
                type="button"
                aria-label={t("Aproximar", "Zoom in")}
                onClick={() => setView((v) => ({ ...v, zoom: clampZoom(v.zoom * 1.35) }))}
              >
                +
              </button>
              <button
                type="button"
                aria-label={t("Afastar", "Zoom out")}
                onClick={() => setView((v) => ({ ...v, zoom: clampZoom(v.zoom / 1.35) }))}
              >
                −
              </button>
              <button
                type="button"
                aria-label={t("Enquadrar", "Reset view")}
                onClick={() => setView({ x: 0, y: 0, zoom: 1 })}
              >
                ⌂
              </button>
            </div>

            <svg
              ref={plotSvgRef}
              className="sl-plot-svg"
              viewBox={`0 0 ${w} ${h}`}
              role="img"
              aria-label={t(
                `Escada de 90 graus e transporte diagonal das cordas para n = ${n}`,
                `90-degree staircase and diagonal chord transport for n = ${n}`
              )}
              onPointerDown={(e) => {
                (e.target as Element).setPointerCapture?.(e.pointerId);
                dragRef.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
              }}
              onPointerMove={(e) => {
                if (!dragRef.current) return;
                const dx = e.clientX - dragRef.current.x;
                const dy = e.clientY - dragRef.current.y;
                setView((v) => ({
                  ...v,
                  x: dragRef.current!.vx + dx,
                  y: dragRef.current!.vy + dy,
                }));
              }}
              onPointerUp={() => {
                dragRef.current = null;
              }}
              onDoubleClick={() => setView({ x: 0, y: 0, zoom: 1 })}
            >
              <defs>
                <clipPath id={clipId}>
                  <rect x="0" y="0" width={w} height={h} />
                </clipPath>
              </defs>

              <rect x="0" y="0" width={w} height={h} fill="#070d18" />

              <g clipPath={`url(#${clipId})`}>
                {/* Coordinate grid */}
                {gridX.map((gx) => (
                  <g key={`gx-${gx}`}>
                    <line
                      x1={X(gx)}
                      y1={0}
                      x2={X(gx)}
                      y2={h}
                      stroke={gx === 0 ? "#38506e" : "#132135"}
                      strokeWidth={gx === 0 ? 1.2 : 0.8}
                    />
                    <text
                      x={X(gx) + 3}
                      y={h - 6}
                      fontSize="10"
                      fontFamily="monospace"
                      fill="#647f9e"
                    >
                      {show3(gx)}
                    </text>
                  </g>
                ))}
                {gridY.map((gy) => (
                  <g key={`gy-${gy}`}>
                    <line
                      x1={0}
                      y1={Y(gy)}
                      x2={w}
                      y2={Y(gy)}
                      stroke={gy === 0 ? "#38506e" : "#132135"}
                      strokeWidth={gy === 0 ? 1.2 : 0.8}
                    />
                    <text
                      x={6}
                      y={Y(gy) - 3}
                      fontSize="10"
                      fontFamily="monospace"
                      fill="#647f9e"
                    >
                      {show3(gy)}
                    </text>
                  </g>
                ))}

                {/* Strip lines x + y = n and x + y = n + 1 */}
                <line
                  x1={X(x0)}
                  y1={Y(n - x0)}
                  x2={X(x1)}
                  y2={Y(n - x1)}
                  stroke="#38bdf8"
                  strokeOpacity="0.28"
                  strokeDasharray="4 4"
                  strokeWidth="1.1"
                />
                <line
                  x1={X(x0)}
                  y1={Y(n + 1 - x0)}
                  x2={X(x1)}
                  y2={Y(n + 1 - x1)}
                  stroke="#38bdf8"
                  strokeOpacity="0.45"
                  strokeDasharray="6 4"
                  strokeWidth="1.2"
                />
                {showLabels && n >= 2 && (
                  <text
                    x={X(1.1)}
                    y={Y(n + 0.35)}
                    fontSize="10"
                    fontFamily="monospace"
                    fill="#7dd3fc"
                  >
                    x+y={n + 1} / x+y={n}
                  </text>
                )}

                {/* Main diagonal y = x */}
                <line
                  x1={X(lo - 10)}
                  y1={Y(lo - 10)}
                  x2={X(hi + 10)}
                  y2={Y(hi + 10)}
                  stroke="#64748b"
                  strokeDasharray="5 5"
                  strokeOpacity="0.55"
                  strokeWidth="1.1"
                />

                {/* Hyperbola xy = xLive */}
                {hyperbolaPath && (
                  <path
                    d={hyperbolaPath}
                    fill="none"
                    stroke="#60a5fa"
                    strokeOpacity="0.65"
                    strokeWidth="1.6"
                  />
                )}

                {/* Real diagonal circles (clicking selects BOTH generating layers!) */}
                {showCircles &&
                  snapshot.realCircleInfos.map((ci) => {
                    const isSel =
                      selectedCircle?.a1 === ci.a1 && selectedCircle?.a2 === ci.a2;
                    const isIncident =
                      ci.a1 === activeLayer.a || ci.a2 === activeLayer.a;
                    return (
                      <g key={`circle-${ci.a1}-${ci.a2}`}>
                        <circle
                          cx={X(ci.h)}
                          cy={Y(ci.h)}
                          r={Math.max(1, ci.r * scale)}
                          fill="none"
                          stroke={isSel ? CYAN : isIncident ? "#93c5fd" : "#3b82f6"}
                          strokeOpacity={isSel ? 0.95 : isIncident ? 0.55 : 0.22}
                          strokeWidth={isSel ? 2.4 : isIncident ? 1.5 : 1}
                          style={{ cursor: "pointer" }}
                          onClick={(e) => {
                            e.stopPropagation();
                            selectCirclePair(ci.a1, ci.a2);
                          }}
                        />
                        {isSel && (
                          <>
                            <circle
                              cx={X(ci.h)}
                              cy={Y(ci.h)}
                              r={4.5}
                              fill={CYAN}
                              stroke="#07111e"
                              strokeWidth="1.5"
                            />
                            {showLabels && (
                              <text
                                x={X(ci.h) + 8}
                                y={Y(ci.h) - 6}
                                fontSize="11"
                                fontFamily="monospace"
                                fill={CYAN}
                                fontWeight="700"
                              >
                                C({ci.a1},{ci.a2})={coordPair(ci.h, ci.h)} · R²={formatFrac(ci.r2Frac)}
                              </text>
                            )}
                          </>
                        )}
                      </g>
                    );
                  })}

                {/* Outer 90° staircase: down-first (1,n)->(1,n-1)->(2,n-1)... */}
                {n === 1 ? (
                  <circle cx={X(1)} cy={Y(1)} r={5.5} fill={CYAN} stroke="#07111e" strokeWidth="1.6" />
                ) : (
                  <path
                    d={outerStairPath}
                    fill="none"
                    stroke="#7dd3fc"
                    strokeWidth="2.1"
                    strokeLinejoin="miter"
                  />
                )}

                {/* Outer staircase vertex index labels for small/zoomed views */}
                {showLabels &&
                  !outerStair.sampled &&
                  n <= 24 &&
                  outerStair.points.map(([px, py], i) => {
                    const rIdx = outerStair.indices[i];
                    if (n > 10 && rIdx % 2 !== 0 && rIdx !== 1) return null;
                    return (
                      <g key={`v-${rIdx}`}>
                        <circle cx={X(px)} cy={Y(py)} r={2.2} fill="#bae6fd" opacity="0.7" />
                        {n <= 12 && (
                          <text
                            x={X(px) + 4}
                            y={Y(py) - 4}
                            fontSize="9"
                            fontFamily="monospace"
                            fill="#7dd3fc"
                            opacity="0.7"
                          >
                            {rIdx}
                          </text>
                        )}
                      </g>
                    );
                  })}

                {/* Inner 90° staircases for each divisor pair (optional toggle) */}
                {showInnerStaircases &&
                  snapshot.divisorLayers.map((layer) => {
                    if (layer.a === 1 || layer.isDegenerate) return null;
                    const inner = buildInnerStaircasePolyline(layer.a, layer.b, 0, 180);
                    const isFocused =
                      layer.a === activeLayer.a ||
                      selectedCircle?.a1 === layer.a ||
                      selectedCircle?.a2 === layer.a;
                    const dPath = inner.points
                      .map(([px, py], idx) => `${idx === 0 ? "M" : "L"}${X(px).toFixed(1)},${Y(py).toFixed(1)}`)
                      .join(" ");
                    return (
                      <path
                        key={`inner-stair-${layer.a}`}
                        d={dPath}
                        fill="none"
                        stroke={layer.color}
                        strokeOpacity={isFocused ? 0.72 : 0.25}
                        strokeWidth={isFocused ? 1.6 : 1}
                        strokeDasharray="3 2"
                      />
                    );
                  })}

                {/* Original chords on xy = xLive + Diagonally transported copies */}
                {visibleLayers.map((layer) => {
                  const cont = continuousByA.get(layer.a);
                  const origA = cont ? cont.A : layer.A;
                  const origB = cont ? cont.B : layer.B;
                  const destA = cont ? cont.transportedA : layer.transportedA;
                  const destB = cont ? cont.transportedB : layer.transportedB;
                  const curA: [number, number] = [
                    origA[0] + transportTau * (destA[0] - origA[0]),
                    origA[1] + transportTau * (destA[1] - origA[1]),
                  ];
                  const curB: [number, number] = [
                    origB[0] + transportTau * (destB[0] - origB[0]),
                    origB[1] + transportTau * (destB[1] - origB[1]),
                  ];

                  const isCircleMember =
                    selectedCircle?.a1 === layer.a || selectedCircle?.a2 === layer.a;
                  const isFocused = layer.a === activeLayer.a || isCircleMember;
                  const isInterm = !layer.isDivisor && !isContinuousMoving;
                  const isAlignedNow = cont?.isAligned ?? layer.isDivisor;
                  const strokeCol = isCircleMember
                    ? CYAN
                    : isInterm
                    ? VIOLET
                    : isFocused
                    ? GOLD
                    : layer.color;

                  const midX = (origA[0] + origB[0]) / 2;
                  const midY = (origA[1] + origB[1]) / 2;

                  return (
                    <g
                      key={`layer-${layer.a}`}
                      style={{ cursor: "pointer" }}
                      onClick={(e) => {
                        e.stopPropagation();
                        selectChordLayer(layer.a);
                      }}
                    >
                      {/* Diagonal guide vectors (a, b) -> (u, v) */}
                      {(isFocused || transportTau > 0.02) && layer.shift > 1e-6 && (
                        <>
                          <line
                            x1={X(origA[0])}
                            y1={Y(origA[1])}
                            x2={X(destA[0])}
                            y2={Y(destA[1])}
                            stroke={strokeCol}
                            strokeOpacity={isFocused ? 0.55 : 0.18}
                            strokeWidth={isFocused ? 1.2 : 0.8}
                            strokeDasharray="3 3"
                          />
                          <line
                            x1={X(origB[0])}
                            y1={Y(origB[1])}
                            x2={X(destB[0])}
                            y2={Y(destB[1])}
                            stroke={strokeCol}
                            strokeOpacity={isFocused ? 0.55 : 0.18}
                            strokeWidth={isFocused ? 1.2 : 0.8}
                            strokeDasharray="3 3"
                          />
                        </>
                      )}

                      {/* Preserved original chord on xy = x */}
                      <line
                        x1={X(origA[0])}
                        y1={Y(origA[1])}
                        x2={X(origB[0])}
                        y2={Y(origB[1])}
                        stroke={strokeCol}
                        strokeOpacity={isFocused ? 0.95 : 0.58}
                        strokeWidth={isFocused ? 2.8 : 1.7}
                        strokeDasharray={isInterm ? "6 4" : undefined}
                      />

                      {/* Original endpoints on xy = x */}
                      <circle
                        cx={X(origA[0])}
                        cy={Y(origA[1])}
                        r={isFocused ? 4.8 : 3.4}
                        fill={isInterm ? "#1e1b4b" : strokeCol}
                        stroke={isAlignedNow && isContinuousMoving ? EMERALD : "#f8fafc"}
                        strokeWidth={isFocused ? 1.8 : 1}
                      />
                      <circle
                        cx={X(origB[0])}
                        cy={Y(origB[1])}
                        r={isFocused ? 4.8 : 3.4}
                        fill={isInterm ? "#1e1b4b" : strokeCol}
                        stroke={isAlignedNow && isContinuousMoving ? EMERALD : "#f8fafc"}
                        strokeWidth={isFocused ? 1.8 : 1}
                      />

                      {/* Chord midpoint M = (c, c) for focused layer */}
                      {isFocused && (
                        <circle
                          cx={X(midX)}
                          cy={Y(midY)}
                          r={3.5}
                          fill={ROSE}
                          stroke="#070d18"
                          strokeWidth="1.2"
                        />
                      )}

                      {/* Diagonally transported copy on/moving toward outer staircase */}
                      {transportTau > 0.01 && (
                        <>
                          <line
                            x1={X(curA[0])}
                            y1={Y(curA[1])}
                            x2={X(curB[0])}
                            y2={Y(curB[1])}
                            stroke={isAlignedNow && isContinuousMoving ? EMERALD : strokeCol}
                            strokeOpacity={isFocused ? 1 : 0.65}
                            strokeWidth={isFocused ? 3 : 1.8}
                            strokeDasharray={isInterm ? "5 4" : "none"}
                          />
                          <circle
                            cx={X(curA[0])}
                            cy={Y(curA[1])}
                            r={isFocused ? 5.2 : 3.5}
                            fill={isAlignedNow && isContinuousMoving ? EMERALD : "#070d18"}
                            stroke={strokeCol}
                            strokeWidth={isFocused ? 2.2 : 1.5}
                          />
                          <circle
                            cx={X(curB[0])}
                            cy={Y(curB[1])}
                            r={isFocused ? 5.2 : 3.5}
                            fill={isAlignedNow && isContinuousMoving ? EMERALD : "#070d18"}
                            stroke={strokeCol}
                            strokeWidth={isFocused ? 2.2 : 1.5}
                          />
                        </>
                      )}

                      {/* Labels for focused chord & transported tips */}
                      {showLabels && isFocused && (
                        <>
                          <text
                            x={X(origA[0]) - 6}
                            y={Y(origA[1]) - 8}
                            textAnchor="end"
                            fontSize="11"
                            fontFamily="monospace"
                            fontWeight="700"
                            fill={strokeCol}
                          >
                            a={layer.a}: ({layer.a}, {formatFrac(layer.bFrac)})
                          </text>
                          {transportTau > 0.85 && (
                            <text
                              x={X(destA[0]) + 7}
                              y={Y(destA[1]) - 7}
                              fontSize="10.5"
                              fontFamily="monospace"
                              fontWeight="700"
                              fill="#e0f2fe"
                            >
                              V({formatFrac(layer.rMinusFrac)})=({formatFrac(layer.uFrac)},{formatFrac(layer.vFrac)})
                            </text>
                          )}
                        </>
                      )}
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>

          {/* Sliders: Transport Animation & Continuous n -> n+1 Evolution */}
          <div className="sl-sliders">
            <div className="sl-slider-box">
              <div className="sl-slider-row">
                <button
                  type="button"
                  className="sl-btn"
                  onClick={() => {
                    if (transportTau >= 0.99) setTransportTau(0);
                    setPlayingTransport((v) => !v);
                  }}
                >
                  {playingTransport ? t("⏸ Pausar", "⏸ Pause") : t("▶ Transportar", "▶ Transport")}
                </button>
                <span className="font-mono text-xs text-cyan-200">
                  {t("Translação diagonal", "Diagonal shift")} τ = {Math.round(transportTau * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={transportTau}
                aria-label={t("Progresso do transporte diagonal", "Diagonal transport progress")}
                onChange={(e) => {
                  setPlayingTransport(false);
                  setTransportTau(Number(e.target.value));
                }}
              />
            </div>

            <div className="sl-slider-box">
              <div className="sl-slider-row">
                <button
                  type="button"
                  className="sl-btn sl-btn-amber"
                  data-testid="play-evolution-btn"
                  onClick={() => {
                    if (evolutionAlpha >= 0.99) setEvolutionAlpha(0);
                    setPlayingEvolution((v) => !v);
                  }}
                >
                  {playingEvolution
                    ? t("⏸ Pausar", "⏸ Pause")
                    : t(`▶ Evoluir ${n} → ${n + 1}`, `▶ Evolve ${n} → ${n + 1}`)}
                </button>
                <span className="font-mono text-xs text-amber-200">
                  x = {show3(xLive)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={evolutionAlpha}
                aria-label={t("Evolução contínua de n para n+1", "Continuous evolution from n to n+1")}
                onChange={(e) => {
                  setPlayingEvolution(false);
                  setEvolutionAlpha(Number(e.target.value));
                }}
              />
            </div>
          </div>

          {/* Alignment Highlights Strip */}
          {continuousState.alignedLayers.length > 0 && (
            <div className="sl-align-strip" data-testid="alignment-strip">
              <strong>
                {t("Instante de alinhamento em x =", "Alignment instant at x =")} {show3(xLive)}:
              </strong>
              {continuousState.alignedLayers.map((aVal) => {
                const cItem = continuousByA.get(aVal);
                return (
                  <button
                    key={aVal}
                    type="button"
                    className="sl-pill sl-pill-lock cursor-pointer"
                    onClick={() => selectChordLayer(aVal)}
                  >
                    a={aVal} · {cItem ? `${show3(cItem.k)}√2 · ${show3(cItem.birthPhaseDeg)}°` : ""}
                  </button>
                );
              })}
              {continuousState.isNearSquareBirth && (
                <span className="sl-pill sl-pill-birth">
                  {t("Nascimento de nova camada no quadrado", "New layer birth at square")}
                </span>
              )}
            </div>
          )}

          {/* Layer Visibility Toggles */}
          <div className="sl-toggles">
            <label>
              <input
                type="checkbox"
                checked={showInnerStaircases}
                onChange={(e) => setShowInnerStaircases(e.target.checked)}
              />
              {t("Escadas interiores (pares divisores)", "Inner staircases (divisor pairs)")}
            </label>
            <label>
              <input
                type="checkbox"
                checked={showCircles}
                onChange={(e) => setShowCircles(e.target.checked)}
              />
              {t("Circunferências diagonais reais", "Real diagonal circles")}
            </label>
            <label>
              <input
                type="checkbox"
                checked={showLabels}
                onChange={(e) => setShowLabels(e.target.checked)}
              />
              {t("Rótulos", "Labels")}
            </label>
            <span className="text-[11px] text-slate-400">
              {t("Roda: zoom · Arraste: mover · Clique na corda ou no círculo", "Wheel: zoom · Drag: pan · Click chord or circle")}
            </span>
          </div>
        </div>

        {/* RIGHT: 3D Auxiliary Helix + Synchronized Pendulum + Selected Chord vs Circle Inspector */}
        <div className="sl-side">
          {/* 1. Interactive 3D Auxiliary Helix & Simultaneous Readouts */}
          <div className="sl-card" data-testid="helix-3d-panel">
            <div className="sl-card-head">
              <h4>{t("Hélice espacial auxiliar 3D", "3D Auxiliary spatial helix")}</h4>
              <span className="font-mono text-[11px] text-cyan-300">
                r_H = 2√2/π ≈ {show4(HELIX_RADIUS)} · z = t/4
              </span>
            </div>

            <div
              className="sl-helix-wrap"
              onPointerDown={(e) => {
                (e.target as Element).setPointerCapture?.(e.pointerId);
                helixDragRef.current = {
                  x: e.clientX,
                  y: e.clientY,
                  yaw: helixYaw,
                  pitch: helixPitch,
                };
              }}
              onPointerMove={(e) => {
                if (!helixDragRef.current) return;
                const dx = e.clientX - helixDragRef.current.x;
                const dy = e.clientY - helixDragRef.current.y;
                setHelixYaw(helixDragRef.current.yaw + dx * 0.012);
                setHelixPitch(
                  Math.max(-1.1, Math.min(1.1, helixDragRef.current.pitch + dy * 0.008))
                );
              }}
              onPointerUp={() => {
                helixDragRef.current = null;
              }}
            >
              <svg
                viewBox="0 0 340 232"
                className="w-full h-full block"
                role="img"
                aria-label={t("Projeção 3D da hélice auxiliar", "3D projection of the auxiliary helix")}
              >
                {/* Central z-axis */}
                <line
                  x1={helixGeometry.axisBot.sx}
                  y1={helixGeometry.axisBot.sy}
                  x2={helixGeometry.axisTop.sx}
                  y2={helixGeometry.axisTop.sy}
                  stroke="#334155"
                  strokeDasharray="3 3"
                />
                {/* Projected base circle */}
                <path
                  d={helixGeometry.baseCircle}
                  fill="none"
                  stroke="#38bdf8"
                  strokeOpacity="0.3"
                  strokeDasharray="4 3"
                />
                {/* Full helix backbone */}
                <path
                  d={helixGeometry.backbonePath}
                  fill="none"
                  stroke="#64748b"
                  strokeWidth="1.5"
                  strokeOpacity="0.7"
                />
                {/* Selected layer transported arc on helix */}
                <path
                  d={helixGeometry.activeArcPath}
                  fill="none"
                  stroke={activeLayer.isDivisor ? GOLD : VIOLET}
                  strokeWidth="3.2"
                  strokeDasharray={activeLayer.isDivisor ? undefined : "6 4"}
                />
                <circle
                  cx={helixGeometry.start2d.sx}
                  cy={helixGeometry.start2d.sy}
                  r="4.5"
                  fill={activeLayer.isDivisor ? GOLD : VIOLET}
                  stroke="#fff"
                  strokeWidth="1.3"
                />
                <circle
                  cx={helixGeometry.end2d.sx}
                  cy={helixGeometry.end2d.sy}
                  r="4.5"
                  fill={CYAN}
                  stroke="#fff"
                  strokeWidth="1.3"
                />

                {/* Inset synchronized local pendulum dial */}
                <g transform="translate(284, 52)">
                  <circle cx="0" cy="0" r="34" fill="#08111f" stroke="#2c4460" strokeWidth="1.3" />
                  <line x1="-34" y1="0" x2="34" y2="0" stroke="#1e2f45" />
                  <line x1="0" y1="-34" x2="0" y2="34" stroke="#1e2f45" />
                  {/* Ghost reference pointer */}
                  <line
                    x1="0"
                    y1="0"
                    x2={24 * Math.cos(ghostRad)}
                    y2={-24 * Math.sin(ghostRad)}
                    stroke="#64748b"
                    strokeDasharray="3 2"
                    strokeWidth="1.4"
                  />
                  {/* Active phase reference pointer */}
                  <line
                    x1="0"
                    y1="0"
                    x2={28 * Math.cos(dialRad)}
                    y2={-28 * Math.sin(dialRad)}
                    stroke={activeLayer.isDivisor ? GOLD : VIOLET}
                    strokeWidth="2.5"
                  />
                  <circle cx="0" cy="0" r="3" fill="#f8fafc" />
                  <text
                    x="0"
                    y="46"
                    textAnchor="middle"
                    fontSize="9.5"
                    fontFamily="monospace"
                    fill="#94a3b8"
                  >
                    {phaseRef === "birth" ? "90°k" : "90°b"}: {show3(dialAngleDeg)}°
                  </text>
                </g>

                <text x="12" y="20" fontSize="10" fontFamily="monospace" fill="#94a3b8">
                  {t("Arraste para girar a hélice", "Drag to rotate helix")}
                </text>
                <text x="12" y="220" fontSize="10" fontFamily="monospace" fill="#7dd3fc">
                  t ∈ [{show3(helixGeometry.tStart)}, {show3(helixGeometry.tEnd)}] · Δz = {show4(helixGeometry.deltaZ)}
                </text>
              </svg>
            </div>

            {/* Simultaneous Length, Phase & Height Readouts */}
            <div className="sl-kv-grid">
              <div className="sl-kv">
                <small>{t("Corda d = k√2 (arco projetado)", "Chord d = k√2 (projected arc)")}</small>
                <strong>
                  {activeLayer.exactLengthLabel} ≈ {show4(liveSelected?.chordLength ?? activeLayer.chordLength)}
                </strong>
              </div>
              <div className="sl-kv">
                <small>{t("Poligonal 2k · Hélice 3D", "Polygonal 2k · 3D Helix")}</small>
                <strong>
                  {show3(activeLayer.polygonalLength)} · {show4(activeLayer.helixArcLength)}
                </strong>
              </div>
              <div className="sl-kv">
                <small>{t("Fase nascimento 90°k (acum. | mod 360°)", "Birth phase 90°k (accum. | mod 360°)")}</small>
                <strong className="text-amber-300">
                  {show3(shownPhaseBirth)}° | {show3(shownPhaseBirthMod)}°
                </strong>
              </div>
              <div className="sl-kv">
                <small>{t("Zero universal 90°b (acum. | mod 360°)", "Universal zero 90°b (accum. | mod 360°)")}</small>
                <strong className="text-violet-300">
                  {show3(shownPhaseUniv)}° | {show3(shownPhaseUnivMod)}°
                </strong>
              </div>
              <div className="sl-kv">
                <small>{t("Altura na hélice (z₋ → z₊ · Δz = k/4)", "Helix height (z₋ → z₊ · Δz = k/4)")}</small>
                <strong>
                  {show3(activeLayer.helixStart.z)} → {show3(activeLayer.helixEnd.z)} (Δz ={" "}
                  {show4(helixGeometry.deltaZ)})
                </strong>
              </div>
              <div className="sl-kv">
                <small>{t("Pontas transportadas V(r₋), V(r₊)", "Transported tips V(r₋), V(r₊)")}</small>
                <strong>
                  ({formatFrac(activeLayer.uFrac)}, {formatFrac(activeLayer.vFrac)}) ↔ (
                  {formatFrac(activeLayer.vFrac)}, {formatFrac(activeLayer.uFrac)})
                </strong>
              </div>
            </div>

            <p className="mt-2 text-[11px] text-slate-400 leading-relaxed">
              {t(
                "Nota geométrica: a fase da hélice (90° por degrau) NÃO é o ângulo central da circunferência diagonal. Quando dois pares compartilham a mesma fase mod 360° (ex.: n = 6, pares 1×6 e 2×3, ambos 90°), a altura Δz = k/4 os distingue na hélice.",
                "Geometric note: helix phase (90° per step) is NOT the central angle of the diagonal circle. When two pairs share the same mod 360° phase (e.g. n = 6, pairs 1×6 and 2×3, both 90°), height Δz = k/4 separates them on the helix."
              )}
            </p>
          </div>

          {/* 2. Distinct Selected Chord vs Selected Circle Inspector (2R² = 4n + kᵢ² + kⱼ²) */}
          <div className="sl-card" data-testid="chord-circle-inspector">
            <div className="sl-card-head">
              <h4>
                {t("Corda selecionada", "Selected chord")} · a = {activeLayer.a}
              </h4>
              <span
                className={`sl-pill ${activeLayer.isDivisor ? "sl-pill-real" : "sl-pill-interp"}`}
              >
                {activeLayer.isDivisor
                  ? activeLayer.rowKind === "lower"
                    ? t("Divisor · fileira x+y=n", "Divisor · row x+y=n")
                    : t("Divisor · fileira x+y=n+1", "Divisor · row x+y=n+1")
                  : t("Intermediária (b fracionário)", "Intermediate (fractional b)")}
              </span>
            </div>

            <div className="sl-kv-grid">
              <div className="sl-kv">
                <small>{t("Par na hipérbole (a, b)", "Hyperbola pair (a, b)")}</small>
                <strong>
                  ({activeLayer.a}, {formatFrac(activeLayer.bFrac)}) · k = {formatFrac(activeLayer.kFrac)}
                </strong>
              </div>
              <div className="sl-kv">
                <small>{t("Ponto médio M = (c, c) ≠ Centro C", "Midpoint M = (c, c) ≠ Center C")}</small>
                <strong>
                  M = ({formatFrac(activeLayer.cFrac)}, {formatFrac(activeLayer.cFrac)})
                </strong>
              </div>
              <div className="sl-kv">
                <small>{t("Índices da escada r₋, r₊", "Staircase indices r₋, r₊")}</small>
                <strong>
                  r₋ = {formatFrac(activeLayer.rMinusFrac)} · r₊ = {formatFrac(activeLayer.rPlusFrac)}
                </strong>
              </div>
              <div className="sl-kv">
                <small>{t("Deslocamento diagonal s = u − a", "Diagonal shift s = u − a")}</small>
                <strong>
                  s = {formatFrac(activeLayer.shiftFrac)} ≈ {show4(activeLayer.shift)}
                </strong>
              </div>
            </div>

            {/* Incident real diagonal circles (shown explicitly without silently picking one!) */}
            <div className="mt-3 pt-3 border-t border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200">
                  {selectedCircle
                    ? t(
                        `Círculo selecionado: linhas (${selectedCircle.a1}, ${selectedCircle.a2})`,
                        `Selected circle: layers (${selectedCircle.a1}, ${selectedCircle.a2})`
                      )
                    : t(
                        `Círculos incidentes na linha a = ${activeLayer.a}`,
                        `Circles incident to layer a = ${activeLayer.a}`
                      )}
                </span>
                {selectedCircle && (
                  <button
                    type="button"
                    className="sl-btn text-[11px]"
                    onClick={() => setSelectedCirclePair(null)}
                  >
                    {t("Limpar círculo", "Clear circle")}
                  </button>
                )}
              </div>

              {!activeLayer.isDivisor ? (
                <p className="text-[11.5px] text-violet-200/90">
                  {t(
                    "Célula intermediária não pertence à lista de círculos diagonais reais (a ∤ n). Ative a visualização 'Raios e ζ(2)' para comparar círculos reais e interpolados.",
                    "Intermediate cell does not belong to real diagonal circles (a ∤ n). Open 'Radii & ζ(2)' to compare real vs interpolated circles."
                  )}
                </p>
              ) : incidentCircles.length === 0 ? (
                <p className="text-[11.5px] text-slate-400">
                  {n === 1
                    ? t("n = 1 possui apenas o ponto (1, 1); não há circunferência diagonal.", "n = 1 has only point (1, 1); no diagonal circle.")
                    : t(`n = ${n} é primo (apenas uma corda canônica); uma circunferência diagonal requer 2 cordas.`, `n = ${n} is prime (only one canonical chord); a diagonal circle requires 2 chords.`)}
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {incidentCircles.map((ci) => {
                    const isSel =
                      selectedCircle?.a1 === ci.a1 && selectedCircle?.a2 === ci.a2;
                    return (
                      <button
                        key={`inc-${ci.a1}-${ci.a2}`}
                        type="button"
                        className="sl-btn"
                        aria-pressed={isSel}
                        onClick={() => selectCirclePair(ci.a1, ci.a2)}
                      >
                        ({ci.a1}, {ci.a2}) · R²={formatFrac(ci.r2Frac)}
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedCircle && (
                <div
                  className="mt-2 p-2.5 rounded-lg bg-cyan-950/35 border border-cyan-500/40 space-y-1.5 text-xs"
                  data-testid="selected-circle-formula"
                >
                  <MathView
                    math={`2R^2 = 4n + k_{${selectedCircle.a1}}^2 + k_{${selectedCircle.a2}}^2 = ${formatFrac(selectedCircle.twoR2Frac)} \\implies R^2 = ${formatFrac(selectedCircle.r2Frac)} \\approx ${show4(selectedCircle.r2)}`}
                    className="text-cyan-100 text-xs"
                  />
                  <div className="font-mono text-[11px] text-slate-300 flex flex-wrap gap-x-4 gap-y-1">
                    <span>
                      Centro C = ({formatFrac(selectedCircle.hFrac)},{" "}
                      {formatFrac(selectedCircle.hFrac)})
                    </span>
                    <span>R ≈ {show4(selectedCircle.r)}</span>
                    <span className="text-emerald-300">
                      {selectedCircle.identityVerified ? "✓ BigInt" : "✗"}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Synchronized Bidirectional Arithmetic Table BELOW the Radii + Consecutive Comparison */}
      <div className="sl-bottom-grid">
        {/* Synchronized Arithmetic Table */}
        <div className="sl-card" data-testid="synchronized-arithmetic-table">
          <div className="sl-card-head">
            <h4>
              {t(
                "Tabela aritmética sincronizada (seleção bidirecional por (n, a))",
                "Synchronized arithmetic table (bidirectional (n, a) selection)"
              )}
            </h4>
            <span className="font-mono text-[11px] text-slate-400">
              {t("Setas do teclado navegam · Enter seleciona", "Arrow keys navigate · Enter selects")}
            </span>
          </div>

          <div className="sl-table-scroll">
            <table className="sl-arith-table">
              <thead>
                <tr>
                  <th>a \ n</th>
                  {tableCols.map((colM) => (
                    <th key={colM} className={colM === n ? "sl-col-active text-amber-300" : ""}>
                      <button
                        type="button"
                        className="cursor-pointer bg-transparent border-0 text-inherit font-bold"
                        onClick={() => selectNatural(colM)}
                      >
                        {colM}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRows.map((rowA) => {
                  const isCircleRow =
                    selectedCircle?.a1 === rowA || selectedCircle?.a2 === rowA;
                  return (
                    <tr key={rowA} className={isCircleRow ? "sl-row-circle-hit" : ""}>
                      <th scope="row">
                        a={rowA}
                        {isCircleRow ? " ●" : ""}
                      </th>
                      {tableCols.map((colM) => {
                        const born = colM >= rowA * rowA;
                        const isDiv = born && colM % rowA === 0;
                        const cellItem = born
                          ? evaluateStaircaseLayer(colM, rowA, null)
                          : null;
                        const isSelected = colM === n && rowA === activeLayer.a;
                        const isCircleCell = colM === n && isCircleRow;

                        const showCellContent = isDiv || (born && revealIntermediate);
                        const cellClass = [
                          "sl-table-cell",
                          isDiv
                            ? "sl-cell-divisor"
                            : showCellContent
                            ? "sl-cell-intermediate"
                            : "sl-cell-empty",
                          isSelected ? "sl-cell-selected" : "",
                          isCircleCell ? "sl-cell-circle-member" : "",
                        ]
                          .filter(Boolean)
                          .join(" ");

                        return (
                          <td key={`${colM}-${rowA}`} className={colM === n ? "sl-col-active" : ""}>
                            <button
                              ref={(el) => {
                                const key = `${colM}:${rowA}`;
                                if (el) tableCellsRef.current.set(key, el);
                                else tableCellsRef.current.delete(key);
                              }}
                              type="button"
                              className={cellClass}
                              disabled={!born || (!isDiv && !revealIntermediate)}
                              aria-pressed={isSelected}
                              data-testid={`arith-cell-${colM}-${rowA}`}
                              onKeyDown={(e) => handleTableKeyDown(e, colM, rowA)}
                              onClick={() => {
                                selectNatural(colM);
                                setSelectedLayerA(rowA);
                                setSelectedCirclePair((prev) =>
                                  colM === n && prev && (prev[0] === rowA || prev[1] === rowA)
                                    ? prev
                                    : null
                                );
                              }}
                            >
                              {!born ? (
                                <span>·</span>
                              ) : isDiv && cellItem ? (
                                <>
                                  <span>
                                    {cellItem.cardinalArrow} {formatFrac(cellItem.bFrac)}
                                  </span>
                                  <small>{cellItem.exactLengthLabel}</small>
                                </>
                              ) : revealIntermediate && cellItem ? (
                                <>
                                  <span>{formatFrac(cellItem.bFrac)}</span>
                                  <small>
                                    {show3(
                                      phaseRef === "birth"
                                        ? cellItem.birthPhaseMod360
                                        : cellItem.universalPhaseMod360
                                    )}
                                    °
                                  </small>
                                </>
                              ) : (
                                <span>—</span>
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Consecutive Natural Comparison Panel: n vs n + 1 */}
        <div className="sl-card" data-testid="consecutive-comparison-panel">
          <div className="sl-card-head">
            <h4>
              {t(`Comparação consecutiva: n = ${n} → ${n + 1}`, `Consecutive comparison: n = ${n} → ${n + 1}`)}
            </h4>
            <button
              type="button"
              className="sl-btn sl-btn-amber"
              onClick={() => selectNatural(n + 1)}
            >
              {t(`Ir para ${n + 1}`, `Go to ${n + 1}`)} →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="sl-comp-table">
              <thead>
                <tr>
                  <th>a</th>
                  <th>n={n}</th>
                  <th>n={n + 1}</th>
                  <th>{t("Fase 90°k", "Phase 90°k")}</th>
                  <th>{t("Transição", "Transition")}</th>
                </tr>
              </thead>
              <tbody>
                {comparison.rows.map((row) => (
                  <tr
                    key={row.a}
                    className={row.a === activeLayer.a ? "bg-amber-500/10" : ""}
                    style={{ cursor: "pointer" }}
                    onClick={() => {
                      if (row.atN && (row.atN.isDivisor || revealIntermediate)) {
                        selectChordLayer(row.a);
                      } else if (row.atN && !row.atN.isDivisor) {
                        setRevealIntermediate(true);
                        selectChordLayer(row.a);
                      }
                    }}
                  >
                    <td className="font-bold text-cyan-200">a={row.a}</td>
                    <td>
                      {row.atN ? (
                        <span className={row.atN.isDivisor ? "text-amber-200" : "text-violet-300"}>
                          {row.atN.exactLengthLabel}
                        </span>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={row.atNext.isDivisor ? "text-emerald-300 font-semibold" : "text-violet-300"}
                      >
                        {row.atNext.exactLengthLabel}
                      </span>
                    </td>
                    <td>
                      {row.atN ? `${show3(row.atN.birthPhaseDeg)}° → ` : ""}
                      {show3(row.atNext.birthPhaseDeg)}°
                    </td>
                    <td>
                      {row.isNewBirth ? (
                        <span className="sl-pill sl-pill-birth">{t("Nasce", "Born")}</span>
                      ) : row.locksInAtNext ? (
                        <span className="sl-pill sl-pill-lock">{t("Trava no vértice", "Locks vertex")}</span>
                      ) : row.leavesAtNext ? (
                        <span className="sl-pill sl-pill-leave">{t("Sai do vértice", "Leaves vertex")}</span>
                      ) : (
                        <span className="text-slate-400 text-[11px]">
                          +{show3(row.deltaBirthPhaseDeg)}°
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            {t(
              `Exemplo-chave (20 → 21): a camada 3 passa de intermediária (11√2/3, 330°) para vértice exato em 21 (4√2, 360°), enquanto as camadas 2 e 4 deixam os vértices.`,
              `Key example (20 → 21): layer 3 moves from intermediate (11√2/3, 330°) to an exact vertex at 21 (4√2, 360°), while layers 2 and 4 leave vertices.`
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
