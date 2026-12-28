import { GeometryComparison } from "./GeometryComparison";
import { LayerFormula } from "./LayerFormula";
import { PointerTriangle } from "../../components/PointerTriangle";
import { useObservatory } from "../../state/ObservatoryContext";
import { ContinuousChain } from "./ContinuousChain";
import { useEffect, useRef, useState } from "react";
import {
  continuousChain,
  syncedChain,
  continuousPhase,
  syncedPhase,
  sampleLayers,
  maxTime,
  parseTime,
  type Grid,
} from "../../math/continuousLayers";
import { layerDials } from "../../math/layerRotation";
import "./continuousLayers.css";

const timePresets = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "15",
  "20",
  "30",
  "40",
  "50",
  "100",
  "500",
  "√2",
  "π",
  "e",
  "4,5",
  "8,5",
  "11",
  "25",
];

const palette = [
  "#22d3ee",
  "#ba9eff",
  "#ffc555",
  "#51ebba",
  "#ff89bd",
  "#75adff",
];
const fmt = (n: number, digits = 3) => String(+n.toFixed(digits));
const deg = (angle: number) => fmt((angle * 180) / Math.PI, 2) + "°";
const radians = Math.PI / 2;
const point = (r: number, angle: number) => [
  r * Math.cos(angle),
  -r * Math.sin(angle),
];

export function ContinuousLayers({
  n,
  en,
  go,
}: {
  n: number;
  en: boolean;
  go: (n: number) => void;
}) {
  const t = (pt: string, eng: string) => (en ? eng : pt);
  const { inspectPointers } = useObservatory();
  const [x, setX] = useState(Math.min(n, maxTime));
  const [playing, play] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [input, edit] = useState<string | null>(null);
  const [error, invalid] = useState(false);
  const [grid, setGrid] = useState<Grid>("integer");
  const [lockTurns, setLockTurns] = useState(false);
  const [moving, setMoving] = useState(true);
  const [showDelta, setShowDelta] = useState(false);
  const aligned = grid === "integer" && lockTurns;
  const [res, setRes] = useState(2);
  const [trail, setTrail] = useState(true);
  const [compare, setCompare] = useState(false);
  const [focus, select] = useState(1);
  const [sync, setSync] = useState(n <= maxTime);
  const lastColumn = useRef(n);
  const whole = Math.floor(x);
  useEffect(() => {
    const changed = lastColumn.current !== n;
    lastColumn.current = n;
    if (!sync) return;
    if (changed) {
      // The table echoes our own requests. Keep the fractional clock running.
      if (n === whole) return;
      play(false);
      edit(null);
      invalid(false);
      if (n > maxTime) setSync(false);
      else setX(n);
    } else if (whole !== n) {
      go(whole);
    }
  }, [n, sync, whole, go]);
  useEffect(() => {
    if (!playing) return;
    let id: number,
      previous = performance.now();
    function tick(now: number) {
      const dt = Math.min(80, Math.max(0, now - previous)) / 1000;
      previous = now;
      setX((last) => Math.min(maxTime, last + dt * speed));
      id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, speed]);
  useEffect(() => {
    if (x === maxTime) play(false);
  }, [x]);
  function jump(value: number | null) {
    play(false);
    invalid(value === null);
    if (value !== null) {
      edit(null);
      setX(Math.max(1, Math.min(maxTime, value)));
    }
  }
  const layers = sampleLayers(x, grid, res);
  const active = layers.includes(focus) ? focus : 1;
  const { dials: held, re, im } = layerDials(whole);
  const rows = layers.map((a) => {
    const p = aligned ? syncedPhase(a, x) : continuousPhase(a, x);
    const r = 18 + (96 * a) / Math.sqrt(x);
    const color = Number.isInteger(a)
      ? palette[(a - 1) % palette.length]
      : `hsl(${(a * 137) % 360} 78% 70%)`;
    const [cx, cy] = point(r, p.angle);
    const ref = Number.isInteger(a) ? held[a - 1] : undefined;
    return { ...p, a, r, color, cx, cy, ref };
  });
  const current = rows.find((d) => d.a === active)!;
  const step =
    grid === "integer" ? "1" : grid === "fraction" ? "1/" + res : "√2/" + res;
  const [dragStart, lockStart] = useState<number | null>(null);
  const zoomStart =
    dragStart ?? Math.max(1, Math.min(maxTime - 2, Math.floor(x) - 1));
  return (
    <div className="clab">
      <div className="cl-row cl-head">
        <h3 className="text-sm text-white font-semibold">
          {t("Osciladores das camadas", "Layer oscillators")}
        </h3>
        <div className="cl-stepper">
          <button
            disabled={x <= 1}
            aria-label={t("Inteiro anterior", "Previous integer")}
            onClick={() => jump(Math.ceil(x) - 1)}
          >
            ◀
          </button>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              jump(input === null ? x : parseTime(input));
            }}
          >
            <label>
              x ={" "}
              <input
                type="text"
                aria-label={t("Tempo real", "Real time")}
                aria-invalid={error}
                maxLength={80}
                value={input ?? fmt(x, 6)}
                onFocus={() => play(false)}
                onChange={(e) => {
                  play(false);
                  edit(e.target.value);
                  invalid(false);
                }}
              />
            </label>
            <button>{t("Ir", "Go")}</button>
          </form>
          <button
            disabled={x >= maxTime}
            aria-label={t("Próximo inteiro", "Next integer")}
            onClick={() => jump(whole + 1)}
          >
            ▶
          </button>
        </div>
        <button
          className="cl-play"
          onClick={() => {
            if (x === maxTime) setX(1);
            edit(null);
            invalid(false);
            play(!playing);
          }}
        >
          {playing ? t("Ⅱ Pausar", "Ⅱ Pause") : t("Animar", "Play")}
        </button>
        <span title={"n = " + whole} className="font-mono text-amber-200">
          {t("Soma unitária", "Unit sum")} Σ iᵏ = {re} {im < 0 ? "−" : "+"}{" "}
          {Math.abs(im)}i
        </span>
        <LayerFormula en={en} count={held.length} />
      </div>
      <div className="cl-row cl-speed">
        <label>
          1
          <input
            type="range"
            aria-label={t("Tempo dos osciladores", "Oscillator time")}
            min="1"
            max={maxTime}
            step=".001"
            value={x}
            onPointerDown={() => play(false)}
            onChange={(e) => jump(+e.target.value)}
          />
          {maxTime}
        </label>
        <label>
          {t("Velocidade", "Speed")}
          <select
            aria-label={t("Velocidade", "Speed")}
            value={speed}
            onChange={(e) => setSpeed(+e.target.value)}
          >
            {[0.1, 0.25, 0.5, 1, 2, 4].map((v) => (
              <option key={v} value={v}>
                {v}×
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <p role="alert">
          {t(
            "Use um valor de 1 a 1000, como 1,5, √2 ou 2π.",
            "Use a value from 1 to 1000, such as 1.5, √2 or 2π.",
          )}
        </p>
      )}
      <details className="cl-fine">
        <summary>
          {t("Atalhos e ajuste fino", "Presets and fine adjustment")} · ±0,01
        </summary>
        <div className="cl-row">
          {timePresets.map((s) => (
            <button key={s} onClick={() => jump(parseTime(s))}>
              {en ? s.replace(",", ".") : s}
            </button>
          ))}
        </div>
        <div className="cl-slider">
          <button onClick={() => jump(x - 0.01)} disabled={x <= 1}>
            −0,01
          </button>
          <span>{zoomStart}</span>
          <input
            aria-label={t("Ajuste fino", "Fine time")}
            type="range"
            min={zoomStart}
            max={zoomStart + 2}
            step=".001"
            onPointerDown={() => {
              play(false);
              lockStart(zoomStart);
            }}
            onLostPointerCapture={() => lockStart(null)}
            onPointerUp={() => lockStart(null)}
            onPointerCancel={() => lockStart(null)}
            value={x}
            onChange={(e) => jump(+e.target.value)}
          />
          <span>{zoomStart + 2}</span>
          <button onClick={() => jump(x + 0.01)} disabled={x >= maxTime}>
            +0,01
          </button>
        </div>
      </details>
      <div className="cl-row">
        <label>
          {t("Camadas", "Layers")}{" "}
          <select
            value={grid}
            onChange={(e) => {
              setGrid(e.target.value as Grid);
              select(1);
            }}
          >
            <option value="integer">{t("Inteiras", "Integer")}</option>
            <option value="fraction">{t("Fracionárias", "Fractional")}</option>
            <option value="real">
              {t("Reais amostradas", "Sampled real")}
            </option>
          </select>
        </label>
        {grid !== "integer" && (
          <label>
            {t("Resolução", "Resolution")}{" "}
            <select value={res} onChange={(e) => setRes(+e.target.value)}>
              {[2, 4, 8].map((k) => (
                <option key={k} value={k}>
                  {k}×
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          <input
            type="checkbox"
            checked={trail}
            onChange={(e) => setTrail(e.target.checked)}
          />{" "}
          {t("Rastros", "Trails")}
        </label>
        <label>
          <input
            type="checkbox"
            checked={compare}
            onChange={(e) => setCompare(e.target.checked)}
          />{" "}
          {t("Comparar com o discreto", "Compare with discrete")}
        </label>
        <label>
          <input
            type="checkbox"
            checked={sync}
            onChange={(e) => setSync(e.target.checked)}
          />
          {t("Sincronizar com a tabela", "Sync with table")}
        </label>
      </div>
      {grid === "integer" ? (
        <div className="cl-row">
          <div
            className="cl-modes"
            role="group"
            aria-label={t("Movimento", "Motion")}
          >
            <button
              type="button"
              aria-pressed={!aligned}
              onClick={() => setLockTurns(false)}
            >
              {t("Harmônico original", "Original harmonic")}
            </button>
            <button
              type="button"
              aria-pressed={aligned}
              onClick={() => setLockTurns(true)}
            >
              {t("Sincronizado com os naturais", "Synced to integers")}
            </button>
          </div>
          <label style={{ color: "#ff8796" }}>
            <input
              type="checkbox"
              checked={showDelta}
              onChange={(e) => setShowDelta(e.target.checked)}
            />
            {t(
              "Comparar as pontas (Δ) · Geometrias comparadas",
              "Compare tips (Δ) · Geometry comparison",
            )}
          </label>
        </div>
      ) : (
        <p>
          {t(
            "Camadas amostradas usam o movimento harmônico. Selecione Inteiras para comparar os modelos.",
            "Sampled layers use harmonic motion. Select Integer to compare models.",
          )}
        </p>
      )}
      <div className="cl-columns">
        <h3 className="cl-title">
          {t(
            "Sistema orbital e caminho vetorial",
            "Orbital system and vector path",
          )}
        </h3>
        <div className="cl-plot">
          <div className="cl-row">
            <strong>
              {t("Órbitas de centro comum", "Common-centre orbits")}
            </strong>
            <span>
              {rows.length} {t("camadas", "layers")} · Δa = {step}
              {grid !== "integer" ? t(" + inteiras", " + integers") : ""}
            </span>
          </div>
          <svg
            viewBox="-146 -146 292 292"
            role="img"
            aria-label={t(
              "Fases orbitais contínuas",
              "Continuous orbital phases",
            )}
          >
            <path
              d="M-128 0H128 M0 -128V128"
              stroke="#394962"
              strokeDasharray="3 4"
            />
            {["0°", "90°", "180°", "270°"].map((label, i) => {
              const [x, y] = point(134, i * radians);
              return (
                <text
                  key={label}
                  x={x}
                  y={y + 3}
                  textAnchor="middle"
                  fill="#a3b4cb"
                  fontSize="9"
                >
                  {label}
                </text>
              );
            })}
            {rows.map(({ a, r, cx, cy, color, ref, angle, age }) => {
              const selected = active === a;
              const pulse = Math.max(0, 1 - age / 0.22);
              const delta = Math.min(
                Math.PI * 0.82,
                aligned
                  ? (Math.floor((x - a * a) / a) +
                      ((whole + 1) % a === 0 ? x - whole : 0)) *
                      radians
                  : ((x - a * a) * radians) / a,
              );
              const [sx, sy] = point(r, angle - delta);
              return (
                <g
                  key={a}
                  onClick={() => select(a)}
                  style={{ cursor: "pointer" }}
                >
                  <title>
                    a = {fmt(a, 6)} · {deg(angle)}
                  </title>
                  <circle
                    r={r}
                    fill="none"
                    stroke={selected ? color : "#394962"}
                    strokeOpacity={
                      selected ? 0.6 : Math.min(0.75, 16 / rows.length)
                    }
                    strokeWidth=".8"
                  />
                  {trail && delta > 0 && (
                    <path
                      d={`M${sx} ${sy} A${r} ${r} 0 0 0 ${cx} ${cy}`}
                      fill="none"
                      stroke={color}
                      strokeWidth={selected ? 3 : 1.6}
                      opacity={selected ? 0.68 : Math.min(0.4, 8 / rows.length)}
                    />
                  )}
                  {compare && ref && (
                    <g stroke="#ced8e8" fill="none" opacity=".75">
                      <line
                        x2={r * ref.x}
                        y2={-r * ref.y}
                        strokeDasharray="3 4"
                      />
                      <circle cx={r * ref.x} cy={-r * ref.y} r="6" />
                    </g>
                  )}
                  {(selected || rows.length <= 12) && (
                    <line
                      x2={cx}
                      y2={cy}
                      stroke={color}
                      strokeWidth={selected ? 1.7 : 1}
                      opacity={selected ? 1 : 0.5}
                    />
                  )}
                  {pulse > 0 && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={8 + 7 * (1 - pulse)}
                      fill="#ffcf58"
                      stroke="#ffe49a"
                      opacity={pulse * 0.65}
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={selected ? 5 : rows.length > 30 ? 2 : 3.6}
                    fill={color}
                    stroke={selected ? "white" : "none"}
                  />
                </g>
              );
            })}
            <circle r="3" fill="#ffcb60" />
          </svg>
          <p>
            {t(
              "O halo dourado marca cada novo giro de 90°.",
              "Gold marks each new 90° turn.",
            )}{" "}
            {compare &&
              t(
                "Círculos vazios mostram as fases retidas.",
                "Hollow circles show held phases.",
              )}
          </p>
        </div>
        <ContinuousChain
          {...{
            moving,
            setMoving,
            x,
            rows,
            held,
            active,
            select,
            compare,
            trail,
            en,
            aligned,
          }}
          showDelta={grid === "integer" && showDelta}
          nextColor={palette[rows.length % palette.length]}
        />
        <div className="cl-inspect">
          <div className="cl-row">
            <strong style={{ color: current.color }}>
              a = {fmt(active, 6)}
            </strong>
            <span>
              {aligned
                ? t("Giro entre inteiros", "Turn between integers")
                : "θ = (x − a²) · 90° / a"}
            </span>
          </div>
          <div className="cl-stats">
            <div>
              {t("Fase", "Phase")}
              <b>{deg(current.angle)}</b>
            </div>
            <div>
              {t("Nascimento", "Birth")}
              <b>{fmt(active * active)}</b>
            </div>
            <div>
              {t("Próximo giro", "Next turn")}
              <b>
                {fmt(
                  active * active +
                    (Math.floor((x - active * active) / active + 1e-10) + 1) *
                      active,
                )}
              </b>
            </div>
          </div>
          <div className="cl-triangle">
            <PointerTriangle angle={current.angle} en={en} compact />
            <button
              className="cl-play"
              onClick={() => {
                play(false);
                const path = aligned
                  ? syncedChain(x, moving)
                  : continuousChain(x, layers, moving);
                const label = (a: number) =>
                  "x = " + fmt(x, 6) + " · a = " + fmt(a, 6);
                const entries = rows.map((row) => ({
                  label: label(row.a) + " · local",
                  angle: row.angle,
                }));
                for (const { a, from, to } of path.steps) {
                  entries.push({
                    label: label(a) + t(" · caminho", " · path"),
                    angle: Math.atan2(to.y - from.y, to.x - from.x),
                  });
                }
                if (path.length > 1e-10)
                  entries.push({
                    label: t("Resultante", "Resultant"),
                    angle: Math.atan2(path.im, path.re),
                  });
                inspectPointers({
                  origin: "arithmetic",
                  index: rows.indexOf(current),
                  entries,
                });
              }}
            >
              {t(
                "Abrir em Trigonometria & Spin",
                "Open in Trigonometry & Spin",
              )}{" "}
              →
            </button>
          </div>
          <div className="cl-list">
            <div>
              <span>a</span>
              <span>
                {aligned
                  ? t("Síncrona", "Synced")
                  : t("Contínua", "Continuous")}
              </span>
              {compare && <span>n = {Math.floor(x)}</span>}
              <span>x/a</span>
            </div>
            {rows.map((d) => (
              <button
                key={d.a}
                aria-pressed={active === d.a}
                onClick={() => {
                  play(false);
                  select(d.a);
                }}
              >
                <span style={{ color: d.color }}>● {fmt(d.a)}</span>
                <span>{deg(d.angle)}</span>
                {compare && (
                  <span>{d.ref ? (d.ref.k % 4) * 90 + "°" : "—"}</span>
                )}
                <span style={{ color: d.multiple ? "#61edbd" : undefined }}>
                  {fmt(x / d.a)}
                </span>
              </button>
            ))}
          </div>
          <p>
            {t(
              "Verde indica x/a inteiro. Nas camadas não inteiras isso pode ocorrer entre giros de 90°.",
              "Green means integer x/a. For noninteger layers this can occur between quarter turns.",
            )}
          </p>
        </div>
      </div>
      {grid === "integer" && showDelta && (
        <GeometryComparison {...{ x, moving, en, jump, active, select }} />
      )}
      <p>
        {sync
          ? t(
              "A tabela acompanha n = ⌊x⌋. Selecione uma coluna para mudar o tempo.",
              "The table follows n = ⌊x⌋. Select a column to seek.",
            )
          : t(
              "Tempo independente da tabela. Ao sincronizar, a tabela vai para ⌊x⌋.",
              "Independent time. Enabling sync moves the table to ⌊x⌋.",
            )}{" "}
        {t(
          "Intervalo de 1 a 1000. A tabela de fases mostra ângulos locais.",
          "Range from 1 to 1000. The phase table shows local angles.",
        )}
      </p>
    </div>
  );
}
