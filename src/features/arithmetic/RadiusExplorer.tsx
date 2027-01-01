import { TrapezoidExplorer } from "./TrapezoidExplorer";
import { StaircaseLayersExplorer } from "./StaircaseLayersExplorer";
import { RadiusZetaPanel } from "./RadiusZetaPanel";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CanonicalDivisorPair as Pair } from "../../math/arithmeticGeometry";
import { diagonalCircles, type DiagonalCircle as Circle } from "../../math/diagonalCircles";
import { mod360 } from "../../math/staircaseHelix";
import {
  getConstantKFamily,
  getSqrt2Representation,
  getSymmetricChords,
  type SymmetricChord,
} from "../../math/symmetricChords";
import { MathView } from "../../components/MathView";
import { Icon, Tool } from "./GeometryControls";
import { RadiusPlot, type RadiusPlotLayers } from "./RadiusPlot";

interface Props {
  n: number;
  pairs: Pair[];
  selectNatural: (n: number) => void;
  en: boolean;
  onOpenInterference?: () => void;
  onOpenPendulumZeta?: (n: number, count?: number) => void;
}

const PAGE = 5;
const pairText = (p: Pair) => `${p.d} × ${p.dBar}`;
const both = (c: Circle) => `${pairText(c.a)}  |  ${pairText(c.b)}`;

type RadiusSubView = "radii" | "trapezoids" | "staircase" | "zeta";

export function RadiusExplorer({
  n,
  pairs,
  selectNatural,
  en,
  onOpenInterference,
  onOpenPendulumZeta,
}: Props) {
  const [subView, setSubView] = useState<RadiusSubView>(() => {
    if (typeof window === "undefined") return "radii";
    const view = new URLSearchParams(window.location.hash.split("?")[1]).get("view");
    if (view === "escada" || view === "staircase") return "staircase";
    if (view === "zeta") return "zeta";
    if (view === "trapezios" || view === "trapezoids") return "trapezoids";
    return "radii";
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.history?.replaceState) return;
    const section = window.location.hash.split("?")[0];
    if (section !== "#raios") return;
    const suffix =
      subView === "staircase"
        ? "&view=escada"
        : subView === "zeta"
        ? "&view=zeta"
        : subView === "trapezoids"
        ? "&view=trapezios"
        : "";
    const targetHash = `#raios?n=${n}${suffix}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(window.history.state, "", targetHash);
    }
  }, [n, subView]);
  const [pinned, setPinned] = useState<Circle | null>(null);
  const [soloCircle, setSoloCircle] = useState(false);
  const [isolateChord, setIsolateChord] = useState(false);
  const [labels, setLabels] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [selection, setSelection] = useState({ n, filter: -1, index: 0 });
  const current = selection.n === n ? selection : { n, filter: -1, index: 0 };
  if (current !== selection) setSelection(current);
  const { filter, index } = current;

  const chords = useMemo(() => getSymmetricChords(n, pairs), [n, pairs]);
  const full = useMemo(() => diagonalCircles(pairs), [pairs]);
  const hasCircles = full.length > 0;
  const family = useMemo(
    () => (filter < 0 ? full : full.filter((c) => c.a.index === filter || c.b.index === filter)),
    [full, filter]
  );
  const circle: Circle | null = family[index] ?? null;

  const [selectedChordIdx, setSelectedChordIdx] = useState<number>(0);
  const [hoveredChordIdx, setHoveredChordIdx] = useState<number | null>(null);
  const [layers, setLayers] = useState<RadiusPlotLayers>({
    minimumRadius: true,
    circles: true,
    chords: true,
    points: true,
    lengths: true,
    extendedLength: false,
    midpoints: false,
    pythagoras: false,
    pythagorasMirror: false,
    hyperbola: true,
    diagonal: true,
  });

  // Expandable "Naturals in units of √2" section state
  const [constantK, setConstantK] = useState<number>(1);
  const [animatingN, setAnimatingN] = useState<boolean>(false);

  useEffect(() => {
    setSelectedChordIdx(0);
    setHoveredChordIdx(null);
    setIsolateChord(false);
  }, [n]);

  // Smooth optional stepping animation for n -> n + 1 in the √2 explorer
  useEffect(() => {
    if (!animatingN) return;
    const id = window.setInterval(() => {
      selectNatural(n >= 60 ? 1 : n + 1);
    }, 950);
    return () => window.clearInterval(id);
  }, [animatingN, n, selectNatural]);

  useEffect(() => {
    if (!expanded) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [expanded]);

  const activeChord: SymmetricChord | null =
    chords.find((c) => c.pairIndex === selectedChordIdx) ?? chords[0] ?? null;

  // Automatically display midpoint M for primes / n=1 so M = (c, c) is immediately visible!
  const effectiveLayers: RadiusPlotLayers = useMemo(
    () => ({
      ...layers,
      midpoints: layers.midpoints || !hasCircles,
    }),
    [layers, hasCircles]
  );

  const isPinned =
    !!pinned &&
    !!circle &&
    pinned.a.n === n &&
    pinned.a.index === circle.a.index &&
    pinned.b.index === circle.b.index;
  const reference = isPinned ? null : pinned;
  const plot = useRef<SVGSVGElement>(null);
  const start = Math.floor(index / PAGE) * PAGE;
  const t = (pt: string, english: string) => (en ? english : pt);

  const fmt = useMemo(
    () =>
      new Intl.NumberFormat(en ? "en-US" : "pt-BR", {
        useGrouping: false,
        maximumFractionDigits: 6,
      }),
    [en]
  );
  const fmt3 = useMemo(
    () =>
      new Intl.NumberFormat(en ? "en-US" : "pt-BR", {
        useGrouping: false,
        maximumFractionDigits: 3,
      }),
    [en]
  );
  const show = (num: number) => fmt3.format(num);
  const show6 = (num: number) => fmt.format(num);
  const coordPair = (x: number, y: number) =>
    `(${show(x)}${!en && (x % 1 || y % 1) ? "; " : ", "}${show(y)})`;
  const select = (nextIndex: number) => setSelection({ n, filter, index: nextIndex });

  const largest = family[family.length - 1];
  const profile = useMemo(() => {
    if (family.length <= PAGE || !largest) return "";
    const max = largest.r;
    return family
      .map((c, i) => {
        const x = ((i * 300) / (family.length - 1)).toFixed(3);
        const y = (46 - (42 * c.r) / max).toFixed(3);
        return `${i ? "L" : "M"}${x},${y}`;
      })
      .join("");
  }, [family, largest]);

  const sampled = !soloCircle && family.length > 120;
  const displayedCircles = useMemo(() => {
    if (!hasCircles) return [];
    if (soloCircle) return circle ? [circle] : [];
    if (!sampled) return family;
    return Array.from({ length: 120 }, (_, i) =>
      family[Math.round((i * (family.length - 1)) / 119)]
    );
  }, [hasCircles, sampled, circle, family, soloCircle]);

  const sqrt2Info = useMemo(() => getSqrt2Representation(n), [n]);
  const constantKMembers = useMemo(() => getConstantKFamily(constantK, 8), [constantK]);

  function saveSVG() {
    if (!plot.current) return;
    const svg = plot.current.cloneNode(true) as SVGSVGElement;
    svg.setAttribute("width", String(plot.current.viewBox.baseVal.width));
    svg.setAttribute("height", String(plot.current.viewBox.baseVal.height));
    const xml = new XMLSerializer().serializeToString(svg);
    const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `cordas-raios-n${n}.svg`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function savePNG() {
    if (!plot.current) return;
    const svg = plot.current.cloneNode(true) as SVGSVGElement;
    const vb = plot.current.viewBox.baseVal;
    const w = Math.max(400, Math.round(vb.width || 680));
    const h = Math.max(300, Math.round(vb.height || 510));
    svg.setAttribute("width", String(w));
    svg.setAttribute("height", String(h));
    const xml = new XMLSerializer().serializeToString(svg);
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
        const pngUrl = canvas.toDataURL("image/png");
        const a = document.createElement("a");
        a.href = pngUrl;
        a.download = `cordas-raios-n${n}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  const toggleLayer = (key: keyof RadiusPlotLayers) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const digits = (c: Circle) => `√${show(c.r2)}`;
  const chordNoun = hasCircles
    ? t("Cordas simétricas", "Symmetric chords")
    : t("Segmento simétrico", "Symmetric segment");
  const preview = chords.find(ch => ch.pairIndex === hoveredChordIdx) ?? activeChord;
  const graphTitle = circle
    ? `n = ${n} · ${both(circle)} · C = ${coordPair(circle.h, circle.h)} · r = ${digits(circle)}`
    : activeChord
    ? `n = ${n} · (${activeChord.a}, ${activeChord.b}) ↔ (${activeChord.b}, ${activeChord.a}) · d = ${activeChord.exactLabel}`
    : `n = ${n}`;

  if (subView === "trapezoids") {
    return (
      <TrapezoidExplorer
        n={n}
        en={en}
        selectNatural={selectNatural}
        back={() => setSubView("radii")}
      />
    );
  }
  if (subView === "staircase") {
    return (
      <StaircaseLayersExplorer
        n={n}
        en={en}
        selectNatural={selectNatural}
        back={() => setSubView("radii")}
        onOpenRadiusZeta={() => setSubView("zeta")}
        onOpenPendulumZeta={onOpenPendulumZeta}
      />
    );
  }
  if (subView === "zeta") {
    return (
      <RadiusZetaPanel
        n={n}
        en={en}
        back={() => setSubView("radii")}
        onOpenStaircase={() => setSubView("staircase")}
        onOpenPendulumZeta={onOpenPendulumZeta}
      />
    );
  }
  return (
    <div className={`rx${expanded ? " rx-expanded" : ""}`} data-testid="radius-explorer">
      {/* LEFT STAGE: 1:1 Conformal Plot + Layer Checkboxes + Naturals in √2 Expandable Section */}
      <div className="space-y-4 min-w-0">
        <section className="rx-stage" aria-label={t("Circunferências diagonais e cordas simétricas", "Diagonal circles and symmetric chords")}>
          <div className="rx-tools">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="open-staircase-layers"
                className="rounded-md border border-amber-500/60 bg-amber-950/50 text-amber-200 hover:bg-amber-900/50 px-3 py-2 text-xs font-semibold cursor-pointer transition"
                onClick={() => {
                  setAnimatingN(false);
                  setExpanded(false);
                  setSubView("staircase");
                }}
              >
                {t("Escada e camadas", "Staircase & layers")}
              </button>
              <button
                type="button"
                data-testid="open-radius-zeta"
                className="rounded-md border border-emerald-500/60 bg-emerald-950/50 text-emerald-200 hover:bg-emerald-900/50 px-3 py-2 text-xs font-semibold cursor-pointer transition"
                onClick={() => {
                  setAnimatingN(false);
                  setExpanded(false);
                  setSubView("zeta");
                }}
              >
                {t("Raios e ζ(2)", "Radii & ζ(2)")}
              </button>
              <button type="button" className="rounded-md border border-cyan-600/60 bg-cyan-950/60 text-cyan-200 px-3 py-2 text-xs cursor-pointer"
                onClick={() => { setAnimatingN(false); setExpanded(false); setSubView("trapezoids"); }}>
                {t("Trapézios multiplicativos", "Multiplicative trapezoids")}
              </button>
              {hasCircles ? (
                <div className="geo-switch">
                  <button type="button" aria-pressed={!soloCircle} onClick={() => setSoloCircle(false)}>
                    {t("Família", "Family")}
                  </button>
                  <button type="button" aria-pressed={soloCircle} onClick={() => setSoloCircle(true)}>
                    {t("Isolar círculo", "Isolate circle")}
                  </button>
                </div>
              ) : (
                <span className="text-xs font-mono text-amber-300 px-2 py-0.5 rounded bg-amber-500/12 border border-amber-500/35">
                  {n === 1
                    ? t("n = 1 · Ponto (1, 1) · d = 0", "n = 1 · Point (1, 1) · d = 0")
                    : t(`Primo n = ${n} · Segmento simétrico`, `Prime n = ${n} · Symmetric segment`)}
                </span>
              )}
              <button
                type="button"
                aria-pressed={isolateChord}
                onClick={() => setIsolateChord((v) => !v)}
                className={`px-2 py-1 rounded-md border text-xs font-mono cursor-pointer transition ${
                  isolateChord
                    ? "bg-amber-500/20 text-amber-200 border-amber-400/60 font-semibold"
                    : "bg-slate-900/70 text-slate-300 border-slate-800 hover:border-slate-600"
                }`}
              >
                {t("Isolar corda", "Isolate chord")}
              </button>
            </div>

            <div className="rx-actions">
              {circle && (
                <Tool
                  icon="pin"
                  label={pinned ? t("Desafixar referência", "Unpin reference") : t("Fixar para comparar", "Pin to compare")}
                  pressed={!!pinned}
                  onClick={() => setPinned(pinned ? null : circle)}
                >
                  <span>{pinned ? t("Desafixar", "Unpin") : t("Fixar", "Pin")}</span>
                </Tool>
              )}
              <Tool icon="save" label={t("Exportar SVG", "Export SVG")} onClick={saveSVG}>
                <span>SVG</span>
              </Tool>
              <Tool icon="save" label={t("Exportar PNG", "Export PNG")} onClick={savePNG}>
                <span>PNG</span>
              </Tool>
              <Tool
                icon={expanded ? "collapse" : "expand"}
                label={expanded ? t("Recolher", "Collapse") : t("Tela cheia", "Fullscreen")}
                onClick={() => setExpanded(!expanded)}
              />
            </div>
          </div>

          <RadiusPlot
            n={n}
            circles={displayedCircles}
            selected={circle}
            reference={reference}
            chords={chords}
            selectedChordIndex={activeChord?.pairIndex ?? null}
            hoveredChordIndex={hoveredChordIdx}
            isolateChord={isolateChord}
            layers={effectiveLayers}
            svgRef={plot}
            labels={labels}
            en={en}
            title={graphTitle}
            onSelectCircle={(c) => select(family.indexOf(c))}
            onSelectChord={(idx) => setSelectedChordIdx(idx)}
            onHoverChord={(idx) => setHoveredChordIdx(idx)}
          />

          <div className="flex flex-wrap justify-between gap-2 px-3 py-2 text-xs text-slate-400">
            <span>{t("Roda para zoom · Arraste para mover · Clique duplo para enquadrar",
              "Wheel to zoom · Drag to pan · Double-click to fit")}</span>
            {layers.extendedLength && preview && (
              <strong className="font-mono text-yellow-300">
                {preview.isDegenerate ? t("Tangente", "Tangent") : coordPair(preview.a, preview.b)}
                {" · "}x + y = {preview.a + preview.b}
                {" · "}L = {preview.a + preview.b}√2 ≈ {show6((preview.a + preview.b) * Math.SQRT2)}
              </strong>
            )}
          </div>
          {layers.minimumRadius && preview && (
            <div className="mt-2 rounded-lg border border-emerald-400/25 bg-slate-950/70 p-3 text-xs leading-relaxed text-slate-300" data-testid="minimum-radius">
              <div className="flex flex-wrap justify-between gap-2 font-mono">
                <strong className="text-emerald-300">OP = √{2*n} ≈ {show6(Math.sqrt(2*n))}</strong>
                <span className="text-amber-300">({preview.a}, {preview.b}) · d = {preview.exactLabel}</span>
              </div>
              <p className="my-1">{t(
                "P = (√n, √n) é o ponto da hipérbole positiva mais próximo da origem O. Ao trocar de par, OP permanece fixo.",
                "P = (√n, √n) is the closest point on the positive hyperbola to the origin O. OP stays fixed when you switch pairs."
              )}</p>
              <div className="font-mono text-violet-200">
                OM² = OP² + (d/2)² · {show(2 * preview.c ** 2)} = {show(2*n)} + {show(preview.k ** 2 / 2)}
              </div>
              <span>{preview.isDegenerate
                ? t("M coincide com P e a corda tem comprimento zero.", "M coincides with P and the chord has zero length.")
                : t("M é o ponto médio da corda.", "M is the chord midpoint.")}</span>
            </div>
          )}

          {/* Independent Layer Checkboxes (Section 6) */}
          <div className="rx-legend">
            <label>
              <input type="checkbox" checked={layers.minimumRadius} onChange={() => toggleLayer("minimumRadius")} />
              <span className="text-emerald-300">{t("Raio mínimo", "Minimum radius")} √(2n)</span>
            </label>
            {hasCircles && (
              <label>
                <input
                  type="checkbox"
                  checked={layers.circles}
                  onChange={() => toggleLayer("circles")}
                />
                {t("Circunferências", "Circles")}
              </label>
            )}
            <label>
              <input type="checkbox" checked={layers.chords} onChange={() => toggleLayer("chords")} />
              {hasCircles ? t("Cordas", "Chords") : t("Segmento", "Segment")}
            </label>
            <label>
              <input type="checkbox" checked={layers.points} onChange={() => toggleLayer("points")} />
              {t("Pontos", "Points")}
            </label>
            <label>
              <input type="checkbox" checked={layers.lengths} onChange={() => toggleLayer("lengths")} />
              {t("Comprimentos", "Lengths")}
            </label>
            <label>
              <input type="checkbox" checked={layers.extendedLength} onChange={() => toggleLayer("extendedLength")} />
              <span className="text-yellow-300">{t("Comprimento prolongado", "Extended length")}</span>
            </label>
            <label>
              <input
                type="checkbox"
                checked={effectiveLayers.midpoints}
                onChange={() => toggleLayer("midpoints")}
              />
              {t("Pontos médios", "Midpoints")}
            </label>
            <label>
              <input
                type="checkbox"
                checked={layers.pythagoras}
                onChange={() => toggleLayer("pythagoras")}
              />
              {t("Triângulo pitagórico", "Pythagorean triangle")}
            </label>
            {layers.pythagoras && (
              <button
                type="button"
                onClick={() => toggleLayer("pythagorasMirror")}
                className="px-1.5 py-0.5 rounded bg-indigo-500/20 border border-indigo-400/50 text-indigo-200 text-[11px] font-mono cursor-pointer"
              >
                {layers.pythagorasMirror ? "P=(b,b)" : "P=(a,a)"}
              </button>
            )}
            <label>
              <input type="checkbox" checked={layers.hyperbola} onChange={() => toggleLayer("hyperbola")} />
              xy = {n}
            </label>
            <label>
              <input type="checkbox" checked={layers.diagonal} onChange={() => toggleLayer("diagonal")} />
              {t("Diagonal", "Diagonal")}
            </label>
            <label>
              <input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} />
              {t("Rótulos", "Labels")}
            </label>
            {sampled && (
              <span className="rx-sample">
                {t("Amostra de fundo", "Background sample")} · 120 / {family.length}
              </span>
            )}
          </div>

          {pinned && circle && (
            <div className="rx-reference">
              <span>
                n = {pinned.a.n} · C = {coordPair(pinned.h, pinned.h)} · r = {digits(pinned)}
              </span>
              <span>
                {isPinned
                  ? t("Escolha outro raio ou número para comparar.", "Choose another radius or number to compare.")
                  : `${pinned.h === circle.h ? t("Mesmo centro · ", "Same centre · ") : ""}Δr ≈ ${show(circle.r - pinned.r)}`}
              </span>
            </div>
          )}
        </section>

        {/* Expandable Section 5: "Os naturais em unidades de √2" */}
        <details
          open
          className="bg-[#0e1521] border border-[#233044] rounded-xl p-4 space-y-3 text-xs"
          data-testid="sqrt2-naturals-section"
        >
          <summary className="flex items-center justify-between cursor-pointer font-semibold text-sm text-slate-100 select-none">
            <span>{t("Os naturais em unidades de √2", "Natural numbers in units of √2")}</span>
            <span className="font-mono text-xs text-amber-300">
              D({n}) = {sqrt2Info.DnExact} ≈ {show6(sqrt2Info.Dn)}
            </span>
          </summary>

          <div className="pt-2 space-y-3 border-t border-slate-800/80">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <MathView
                math={`D(n) = (n-1)\\sqrt{2}, \\quad D(n+1) = D(n) + \\sqrt{2}, \\quad n = 1 + \\frac{D(n)}{\\sqrt{2}}`}
                className="text-amber-200 text-xs"
              />
              <div className="flex items-center gap-1.5 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setAnimatingN(false);
                    selectNatural(Math.max(1, n - 1));
                  }}
                  className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 hover:border-cyan-400 cursor-pointer"
                >
                  ← n−1
                </button>
                <span className="px-2 py-1 rounded bg-amber-500/15 border border-amber-500/40 text-amber-200 font-bold">
                  n = {n}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAnimatingN(false);
                    selectNatural(n + 1);
                  }}
                  className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 hover:border-cyan-400 cursor-pointer"
                >
                  n+1 →
                </button>
                <button
                  type="button"
                  onClick={() => setAnimatingN((v) => !v)}
                  className={`px-2 py-1 rounded border cursor-pointer ${
                    animatingN
                      ? "bg-teal-500/20 border-teal-400/60 text-teal-200 font-semibold"
                      : "bg-slate-900 border-slate-700 text-slate-300 hover:border-teal-400"
                  }`}
                >
                  {animatingN ? t("⏸ Pausar", "⏸ Pause") : t("▶ Animar n", "▶ Animate n")}
                </button>
              </div>
            </div>

            {/* Visual growth bar: outermost chord grows by exactly +√2 at each increment of n */}
            <div className="bg-slate-950/75 border border-slate-800 rounded-lg p-2.5 space-y-1.5 font-mono text-[11px]">
              <div className="flex items-center justify-between text-slate-400">
                <span>
                  {t(
                    `Maior corda (1, ${n}) ↔ (${n}, 1): ${sqrt2Info.kMax} unidades de √2`,
                    `Outermost chord (1, ${n}) ↔ (${n}, 1): ${sqrt2Info.kMax} units of √2`
                  )}
                </span>
                <span className="text-emerald-300">
                  D({n + 1}) − D({n}) = √2 ≈ {Math.SQRT2.toFixed(6)}
                </span>
              </div>
              <div className="flex items-center gap-0.5 h-3 overflow-hidden rounded bg-slate-900 p-0.5">
                {Array.from({ length: Math.min(sqrt2Info.kMax, 40) }, (_, idx) => (
                  <span
                    key={idx}
                    className={`h-full flex-1 rounded-xs ${
                      idx === Math.min(sqrt2Info.kMax, 40) - 1 ? "bg-amber-300" : "bg-amber-500/65"
                    }`}
                  />
                ))}
                {sqrt2Info.kMax === 0 && (
                  <span className="text-[10px] text-slate-500 px-1">0 · √2 (n = 1)</span>
                )}
              </div>
            </div>

            {/* Constant-k Family Explorer: k = |b - a|, d = k√2, n = a(a + k) */}
            <div className="space-y-2 font-mono text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-300">
                  {t("Famílias de comprimento constante", "Constant-length families")}:{" "}
                  <strong className="text-cyan-300">k = |b − a|</strong>,{" "}
                  <strong className="text-amber-300">d = k√2</strong>,{" "}
                  <strong className="text-teal-300">n = a(a + k)</strong>
                </span>
                <div className="flex items-center gap-1">
                  {[0, 1, 2, 3, 4, 5].map((kv) => (
                    <button
                      key={kv}
                      type="button"
                      onClick={() => setConstantK(kv)}
                      className={`px-2 py-0.5 rounded border cursor-pointer ${
                        constantK === kv
                          ? "bg-amber-500/20 border-amber-400/60 text-amber-200 font-bold"
                          : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      k={kv}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {constantKMembers.map((m) => (
                  <button
                    key={m.n}
                    type="button"
                    onClick={() => selectNatural(m.n)}
                    className={`px-2 py-1 rounded border cursor-pointer transition ${
                      m.n === n
                        ? "bg-cyan-500/25 border-cyan-400 text-white font-bold"
                        : "bg-slate-950/80 border-slate-800 text-slate-300 hover:border-amber-400/50"
                    }`}
                    title={`(${m.a}, ${m.b}) → d = ${m.exactLength}`}
                  >
                    {m.n}{" "}
                    <span className="text-[10px] text-slate-500">
                      ({m.a}×{m.b})
                    </span>
                  </button>
                ))}
                <span className="text-[10.5px] text-slate-500 ml-1">
                  {constantK === 0
                    ? t("→ quadrados perfeitos (d = 0)", "→ perfect squares (d = 0)")
                    : `→ d = ${constantK === 1 ? "√2" : `${constantK}√2`}`}
                </span>
              </div>
            </div>
          </div>
        </details>
      </div>

      {/* RIGHT SIDE PANEL: Chords List + Fundamental Identity n = c² - d²/8 + Diagonal Circles Panel */}
      <div className="rx-side">
        {/* 1. Symmetric Chords / Symmetric Segment Panel (Sections 1, 2, 6) */}
        <section className="rx-distribution" aria-label={chordNoun} data-testid="chord-list-panel">
          <div className="rx-heading">
            <h3>{chordNoun}</h3>
            <span>
              {chords.length} {chords.length === 1 ? t("par", "pair") : t("pares", "pairs")}
            </span>
          </div>

          {!hasCircles && (
            <p className="mt-2 text-xs text-slate-400 leading-relaxed bg-slate-950/70 border border-slate-800/90 rounded-lg px-2.5 py-2">
              {n === 1
                ? t(
                    "Para n = 1, o único divisor produz o ponto (1, 1) sobre a diagonal y = x com distância zero. Não há circunferência diagonal.",
                    "For n = 1, the sole divisor gives point (1, 1) on diagonal y = x with zero length. No diagonal circle exists."
                  )
                : t(
                    `Como ${n} é primo, há apenas o par (1, ${n}). Uma circunferência diagonal exige dois pares distintos de fatores; por isso não há círculo diagonal. O raio mínimo da hipérbole continua definido.`,
                    `Since ${n} is prime, only pair (1, ${n}) exists. A diagonal circle requires two distinct factor pairs, so there is no diagonal circle. The minimum radius of the hyperbola is still defined.`
                  )}
            </p>
          )}

          <div className="mt-3 space-y-1.5 font-mono text-xs max-h-64 overflow-y-auto pr-0.5">
            {chords.map((ch) => {
              const isSel = activeChord?.pairIndex === ch.pairIndex;
              const isCircleGenerator =
                !!circle && (circle.a.d === ch.a || circle.b.d === ch.a);
              const birthDeg = 90 * ch.k;
              const univDeg = 90 * ch.b;
              return (
                <button
                  key={`${ch.a}-${ch.b}`}
                  type="button"
                  onMouseEnter={() => setHoveredChordIdx(ch.pairIndex)}
                  onMouseLeave={() => setHoveredChordIdx(null)}
                  onClick={() => setSelectedChordIdx(ch.pairIndex)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg border cursor-pointer transition space-y-1 ${
                    isSel
                      ? "bg-amber-500/15 border-amber-400/60 text-amber-100"
                      : isCircleGenerator
                      ? "bg-cyan-500/10 border-cyan-400/55 text-cyan-100"
                      : "bg-slate-950/65 border-slate-800/80 text-slate-300 hover:border-amber-500/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      a={ch.a} · ({ch.a}, {ch.b}){ch.isDegenerate ? "" : ` ↔ (${ch.b}, ${ch.a})`}
                    </span>
                    <span className="text-amber-300 font-bold">{ch.exactLabel}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[10.5px] text-slate-400">
                    <span>
                      k={ch.k} · 90°k={birthDeg}° ({mod360(birthDeg)}°) · 90°b={mod360(univDeg)}°
                    </span>
                    <span className="text-violet-300">M={coordPair(ch.c, ch.c)}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 flex items-center justify-between gap-2">
                    <span>
                      {n} = {show(ch.c)}² − ({ch.exactLabel})²/8 = {show(ch.cSquared)} − {show(ch.dSquaredOver8)}
                    </span>
                    {isCircleGenerator && (
                      <span className="text-cyan-300 font-semibold">
                        ● {t("gera círculo", "circle layer")}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Incident circles for the selected chord (explicitly listed without silently overriding) */}
          {activeChord && hasCircles && (() => {
            const incident = full.filter(
              (c) => c.a.d === activeChord.a || c.b.d === activeChord.a
            );
            if (incident.length === 0) return null;
            return (
              <div className="mt-2.5 p-2 rounded-lg bg-slate-950/70 border border-slate-800/90 space-y-1.5 text-[11px]">
                <div className="text-slate-300 font-medium">
                  {t(
                    `Círculos incidentes na linha a = ${activeChord.a} (${incident.length}):`,
                    `Circles incident to layer a = ${activeChord.a} (${incident.length}):`
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  {incident.slice(0, 8).map((inc) => {
                    const isCurrent = circle === inc;
                    const idxInFamily = family.indexOf(inc);
                    return (
                      <button
                        key={`inc-rx-${inc.a.d}-${inc.b.d}`}
                        type="button"
                        onClick={() => {
                          if (idxInFamily >= 0) select(idxInFamily);
                          else setSelection({ n, filter: -1, index: full.indexOf(inc) });
                        }}
                        className={`px-1.5 py-0.5 rounded border font-mono text-[10.5px] cursor-pointer ${
                          isCurrent
                            ? "bg-cyan-500/20 border-cyan-400 text-cyan-200 font-semibold"
                            : "bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-400/60"
                        }`}
                      >
                        ({inc.a.d},{inc.b.d}) R²={show(inc.r2)}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {onOpenInterference && (
            <button
              type="button"
              onClick={onOpenInterference}
              className="mt-3 w-full py-1.5 px-3 rounded-lg bg-violet-500/12 hover:bg-violet-500/22 border border-violet-500/35 text-violet-200 text-xs font-mono cursor-pointer transition"
            >
              {t("Explorar Interferência das cordas (experimental) →", "Explore Chord Interference (experimental) →")}
            </button>
          )}
        </section>

        {/* 2. Fundamental Identity Panel: n = c² - d²/8 (Section 3) */}
        {activeChord && (
          <section className="rx-detail space-y-2.5" data-testid="chord-identity-panel">
            <div className="rx-heading">
              <h3>{t("Identidade fundamental", "Fundamental identity")}</h3>
              <span className="text-emerald-300 font-mono text-[11px]">✓ BigInt</span>
            </div>

            <div className="bg-slate-950/75 border border-slate-800 rounded-lg p-2.5 space-y-1.5">
              <MathView math="n = c^2 - \frac{d^2}{8}" className="text-cyan-200 text-sm" />
              <div className="text-[11px] font-mono text-slate-300 space-y-0.5">
                <div>
                  M = {coordPair(activeChord.c, activeChord.c)} · d = {activeChord.exactLabel}
                </div>
                <MathView
                  math={`${n} = ${activeChord.c}^2 - \\frac{(${activeChord.latexLabel})^2}{8} = ${Number(activeChord.cSquared.toFixed(4))} - ${Number(activeChord.dSquaredOver8.toFixed(4))} = ${n}`}
                  className="text-amber-200 text-xs"
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              {t(
                "Atenção: o ponto médio M = (c, c) de uma corda (com c = (a+b)/2) é distinto do centro C = (h, h) de uma circunferência diagonal construída por dois pares (onde h = c₁ + c₂).",
                "Note: the midpoint M = (c, c) of a single chord (c = (a+b)/2) is distinct from the centre C = (h, h) of a diagonal circle from two pairs (h = c₁ + c₂)."
              )}
            </p>

            <details className="rx-proof">
              <summary>
                {t("Demonstração algébrica", "Algebraic proof")}
                <Icon name="down" />
              </summary>
              <div className="mt-2 space-y-1">
                <MathView
                  math="c^2 - \frac{d^2}{8} = \frac{(a+b)^2}{4} - \frac{2(b-a)^2}{8} = \frac{(a+b)^2 - (b-a)^2}{4} = ab = n"
                  className="text-slate-200 text-xs"
                />
              </div>
            </details>
          </section>
        )}

        {/* 3. Preserved Diagonal Circles Distribution & Selected Radius Panel (when diagonal circles exist) */}
        {hasCircles && circle && (
          <>
            <section className="rx-distribution" aria-label={t("Distribuição dos raios", "Radius distribution")}>
              <div className="rx-heading">
                <h3>
                  <Icon name="bars" size={17} />
                  {t("Raios em ordem", "Radii in order")}
                </h3>
                <span>
                  {family.length} {family.length === 1 ? t("círculo", "circle") : t("círculos", "circles")}
                </span>
              </div>
              {full.length > PAGE && (
                <label className="rx-filter">
                  {t("Filtrar por par", "Filter by pair")}
                  <select
                    value={filter}
                    onChange={(e) => setSelection({ n, filter: +e.target.value, index: 0 })}
                  >
                    <option value={-1}>{t("Todos os pares", "All pairs")}</option>
                    {pairs.map((p) => (
                      <option key={p.index} value={p.index}>
                        {pairText(p)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {profile && largest && (
                <div className="rx-profile">
                  <svg viewBox="0 0 300 50" preserveAspectRatio="none" aria-hidden="true">
                    <path d={`${profile}V48H0Z`} fill="#889bff" opacity=".12" />
                    <path d={profile} stroke="#90a8fb" strokeWidth="1.6" fill="none" />
                    <path
                      d={`M${(300 * index) / (family.length - 1)} 0v50`}
                      stroke="#58e2eb"
                      strokeWidth="2"
                    />
                  </svg>
                  <input
                    type="range"
                    min={0}
                    max={family.length - 1}
                    value={index}
                    aria-label={t("Escolher pela ordem do raio", "Choose by radius rank")}
                    aria-valuetext={`${index + 1} / ${family.length}, r ≈ ${show(circle.r)}`}
                    onChange={(e) => select(Number(e.target.value))}
                  />
                  <div>
                    <span>
                      {t("Mín.", "Min.")} {show(family[0].r)}
                    </span>
                    <span>
                      {t("Máx.", "Max.")} {show(largest.r)}
                    </span>
                  </div>
                </div>
              )}
              <div className="rx-bars">
                {family.slice(start, start + PAGE).map((c, i) => (
                  <button
                    type="button"
                    key={start + i}
                    aria-pressed={c === circle}
                    title={`C = ${coordPair(c.h, c.h)} · r = ${digits(c)}`}
                    onClick={() => select(start + i)}
                  >
                    <span>{both(c)}</span>
                    <b>{show(c.r)}</b>
                    <i>
                      <i style={{ width: `${(c.r * 100) / largest.r}%` }} />
                    </i>
                  </button>
                ))}
              </div>
              {family.length > PAGE && (
                <div className="rx-pager">
                  <Tool
                    label={t("Página anterior", "Previous page")}
                    icon="left"
                    disabled={!start}
                    onClick={() => select(start - PAGE)}
                  />
                  <span>
                    {start + 1}–{Math.min(start + PAGE, family.length)} / {family.length}
                  </span>
                  <Tool
                    label={t("Próxima página", "Next page")}
                    icon="right"
                    disabled={start + PAGE >= family.length}
                    onClick={() => select(start + PAGE)}
                  />
                </div>
              )}
            </section>

            <section className="rx-detail" aria-label={t("Circunferência selecionada", "Selected circle")}>
              <div className="rx-heading">
                <h3>{t("Raio selecionado", "Selected radius")}</h3>
                <div className="rx-actions">
                  <Tool
                    label={t("Raio anterior", "Previous radius")}
                    icon="left"
                    disabled={!index}
                    onClick={() => select(index - 1)}
                  />
                  <Tool
                    label={t("Próximo raio", "Next radius")}
                    icon="right"
                    disabled={index >= family.length - 1}
                    onClick={() => select(index + 1)}
                  />
                </div>
              </div>
              <div aria-live="polite" aria-atomic="true">
                <div className="rx-value">
                  <strong>{digits(circle)}</strong>
                  <span>
                    {Number.isInteger(circle.r) ? "=" : "≈"} {show(circle.r)}
                  </span>
                </div>
                <div className="rx-pairs">{both(circle)}</div>
                <dl>
                  <div>
                    <dt>{t("Centro C", "Centre C")}</dt>
                    <dd>{coordPair(circle.h, circle.h)}</dd>
                  </div>
                  <div>
                    <dt>{t("Diâmetro", "Diameter")}</dt>
                    <dd>
                      {Number.isInteger(circle.r * 2) ? "" : "≈ "}
                      {show(2 * circle.r)}
                    </dd>
                  </div>
                </dl>
              </div>
              <details className="rx-proof">
                <summary>
                  {t("Como o raio é calculado?", "How is the radius calculated?")}
                  <Icon name="down" />
                </summary>
                <p>
                  {t(
                    "Para dois pares (a, b) e (c, d) de produto n, o centro é C = (h, h).",
                    "For two pairs (a, b) and (c, d) with product n, the centre is C = (h, h)."
                  )}
                </p>
                <div>h = (a + b + c + d) / 2 = {show(circle.h)}</div>
                <div>r² = ({circle.a.R} + {circle.b.R}) / 2 = {show(circle.r2)}</div>
                <div>
                  r² = {2 * n} + ({circle.a.diff}² + {circle.b.diff}²) / 2
                </div>
              </details>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
