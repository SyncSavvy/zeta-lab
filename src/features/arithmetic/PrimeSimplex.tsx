import React, { useMemo, useRef, useState } from "react";
import { primeSimplex, rotate, type AxisCount, type SimplexPoint } from "../../math/primeSimplex";
import "./PrimeSimplex.css";

type Props = {
  n: number;
  factors: readonly { prime: number; exponent: number }[];
  count: AxisCount;
  onCount: (count: AxisCount) => void;
  onSelectNatural: (n: number) => void;
  en: boolean;
};

const home = { yaw: 0.625, pitch: 0.018 };
const naturalLimit = 1_000_000;
const teal = "#59e6d0",
  gold = "#ffcc78",
  ink = "#080f1f";

export function PrimeSimplex({ n, factors, count, onCount, onSelectNatural, en }: Props) {
  const t = (pt: string, english: string) => (en ? english : pt);
  const solid = count === 4;
  const [follow, setFollow] = useState(true);
  const { axes, added, removed, points, squares, primes, edges, products } = useMemo(
    () => primeSimplex(count, follow ? factors.map((f) => f.prime) : []),
    [count, follow, factors],
  );
  const missing = factors.map((f) => f.prime).filter((p) => !axes.includes(p));
  const omega = factors.reduce((sum, f) => sum + f.exponent, 0);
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
  const limited = products.some((pt) => pt.n > naturalLimit);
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
            {t("Triângulo · 3 eixos", "Triangle · 3 axes")}
          </button>
          <button type="button" aria-pressed={solid} onClick={() => onCount(4)}>
            {t("Tetraedro · 4 eixos", "Tetrahedron · 4 axes")}
          </button>
        </div>
        <label className="ps-follow">
          <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} />
          {t("Ajustar eixos a n", "Fit axes to n")}
        </label>
        <button type="button" onClick={save}>
          {t("Salvar SVG", "Save SVG")} ↓
        </button>
      </div>
      <div className="ps-axes" aria-live="polite">
        <strong>
          {t("Eixos", "Axes")} · {axes.join(", ")}
        </strong>
        {added.length > 0 && (
          <span>
            {t("Troca em relação à base", "Change from default")} · {removed.join(", ")} →{" "}
            {added.join(", ")}
          </span>
        )}
        {missing.length > 0 && (
          <span>
            {t("Fora da vista", "Outside this view")} · {missing.join(", ")}
          </span>
        )}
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
              if (!start.moved && start.n && start.n <= naturalLimit) onSelectNatural(start.n);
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
                  const large = pt.n > naturalLimit;
                  const caption = large
                    ? pt.factors[0] === pt.factors[1]
                      ? "p²"
                      : pt.factors[0] + "p"
                    : String(pt.n);
                  const size = Math.min(21, 77 / caption.length);
                  const radius = Math.max(19, Math.min(29, 6 + 0.31 * size * caption.length));
                  const tint = ["#c3cfe5", teal, gold][pt.factors.length];
                  const paint = { stroke: tint, fill: active ? tint : ink, strokeWidth: 2 };
                  return (
                    <g
                      key={pt.n}
                      transform={`translate(${x} ${y})`}
                      data-point={pt.n}
                      style={{ cursor: large ? "default" : "pointer" }}
                    >
                      <title>{label(pt)}</title>
                      <circle r="30" fill="transparent" />
                      {pt.factors.length === 2 ? (
                        <rect
                          x={-Math.max(22, radius)}
                          y="-19"
                          width={2 * Math.max(22, radius)}
                          height="38"
                          rx="9"
                          {...paint}
                        />
                      ) : (
                        <circle r={pt.n === 1 ? 16 : radius} {...paint} />
                      )}
                      <text y={size / 3} fontSize={size} fill={active ? ink : tint}>
                        {caption}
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
              fontSize={limited ? 15 : 18}
            >
              {title}
              {limited && " · p = " + axes[axes.length - 1]}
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
                {omega > 2
                  ? t(
                      `Ω(${n}) = ${omega}. O número está na camada ${omega}, fora das camadas 0, 1 e 2.`,
                      `Ω(${n}) = ${omega}. This number belongs to layer ${omega}, outside layers 0, 1 and 2.`,
                    )
                  : t(
                      `Ative “Ajustar eixos a n” para incluir ${n}.`,
                      `Turn on “Fit axes to n” to include ${n}.`,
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
                    disabled={pt.n > naturalLimit}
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
          {limited && (
            <p>
              {t(
                "p indica o maior eixo. Valores acima de 1.000.000 são apenas para consulta.",
                "p is the largest axis. Values above 1,000,000 are display only.",
              )}
            </p>
          )}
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
