import { useEffect, useMemo, useState } from "react";
import { continuousPhase, maxTime } from "../../math/continuousLayers";
import { connections, frontier, region } from "../../math/successors";
import { zetaRaw } from "../../math/specialFunctions";
import "./successors.css";

const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);
const colors = ["#fb7185", "#a78bfa", "#a3e635"];
const cyan = "#44ded7",
  gold = "#ffbf51";

type Props = {
  n: number;
  en: boolean;
  select: (n: number) => void;
  openLayers: (x: number, a: number) => void;
};

export function SuccessorsView(props: Props) {
  const [s, setS] = useState(2);
  const [flags, setFlags] = useState([true, true, true, true, true, true]);
  return (
    <SuccessorStep key={props.n} {...props} {...{ s, setS, flags, setFlags }} />
  );
}

function SuccessorStep({
  n,
  en,
  select,
  openLayers,
  s,
  setS,
  flags,
  setFlags,
}: Props & {
  s: number;
  setS: (s: number) => void;
  flags: boolean[];
  setFlags: (v: boolean[]) => void;
}) {
  const tr = (pt: string, eng: string) => (en ? eng : pt);
  const fmt = (x: number, digits = 3) =>
    x.toLocaleString(en ? "en-US" : "pt-BR", { maximumFractionDigits: digits });
  const [progress, move] = useState(0);
  const [playing, play] = useState(false);
  const [a, focus] = useState(Math.min(n, 2));
  const [zoom, magnify] = useState(false);
  const t = n + progress;
  const b = n / a;
  const end = progress === 1;
  useEffect(() => {
    if (!playing) return;
    const start = performance.now();
    let frame: number;
    const step = (now: number) => {
      const p = Math.min(
        1,
        progress + Math.floor(Math.max(0, now - start) / 4) / 1000,
      );
      move(p);
      if (p === 1) play(false);
      else frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const old = useMemo(() => frontier(n), [n]);
  const hits = useMemo(() => frontier(n + 1), [n]);
  const stats = region(t);
  const next = region(n + 1);
  const start = region(n);
  const layers = range(Math.floor(Math.sqrt(t)));
  const zeta = useMemo(() => zetaRaw(s, 0)[0], [s]);
  const partial = layers.reduce((sum, i) => sum + i ** -s, 0);
  const targets = connections(n, a);
  const width = zoom ? 3 : n + 1;
  const left = zoom ? a - 1.25 : 1;
  const bottom = zoom ? b - 1.25 : 1;
  const X = (x: number) => 44 + (510 * (x - left)) / width;
  const Y = (y: number) => 538 - (510 * (y - bottom)) / width;
  const xy = (x: number, y: number) => X(x) + "," + Y(y);
  const gap = zoom ? (n > 999 ? 1 : 0.5) : Math.ceil(width / 13);
  const ticks = (from: number) =>
    range(Math.ceil(width / gap) + 1)
      .map((i) => (Math.ceil(from / gap) + i - 1) * gap)
      .filter((v) => v >= 0 && v <= from + width);
  // Sample uniformly in log x to preserve both ends of the hyperbola.
  function curve(k: number) {
    const lo = Math.max(1, left);
    const hi = Math.min(k, left + width);
    if (hi < lo) return "";
    return (
      "M" +
      Array.from({ length: 97 }, (_, i) => {
        const x = lo * (hi / lo) ** (i / 96);
        return xy(x, k / x);
      }).join("L")
    );
  }
  const fill = (k: number) => {
    const path = curve(k);
    return path ? path + "V" + Y(1) + "H" + X(1) + "Z" : "";
  };
  const stride = Math.ceil(n / 1000);
  const background = useMemo(() => {
    const levels = range(Math.floor((n - 1) / stride)).map((i) => i * stride);
    const paths = levels.map(curve).join("");
    const bands =
      flags[4] &&
      levels
        .filter((_, i) => i % 2 === 0)
        .map((k) => fill(k) + fill(Math.min(n, k + stride)))
        .join("");
    const dots = [];
    for (
      let x = Math.max(1, Math.ceil(left));
      x <= Math.min(n, left + width) && (zoom || n <= 250);
      x++
    ) {
      for (
        let y = Math.max(1, Math.ceil(bottom));
        y <= Math.min(n / x, bottom + width);
        y++
      )
        dots.push(
          <circle
            key={x + "-" + y}
            cx={X(x)}
            cy={Y(y)}
            r={width > 35 ? 1 : 2.6}
          />,
        );
    }
    return (
      <>
        {bands && (
          <path d={bands} fillRule="evenodd" fill="#399cbb" opacity=".1" />
        )}
        <path
          d={paths}
          stroke="#548bad"
          strokeOpacity={Math.min(0.65, 24 / n)}
          fill="none"
        />
        <g fill="#8cc1db">{dots}</g>
      </>
    );
  }, [n, left, bottom, width, stride, flags[4]]);
  const labels = [
    tr("Vertical", "Vertical"),
    tr("Horizontal", "Horizontal"),
    tr("Radial", "Radial"),
    tr("Histórico", "History"),
    tr("Preencher", "Fill"),
    tr("Fracionários", "Fractions"),
  ];
  const point = (x: number, y: number) => "(" + fmt(x) + " ; " + fmt(y) + ")";
  const choose = (x: number) => focus(Math.min(n, Math.max(1, x)));
  return (
    <section className="successors">
      <div className="su-row">
        <strong>
          {tr(
            "Espaço multiplicativo e sucessores",
            "Multiplicative space and successors",
          )}
        </strong>
        <button disabled={n <= 1} onClick={() => select(n - 1)}>
          −1
        </button>
        <b>
          {n} → {n + 1}
        </b>
        <button disabled={n >= 1000000} onClick={() => select(n + 1)}>
          +1
        </button>
      </div>
      <div className="su-row">
        <button
          className="su-play"
          onClick={() => {
            if (end) move(0);
            play(!playing);
          }}
        >
          {playing
            ? tr("Ⅱ Pausar", "Ⅱ Pause")
            : end
              ? tr("↻ Repetir", "↻ Replay")
              : tr("▶ Expandir", "▶ Expand")}
        </button>
        <input
          aria-label={tr("Expansão", "Expansion")}
          type="range"
          min="0"
          max="1"
          step=".001"
          value={progress}
          onChange={(e) => {
            play(false);
            move(+e.target.value);
          }}
        />
        <b style={{ color: gold }}>xy = {fmt(t, 4)}</b>
      </div>
      <div className="su-grid">
        <div>
          <div className="su-row">
            <span style={{ color: cyan }}>● xy = {n}</span>
            <span style={{ color: gold }}>
              ● {n} &lt; xy ≤ {n + 1}
            </span>
            <button aria-pressed={zoom} onClick={() => magnify(!zoom)}>
              {zoom
                ? tr("Visão geral", "Overview")
                : tr("Ampliar em P", "Zoom at P")}
            </button>
          </div>
          <svg
            viewBox={n > 999 ? "-55 0 660 578" : "0 0 580 578"}
            width="100%"
            role="img"
            aria-label={tr(
              "Hipérboles e pontos da malha",
              "Hyperbolas and lattice points",
            )}
          >
            <defs>
              <clipPath id="su-bound">
                <rect x="34" y="17" width="530" height="532" />
              </clipPath>
            </defs>
            <g fill="#a8bcd2" fontSize="15" textAnchor="middle">
              {ticks(left).map((v) => (
                <g key={v}>
                  <path d={`M${X(v)} 28V538`} stroke="#223349" />
                  <text x={X(v)} y="562">
                    {fmt(v)}
                  </text>
                </g>
              ))}
              {ticks(bottom).map((v) => (
                <g key={v}>
                  <path d={`M44 ${Y(v)}H554`} stroke="#223349" />
                  <text x="39" y={Y(v) + 5} textAnchor="end">
                    {fmt(v)}
                  </text>
                </g>
              ))}
              <text x="567" y="538">
                x
              </text>
              <text x="44" y="16">
                y
              </text>
            </g>
            <g clipPath="url(#su-bound)">
              {flags[4] && <path d={fill(n)} fill="#147a99" opacity=".28" />}
              <path
                d={fill(n + 1) + fill(n)}
                fillRule="evenodd"
                fill={gold}
                opacity=".16"
              />
              <path
                d={fill(t) + fill(n)}
                fillRule="evenodd"
                fill={gold}
                opacity=".36"
              />
              {flags[3] && background}
              <path d={curve(n)} stroke={cyan} strokeWidth="2.5" fill="none" />
              <path
                d={curve(n + 1)}
                stroke={gold}
                strokeDasharray="5 5"
                fill="none"
              />
              {progress > 0 && (
                <path
                  d={curve(t)}
                  stroke={gold}
                  strokeWidth="2.5"
                  fill="none"
                />
              )}
              {flags[5] &&
                range(Math.min(31, 2 * n - 1)).map((i) => {
                  const x = 1 + i / 2;
                  return x <= t &&
                    (!Number.isInteger(x) || !Number.isInteger(t / x)) ? (
                    <circle
                      key={i}
                      cx={X(x)}
                      cy={Y(t / x)}
                      r="3"
                      fill="#101929"
                      stroke="#c8e6ff"
                      onClick={() => choose(x)}
                    >
                      <title>{point(x, t / x)}</title>
                    </circle>
                  ) : null;
                })}
              {old.map((x) => (
                <circle
                  key={x}
                  cx={X(x)}
                  cy={Y(n / x)}
                  r="5"
                  fill={cyan}
                  onClick={() => choose(x)}
                >
                  <title>{point(x, n / x)}</title>
                </circle>
              ))}
              {targets.map(
                ([x, y], i) =>
                  flags[i] && (
                    <g key={i} stroke={colors[i]}>
                      <path d={`M${xy(a, b)}L${xy(x, y)}`} strokeWidth="3" />
                      <circle cx={X(x)} cy={Y(y)} r="4" fill={colors[i]}>
                        <title>{point(x, y)}</title>
                      </circle>
                    </g>
                  ),
              )}
              <circle
                cx={X(a)}
                cy={Y(b)}
                r="7"
                fill="none"
                stroke="white"
                strokeWidth="2"
              />
              <text x={X(a) + 10} y={Y(b) + 19} fill="white" fontSize="18">
                P
              </text>
              {hits.map((x) => (
                <circle
                  key={x}
                  cx={X(x)}
                  cy={Y((n + 1) / x)}
                  r={end ? 7 : 4}
                  stroke={gold}
                  strokeWidth="2"
                  fill={end ? gold : "#08111e"}
                >
                  <title>{point(x, (n + 1) / x)}</title>
                </circle>
              ))}
            </g>
          </svg>
          {stride > 1 && (
            <small>
              {tr("Histórico amostrado a cada", "History sampled every")}{" "}
              {stride}.
            </small>
          )}
          <div className="su-row">
            {labels.map((label, i) => (
              <button
                key={i}
                aria-pressed={flags[i]}
                style={{ color: flags[i] ? colors[i] : undefined }}
                onClick={() =>
                  setFlags(flags.map((f, j) => (i === j ? !f : f)))
                }
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <aside>
          <article>
            <strong>
              {tr("Região acumulada", "Accumulated region")} · x, y ≥ 1
            </strong>
            <p>A(t) = t ln t − t + 1</p>
            <div className="su-row">
              {tr("Área", "Area")} <b>{fmt(stats.area, 5)}</b>
            </div>
            <div className="su-row">
              {tr("Pontos inteiros", "Lattice points")}{" "}
              <b>{fmt(stats.points)}</b>
            </div>
            <p>
              ΔA = {fmt(next.area - start.area)} · ΔD ={" "}
              {next.points - start.points}
            </p>
            <strong style={{ color: gold }}>
              {end
                ? tr("Novos pontos", "New points")
                : tr("Ao chegar a", "At") + " " + (n + 1)}{" "}
              · +{hits.length}
            </strong>
            <p aria-live="polite">
              {hits.map((x) => point(x, (n + 1) / x)).join("  ")}
            </p>
          </article>
          <article>
            <strong>P = {point(a, b)}</strong>
            <div className="su-row">
              x
              <input
                type="range"
                min="1"
                max={n}
                step=".01"
                value={a}
                aria-label="x"
                onChange={(e) => choose(+e.target.value)}
              />
              <button onClick={() => focus(Math.sqrt(n))}>√n</button>
            </div>
            {targets.map(
              ([x, y], i) =>
                flags[i] && (
                  <div className="su-row" key={i} style={{ color: colors[i] }}>
                    {labels[i]} <span>{point(x, y)}</span>
                  </div>
                ),
            )}
          </article>
          <article>
            <strong>
              {tr("Setas contínuas", "Continuous arrows")} · Δy = 1/a
            </strong>
            <p>θₐ(t) = (π/2)(t/a − a) · a² ≤ t</p>
            <div className="su-row">
              ζ({s}) ≈ {fmt(zeta, 6)}
              <select
                value={s}
                aria-label="s"
                onChange={(e) => setS(+e.target.value)}
              >
                {[2, 3, 4, 5, 6].map((v) => (
                  <option key={v} value={v}>
                    s = {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="su-list">
              {layers.map((i) => {
                const { angle, multiple } = continuousPhase(i, t);
                const term = i ** -s;
                return (
                  <button
                    key={i}
                    aria-pressed={a === i}
                    onClick={() => focus(i)}
                  >
                    <svg width="36" height="36" viewBox="-18 -18 36 36">
                      <circle
                        r="16"
                        fill="none"
                        stroke={multiple ? gold : "#426079"}
                      />
                      <path
                        transform={`rotate(${(-angle * 180) / Math.PI})`}
                        d="M-2 0H13M8 -4L13 0L8 4"
                        fill="none"
                        stroke={cyan}
                        strokeWidth="2"
                      />
                    </svg>
                    <span>
                      a = {i}
                      <br />
                      Δy = 1/{i}
                    </span>
                    <span>
                      {fmt(term, 7)}
                      <meter min="0" max="1" value={term} />
                    </span>
                  </button>
                );
              })}
            </div>
            <p>
              Σ a⁻ˢ = {fmt(partial, 6)} · {tr("Cauda", "Tail")} ≈{" "}
              {fmt(zeta - partial, 6)}
            </p>
            {t <= maxTime && (
              <button
                onClick={() =>
                  openLayers(
                    t,
                    a <= layers.length && Number.isInteger(a) ? a : 1,
                  )
                }
              >
                {tr(
                  "Abrir na dinâmica contínua",
                  "Open in continuous dynamics",
                )}{" "}
                ↗
              </button>
            )}
          </article>
        </aside>
      </div>
    </section>
  );
}
