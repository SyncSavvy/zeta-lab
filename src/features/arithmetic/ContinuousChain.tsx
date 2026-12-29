import { useMemo } from "react";
import {
  continuousChain,
  syncedChain,
  tipDifference,
  sampleLayers,
  maxTime,
} from "../../math/continuousLayers";
import {
  compareLayerChains,
  layerVectorPath,
  type LayerDial,
} from "../../math/layerRotation";
import { Arrow } from "./LayerOrbitalPaths";

interface Props {
  moving: boolean;
  setMoving: (value: boolean) => void;
  aligned: boolean;
  showDelta: boolean;
  nextColor: string;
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
  moving, setMoving, aligned,
  showDelta,
  nextColor,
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
  const layers = rows.map((d) => d.a);
  const harmonic = continuousChain(x, layers, moving);
  const synced = aligned || showDelta ? syncedChain(x, moving) : null;
  const chain = aligned ? synced! : harmonic;
  const delta = showDelta && synced ? tipDifference(harmonic, synced) : null;
  const other = delta ? (aligned ? harmonic : synced) : null;
  const growing = chain.steps.length > rows.length;
  const n = Math.floor(x);
  const target = Math.ceil(x);
  const square =
    aligned && moving && Number.isInteger(Math.sqrt(target))
      ? compareLayerChains(target)
      : null;
  const start = Math.min(n, maxTime - 1);
  // Hold the harmonic layer set through the left limit. At a square the
  // actual endpoint is a separate dot, never a fictitious connecting line.
  const curve = useMemo(() => {
    if (!showDelta) return [];
    const fixed = sampleLayers(start, "integer", 1);
    return Array.from({ length: 65 }, (_, i) => {
      const time = start + i / 64;
      return tipDifference(
        continuousChain(time, fixed, moving),
        syncedChain(time, moving),
      ).length;
    });
  }, [showDelta, start, moving]);
  const peak = Math.max(1, ...curve, delta?.length ?? 0);
  const ref = compare ? layerVectorPath(held, "chain", "born", moving) : null;
  // A newborn arrow adds a unit to the endpoint. Never draw a trail across that jump.
  const birth = layers[layers.length - 1] ** 2;
  const span = Math.max(
    0,
    aligned
      ? Math.min(x - 1, 1)
      : Math.min(
          x - birth,
          moving ? 2 / layers.reduce((v, a) => v + 1 / a, 0) : 2,
        ),
  );
  const history =
    trail && span > 0
      ? Array.from({ length: 33 }, (_, i) => {
          const { re, im } = aligned
            ? syncedChain(x - (span * i) / 32, moving)
            : continuousChain(x - (span * i) / 32, layers, moving);
          return { x: re, y: im };
        })
      : [];
  const vertices = [
    ...chain.steps,
    ...(other?.steps ?? []),
    ...(ref?.steps ?? []),
  ].map((s) => s.to);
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
        {other?.steps.map((d) => (
          <Arrow
            key={d.a}
            from={screen(d.from)}
            to={screen(d.to)}
            stroke="#ff8796"
            opacity={0.45}
            dashed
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
          const { color, age } = rows[i] ?? { color: nextColor, age: Infinity };
          const from = screen(d.from),
            to = screen(d.to);
          return (
            <g
              key={d.a}
              onClick={rows[i] ? () => select(d.a) : undefined}
              style={{ cursor: rows[i] ? "pointer" : "default" }}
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
        {delta && synced && delta.length > 0 && (
          <g pointerEvents="none">
            <circle
              cx={scale * synced.re}
              cy={-scale * synced.im}
              r="3"
              fill="#ff6078"
            />
            <Arrow
              from={screen({ x: synced.re, y: synced.im })}
              to={screen({ x: harmonic.re, y: harmonic.im })}
              stroke="#ff6078"
            />
          </g>
        )}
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
      <div className="cl-row">
        <strong>
          {t("Ponta", "Tip")} ({fmt(chain.re)}, {fmt(chain.im)})
        </strong>
        <span>
          {t("Distância", "Distance")} {fmt(chain.length)}
        </span>
        <span>{t("Vetores","Vectors")} · {chain.steps.length}</span>
      </div>
      {aligned && (
        <p style={{ color: nextColor }}>
          {growing
            ? t(
                `Camada ${chain.steps.length} em formação · ${fmt(100 * (x - n))}%`,
                `Layer ${chain.steps.length} growing · ${fmt(100 * (x - n))}%`,
              )
            : t(
                "A nova seta cresce durante o último passo antes de cada quadrado.",
                "New arrows grow over the last step before each square.",
              )}
        </p>
      )}
      {square?.birth && square.joints.length === 0 && (
        <p style={{ color: "#8deaff" }}>
          {target - 1} → {target} ·{" "}
          {t(
            "As setas anteriores giram juntas 90°. Só a nova camada revela o par",
            "Earlier arrows rotate together by 90°. Only the new layer reveals the pair",
          )}{" "}
          {Math.sqrt(target)} × {Math.sqrt(target)}.
        </p>
      )}
      {delta && (
        <div
          style={{
            marginTop: 10,
            borderTop: "1px solid #334155",
            paddingTop: 8,
          }}
        >
          <div className="cl-row">
            <strong style={{ color: "#ff8796" }}>
              |Δ| = {fmt(delta.length)}
            </strong>
            <span>
              Δ ({fmt(delta.x)}, {fmt(delta.y)}) ·{" "}
              {delta.degrees === null ? "—" : fmt(delta.degrees) + "°"}
            </span>
          </div>
          <svg
            viewBox="0 0 300 62"
            role="img"
            aria-label={t(
              "Distância entre pontas no intervalo",
              "Tip separation over the interval",
            )}
          >
            <path d="M16 6V44H284" stroke="#48617e" fill="none" />
            <polyline
              points={curve
                .map((v, i) =>
                  [16 + (268 * i) / 64, 44 - (36 * v) / peak].join(","),
                )
                .join(" ")}
              stroke="#ff8796"
              strokeWidth="1.6"
              fill="none"
            />
            <line
              x1={16 + 268 * (x - start)}
              x2={16 + 268 * (x - start)}
              y1="5"
              y2="44"
              stroke="#94a3b8"
              strokeDasharray="2 3"
            />
            <circle
              cx={16 + 268 * (x - start)}
              cy={44 - (36 * delta.length) / peak}
              r="3"
              fill="white"
            />
            <g fill="#cbd5e1" fontSize="10" textAnchor="middle">
              <text x="16" y="58">
                {start}
              </text>
              <text x="150" y="58">
                |Δ(x)|
              </text>
              <text x="284" y="58">
                {start + 1}
              </text>
            </g>
          </svg>
          <p>
            {t(
              "Seta vermelha do sincronizado ao harmônico. O tracejado rosa mostra o outro modelo.",
              "Red arrow from synced to harmonic. Pink dashes show the other model.",
            )}
          </p>
        </div>
      )}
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
