import React, { useEffect, useMemo, useRef, useState } from "react";
import { boxEdges, dot, latticePoint, section } from "../../math/levelPlanes";
import { getCanonicalDivisorPairs } from "../../math/arithmeticGeometry";
import "./LevelPlanes.css";

type Axes = [number, number, number];
type Props = {
  n: number;
  axes: Axes;
  options: number[];
  setAxes: (axes: Axes) => void;
  selected: number;
  select: (index: number, a: number, b: number) => void;
  en: boolean;
};

const gold = "#ffd16f",
  pink = "#ff87b0",
  mint = "#54ebd0",
  violet = "#bc9aff";
const zero = [0, 0, 0];
const home = { yaw: 0.48, pitch: -0.43, zoom: 1, x: 0, y: 0 };
const pageSize = 32;

export function LevelPlanes({ n, axes, options, setAxes, selected, select, en }: Props) {
  const t = (pt: string, eng: string) => (en ? eng : pt);
  const fmt = (v: number) => v.toLocaleString(en ? "en-US" : "pt-BR", { maximumFractionDigits: 5 });
  const pairs = useMemo(() => getCanonicalDivisorPairs(n), [n]);
  const pair = pairs[selected] ?? pairs[0];
  const { d: a, dBar: b } = pair;
  const [family, setFamily] = useState(false);
  const [level, setLevel] = useState(1);
  const [play, setPlay] = useState(false);
  const [extend, setExtend] = useState(true);
  const [margin, setMargin] = useState(0.5);
  const [grid, setGrid] = useState(true);
  const [normal, setNormal] = useState(true);
  const [middle, setMiddle] = useState(true);
  const [touchRotate, setTouchRotate] = useState(false);
  const [view, setView] = useState(home);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; rotate: boolean; start: typeof home } | null>(null);
  useEffect(() => {
    if (!play || !family || n === 1) return;
    const timer = window.setInterval(() => setLevel((k) => (k >= n ? 1 : k + 1)), 850);
    return () => window.clearInterval(timer);
  }, [play, family, n]);
  useEffect(() => {
    const node = svg.current;
    if (!node) return;
    const wheel = (e: WheelEvent) => {
      const m = node.getScreenCTM();
      if (!m || e.ctrlKey || e.metaKey || !e.deltaY || drag.current) return;
      e.preventDefault();
      const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? node.clientHeight : 1;
      setView((v) => {
        const zoom = Math.min(10, Math.max(0.35, v.zoom * Math.exp(-0.002 * e.deltaY * unit)));
        const scale = zoom / v.zoom;
        return {
          ...v,
          zoom,
          x: v.x + (q.x - 320 - v.x) * (1 - scale),
          y: v.y + (q.y - 210 - v.y) * (1 - scale),
        };
      });
    };
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, []);

  const w = axes.map(Math.log),
    norm = Math.hypot(...w);
  const max = axes.map((p) => {
    let k = n,
      j = 0;
    while (k > 1 && k % p === 0) {
      k /= p;
      j++;
    }
    return j;
  });
  const complete = latticePoint(n, axes) !== null;
  const center = max.map((x) => x / 2);
  const extra = extend ? margin : 0;
  // Ensure extended views include the normal foot of every level up to n.
  const lo = max.map(() => -extra);
  const hi = max.map((x, i) => (extend ? Math.max(x, (w[i] * Math.log(n)) / norm ** 2) : x) + extra);
  const edges = boxEdges(lo, hi);
  const focus = hi.map((x, i) => (x + lo[i]) / 2);
  const size = Math.max(1, ...hi.map((x, i) => x - lo[i]));
  const { yaw, pitch } = view;
  function project(p: number[]) {
    const [x, y, z] = p.map((x, i) => x - focus[i]);
    const u = x * Math.cos(yaw) - y * Math.sin(yaw);
    const v = x * Math.sin(yaw) + y * Math.cos(yaw);
    const s = (240 * view.zoom) / size;
    return [320 + view.x + s * u, 210 + view.y + s * (v * Math.sin(pitch) - z * Math.cos(pitch))];
  }
  function centerOn(p: number[]) {
    const [x, y] = project(p);
    setView({ ...view, x: view.x + 320 - x, y: view.y + 210 - y });
  }
  const path = (points: number[][]) => points.map((p) => project(p).join(",")).join(" ");
  const foot = (k: number) => center.map((x, i) => x + (w[i] * (Math.log(k) - dot(w, center))) / norm ** 2);
  const from = 1 + pageSize * Math.floor((level - 1) / pageSize);
  const to = Math.min(n, from + pageSize - 1);
  const active = family ? [level] : a === b ? [a] : [a, b];
  const layers: { k: number; color: string; primary: boolean }[] = [];
  if (family) {
    for (let k = from; k <= to; k++)
      if (k !== level && !(middle && k === Math.sqrt(n)))
        layers.push({ k, color: latticePoint(k, axes) ? mint : violet, primary: false });
  }
  if (middle && !active.includes(Math.sqrt(n))) layers.push({ k: Math.sqrt(n), color: mint, primary: true });
  active.forEach((k, i) => layers.push({ k, color: i ? pink : gold, primary: true }));
  const visible = (p: number[]) => p.every((x, i) => x >= lo[i] && x <= hi[i]);
  const lattice: number[][] = [];
  if (grid) {
    for (let x = Math.ceil(lo[0]); x <= hi[0]; x++)
      for (let y = Math.ceil(lo[1]); y <= hi[1]; y++)
        for (let z = Math.ceil(lo[2]); z <= hi[2]; z++) lattice.push([x, y, z]);
  }
  const divisorPoints = pairs.flatMap((q) => (q.d === q.dBar ? [q.d] : [q.d, q.dBar]));
  const A = latticePoint(a, axes),
    B = latticePoint(b, axes);
  const fmtPoint = (p: number[]) => "(" + p.join(", ") + ")";
  const radius = Math.hypot(a, b);
  const [ox, oy] = project(zero);
  const [nx, ny] = project(center.map((x, i) => x + (0.65 * size * w[i]) / norm));
  const [cx, cy] = project(center);
  return (
    <section className="level-planes">
      <div className="lp-tools">
        <button
          type="button"
          aria-pressed={!family}
          onClick={() => {
            setFamily(false);
            setPlay(false);
          }}
        >
          {t("Par de divisores", "Factor pair")}
        </button>
        <button
          type="button"
          aria-pressed={family}
          onClick={() => {
            if (!family) setLevel(a);
            setFamily(true);
          }}
        >
          {t("Naturais", "Naturals")} 1…{n}
        </button>
        {axes.map((p, i) => (
          <label key={i}>
            e{i + 1}
            <select
              value={p}
              onChange={(e) => {
                const next: Axes = [...axes];
                next[i] = Number(e.target.value);
                setAxes(next);
                setView(home);
              }}
            >
              {options.map((q) => (
                <option key={q} disabled={q !== p && axes.includes(q)}>
                  {q}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {!complete && (
        <p role="status" style={{ color: gold }}>
          {t(
            "Projeção parcial. Há fatores de n fora dos três eixos. A caixa mostra só os expoentes visíveis.",
            "Partial projection. Some prime factors are absent. The box shows only the visible exponents.",
          )}
        </p>
      )}
      <div className="lp-tools">
        {!family ? (
          <>
            <label>
              {t("Par", "Pair")}{" "}
              <select
                aria-label={t("Par", "Pair")}
                value={pair.index}
                onChange={(e) => {
                  const q = pairs[Number(e.target.value)];
                  select(q.index, q.d, q.dBar);
                }}
              >
                {pairs.map((q) => (
                  <option key={q.index} value={q.index}>
                    {q.d} × {q.dBar}
                  </option>
                ))}
              </select>
            </label>
            <span style={{ color: violet }}>x² + y² = {a * a + b * b}</span>
            <span style={{ color: mint }}>xy = {n}</span>
            <span>
              {t("Distância", "Distance")} ≈ {fmt(Math.log(b / a) / norm)}
            </span>
          </>
        ) : (
          <>
            <button type="button" disabled={n === 1} onClick={() => setPlay(!play)}>
              {play ? t("Pausar", "Pause") : t("Animar", "Play")}
            </button>
            <label>
              k{" "}
              <input
                type="number"
                min={1}
                max={n}
                value={level}
                onChange={(e) => {
                  setPlay(false);
                  setLevel(Math.max(1, Math.min(n, Math.floor(Number(e.target.value)))));
                }}
              />
            </label>
            <input
              aria-label={t("Nível", "Level")}
              type="range"
              min={1}
              max={n}
              value={level}
              onChange={(e) => {
                setPlay(false);
                setLevel(Number(e.target.value));
              }}
            />
            <span>
              {t("Planos", "Planes")} {from}–{to} / {n}
            </span>
          </>
        )}
      </div>
      <div className="lp-stage">
        <svg
          ref={svg}
          viewBox="0 0 640 420"
          aria-label={t("Planos de nível multiplicativo", "Multiplicative level planes")}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            if (!e.isPrimary || (e.button !== 0 && e.button !== 2)) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = {
              id: e.pointerId,
              x: e.clientX,
              y: e.clientY,
              rotate: e.button === 2 || e.shiftKey || (e.pointerType === "touch" && touchRotate),
              start: view,
            };
          }}
          onPointerMove={(e) => {
            const d = drag.current,
              m = e.currentTarget.getScreenCTM();
            if (!d || d.id !== e.pointerId || !m) return;
            const dx = e.clientX - d.x,
              dy = e.clientY - d.y;
            const delta = new DOMPoint(dx, dy, 0, 0).matrixTransform(m.inverse());
            setView(
              d.rotate
                ? { ...d.start, yaw: d.start.yaw + 0.01 * dx, pitch: d.start.pitch + 0.01 * dy }
                : { ...d.start, x: d.start.x + delta.x, y: d.start.y + delta.y },
            );
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        >
          {axes.map((p, i) => {
            const end = zero.map((_, j) => (i === j ? hi[i] + 0.17 * size : 0));
            const [x, y] = project(end);
            return (
              <g key={p} stroke={["#52bafe", "#f6b950", "#b69aff"][i]}>
                <line x1={ox} y1={oy} x2={x} y2={y} strokeDasharray="4 4" />
                <text x={x} y={y} fill="currentColor" stroke="none">
                  v_{p}
                </text>
              </g>
            );
          })}
          {lattice.map((p) => {
            const [x, y] = project(p);
            return <circle key={p.join()} cx={x} cy={y} r={2} fill="#8599b8" opacity=".52" />;
          })}
          {layers.map(({ k, color, primary }) => {
            const pts = section(edges, w, Math.log(k));
            if (!pts.length) return null;
            const [x, y] = project(pts[0]);
            return pts.length === 1 ? (
              <circle key={k} cx={x} cy={y} r={6} fill={color} />
            ) : (
              <polygon
                key={k}
                points={path(pts)}
                fill={color}
                fillOpacity={primary ? 0.14 : 0.022}
                stroke={color}
                strokeWidth={primary ? 2 : 1}
                strokeOpacity={primary ? 1 : 0.42}
              />
            );
          })}
          {boxEdges(zero, max).map((edge, i) => (
            <polyline key={i} points={path(edge)} stroke="#86b5e2" fill="none" strokeOpacity=".83" />
          ))}
          {normal && (
            <g stroke={mint} fill={mint}>
              <line x1={cx} y1={cy} x2={nx} y2={ny} strokeWidth="2" />
              <path
                d="M0 0L-10 -4L-10 4Z"
                transform={`translate(${nx} ${ny}) rotate(${(Math.atan2(ny - cy, nx - cx) * 180) / Math.PI})`}
              />
              <text x={nx + 8} y={ny - 6} stroke="none">
                W
              </text>
            </g>
          )}
          {!family && A && B && (
            <polyline
              points={path([A, B])}
              fill="none"
              stroke="white"
              strokeDasharray="6 4"
              strokeWidth="2"
            />
          )}
          {!family && normal && visible(foot(a)) && visible(foot(b)) && (
            <polyline points={path([foot(a), foot(b)])} stroke={mint} strokeWidth="3" />
          )}
          {!family &&
            grid &&
            divisorPoints.length <= 16 &&
            divisorPoints.map((k) => {
              const point = latticePoint(k, axes);
              if (!point || active.includes(k)) return null;
              const [x, y] = project(point);
              return (
                <g key={k}>
                  <circle cx={x} cy={y} r="3" fill="#8daece" />
                  <text
                    x={x + 6}
                    y={y - 5}
                    fill="#b3c9e3"
                    stroke="#071224"
                    strokeWidth="3"
                    paintOrder="stroke"
                  >
                    {k}
                  </text>
                </g>
              );
            })}
          {active.map((k, i) => {
            const p = latticePoint(k, axes);
            if (!p || !visible(p)) return null;
            const [x, y] = project(p),
              color = i ? pink : gold;
            return (
              <g key={k}>
                <circle cx={x} cy={y} r={6} stroke="#071224" fill={color} />
                <text x={x + 10} y={y + 5} fill={color} stroke="#071224" strokeWidth="4" paintOrder="stroke">
                  {k}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="lp-hud">W = ({axes.map((p) => "ln " + p).join(", ")})</div>
        <div className="lp-actions">
          <button
            className="lp-touch"
            type="button"
            aria-pressed={touchRotate}
            onClick={() => setTouchRotate(!touchRotate)}
          >
            {t("Girar", "Rotate")}
          </button>
          <button type="button" onClick={() => setView(home)}>
            ↺ {Math.round(view.zoom * 100)}%
          </button>
          <button type="button" onClick={() => centerOn(zero)}>
            {t("Origem", "Origin")}
          </button>
          <button type="button" onClick={() => centerOn(center)}>
            {t("Centro", "Center")}
          </button>
        </div>
      </div>
      <small>
        {t(
          "Esquerdo: mover · Direito ou Shift + arraste: girar · Roda: zoom",
          "Left: pan · Right or Shift + drag: rotate · Wheel: zoom",
        )}
      </small>
      <div className="lp-tools">
        <label>
          <input type="checkbox" checked={extend} onChange={() => setExtend(!extend)} />
          {t("Estender", "Extend")}
        </label>
        {extend && (
          <label>
            {t("Margem", "Margin")} {fmt(margin)}
            <input
              type="range"
              min=".25"
              max="3"
              step=".25"
              value={margin}
              onChange={(e) => setMargin(+e.target.value)}
            />
          </label>
        )}
        <label>
          <input type="checkbox" checked={grid} onChange={() => setGrid(!grid)} />
          {t("Rede inteira", "Integer grid")}
        </label>
        <label>
          <input type="checkbox" checked={middle} onChange={() => setMiddle(!middle)} />√{n}
        </label>
        <label>
          <input type="checkbox" checked={normal} onChange={() => setNormal(!normal)} />
          Normal W
        </label>
      </div>
      <div className="lp-readout">
        {!family && (
          <svg viewBox="-3 -4 110 110" aria-label={t("Hipérbole e circunferência", "Hyperbola and circle")}>
            <path d="M0 0V100H100" stroke="#587696" fill="none" />
            <path d="M0 5A95 95 0 0 1 95 100" fill="none" stroke={violet} strokeWidth="1.6" />
            <polyline
              fill="none"
              stroke={mint}
              strokeWidth="1.6"
              points={Array.from({ length: 101 }, (_, i) => {
                const x = 100 * Math.pow(n * (0.95 / radius) ** 2, i / 100);
                return [x, 100 - (n * (95 / radius) ** 2) / x].join(",");
              }).join(" ")}
            />
            <circle cx={(95 * a) / radius} cy={100 - (95 * b) / radius} r="3" fill={gold} />
            {a !== b && <circle cx={(95 * b) / radius} cy={100 - (95 * a) / radius} r="3" fill={pink} />}
          </svg>
        )}
        <div>
          {active.map((k, i) => {
            const p = latticePoint(k, axes);
            return (
              <p key={k} style={{ color: i ? pink : gold }}>
                W · X = ln {k}　{p ? fmtPoint(p) : t("sem ponto inteiro", "no integer point")}
                {p && !visible(p) && t(" (fora da vista)", " (outside view)")}
                {!section(edges, w, Math.log(k)).length && t(" · fora do recorte", " · outside slice")}
              </p>
            );
          })}
          {family ? (
            <p>
              {t(
                "Outros níveis da página: verde com ponto inteiro, violeta sem ponto inteiro. O ponto pode ficar fora do recorte.",
                "Other levels on page: mint with an integer point, violet without. The point may be outside the slice.",
              )}
            </p>
          ) : (
            <p>
              {a === b
                ? t("Tangência: os dois planos coincidem em √n.", "Tangency: both planes coincide at √n.")
                : t(
                    "Os planos representam x e n/x. A distância é medida perpendicularmente aos planos.",
                    "Planes represent x and n/x. Distance is measured perpendicular to the planes.",
                  )}
            </p>
          )}
          {middle && (
            <p style={{ color: mint }}>
              √{n} · W · X ≈ {fmt(Math.log(n) / 2)}
              {!section(edges, w, Math.log(n) / 2).length && t(" · fora do recorte", " · outside slice")}
            </p>
          )}
          <small>
            {t(
              "Os planos são infinitos. A margem amplia o recorte e inclui expoentes negativos. Na caixa, uma seção pode virar segmento ou ponto.",
              "Planes are infinite. The margin includes negative exponents. Clipping can reduce a section to a line segment or point.",
            )}
          </small>
        </div>
      </div>
    </section>
  );
}
