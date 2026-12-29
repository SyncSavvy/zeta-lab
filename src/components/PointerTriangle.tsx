import "./pointerTriangle.css";
import { pointerTriangle } from "../math/pointerTriangle";

export const pretty = (v: number) => String(+v.toPrecision(8));

export function PointerTriangle({
  angle,
  en,
  compact = false,
}: {
  angle: number;
  en: boolean;
  compact?: boolean;
}) {
  const p = pointerTriangle(angle);
  const x = 100 * p.cos,
    y = -100 * p.sin;
  const label = en ? "undefined" : "indefinida";
  const ratios: [string, number | null][] = [
    [en ? "sin" : "sen", p.sin],
    ["cos", p.cos],
    [en ? "tan" : "tg", p.tan],
    ["cot", p.cot],
    ["sec", p.sec],
    ["csc", p.csc],
  ];
  const half = p.angle / 2;
  return (
    <div
      className={compact ? "ptg ptg-mini" : "ptg"}
      data-testid="pointer-triangle"
    >
      <svg
        viewBox="-138 -132 276 264"
        role="img"
        aria-label={
          (en ? "Unit circle" : "Círculo trigonométrico") +
          " " +
          pretty(p.degrees) +
          "°"
        }
      >
        <g stroke="#26354a" strokeWidth=".6">
          {[-75, -50, -25, 25, 50, 75].map((v) => (
            <path key={v} d={"M" + v + " -105v210 M-105 " + v + "h210"} />
          ))}
        </g>
        <circle r="100" stroke="#4b6382" fill="none" />
        <path d="M-112 0H112 M0 -110V110" stroke="#64748b" strokeWidth=".8" />
        <g fill="#a4b6ce" fontSize="8" textAnchor="middle">
          <text y="-116">90°</text>
          <text y="122">270°</text>
          <text x="-122" y="3">
            180°
          </text>
          <text x="122" y="3">
            0°
          </text>
        </g>
        {!p.axis && (
          <>
            <path
              d={"M0 0H" + x + "V" + y + "Z"}
              fill="#22d3ee"
              opacity=".12"
            />
            {Math.min(Math.abs(x), Math.abs(y)) > 11 && (
              <path
                d={
                  "M" +
                  (x - Math.sign(x) * 8) +
                  " 0v" +
                  Math.sign(y) * 8 +
                  "h" +
                  Math.sign(x) * 8
                }
                fill="none"
                stroke="#d8e4f0"
              />
            )}
          </>
        )}
        {p.angle > 0 && (
          <path
            d={
              "M22 0 A22 22 0 " +
              Number(p.angle > Math.PI) +
              " 0 " +
              x * 0.22 +
              " " +
              y * 0.22
            }
            stroke="#c4a1ff"
            fill="none"
          />
        )}
        <line x2={x} stroke="#22d3ee" strokeWidth="3" />
        <line x1={x} x2={x} y2={y} stroke="#ffc555" strokeWidth="3" />
        <line
          x2={x}
          y2={y}
          stroke="#eef6ff"
          strokeWidth="1.4"
          strokeDasharray={p.axis ? "4 3" : undefined}
        />
        <text
          x={33 * Math.cos(half)}
          y={-33 * Math.sin(half) + 3}
          textAnchor="middle"
          fill="#d6bfff"
          fontSize="10"
        >
          θ
        </text>
        <circle r="2.4" fill="white" />
        <circle cx={x} cy={y} r="4" fill="#51ebba" stroke="white" />
      </svg>
      <div className="ptg-info">
        <b>
          {pretty(p.degrees)}° · {pretty(p.angle)} rad
        </b>
        <div className="ptg-values">
          {ratios.slice(0, compact ? 3 : 6).map(([key, v]) => (
            <div key={key}>
              {key} θ<strong>{v === null ? label : pretty(v)}</strong>
            </div>
          ))}
        </div>
        {!compact && (
          <p>
            {en ? "Radius" : "Raio"} = 1 · {en ? "Area" : "Área"} ={" "}
            {pretty(p.area)} · P = ({pretty(p.cos)}, {pretty(p.sin)})
          </p>
        )}
        <p>
          {p.axis
            ? en
              ? "On an axis, one leg is zero. The triangle degenerates into a segment."
              : "Sobre o eixo, um cateto vale zero e o triângulo se reduz a um segmento."
            : en
              ? "Cyan projects onto x. Gold shows the signed height."
              : "Ciano indica a projeção em x. Dourado indica a altura com sinal."}
        </p>
      </div>
    </div>
  );
}
