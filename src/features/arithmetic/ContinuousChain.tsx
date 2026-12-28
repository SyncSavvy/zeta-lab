import { useState } from "react";
import { continuousChain } from "../../math/continuousLayers";
import { layerVectorPath, type LayerDial } from "../../math/layerRotation";
import { Arrow } from "./LayerOrbitalPaths";

interface Props {
  children: React.ReactNode;
  x: number;
  rows: { a: number; color: string; age: number }[];
  held: LayerDial[];
  active: number;
  select: (a: number) => void;
  compare: boolean;
  trail: boolean;
  en: boolean;
}
const fmt = (v: number) => String(+v.toFixed(3));
const ticks = Array.from({ length: 9 }, (_, i) => i - 4);
export function ContinuousChain({
  children,
  x,
  rows,
  held,
  active,
  select,
  compare,
  trail,
  en,
}: Props) {
  const t = (pt: string, eng: string) => (en ? eng : pt);
  const [moving, setMoving] = useState(true);
  const layers = rows.map((d) => d.a);
  const chain = continuousChain(x, layers, moving);
  const ref = compare ? layerVectorPath(held, "chain", "born", moving) : null;
  // A newborn arrow adds a unit to the endpoint. Never draw a trail across that jump.
  const birth = layers[layers.length - 1] ** 2;
  const span = Math.max(
    0,
    Math.min(x - birth, moving ? 2 / layers.reduce((v, a) => v + 1 / a, 0) : 2),
  );
  const history =
    trail && span > 0
      ? Array.from({ length: 33 }, (_, i) => {
          const { re, im } = continuousChain(
            x - (span * i) / 32,
            layers,
            moving,
          );
          return { x: re, y: im };
        })
      : [];
  const vertices = [...chain.steps, ...(ref?.steps ?? [])].map((s) => s.to);
  const extent = Math.max(
    2,
    ...[...vertices, ...history].map((p) =>
      Math.max(Math.abs(p.x), Math.abs(p.y)),
    ),
  );
  const scale = 124 / extent;
  const stride = Math.ceil(extent / 4);
  const screen = ({ x, y }: { x: number; y: number }) => ({
    x: x * scale,
    y: -y * scale,
  });
  const tip = screen({ x: chain.re, y: chain.im });
  return (
    <div className="cl-plot cl-chain">
      <div className="cl-row">
        {[true, false].map((value) => (
          <button
            key={String(value)}
            type="button"
            aria-pressed={moving === value}
            onClick={() => setMoving(value)}
          >
            {value
              ? t("Ponta a ponta", "Tip to tail")
              : t("Ponta a ponta fixa", "Fixed tip to tail")}
          </button>
        ))}
      </div>
      <svg
        viewBox="-146 -146 292 292"
        role="img"
        aria-label={t("Cadeia contínua de setas", "Continuous arrow chain")}
      >
        {ticks.map((k) => {
          const u = k * stride * scale;
          if (Math.abs(u) > 135) return null;
          return (
            <g key={k}>
              <path
                d={`M-135 ${u}h270 M${u} -135v270`}
                stroke={k ? "#1c2b41" : "#526783"}
                strokeWidth=".8"
              />
              {k !== 0 && (
                <text
                  x={u}
                  y={11}
                  textAnchor="middle"
                  fontSize="8"
                  fill="#859ab8"
                >
                  {k * stride}
                </text>
              )}
            </g>
          );
        })}
        {ref?.steps.map((d) => (
          <Arrow
            key={d.a}
            from={screen(d.from)}
            to={screen(d.to)}
            stroke="#cbd5e1"
            dashed
            opacity={0.65}
          />
        ))}
        {history.length > 0 && (
          <polyline
            points={history
              .map((p) => [scale * p.x, -scale * p.y].join(","))
              .join(" ")}
            stroke="#52dafa"
            strokeWidth="1.6"
            opacity=".52"
            fill="none"
          />
        )}
        {chain.steps.map((d, i) => {
          const { color, age } = rows[i];
          const from = screen(d.from),
            to = screen(d.to);
          return (
            <g
              key={d.a}
              onClick={() => select(d.a)}
              style={{ cursor: "pointer" }}
            >
              <title>a = {fmt(d.a)}</title>
              {age < 0.22 && (
                <circle
                  cx={to.x}
                  cy={to.y}
                  r="9"
                  fill="#ffcf58"
                  opacity={0.65 * (1 - age / 0.22)}
                />
              )}
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={d.a === active ? color : "transparent"}
                opacity=".22"
                strokeWidth="9"
              />
              <Arrow from={from} to={to} stroke={color} />
            </g>
          );
        })}
        <circle r="2.7" fill="white" />
        <circle
          cx={tip.x}
          cy={tip.y}
          r="5"
          stroke="white"
          strokeWidth="1.3"
          fill="none"
        />
      </svg>
      {children}
      <div className="cl-row">
        <strong>
          {t("Ponta", "Tip")} ({fmt(chain.re)}, {fmt(chain.im)})
        </strong>
        <span>
          {t("Distância", "Distance")} {fmt(chain.length)}
        </span>
      </div>
      <p>
        {moving
          ? t(
              "Cada seta herda os giros anteriores desde o nascimento.",
              "Each arrow inherits earlier rotations from its birth.",
            )
          : t(
              "Cada seta usa sua fase local.",
              "Each arrow uses its local phase.",
            )}{" "}
        {compare &&
          t(
            "Tracejado: cadeia discreta inteira.",
            "Dashed: discrete integer chain.",
          )}
      </p>
    </div>
  );
}
