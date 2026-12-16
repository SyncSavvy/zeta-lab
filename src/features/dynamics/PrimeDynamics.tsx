import { useState, useMemo, useEffect } from "react";
import { useObservatory } from "../../state/ObservatoryContext";
import {
  compose,
  dynamics,
  phase,
  windowPower,
  distance,
  norm,
} from "../../math/primeDynamics";
import {
  formatFactorization,
  factorizePositiveInt,
  evaluateZetaAnalytic,
} from "../../math/arithmeticPhase";
import type { Complex } from "../../types/math";
import "./dynamics.css";

const gold = "#ffc775",
  mint = "#51ebc4",
  pink = "#ff80bc",
  cyan = "#7dd3fc";
const first = 14.134725141734695;
const primes = [2, 3, 5, 7, 11, 13];
const num = (x: number) => x.toFixed(4);
function Clock({
  angle,
  label,
  color,
}: {
  angle: number;
  label: string;
  color: string;
}) {
  return (
    <div>
      <svg viewBox="-45 -45 90 90" aria-hidden="true">
        <circle r="36" fill="#0b1320" stroke="#33465d" />
        {Array.from({ length: 24 }, (_, i) => (
          <path
            key={i}
            transform={`rotate(${15 * i})`}
            d={i % 6 ? "M0 -36v3" : "M0 -38v7"}
            stroke={i % 6 ? "#415269" : color}
          />
        ))}
        <g transform={`rotate(${(-angle * 180) / Math.PI})`} fill={color}>
          <path d="M0 0H32" stroke={color} strokeWidth="2.2" />
          <path d="M36 0L25 -4V4Z" />
          <circle r="3" />
        </g>
      </svg>
      <b style={{ color }}>{label}</b>
      <small>
        {Math.atan2(Math.sin(angle), Math.cos(angle)).toFixed(2)} rad
      </small>
    </div>
  );
}

export default function PrimeDynamics() {
  const { lang, setComputeMetrics } = useObservatory();
  const tr = (a: string, b: string) => (lang === "pt" ? a : b);
  const [s, S] = useState(0.5),
    [t, T] = useState(first),
    [n, N] = useState(128),
    [k, K] = useState(12),
    [w, W] = useState(100);
  const [play, run] = useState(false),
    [zoom, Z] = useState(false);
  useEffect(() => {
    if (!play) return;
    const id = setInterval(
      () => T((v) => (v + 0.025 > 50 ? 2 : v + 0.025)),
      50,
    );
    return () => clearInterval(id);
  }, [play]);
  const d = useMemo(() => dynamics(s, t, n), [s, t, n]);
  const mean = useMemo(() => windowPower(s, n, w), [s, n, w]);
  const ref = useMemo(
    () => evaluateZetaAnalytic({ re: s, im: t }).zeta!,
    [s, t],
  );
  const range = useMemo(
    () => Array.from({ length: 4 }, (_, i) => dynamics(s, t, n * 2 ** i)),
    [s, t, n],
  );
  const factors = factorizePositiveInt(k);
  const clocks = [...new Set([...factors.map((f) => f.p), ...primes])]
    .slice(0, 6)
    .sort((a, b) => a - b);
  const focus = zoom ? ref : { re: 0, im: 0 };
  const visible = zoom ? d.path.slice(n) : d.path;
  const scale =
    128 / Math.max(0.0001, ...[...visible, ref].map((z) => distance(z, focus)));
  const x = (z: Complex) => 250 + (z.re - focus.re) * scale,
    y = (z: Complex) => 153 - (z.im - focus.im) * scale;
  const pts = (a: Complex[]) => a.map((p) => x(p) + "," + y(p)).join(" ");
  const metric = (label: string, value: string, color = cyan) => (
    <div>
      <small>{label}</small>
      <b style={{ color }}>{value}</b>
    </div>
  );
  const pick = (v: number) => {
    run(false);
    T(v);
  };
  useEffect(() => {
    setComputeMetrics({
      elapsedMs: 0,
      workersUsed: 0,
      resolution: "SVG",
      sampleCount: n,
      precisionNote: "Float64",
      taskName: lang === "pt" ? "Dinâmica dos Primos" : "Prime Dynamics",
      method: "Sₙ · Gram",
      status: "ready",
    });
  }, [lang, setComputeMetrics, n]);
  return (
    <section className="pd">
      <div className="pd-wrap">
        <div className="pd-row">
          <div>
            <small>𝕋 · ALT + 7</small>
            <h2>{tr("Dinâmica dos Primos", "Prime Dynamics")}</h2>
          </div>
          <div className="pd-row">
            <button
              onClick={() => {
                S(0.5);
                pick(first);
              }}
            >
              {tr("Primeiro zero", "First zero")} ρ₁
            </button>
            <button aria-pressed={play} onClick={() => run(!play)}>
              {play ? tr("Ⅱ Pausar", "Ⅱ Pause") : tr("▶ Animar", "▶ Play")}
            </button>
          </div>
        </div>
        <div className="pd-control">
          <label>
            σ = {s.toFixed(2)}
            <input
              type="range"
              min=".1"
              max="1.5"
              step=".01"
              value={s}
              onChange={(e) => S(+e.target.value)}
            />
          </label>
          <label>
            t = {t.toFixed(6)}
            <input
              type="range"
              min="2"
              max="50"
              step="any"
              value={t}
              onChange={(e) => pick(+e.target.value)}
            />
          </label>
          <label>
            N{" "}
            <select value={n} onChange={(e) => N(+e.target.value)}>
              {[16, 32, 64, 128, 256, 512].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            {tr("Número", "Number")}{" "}
            <select value={k} onChange={(e) => K(+e.target.value)}>
              {Array.from({ length: 119 }, (_, i) => (
                <option key={i}>{i + 2}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="pd-grid">
          <div>
            <article>
              <div className="pd-row">
                <h3>{tr("Relógios primos", "Prime clocks")}</h3>
                <code>θₚ = −t log p</code>
              </div>
              <div className="pd-clocks">
                {clocks.map((p) => (
                  <Clock
                    key={p}
                    angle={phase(p, t)}
                    color={factors.some((f) => f.p === p) ? gold : cyan}
                    label={String(p)}
                  />
                ))}
              </div>
              <div className="pd-factor">
                <Clock label={String(k)} color={mint} angle={compose(k, t)} />
                <div>
                  <h3>
                    {k} = {formatFactorization(k, factors, lang)}
                  </h3>
                  <code>
                    θ({k}) ≡{" "}
                    {factors
                      .map((f) => (f.exp === 1 ? "" : f.exp) + "θ(" + f.p + ")")
                      .join(" + ")}{" "}
                    (mod 2π)
                  </code>
                  <p>
                    {tr(
                      "Os fatores em dourado geram o ângulo verde. Cada expoente multiplica uma rotação.",
                      "Gold factors generate the green angle. Each exponent multiplies a rotation.",
                    )}
                  </p>
                </div>
              </div>
            </article>
            <article>
              <h3>
                {tr("Energia e interferência", "Energy and interference")}
              </h3>
              <div className="pd-stats">
                {metric("Eₙ = ∑ n⁻²σ", num(d.energy))}
                {metric("|Sₙ|²", num(d.power), mint)}
                {metric("I = |Sₙ|² − Eₙ", num(d.interference), gold)}
              </div>
              <p>
                {d.interference < 0
                  ? tr("Interferência destrutiva", "Destructive interference")
                  : tr(
                      "Interferência construtiva",
                      "Constructive interference",
                    )}{" "}
                · {tr("Coerência", "Coherence")} |Sₙ| / ∑ n⁻σ ={" "}
                {(100 * d.coherence).toFixed(2)}%
              </p>
              <progress
                max="1"
                value={d.coherence}
                aria-label={tr("Coerência", "Coherence")}
              />
              <div className="pd-row">
                <label>
                  {tr("Janela", "Window")} [−T, T]{" "}
                  <select value={w} onChange={(e) => W(+e.target.value)}>
                    {[10, 100, 1000, 10000, 1000000].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <code>⟨|Sₙ|²⟩ = {num(mean)}</code>
              </div>
              <p>
                {tr(
                  "A média na janela tende a Eₙ quando T cresce com N fixo. Mover t altera a potência instantânea.",
                  "The window mean approaches Eₙ as T grows at fixed N. Moving t changes instantaneous power.",
                )}
              </p>
            </article>
          </div>
          <div>
            <article>
              <div className="pd-row">
                <h3>{tr("Trajetória da soma", "Sum trajectory")}</h3>
                <button aria-pressed={zoom} onClick={() => Z(!zoom)}>
                  {zoom
                    ? tr("Ver tudo", "Full view")
                    : tr("Ampliar centro", "Zoom to center")}
                </button>
              </div>
              <svg
                className="pd-walk"
                viewBox="0 0 500 306"
                role="img"
                aria-label={tr(
                  "Somas parciais e centro ponderado",
                  "Partial sums and weighted center",
                )}
              >
                <defs>
                  <pattern
                    id="pgrid"
                    width="32"
                    height="32"
                    patternUnits="userSpaceOnUse"
                    x="250"
                    y="153"
                  >
                    <path d="M32 0H0V32" stroke="#1a293d" fill="none" />
                  </pattern>
                </defs>
                <rect width="500" height="306" fill="url(#pgrid)" />
                <path
                  d="M250 0V306M0 153H500"
                  stroke="#31435d"
                  strokeDasharray="4 5"
                />
                {!zoom && (
                  <polyline
                    points={pts(d.path.slice(0, n + 1))}
                    fill="none"
                    stroke={cyan}
                    strokeWidth="1.6"
                  />
                )}
                <polyline
                  points={pts(d.path.slice(n))}
                  fill="none"
                  stroke={gold}
                  strokeWidth="1.6"
                />
                <polygon
                  points={pts(d.tips)}
                  stroke={gold}
                  strokeDasharray="4 3"
                  fill="#ffbf6314"
                />
                {d.tips.map((z, i) => (
                  <circle
                    key={i}
                    cx={x(z)}
                    cy={y(z)}
                    r="3.7"
                    fill={i ? gold : cyan}
                  />
                ))}
                <circle
                  cx={x(ref)}
                  cy={y(ref)}
                  r="7"
                  fill="none"
                  stroke={pink}
                  strokeWidth="2.5"
                />
                <circle cx={x(d.center)} cy={y(d.center)} r="3.5" fill={mint} />
                <text x="10" y="294" fill="#9aafc9" fontSize="13">
                  ↔ 1 {tr("divisão", "division")} ={" "}
                  {(32 / scale).toPrecision(3)}
                </text>
              </svg>
              <div className="pd-row">
                <span style={{ color: cyan }}>● S({n})</span>
                <span style={{ color: gold }}>
                  ● S({d.m}), S({d.m + 1})
                </span>
                <span style={{ color: mint }}>● C</span>
                <span style={{ color: pink }}>○ ζ(s)</span>
              </div>
              <p>
                {s <= 1
                  ? tr(
                      "A série direta diverge aqui. A ponta azul é uma soma finita.",
                      "The direct series diverges here. The blue tip is a finite sum.",
                    )
                  : tr(
                      "A série converge absolutamente.",
                      "The series converges absolutely.",
                    )}
              </p>
            </article>
          </div>
        </div>
        <article>
          <div className="pd-row">
            <h3>
              {tr(
                "Centro de massa e fronteira de energia",
                "Barycenter and energy threshold",
              )}
            </h3>
            <code>
              {s === 0.5
                ? "Eₙ ~ log N"
                : s > 0.5
                  ? "Eₙ → ζ(2σ)"
                  : "Eₙ ~ N¹⁻²σ / (1−2σ)"}
            </code>
          </div>
          <p>
            {tr(
              "O centro verde combina três pontas com pesos positivos ou nulos. A referência rosa entra apenas na comparação.",
              "The green center blends three tips with nonnegative weights. The pink reference is used only for comparison.",
            )}{" "}
            {tr("Pesos", "Weights")} ≈ {d.weights.map(num).join(" · ")}
          </p>
          <table>
            <thead>
              <tr>
                <th>N</th>
                <th>Eₙ</th>
                <th>|Sₙ − ζ|</th>
                <th>|C|</th>
                <th>|C − ζ|</th>
              </tr>
            </thead>
            <tbody>
              {range.map((v, i) => (
                <tr key={i}>
                  <td>{n * 2 ** i}</td>
                  <td>{num(v.energy)}</td>
                  <td>{distance(v.tips[0], ref).toExponential(2)}</td>
                  <td>{norm(v.center).toExponential(2)}</td>
                  <td style={{ color: mint }}>
                    {distance(v.center, ref).toExponential(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <details>
            <summary>
              {tr("Como o centro é calculado", "How the center is computed")}
            </summary>
            <p>
              q = exp(π/|t|) · r = q^(1−σ) · m + u = q(N + ½) − ½ · 0 ≤ u &lt; 1
            </p>
            <p>C = [r S(N) + (1−u) S(m) + u S(m+1)] / (1+r)</p>
            <p>
              {tr(
                "A meia volta cancela o termo dominante da expansão assintótica. Para s fixo, o erro é Oₛ(N^(−σ−1)). A fronteira de energia por si só não determina onde ficam os zeros.",
                "Half a turn cancels the leading asymptotic term. At fixed s the error is Oₛ(N^(−σ−1)). The energy threshold alone cannot locate the zeros.",
              )}
            </p>
          </details>
        </article>
      </div>
    </section>
  );
}
