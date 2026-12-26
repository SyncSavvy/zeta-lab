import { useMemo } from "react";
import { naturalFrame, vertices, energy } from "../../math/naturalDynamics";
import "./naturalDynamics.scss";

const pathAt = (n: number) => vertices(naturalFrame(n).map((d) => d.q));
type Text = (pt: string, en: string) => string;

export function DynamicsPlot({n, ghost, trail, labels, t, from, progress, inlineColor}: {
  n:number; ghost:boolean; trail:boolean; labels:boolean; t:Text;
  from:number; progress:number; inlineColor:(index:number)=>string;
}) {
  const paint = inlineColor;
  const prior = useMemo(() => naturalFrame(from), [from]);
  const { frame, old, history, scale, cx, cy } = useMemo(() => {
    const frame = naturalFrame(n),
      old = pathAt(n - 1);
    const history = trail
      ? Array.from({ length: Math.min(n, 9) }, (_, i) => pathAt(n - i))
      : [];
    // Preserve the same camera at rest on a prime step.
    let anchor = n;
    while (anchor > 1 && energy(anchor) === 0) anchor--;
    const all = [
      pathAt(n),
      old,
      pathAt(anchor - 1),
      ...history,
      ...(trail ? [pathAt(Math.max(1, anchor - 8))] : []),
    ].flat();
    const xs = all.map((a) => a[0]),
      ys = all.map((a) => a[1]);
    const l = Math.min(...xs),
      r = Math.max(...xs),
      b = Math.min(...ys),
      u = Math.max(...ys);
    return {
      frame,
      old,
      history,
      scale: Math.min(105, 330 / Math.max(1, r - l, u - b)),
      cx: (l + r) / 2,
      cy: (u + b) / 2,
    };
  }, [n, trail]);
  const mix = (v: number, w = v) => {
    const delta = Math.abs(n - from) > 1 ? (v - w) % 4 : v - w;
    return v - delta * (1 - progress);
  };
  const q = frame.map((d, i) => mix(d.q, prior[i]?.q)),
    points = vertices(q);
  const X = (x: number) => 200 + (x - cx) * scale,
    Y = (y: number) => 200 - (y - cy) * scale;
  const poly = (p: number[][]) =>
    p.map(([x, y]) => [X(x), Y(y)].join(",")).join(" ");
  const m = frame.length;
  const seen = new Map<string, number>();
  const settled = vertices(frame.map((d) => d.q));
  return (
      <div>
        <svg
          viewBox="0 0 400 400"
          className="w-full max-h-[390px]"
          role="img"
          aria-label={t("Caminho com base fixa", "Fixed-base path")}
        >
          <defs>
            <pattern
              id="nd-grid"
              width={scale}
              height={scale}
              x={X(0)}
              y={Y(0)}
              patternUnits="userSpaceOnUse"
            >
              <path
                d={"M0 " + scale + "V0H" + scale}
                stroke="#314660"
                fill="none"
              />
            </pattern>
          </defs>
          <rect width="400" height="400" fill="url(#nd-grid)" />
          <path d={"M0 " + Y(0) + "H400M" + X(0) + " 0V400"} stroke="#425573" />
          {ghost && n > 1 && (
            <polyline
              points={poly(old)}
              stroke="#adbed2"
              fill="none"
              strokeDasharray="6 7"
              strokeWidth="3"
            />
          )}
          {trail &&
            q.map((_, i) => (
              <polyline
                key={i}
                points={poly(history.map((p) => p[i + 1]).filter(Boolean))}
                fill="none"
                stroke={paint(i)}
                opacity=".55"
                strokeDasharray="3 4"
                strokeWidth="2"
              />
            ))}
          {q.map((angle, i) => {
            const [x, y] = points[i],
              id = settled
                .slice(i, i + 2)
                .map((v) => v.join(","))
                .sort()
                .join("|"),
              k = seen.get(id) ?? 0;
            seen.set(id, k + 1);
            const off = k
              ? Math.min(10, scale * 0.12) * Math.ceil(k / 2) * (k % 2 ? 1 : -1)
              : 0;
            return (
              <g
                key={i}
                transform={
                  "translate(" +
                  X(x) +
                  " " +
                  Y(y) +
                  ") rotate(" +
                  -90 * angle +
                  ")"
                }
                fill={paint(i)}
              >
                <g
                  transform={
                    "translate(0 " +
                    off +
                    ") scale(" +
                    scale / 100 +
                    " " +
                    Math.min(1, scale / 50) +
                    ")"
                  }
                >
                  <path d="M3 0H85" stroke={paint(i)} strokeWidth="5" />
                  <path d="M98 0L79 -8L82 0L79 8Z" />
                </g>
                {labels && scale > 30 && m <= 24 && (
                  <text
                    transform={
                      "translate(" +
                      scale / 2 +
                      " " +
                      (off - 20) +
                      ") rotate(" +
                      90 * angle +
                      ")"
                    }
                    dy="4"
                    textAnchor="middle"
                    fontSize="14"
                    stroke="#0d1828"
                    strokeWidth="3"
                    paintOrder="stroke"
                  >
                    {i + 1}
                  </text>
                )}
              </g>
            );
          })}
          {points.map(([x, y], i) => (
            <circle
              key={i}
              cx={X(x)}
              cy={Y(y)}
              r={Math.min(4, scale / 8)}
              fill={i ? paint(i - 1) : "white"}
            />
          ))}
          <text x={X(0) - 17} y={Y(0) + 18} fill="#adc3dc" fontSize="13">
            O
          </text>
        </svg>
        <small className="block text-center font-mono text-amber-200">
          {t("Ponta", "Tip")} ({settled.at(-1)?.join(", ")})  · {t("Distância", "Distance")} = {Number(Math.hypot(...settled[settled.length-1]).toFixed(3))} · {t("Vetores","Vectors")} = {m}
        </small>
      </div>
  );
}

const tone = (e: number | null) =>
    e === null
      ? "#9caabe"
      : e === 0
        ? "#59ebd0"
        : e % 2
          ? "#ffbf64"
          : "#92a5fc";

export function EnergyChart({n, t, go, maxN}: {
  n:number; t:Text; go:(k:number)=>void; maxN:number;
}) {
  const E = energy(n);
  const low = Math.min(maxN - 28, Math.max(1, n - 14));
  const bars = useMemo(
    () =>
      Array.from({ length: 29 }, (_, i) => ({
        k: i + low,
        e: energy(i + low),
      })),
    [low],
  );
  const peak = Math.max(1, ...bars.map((b) => b.e ?? 0));
  return (
        <section>
          <div className="nd-row">
            <b>{t("Energia de deformação", "Deformation energy")}</b>
            <em>
              E({n}) = {E ?? "—"}
            </em>
          </div>
          <div className="nd-bars">
            {bars.map(({ k, e }, i) => (
              <button
                key={k}
                className={
                  Math.abs(i - Math.max(6, Math.min(22, n - low))) > 6
                    ? "nd-wide"
                    : ""
                }
                aria-pressed={n === k}
                title={"E(" + k + ") = " + (e ?? "—")}
                onClick={() => go(k)}
              >
                <i
                  style={{
                    height: 4 + (52 * (e ?? 0)) / peak,
                    background: tone(e),
                  }}
                />
                <span>{k}</span>
              </button>
            ))}
          </div>
          <div className="nd-row">
            <small style={{ color: tone(0) }}>● {t("Primo", "Prime")}</small>
            <small style={{ color: tone(2) }}>
              ● {t("Composto não quadrado", "Non-square composite")}
            </small>
            <small style={{ color: tone(1) }}>
              ● {t("Quadrado", "Square")}
            </small>
          </div>
        </section>
  );
}

export function EnergyFamily({n,E,t}:{n:number;E:number|null;t:Text}) {
  const m = Math.floor(Math.sqrt(n));
  if (E === 1) return <span>{m}²</span>;
  if (E === 2 && n >= 9) return <span>{t("Primos gêmeos","Twin primes")} · {m} × {m+2} = {m+1}² − 1</span>;
  if (E === 4 && n >= 16) return <span>{t("Primos com diferença 4","Primes differing by 4")} · {m-1} × {m+3} = {m+1}² − 4</span>;
  return null;
}
