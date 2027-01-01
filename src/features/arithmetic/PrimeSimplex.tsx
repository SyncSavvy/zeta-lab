import React, { useMemo, useRef, useState } from "react";
import { primeSimplex, rotate, type AxisCount, type SimplexPoint } from "../../math/primeSimplex";
import "./PrimeSimplex.css";

type Props = {
  n: number;
  count: AxisCount;
  onCount: (count: AxisCount) => void;
  onSelectNatural: (n: number) => void;
  en: boolean;
};

const home = { yaw: 0.625, pitch: 0.018 };
const teal = "#59e6d0",
  gold = "#ffcc78",
  ink = "#080f1f";

export function PrimeSimplex({ n, count, onCount, onSelectNatural, en }: Props) {
  const t = (pt: string, english: string) => (en ? english : pt);
  const solid = count === 4;
  const { axes, points, squares, primes, edges, products } = useMemo(
    () => primeSimplex(count),
    [count],
  );
  const [view, setView] = useState(home);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    from: typeof home;
    moved: boolean;
    n?: number;
  } | null>(null);
  const selected = points.find((p) => p.n === n);
  const [p, q] = selected?.factors ?? [];
  const name = solid ? t("Tetraedro", "Tetrahedron") : t("Triângulo", "Triangle");
  const title = name + " · " + t("Eixos ", "Axes ") + axes.join(", ");
  const layer = [t("Origem", "Origin"), t("Primos", "Primes"), t("Semiprimos", "Semiprimes")];
  const label = (pt: SimplexPoint) =>
    (pt.factors.length === 2 ? pt.n + " = " + pt.factors.join(" × ") : String(pt.n)) +
    " · Φ = (" +
    pt.exponents.join(", ") +
    ")";

  // One orthographic camera for both layers. The final 2D image preserves
  // midpoints even when the view of the tetrahedron is foreshortened.
  const projected = points.map((pt) =>
    solid ? rotate(pt.position, view.yaw, view.pitch) : pt.position,
  );
  const bounds = (i: number) => {
    const coords = projected.map((v) => v[i]);
    const lo = Math.min(...coords),
      hi = Math.max(...coords);
    return { span: hi - lo, center: (lo + hi) / 2 };
  };
  const x = bounds(0),
    y = bounds(1);
  const scale = Math.min(402 / x.span, 374 / y.span);
  const nodes = points.map((pt, i) => ({
    pt,
    x: 240 + scale * (projected[i][0] - x.center),
    y: 222 - scale * (projected[i][1] - y.center),
    z: projected[i][2],
  }));
  const byValue = new Map(nodes.map((a) => [a.pt.n, a]));
  const line = (a: SimplexPoint, b: SimplexPoint, color: string, active = false) => {
    const u = byValue.get(a.n)!,
      v = byValue.get(b.n)!;
    return (
      <line
        x1={u.x}
        y1={u.y}
        x2={v.x}
        y2={v.y}
        stroke={color}
        strokeWidth={active ? 4 : 1.7}
        opacity={active ? 1 : 0.53 + 0.1 * (u.z + v.z)}
      />
    );
  };

  function save() {
    if (!svg.current) return;
    const copy = svg.current.cloneNode(true) as SVGSVGElement;
    copy.setAttribute("width", "960");
    copy.setAttribute("height", "960");
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "zeta-lab-" + axes.join("-") + (selected ? "-n" + n : "") + ".svg";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  return (
    <section className="prime-simplex" aria-label={title}>
      <div className="ps-tools">
        <div role="group" aria-label={t("Eixos primos", "Prime axes")}>
          <button type="button" aria-pressed={!solid} onClick={() => onCount(3)}>
            {t("Triângulo", "Triangle")} · 2, 3, 5
          </button>
          <button type="button" aria-pressed={solid} onClick={() => onCount(4)}>
            {t("Tetraedro", "Tetrahedron")} · 2, 3, 5, 7
          </button>
        </div>
        <button type="button" onClick={save}>
          {t("Salvar SVG", "Save SVG")} ↓
        </button>
      </div>
      <div className="ps-layout">
        <div className="ps-stage">
          <svg
            ref={svg}
            viewBox="0 0 480 480"
            role="img"
            aria-label={title}
            style={{ touchAction: solid ? "none" : "pan-y", cursor: solid ? "grab" : "default" }}
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button !== 0) return;
              const value = (e.target as Element).closest("[data-point]")?.getAttribute("data-point");
              drag.current = {
                id: e.pointerId,
                x: e.clientX,
                y: e.clientY,
                from: view,
                moved: false,
                n: value ? Number(value) : undefined,
              };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const start = drag.current;
              if (!start || e.pointerId !== start.id) return;
              const dx = e.clientX - start.x,
                dy = e.clientY - start.y;
              if (Math.hypot(dx, dy) > 5) start.moved = true;
              if (solid && start.moved)
                setView({ yaw: start.from.yaw + dx * 0.011, pitch: start.from.pitch + dy * 0.011 });
            }}
            onPointerUp={(e) => {
              const start = drag.current;
              if (start?.id !== e.pointerId) return;
              drag.current = null;
              if (!start.moved && start.n) onSelectNatural(start.n);
            }}
            onLostPointerCapture={() => {
              drag.current = null;
            }}
          >
            <title>{title}</title>
            <desc>
              {t(
                "Quadrados nos vértices externos e produtos nos pontos médios.",
                "Squares at outer vertices and products at the midpoints.",
              )}
            </desc>
            <rect width="480" height="480" fill={ink} />
            {squares.map((square, i) => (
              <g key={square.n} strokeDasharray="4 5">
                {line(points[0], square, "#9eacc7", primes[i].n === n || square.n === n)}
              </g>
            ))}
            {edges.map(({ i, j, middle }) => (
              <g key={middle.n}>
                {line(primes[i], primes[j], teal)}
                {line(squares[i], squares[j], gold, middle.n === n)}
              </g>
            ))}
            <g fontFamily="ui-monospace,monospace" fontSize="21" fontWeight="600" textAnchor="middle">
              {nodes
                .sort((a, b) => Number(a.pt.n === n) - Number(b.pt.n === n) || a.z - b.z)
                .map(({ pt, x, y }) => {
                  const active = pt.n === n;
                  const tint = ["#c3cfe5", teal, gold][pt.factors.length];
                  const paint = { stroke: tint, fill: active ? tint : ink, strokeWidth: 2 };
                  return (
                    <g
                      key={pt.n}
                      transform={`translate(${x} ${y})`}
                      data-point={pt.n}
                      style={{ cursor: "pointer" }}
                    >
                      <title>{label(pt)}</title>
                      <circle r="30" fill="transparent" />
                      {pt.factors.length === 2 ? (
                        <rect x="-22" y="-19" width="44" height="38" rx="9" {...paint} />
                      ) : (
                        <circle r={pt.n === 1 ? 16 : 19} {...paint} />
                      )}
                      <text y="7" fill={active ? ink : tint}>
                        {pt.n}
                      </text>
                    </g>
                  );
                })}
            </g>
            <text
              x="240"
              y="464"
              textAnchor="middle"
              fill="#b5c5df"
              fontFamily="system-ui,sans-serif"
              fontSize="18"
            >
              {title}
            </text>
          </svg>
          {solid && (
            <div className="ps-camera">
              <span>{t("Arraste para girar", "Drag to rotate")}</span>
              {(
                [
                  [-1, 0, "←"],
                  [0, -1, "↑"],
                  [0, 1, "↓"],
                  [1, 0, "→"],
                ] as const
              ).map(([dx, dy, arrow]) => (
                <button
                  type="button"
                  key={arrow}
                  aria-label={t("Girar ", "Rotate ") + arrow}
                  onClick={() => setView((v) => ({ yaw: v.yaw + dx * 0.2, pitch: v.pitch + dy * 0.2 }))}
                >
                  {arrow}
                </button>
              ))}
              <button type="button" onClick={() => setView(home)}>
                {t("Restaurar", "Reset")}
              </button>
            </div>
          )}
        </div>
        <div className="ps-info">
          <div aria-live="polite" className="ps-readout">
            {selected ? (
              <>
                <strong>{label(selected)}</strong>
                <div className="ps-counts">
                  {axes.map((axis, i) => (
                    <span key={axis}>
                      {t("Eixo ", "Axis ")}
                      {axis}
                      <b>{selected.exponents[i]}</b>
                    </span>
                  ))}
                </div>
                <p>
                  {!p
                    ? t(
                        "O 1 é a origem. Todos os expoentes são zero.",
                        "1 is the origin. All exponents are zero.",
                      )
                    : !q
                      ? t("Um passo no eixo ", "One step on axis ") + p + "."
                      : p === q
                        ? t("Dois passos no eixo ", "Two steps on axis ") + p + "."
                        : t("Um passo em cada eixo, ", "One step on each axis, ") +
                          p +
                          t(" e ", " and ") +
                          q +
                          ". " +
                          t("Ponto médio entre ", "Midpoint between ") +
                          "Φ(" +
                          p * p +
                          ")" +
                          t(" e ", " and ") +
                          "Φ(" +
                          q * q +
                          ")."}
                </p>
              </>
            ) : (
              <p>
                {t("O número ", "The number ")}
                {n}
                {t(
                  " está fora das camadas exibidas. Selecione um ponto para ver seus expoentes.",
                  " is outside the displayed layers. Select a point to inspect its exponents.",
                )}
              </p>
            )}
          </div>
          {[[points[0]], primes, products].map((group, k) => (
            <div className="ps-group" data-layer={k} key={k}>
              <h4>
                {layer[k]} · Ω = {k}
              </h4>
              <div>
                {group.map((pt) => (
                  <button
                    type="button"
                    key={pt.n}
                    aria-pressed={pt.n === n}
                    aria-label={label(pt)}
                    onClick={() => onSelectNatural(pt.n)}
                  >
                    {pt.n}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p>
            {t(
              "Cada eixo representa um primo. Ω conta fatores com repetição. As camadas são projetadas ao longo da diagonal comum. Compare as distâncias na mesma camada antes da projeção na tela.",
              "Each axis represents a prime. Ω counts factors with multiplicity. Layers are projected along their common diagonal. Compare distances within each layer before the final screen projection.",
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
