import { useMemo, useState } from "react";
import type { CanonicalDivisorPair } from "../../math/arithmeticGeometry";
import { getPrimeFactorCounts } from "../../math/divisor";

type Pair = CanonicalDivisorPair;
const tuple = (v: number[]) => "(" + v.join(", ") + ")";
const chord = (k: number) => (k === 0 ? "0" : (k === 1 ? "" : k) + "√2");
const tint = (p: Pair) => (p.isPythagorean ? "#fde047" : p.color);

export function pairLattice(n: number, pairs: Pair[]) {
  const axes = getPrimeFactorCounts(n);
  const powers = axes.map((f) => f.power);
  const rows = pairs.map((pair) => {
    const factors = getPrimeFactorCounts(pair.d);
    const left = axes.map(
      (f) => factors.find((g) => f.prime === g.prime)?.power ?? 0,
    );
    const right = powers.map((e, i) => e - left[i]);
    const k = pair.dBar - pair.d;
    return { pair, left, right, k, birth: pair.d ** 2, next: n + pair.d };
  });
  const points = rows.flatMap(({ pair, left, right }) => {
    const first = { pair, v: left, d: pair.d };
    return pair.d === pair.dBar
      ? [first]
      : [first, { pair, v: right, d: pair.dBar }];
  });
  return { axes, powers, rows, points };
}

export function PairLattice({
  n,
  pairs,
  active,
  en,
  preview,
  select,
}: {
  n: number;
  pairs: Pair[];
  active: Pair;
  en: boolean;
  preview: (index: number | null) => void;
  select: (p: Pair) => void;
}) {
  const { axes, powers, rows, points } = useMemo(
    () => pairLattice(n, pairs),
    [n, pairs],
  );
  const [angle, rotate] = useState(34);
  const [open, expand] = useState(false);
  const { left, right, k, birth, next } = rows[active.index];
  const color = tint(active);
  const events = (p: Pair) => ({
    onMouseEnter: () => preview(p.index),
    onMouseLeave: () => preview(null),
    onFocus: () => preview(p.index),
    onBlur: () => preview(null),
    onClick: () => select(p),
  });
  // Oblique projection. Each prime axis adds one fixed displacement per exponent.
  const dirs = axes.map((_, i) => {
    if (i === 0) return [1, 0];
    if (i === 1) return [0, -1];
    const a = ((angle + (i - 2) * 107) * Math.PI) / 180;
    return [0.72 * Math.cos(a), -0.72 * Math.sin(a)];
  });
  const span = (j: number) =>
    dirs.reduce((s, u, i) => s + Math.abs(u[j]) * powers[i], 0);
  const scale = Math.min(270 / (span(0) || 1), 150 / (span(1) || 1));
  const pos = (v: number[], j: number) =>
    (j ? 96 : 160) +
    scale * v.reduce((s, x, i) => s + (x - powers[i] / 2) * dirs[i][j], 0);
  const coords = points.map((pt) => ({
    ...pt,
    x: pos(pt.v, 0),
    y: pos(pt.v, 1),
  }));
  const lookup = new Map(coords.map((pt) => [pt.d, pt]));
  const stats = [
    [en ? "Dimensions" : "Dimensão", axes.length],
    [en ? "Points" : "Pontos", points.length],
    [en ? "Layers" : "Camadas", rows.length],
  ];
  return (
    <details
      className="rounded-lg border border-slate-700/80 bg-slate-950/50 text-xs text-slate-300"
      onToggle={(e) => {
        if (!e.currentTarget.open) preview(null);
      }}
    >
      <summary className="cursor-pointer px-3 py-2.5 text-cyan-200 font-medium">
        {en ? "Multiplicative geometry" : "Geometria multiplicativa"}
        <span className="float-right font-mono" style={{ color }}>
          {chord(k)}
        </span>
      </summary>
      <div className="p-3 pt-1 space-y-3">
        <div className="grid grid-cols-3 text-center divide-x divide-slate-800">
          {stats.map(([label, value]) => (
            <div key={label}>
              {label}
              <b className="block text-base text-white">{value}</b>
            </div>
          ))}
        </div>
        {axes.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-center font-mono">
              <thead className="text-slate-400">
                <tr>
                  <th>{en ? "Axes" : "Eixos"}</th>
                  {axes.map((f) => (
                    <th key={f.prime}>{f.prime}</th>
                  ))}
                </tr>
              </thead>
              <tbody style={{ color }}>
                {[left, right, powers].map((v, i) => (
                  <tr
                    key={i}
                    className={
                      i === 2 ? "border-t border-slate-600 text-white" : ""
                    }
                  >
                    <th className="py-1">{[active.d, active.dBar, n][i]}</th>
                    {v.map((x, j) => (
                      <td key={j}>{x}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-center font-mono text-slate-400">
              {en ? "Center" : "Centro"} {tuple(powers.map((x) => x / 2))}
            </p>
          </div>
        ) : (
          <p>
            {en
              ? "Unit · one point, no prime axes"
              : "Unidade · um ponto, sem eixos primos"}
          </p>
        )}
        <div className="max-h-36 overflow-auto space-y-1">
          {rows.map(({ pair: p, left: l, right: r, k: d }) => (
            <button
              key={p.index}
              type="button"
              {...events(p)}
              aria-pressed={p.index === active.index}
              className="w-full flex flex-wrap justify-between gap-1 p-1.5 rounded font-mono cursor-pointer aria-pressed:bg-slate-800"
              style={{ color: tint(p) }}
            >
              <span>
                ({p.d}, {p.dBar})
              </span>
              <span>
                {tuple(l)} ↔ {tuple(r)}
              </span>
              <b>{chord(d)}</b>
            </button>
          ))}
        </div>
        <div
          className="border-l-2 pl-2 space-y-1"
          style={{ borderColor: color }}
        >
          <p>
            {en ? "Layer" : "Camada"} a = {active.d} ·{" "}
            {en ? "Birth" : "Nascimento"} n = {birth}
          </p>
          <p className="font-mono" style={{ color }}>
            n = {n} · {chord(k)} → n = {next} · {chord(k + 1)}
          </p>
        </div>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => {
            expand(!open);
            preview(null);
          }}
          className="w-full rounded-md border border-cyan-700/60 bg-cyan-950/40 text-cyan-200 py-2 cursor-pointer"
        >
          {open
            ? en
              ? "Hide lattice"
              : "Ocultar malha"
            : en
              ? "Show multiplicative lattice"
              : "Ver malha multiplicativa"}
        </button>
        {open && (
          <>
            <svg
              viewBox="0 0 320 192"
              className="w-full rounded bg-slate-950"
              aria-label={en ? "Divisor lattice" : "Malha dos divisores"}
            >
              {coords.map((pt) =>
                axes.map(({ prime }, i) => {
                  const end = lookup.get(pt.d * prime);
                  return (
                    end && (
                      <line
                        key={pt.d + "-" + i}
                        x1={pt.x}
                        y1={pt.y}
                        x2={end.x}
                        y2={end.y}
                        stroke="#40536c"
                      />
                    )
                  );
                }),
              )}
              <line
                x1={pos(left, 0)}
                y1={pos(left, 1)}
                x2={pos(right, 0)}
                y2={pos(right, 1)}
                stroke={color}
                strokeWidth="2"
                strokeDasharray="5 3"
              />
              {coords
                .sort(
                  (a, b) =>
                    Number(a.pair === active) - Number(b.pair === active),
                )
                .map((pt) => {
                  const selected = pt.pair === active;
                  return (
                    <g
                      key={pt.d}
                      transform={`translate(${pt.x} ${pt.y})`}
                      className="cursor-pointer"
                      {...events(pt.pair)}
                    >
                      <title>
                        {pt.d} · {tuple(pt.v)}
                      </title>
                      <circle r="10" fill="transparent" />
                      <circle
                        r={selected ? 6 : 3.5}
                        fill={selected ? color : "#94a3b8"}
                        stroke={selected ? "white" : "#0f172a"}
                      />
                      {(selected || points.length <= 16) && (
                        <text
                          y="-9"
                          textAnchor="middle"
                          fontSize="11"
                          fill={selected ? color : "#cbd5e1"}
                          stroke="#020617"
                          strokeWidth="3"
                          paintOrder="stroke"
                          pointerEvents="none"
                        >
                          {pt.d}
                        </text>
                      )}
                    </g>
                  );
                })}
            </svg>
            {axes.length > 2 && (
              <label className="flex items-center gap-2">
                {en ? "Projection" : "Projeção"} {angle}°
                <input
                  type="range"
                  className="min-w-0 flex-1 accent-cyan-400"
                  min="0"
                  max="359"
                  value={angle}
                  onChange={(e) => rotate(+e.target.value)}
                />
              </label>
            )}
          </>
        )}
      </div>
    </details>
  );
}
