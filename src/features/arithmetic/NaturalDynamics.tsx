import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useObservatory } from "../../state/ObservatoryContext";
import { naturalFrame, vertices, energy } from "../../math/naturalDynamics";
import "./naturalDynamics.scss";

const color = (i: number) =>
  ["#42dcfa", "#ad92ff", "#ffbf64", "#57ebba", "#fa86b9", "#689aff", "#f8f2b5"][
    i % 7
  ];
const limit = 1_000_000;
const pathAt = (n: number) => vertices(naturalFrame(n).map((d) => d.q));
type Text = (pt: string, en: string) => string;

function Diagrams({
  n,
  ghost,
  trail,
  labels,
  speed,
  t,
}: {
  n: number;
  ghost: boolean;
  trail: boolean;
  labels: boolean;
  speed: number;
  t: Text;
}) {
  const last = useRef(n);
  const [motion, setMotion] = useState({ from: n, progress: 1 });
  useLayoutEffect(() => {
    const from = last.current;
    last.current = n;
    if (
      Math.abs(from - n) !== 1 ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setMotion({ from: n, progress: 1 });
      return;
    }
    let id = 0;
    const start = performance.now();
    function tick(now: number) {
      const u = Math.max(0, Math.min(1, ((now - start) * speed) / 510));
      setMotion({ from, progress: u * u * (3 - 2 * u) });
      if (u < 1) id = requestAnimationFrame(tick);
    }
    tick(start);
    return () => cancelAnimationFrame(id);
  }, [n, speed]);
  return <DynamicsPlot {...{n,ghost,trail,labels,t,...motion}} />;
}

export function DynamicsPlot({n, ghost, trail, labels, t, from, progress, inlineColor}: {
  n:number; ghost:boolean; trail:boolean; labels:boolean; t:Text;
  from:number; progress:number; inlineColor?:(index:number)=>string;
}) {
  const paint = inlineColor ?? color;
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
  const m = frame.length,
    shown = Math.min(24, m),
    indices = Array.from({ length: shown }, (_, i) =>
      Math.round((i * (m - 1)) / Math.max(1, shown - 1)),
    );
  const rings = indices.map((i, j) => {
    const d = frame[i],
      r = shown === 1 ? 110 : 25 + (155 * j) / (shown - 1),
      angle = (mix(d.k, prior[i]?.k) * Math.PI) / 2;
    return {
      i,
      r,
      x: r * Math.cos(angle),
      y: -r * Math.sin(angle),
      active: d.active,
    };
  });
  const seen = new Map<string, number>();
  const settled = vertices(frame.map((d) => d.q));
  const path = (
      <div>
        {!inlineColor && <h3>{t("Referencial giratório", "Rotating frame")}</h3>}
        <svg
          viewBox="0 0 400 400"
          className={inlineColor ? "w-full max-h-[390px]" : undefined}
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
          {t("Ponta", "Tip")} ({settled.at(-1)?.join(", ")}) {inlineColor && <> · {t("Distância", "Distance")} = {Number(Math.hypot(...settled[settled.length-1]).toFixed(3))} · {t("Vetores","Vectors")} = {m}</>}
        </small>
      </div>
  );
  if (inlineColor) return path;
  return (
    <div className="nd-plots">
      <div>
        <h3>{t("Órbitas de centro comum", "Concentric orbits")}</h3>
        <svg
          viewBox="-200 -200 400 400"
          aria-label={t("Fases orbitais", "Orbital phases")}
          role="img"
        >
          <path d="M-200 0H200M0 -200V200" stroke="#40516a" />
          {rings.map((d) => (
            <circle key={d.i} r={d.r} fill="none" stroke="#36465c" />
          ))}
          {rings.map((d) => (
            <line
              key={d.i}
              x2={d.x}
              y2={d.y}
              stroke={color(d.i)}
              opacity={d.active ? 0.8 : 0.25}
            />
          ))}
          {rings.map((d) => (
            <circle
              key={d.i}
              cx={d.x}
              cy={d.y}
              r={Math.min(7, 64 / shown)}
              strokeWidth="1.6"
              stroke={color(d.i)}
              fill={d.active ? color(d.i) : "#0b1422"}
            >
              <title>
                a = {d.i + 1} · {frame[d.i].rotation}
              </title>
            </circle>
          ))}
          <circle r="4" fill="#fbc862" />
        </svg>
        <small>
          {shown < m
            ? t("Amostra de 24 órbitas · ", "24 sampled orbits · ")
            : ""}
          {t("● Ocupada　○ Fase retida", "● Occupied　○ Held phase")}
        </small>
      </div>
      {path}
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

export function EnergyChart({n, t, go, maxN=limit}: {
  n:number; t:Text; go:(k:number)=>void; maxN?:number;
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

export default function NaturalDynamics() {
  const {
      lang,
      selectedNatural: n,
      setSelectedNatural: setN,
    } = useObservatory(),
    t: Text = (pt, en) => (lang === "pt" ? pt : en);
  const [play, setPlay] = useState(false),
    [speed, setSpeed] = useState(1),
    [ghost, G] = useState(true),
    [trail, T] = useState(false),
    [labels, L] = useState(true),
    [draft, D] = useState<string | null>(null);
  useEffect(() => {
    const hash = `#naturais?n=${n}`;
    window.history.replaceState(window.history.state, "", hash);
    return () => {
      if (window.location.hash === hash) {
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      }
    };
  }, [n]);
  const frame = useMemo(() => naturalFrame(n), [n]),
    m = frame.length,
    E = energy(n);
  function go(k: number) {
    setPlay(false);
    D(null);
    setN(Math.min(limit, Math.max(1, Math.round(k) || n)));
  }
  useEffect(() => {
    if (!play) return;
    if (n === limit) {
      setPlay(false);
      return;
    }
    const id = setTimeout(() => setN(n + 1), 1250 / speed);
    return () => clearTimeout(id);
  }, [play, speed, n, setN]);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.target instanceof HTMLElement &&
          e.target.closest("input,select,textarea,[contenteditable]"))
      )
        return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        go(n + (e.key === "ArrowRight" ? 1 : -1));
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [n]);
  const active = frame.filter((d) => d.active),
    birth = m * m === n;
  const joints = active.filter((d) => d.a > 1 && d.a * d.a !== n);
  const title =
    n === 1
      ? t("Unidade", "Unit")
      : E === 0
        ? t("Primo", "Prime")
        : birth
          ? t("Quadrado perfeito", "Perfect square")
          : t("Composto", "Composite");
  const range = Math.min(limit, Math.ceil(n / 500) * 500);
  return (
    <div className={n > 985 ? "nd long" : "nd"}>
      <div className="nd-wrap">
        <div className="nd-row">
          <h2>{t("Dinâmica dos Naturais", "Natural Number Dynamics")}</h2>
          <select
            aria-label={t("Exemplos", "Examples")}
            value=""
            onChange={(e) => go(+e.target.value)}
          >
            <option value="" disabled>
              {t("Explorar exemplos", "Explore examples")}
            </option>
            {[
              [5, t("Primeiro L", "First L")],
              [12, t("Três órbitas", "Three orbits")],
              [14, t("Ponta imóvel", "Fixed tip")],
              [15, "3 × 5"],
              [21, "3 × 7"],
              [35, "5 × 7"],
              [42, t("Três giros", "Three turns")],
              [43, t("Repouso", "Rest")],
              [49, "7²"],
              [77, "7 × 11"],
              [143, "11 × 13"],
              [323, "17 × 19"],
            ].map(([k, label]) => (
              <option key={k} value={k}>
                {k} · {label}
              </option>
            ))}
          </select>
        </div>
        <div className="nd-layout">
          <section>
            <div className="nd-row">
              <b>{t("Comparar movimentos", "Compare motion")}</b>
              <label>
                <input
                  type="checkbox"
                  checked={ghost}
                  onChange={() => G(!ghost)}
                />
                {t("Anterior", "Previous")}
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={trail}
                  onChange={() => T(!trail)}
                />
                {t("Rastros", "Trails")}
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={labels}
                  onChange={() => L(!labels)}
                />
                {t("Camadas", "Layers")}
              </label>
            </div>
            <Diagrams {...{ n, ghost, trail, labels, speed, t }} />
            <div className="nd-row nd-controls">
              <button
                disabled={n === 1}
                onClick={() => go(n - 1)}
                aria-label={t("Anterior", "Previous")}
              >
                ‹
              </button>
              <button
                className="nd-play"
                aria-label={
                  play ? t("Pausar", "Pause") : t("Reproduzir", "Play")
                }
                onClick={() => {
                  if (n === limit) setN(1);
                  setPlay(!play);
                }}
              >
                {play ? "Ⅱ" : "▶︎"}
              </button>
              <button
                disabled={n === limit}
                onClick={() => go(n + 1)}
                aria-label={t("Próximo", "Next")}
              >
                ›
              </button>
              <input
                type="range"
                min={range - 499}
                max={range}
                value={n}
                aria-label="n"
                onChange={(e) => go(+e.target.value)}
              />
              <input
                type="number"
                min={1}
                max={limit}
                value={draft ?? n}
                aria-label={t("Número natural", "Natural number")}
                onChange={(e) => {
                  setPlay(false);
                  D(e.target.value);
                }}
                onBlur={() => {
                  if (draft !== null) go(+draft);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
              />
              <select
                aria-label={t("Velocidade", "Speed")}
                value={speed}
                onChange={(e) => setSpeed(+e.target.value)}
              >
                {[0.5, 1, 2].map((x) => (
                  <option key={x} value={x}>
                    {x}×
                  </option>
                ))}
              </select>
            </div>
          </section>
          <aside>
            <small>{n === 1 ? t("Início", "Start") : n - 1 + " → " + n}</small>
            <div className="nd-row">
              <strong>{n}</strong>
              <b style={{ color: tone(E) }}>{title}</b>
            </div>
            <p>
              {n === 1
                ? t("Base fixa", "Fixed base")
                : E === 0
                  ? t(
                      "O caminho inteiro permanece imóvel.",
                      "The entire path stays still.",
                    )
                  : joints.length
                    ? t("Giros locais em ", "Local turns at ") +
                      joints.map((d) => d.a).join(", ")
                    : ""}{" "}
              {birth && n > 1 && t("Nova camada ", "New layer ") + m}
            </p>
            <div className="nd-list">
              <table>
                <thead>
                  <tr>
                    {[
                      "a",
                      t("Órbita", "Orbit"),
                      t("Seta", "Arrow"),
                      t("Giro local", "Local turn"),
                    ].map((x) => (
                      <th key={x}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {frame.map((d, i) => (
                    <tr key={i} style={{ color: color(i) }}>
                      <td>
                        {d.active ? "●" : "○"} {d.a}
                      </td>
                      <td>{d.rotation}</td>
                      <td>{"→↑←↓"[((d.q % 4) + 4) % 4]}</td>
                      <td>
                        {!i
                          ? t("Fixa", "Fixed")
                          : d.a * d.a === n
                            ? t("Nova", "New")
                            : d.active
                              ? "+90°"
                              : "0°"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              {t("Órbitas ocupadas", "Occupied orbits")} · {active.length}/{m}
            </p>
            <em>
              <EnergyFamily n={n} E={E} t={t} />
            </em>
          </aside>
        </div>
        <EnergyChart n={n} t={t} go={go} />
        <details>
          <summary>
            {t("Como ler os dois gráficos?", "How do the charts relate?")}
          </summary>
          <p>
            {t(
              "A órbita a mostra ⌊n/a⌋ − a quartos de volta. O ponto é cheio quando a divide n. À direita, retiramos a rotação da base. Cada giro local move a seta e todas as seguintes. O tracejado mostra n − 1 e os rastros ligam as pontas dos últimos oito passos.",
              "Orbit a shows ⌊n/a⌋ − a quarter turns. Filled dots indicate divisors. The right view removes the base rotation. Each local turn moves that arrow and all later ones. The dashed path shows n − 1 and trails connect tips over eight steps.",
            )}
          </p>
          <p>
            {t(
              "A energia soma as diferenças vetoriais ao quadrado entre setas correspondentes, mais 1 por nascimento. Use ← e → ou digite n até 1.000.000. A barra cobre blocos de 500.",
              "Energy sums squared vector differences between matching arrows plus 1 for a birth. Use ← and → or enter n up to 1,000,000. The slider spans blocks of 500.",
            )}
          </p>
        </details>
        <details>
          <summary>
            {t(
              "Por que as energias 0, 1, 2 e 4 distinguem famílias de primos?",
              "Why do energies 0, 1, 2 and 4 distinguish prime families?",
            )}
          </summary>
          <p>
            {t(
              "Para n ≥ 2, cada seta antiga contribui com 0, 2 ou 4. O primeiro divisor acima de 1 até √n causa um giro ou nascimento. Logo E = 0 caracteriza primos e E = 1 caracteriza quadrados de primos.",
              "For n ≥ 2 each existing arrow contributes 0, 2 or 4. The first divisor above 1 up to √n triggers a turn or birth. Thus E = 0 identifies primes and E = 1 identifies prime squares.",
            )}
          </p>
          <p>
            {t(
              "Se E = 2 ou 4, não há nascimento. Seja m = ⌊√n⌋. A primeira seta alterada, de índice primo p, contribui 2. Se houver mais uma, ela contribui 2 ou 4. Com duas seguintes, as três juntas já somam pelo menos 6. Logo E = 2 exige p = m e E = 4 exige p = m − 1.",
              "For E = 2 or 4 there is no birth. Let m = ⌊√n⌋. The first changed arrow has prime index p and contributes 2. A following arrow contributes 2 or 4. With two following arrows the total is at least 6. Thus E = 2 requires p = m and E = 4 requires p = m − 1.",
            )}
          </p>
          <p>
            {t(
              "Para p ≥ 3, n/p é ímpar. Entre m² e (m+1)² o único quociente ímpar possível é p+2 no primeiro caso e p+4 no segundo. Ambos precisam ser primos, pois um fator primo de um quociente composto seria menor que p. Reciprocamente, esses produtos só ativam p além da base e movem uma ou duas setas. Com p = 2, as exceções são 6 e 8 para E = 2, e 10 e 14 para E = 4.",
              "For p ≥ 3, n/p is odd. Between m² and (m+1)² the only possible odd quotient is p+2 in the first case and p+4 in the second. Both must be prime since a composite quotient would have a prime factor below p. Conversely these products activate only p beyond the base and move one or two arrows. The exceptions for p = 2 are 6 and 8 for E = 2, and 10 and 14 for E = 4.",
            )}
          </p>
        </details>
      </div>
    </div>
  );
}

export function EnergyFamily({n,E,t}:{n:number;E:number|null;t:Text}) {
  const m = Math.floor(Math.sqrt(n));
  if (E === 1) return <span>{m}²</span>;
  if (E === 2 && n >= 9) return <span>{t("Primos gêmeos","Twin primes")} · {m} × {m+2} = {m+1}² − 1</span>;
  if (E === 4 && n >= 16) return <span>{t("Primos com diferença 4","Primes differing by 4")} · {m-1} × {m+3} = {m+1}² − 4</span>;
  return null;
}
