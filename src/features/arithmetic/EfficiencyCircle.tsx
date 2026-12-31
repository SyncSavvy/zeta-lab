import { useMemo } from "react";
import "./EfficiencyCircle.css";

type Pair = { d: number; dBar: number; index: number };

export function efficiencyPoint(a: number, b: number) {
  const eta = 2 * Math.sqrt(a * b) / (a + b);
  const delta = Math.abs(b - a) / (a + b);
  return { eta, delta, angle: Math.atan2(delta, eta) * 180 / Math.PI };
}

export function EfficiencyCircle({ pairs, selected, onSelect, en }: {
  pairs: readonly Pair[];
  selected: number;
  onSelect: (index: number) => void;
  en: boolean;
}) {
  const points = useMemo(() => pairs.map(pair => ({
    ...pair, ...efficiencyPoint(pair.d, pair.dBar)
  })), [pairs]);
  const current = points[selected] ?? points[0];
  if (!current) return null;
  const { d, dBar, eta, delta, angle } = current;
  const format = (value: number, digits = 6) =>
    value.toLocaleString(en ? "en-US" : "pt-BR", { maximumFractionDigits: digits });
  const efficiency = en ? "Efficiency" : "Eficiência";
  const imbalance = en ? "Imbalance" : "Desequilíbrio";
  const title = en ? "Multiplicative efficiency circle" : "Circunferência de eficiência multiplicativa";
  const x = eta * 280;
  const y = delta * 280;
  const label = (p: Pair) => p.d + " × " + p.dBar;
  return (
    <section className="eff-circle" aria-label={title}>
      <div>
        <h3>{title}</h3>
        <svg viewBox="0 0 366 362" role="img" aria-label={title + " · " + label(current)}>
          <g transform="translate(56 308) scale(1 -1)">
            {[0, 70, 140, 210, 280].map(v =>
              <path key={v} d={`M0 ${v}h280 M${v} 0v280`} stroke="#31445d" fill="none" />
            )}
            <path d="M0 280A280 280 0 0 0 280 0" fill="none" stroke="#b1c4de" strokeWidth="2" />
            <path d={`M0 0H${x}V${y}Z`} fill="#42e9cf22" stroke="white" strokeWidth="2" />
            <path d={`M0 0H${x}`} stroke="#48e6cc" strokeWidth="4" />
            <path d={`M${x} 0V${y}`} stroke="#ffba62" strokeWidth="4" />
            {x > 14 && y > 14 && <path d={`M${x-10} 0v10h10`} stroke="white" fill="none" />}
            {points.map(p => (
              <circle key={p.index} cx={280*p.eta} cy={280*p.delta} r="4"
                stroke="#85aeff" strokeWidth="2" fill="#122b48"
                style={{ cursor: "pointer" }} onClick={() => onSelect(p.index)}>
                <title>{label(p)} · {format(p.angle, 4)}°</title>
              </circle>
            ))}
            <circle cx={x} cy={y} r="7" stroke="#fff" strokeWidth="2" fill="#48e6cc" pointerEvents="none" />
          </g>
          <g textAnchor="middle" fontSize="13" fill="#c2d1e5">
            <text x="45" y="325">0</text><text x="336" y="328">1</text>
            <text x="40" y="32">1</text>
            <text x="196" y="350" fill="#48e6cc">η · {efficiency}</text>
            <text transform="translate(19 168) rotate(-90)" fill="#ffba62">δ · {imbalance}</text>
          </g>
        </svg>
      </div>
      <div>
        <div aria-live="polite">
          <h3>{label(current)} = {d*dBar}</h3>
          <p style={{color:"#48e6cc"}}>η = 2√n / (a + b) ≈ {format(eta)}</p>
          <p style={{color:"#ffba62"}}>δ = |b − a| / (a + b) ≈ {format(delta)}</p>
          <p>θ ≈ {format(angle, 4)}° · η² + δ² = 1</p>
        </div>
        <p>{en ? "Select a point or a pair. Closer to the right endpoint means more balanced factors."
          : "Selecione um ponto ou um par. Quanto mais perto da ponta direita do arco, mais equilibrados são os fatores."}</p>
        <strong>{en ? "Factor pairs" : "Pares de fatores"} ({points.length})</strong>
        <div className="eff-pairs">
          {points.map(p => (
            <button type="button" key={p.index} aria-pressed={p.index === current.index}
              onClick={() => onSelect(p.index)}>
              <span>{label(p)}</span><span>{format(p.angle, 4)}°</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
