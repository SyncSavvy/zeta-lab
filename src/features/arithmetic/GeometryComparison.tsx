import { useMemo, useState } from "react";
import {
  compareAt,
  modular,
  rotations3d,
  scan,
  smoothBirth,
  spectrum,
} from "../../math/geometryComparison";
import "./geometryComparison.css";

type Props = {
  x: number;
  moving: boolean;
  en: boolean;
  jump: (x: number) => void;
  active: number;
  select: (a: number) => void;
};
const fmt = (v: number | null) =>
  v === null ? "—" : v === 0 ? "0" : String(+v.toPrecision(6));
const vec = (v: { x: number; y: number }) =>
  "(" + fmt(v.x) + ", " + fmt(v.y) + ")";
const metrics = ["individual", "interference", "global", "coherence"] as const;

function exportCSV(name: string, rows: (string | number | null)[][]) {
  const csv = rows.map((r) => r.join(",")).join("\n");
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function GeometryComparison({
  x,
  moving,
  en,
  jump,
  active,
  select,
}: Props) {
  const t = (pt: string, us: string) => (en ? us : pt);
  const [page, setPage] = useState(0);
  const [bin, setBin] = useState(0);
  const [pin, setPin] = useState<ReturnType<typeof compareAt>>();
  const [vectorsOnly, setVectorsOnly] = useState(false);
  const [filter, setFilter] = useState(0);
  const data = useMemo(() => compareAt(x, moving), [x, moving]);
  const f = useMemo(() => spectrum(data), [data]);
  const scanResult = useMemo(
    () => (page === 2 ? scan(moving) : null),
    [page, moving],
  );
  const hits =
    scanResult && (vectorsOnly ? scanResult.sameVector : scanResult.collisions);
  const n = Math.floor(x),
    m = data.rows.length,
    k = Math.min(bin, m - 1);
  const selected = data.rows[active - 1] ?? data.rows[0];
  const names = [
    t("Energia interna", "Internal energy"),
    t("Interferência", "Interference"),
    t("Energia global", "Global energy"),
    t("Coerência", "Coherence"),
  ];
  const frame = (mode: boolean) =>
    mode ? t("móvel", "moving") : t("fixo", "fixed");
  const tabs = [
    t("Camadas", "Layers"),
    "Fourier",
    t("Buscar colisões", "Find collisions"),
    t("Toro e produto", "Torus and product"),
    t("Nascimento suave", "Smooth birth"),
    t("Rotações 3D", "3D rotations"),
  ];
  const values = page === 1 ? f.powers : data.rows.map((r) => r.energy);
  const top = Math.max(1e-20, ...values);
  const birth = smoothBirth(x);
  const mod = modular(n);
  const filename = "geometry-" + (moving ? "moving" : "fixed") + "-" + x;
  function save() {
    exportCSV(filename, [
      [
        "x",
        "moving",
        "a",
        "H_re",
        "H_im",
        "S_re",
        "S_im",
        "delta_re",
        "delta_im",
        "energy",
        "k",
        "DFT_re",
        "DFT_im",
        "power",
        ...metrics,
      ],
      ...data.rows.map((r, j) => [
        x,
        Number(moving),
        r.a,
        r.harmonic.x,
        r.harmonic.y,
        r.synced.x,
        r.synced.y,
        r.delta.x,
        r.delta.y,
        r.energy,
        j,
        f.bins[j].x,
        f.bins[j].y,
        f.powers[j],
        ...metrics.map((key) => data[key]),
      ]),
    ]);
  }
  return (
    <section className="gc" data-testid="geometry-comparison">
      <div className="cl-row">
        <strong>{t("Geometrias comparadas", "Geometry comparison")}</strong>
        <span>
          x = {fmt(x)} · {frame(moving)} · m = {m}
        </span>
        <button onClick={() => setPin(data)}>
          {t("Fixar referência", "Pin reference")}
        </button>
        {pin && (
          <button onClick={() => setPin(undefined)}>
            × {fmt(pin.x)} · {frame(pin.moving)}
          </button>
        )}
        <button onClick={save}>CSV</button>
      </div>
      <div className="gc-metrics">
        {metrics.map((key, i) => (
          <div key={key}>
            {names[i]} · {["E", "I", "|Δ|²", "C"][i]}
            <strong>{fmt(data[key])}</strong>
            {pin && (
              <small>
                ↳ {fmt(pin.x)} · {fmt(pin[key])}
              </small>
            )}
          </div>
        ))}
      </div>
      <p>
        |Δ|² = E + I ·{" "}
        {data.coherence === null
          ? t(
              "Diferenças abaixo do limiar. C indefinida.",
              "Differences below threshold. C undefined.",
            )
          : t(
              "I negativo indica cancelamento parcial ou total. C = |Δ|²/(mE).",
              "Negative I indicates partial or total cancellation. C = |Δ|²/(mE).",
            )}
      </p>
      <div className="cl-modes">
        {tabs.map((title, i) => (
          <button key={i} aria-pressed={page === i} onClick={() => setPage(i)}>
            {title}
          </button>
        ))}
      </div>
      {page <= 1 && (
        <>
          <div>
            Δ {vec({ x: data.dx, y: data.dy })} · |Δ| ={" "}
            {fmt(Math.sqrt(data.global))} · arg Δ ={" "}
            {data.global < 1e-20
              ? "—"
              : fmt((Math.atan2(data.dy, data.dx) * 180) / Math.PI) + "°"}
          </div>
          <div className="cl-row">
            <b>
              {page === 0
                ? t("Energia por camada · |δₐ|²", "Energy by layer · |δₐ|²")
                : t(
                    "Energia por frequência · |Fₖ|²/m",
                    "Energy per frequency · |Fₖ|²/m",
                  )}
            </b>
            <span>
              {t("Escala máxima", "Full scale")} {fmt(top)}
            </span>
          </div>
          <div className="gc-bars">
            {values.map((v, j) => (
              <button
                key={j}
                title={fmt(v)}
                aria-label={
                  (page === 1 ? "k=" : "a=") +
                  (page === 1 ? j : j + 1) +
                  " · " +
                  fmt(v)
                }
                aria-pressed={page === 1 ? j === k : j + 1 === active}
                onClick={() => (page === 1 ? setBin(j) : select(j + 1))}
              >
                <i style={{ height: (100 * v) / top + "%" }} />
                {page === 1 ? j : j + 1}
              </button>
            ))}
          </div>
          {page === 0 ? (
            <>
              <div className="cl-row">
                a = {selected.a} · H {vec(selected.harmonic)} · S{" "}
                {vec(selected.synced)} · δ {vec(selected.delta)} · |δ|² ={" "}
                {fmt(selected.energy)}
              </div>
              <p>
                {t(
                  "Cada barra compara duas setas, não seus pontos finais. A camada ainda ausente vale zero. A soma das barras é E.",
                  "Each bar compares two arrows, not their endpoints. A missing layer is zero. Bars sum to E.",
                )}
              </p>
            </>
          ) : (
            <>
              <div>
                k = {k} · Fₖ {vec(f.bins[k])} · |Fₖ|²/m = {fmt(f.powers[k])}
              </div>
              <p>
                {t(
                  "A frequência zero é a diferença das pontas. A inversão usa as partes real e imaginária de todos os modos.",
                  "Bin zero is the tip difference. Inversion uses real and imaginary parts of all bins.",
                )}
              </p>
              <div>
                {t("Erro de Parseval", "Parseval error")} {fmt(f.parseval)} ·{" "}
                {t("Erro máximo de reconstrução", "Max reconstruction error")}{" "}
                {fmt(f.error)}
              </div>
            </>
          )}
        </>
      )}
      {scanResult && (
        <>
          <div className="cl-row">
            <b>
              1 – {scanResult.samples.length} · {frame(moving)}
            </b>
            <button
              onClick={() =>
                exportCSV("scan-" + (moving ? "moving" : "fixed"), [
                  ["n", "d", "dx", "dy", ...metrics],
                  ...scanResult.samples.map((r) => [
                    r.x,
                    r.d,
                    r.dx,
                    r.dy,
                    ...metrics.map((key) => r[key]),
                  ]),
                ])
              }
            >
              CSV · 1–1000
            </button>
            {scanResult.closest && (
              <button onClick={() => jump(scanResult.closest!.x)}>
                {t("Menor |Δ| com E > 10⁻²⁰", "Minimum |Δ| with E > 10⁻²⁰")} ·{" "}
                {scanResult.closest.x}
              </button>
            )}
          </div>
          <div className="cl-modes">
            {names.map((name, i) => (
              <button
                key={name}
                aria-pressed={filter === i}
                onClick={() => setFilter(i)}
              >
                {name}
              </button>
            ))}
          </div>
          <Trend
            values={scanResult.samples.map((s) => s[metrics[filter]])}
            n={n}
            jump={jump}
            title={names[filter]}
          />
          <label>
            <input
              type="checkbox"
              checked={vectorsOnly}
              onChange={(e) => setVectorsOnly(e.target.checked)}
            />
            {t(
              "Exigir também distância entre vetores ≤ 10⁻⁹",
              "Also require vector distance ≤ 10⁻⁹",
            )}
          </label>
          <p>
            {t(
              "Candidatos com diferença de módulos ≤ 10⁻⁹ e diferença de E > 10⁻⁸. Clique para fixar o primeiro e abrir o segundo. Tolerâncias numéricas, sem certificação.",
              "Candidates with modulus gap ≤ 10⁻⁹ and E gap > 10⁻⁸. Click to pin the first and open the second. Numerical tolerances only.",
            )}{" "}
            · {hits?.length}
          </p>
          <div className="cl-row gc-results">
            {hits?.map(([a, b]) => (
              <button
                key={a + "-" + b}
                onClick={() => {
                  setPin(compareAt(a, moving));
                  jump(b);
                }}
              >
                {a} ↔ {b}
              </button>
            ))}
          </div>
        </>
      )}
      {page === 3 && (
        <>
          <div>
            n = ⌊x⌋ = {n} · P = ∏ 2|sin(πn/a)| ≈ {fmt(mod.product)} ·{" "}
            {n === 1
              ? t("unidade", "unit")
              : mod.clocks.some((c) => c.r === 0)
                ? t("composto", "composite")
                : t("primo", "prime")}
          </div>
          <p>
            {t(
              "Cada relógio mostra n mod a. Verde indica divisor. Para pares ocupados, u = ln(n/a²). Classificação por restos inteiros.",
              "Each dial shows n mod a. Green means divisor. For occupied pairs, u = ln(n/a²). Classification uses integer remainders.",
            )}
          </p>
          <p>
            {t(
              "Mapa dos restos r/a · 24 inteiros. Verde marca r = 0, tons mais claros indicam frações maiores. Selecione uma coluna.",
              "Remainder map r/a · 24 integers. Green marks r = 0, lighter shades indicate larger fractions. Select a column.",
            )}
          </p>
          <div className="gc-map">
            {Array.from({ length: 24 }, (_, j) => {
              const value = Math.max(1, Math.min(977, n - 11)) + j;
              return (
                <button
                  key={value}
                  aria-pressed={n === value}
                  onClick={() => jump(value)}
                >
                  {Array.from(
                    { length: Math.floor(Math.sqrt(Math.max(24, n + 12))) - 1 },
                    (_, i) => {
                      const a = i + 2,
                        r = value % a;
                      return (
                        <i
                          key={a}
                          title={value + " mod " + a + " = " + r}
                          style={{
                            background:
                              a * a > value
                                ? "transparent"
                                : r === 0
                                  ? "#51ebba"
                                  : "hsl(220 65% " + (20 + (58 * r) / a) + "%)",
                          }}
                        />
                      );
                    },
                  )}
                  {value}
                </button>
              );
            })}
          </div>
          <div className="cl-row">
            {mod.clocks.map((c) => (
              <button
                key={c.a}
                onClick={() => select(c.a)}
                aria-pressed={active === c.a}
              >
                <svg width="54" height="54" viewBox="-25 -25 50 50">
                  <circle r="21" stroke="#465c74" fill="none" />
                  <line
                    x2={21 * Math.cos(c.angle)}
                    y2={-21 * Math.sin(c.angle)}
                    stroke={c.r ? "#22d3ee" : "#4ade80"}
                    strokeWidth="2"
                  />
                </svg>
                a={c.a} · r={c.r}
                {c.u !== null && <div>u≈{fmt(c.u)}</div>}
              </button>
            ))}
          </div>
        </>
      )}
      {page === 4 && (
        <>
          <div className="cl-row">
            {[8, 8.25, 8.5, 8.75, 9].map((time) => (
              <button key={time} onClick={() => jump(time)}>
                {time}
              </button>
            ))}
          </div>
          <div>
            a = {birth.a} · u = {fmt(birth.u)} · w = 3u² − 2u³
          </div>
          {[birth.u, birth.w].map((w, i) => (
            <div key={i}>
              {i ? t("Suave", "Smooth") : t("Linear", "Linear")} · {fmt(w)}
              <div className="gc-progress">
                <i style={{ width: 100 * w + "%" }} />
              </div>
            </div>
          ))}
          <p>
            {t(
              "Experimento isolado de comprimento no intervalo anterior ao quadrado. As duas cadeias originais permanecem intactas.",
              "Isolated length experiment before the square. Both original chains remain unchanged.",
            )}
          </p>
        </>
      )}
      {page === 5 && (
        <>
          <p>
            {t(
              "Experimento com fases locais harmônicas e eixos X, Y, Z alternados por camada. Projeção dos eixos girados por dois produtos em ordens opostas.",
              "Experiment with local harmonic phases and cyclic X, Y, Z axes. Projected rotated axes for opposite product orders.",
            )}
          </p>
          <div className="cl-row">
            {[false, true].map((rev) => (
              <div key={String(rev)}>
                <Axes q={rotations3d(x, rev)} />
                {rev ? "Qₘ ··· Q₁" : "Q₁ ··· Qₘ"} = (
                {rotations3d(x, rev).map(fmt).join(", ")})
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function Trend({
  values,
  n,
  jump,
  title,
}: {
  values: (number | null)[];
  n: number;
  jump: (x: number) => void;
  title: string;
}) {
  const nums = values.map((v) => v ?? 0);
  const lo = Math.min(0, ...nums),
    hi = Math.max(1e-15, ...nums);
  const y = (v: number) => 98 - (96 * (v - lo)) / (hi - lo);
  return (
    <div>
      <svg
        role="img"
        aria-label={title}
        viewBox="0 0 1000 100"
        preserveAspectRatio="none"
        className="gc-trend"
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          jump(1 + Math.floor((1000 * (e.clientX - box.left)) / box.width));
        }}
      >
        <path d={"M0 " + y(0) + " H1000"} stroke="#64748b" />
        <path
          d={values
            .map((v, j) =>
              v === null ? "" : "M" + j + " " + y(0) + " V" + y(v),
            )
            .join(" ")}
          stroke="#22d3ee"
          strokeWidth=".7"
        />
        <path d={"M" + (n - 1) + " 0 V100"} stroke="#ffbf65" strokeWidth="3" />
      </svg>
      {title} · [{fmt(lo)}, {fmt(hi)}] · n = {n} → {fmt(values[n - 1])}
      <input
        style={{ width: "100%" }}
        aria-label="n"
        type="range"
        min={1}
        max={1000}
        value={n}
        onChange={(e) => jump(+e.target.value)}
      />
    </div>
  );
}

function Axes({ q: [w, x, y, z] }: { q: number[] }) {
  const axes = [
    [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],
    [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
    [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)],
  ];
  return (
    <svg width="160" height="160" viewBox="-75 -75 150 150">
      {axes.map(([a, b, c], j) => {
        const X = 48 * (a - c) * Math.SQRT1_2,
          Y = (48 * (a + c - 2 * b)) / Math.sqrt(6),
          color = ["#ff8796", "#22d3ee", "#ffc555"][j];
        return (
          <g key={j}>
            <line x2={X} y2={Y} stroke={color} strokeWidth="2" />
            <text x={X * 1.15} y={Y * 1.15} fill={color}>
              {"XYZ"[j]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
