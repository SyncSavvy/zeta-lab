import React, { useRef, useState } from "react";
import type { TrigEvaluation, TrigPointerSnapshot } from "../../math/trigonometryLab";

interface TrigUnitCircleSvgProps {
  evaluation: TrigEvaluation;
  pointer: TrigPointerSnapshot;
  allPointers?: readonly TrigPointerSnapshot[];
  showTriangle: boolean;
  showChord: boolean;
  showSiblingPointers: boolean;
  interactiveDrag: boolean;
  en: boolean;
  onDragAngleDeg?: (deg: number) => void;
  onSelectPointer?: (p: TrigPointerSnapshot) => void;
}

const fmt = (v: number, en: boolean, digits = 3) => {
  const clean = Math.abs(v) < 1e-10 ? 0 : v;
  const s = String(+clean.toFixed(digits));
  return en ? s : s.replace(".", ",");
};

export const TrigUnitCircleSvg: React.FC<TrigUnitCircleSvgProps> = ({
  evaluation,
  pointer,
  allPointers = [],
  showTriangle,
  showChord,
  showSiblingPointers,
  interactiveDrag,
  en,
  onDragAngleDeg,
  onSelectPointer,
}) => {
  const t = (pt: string, eng: string) => (en ? eng : pt);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState(false);

  // Strict 1:1 coordinate frame: radius R maps to 122 SVG units inside [-172, 172]
  const R_PX = 122;
  const rVal = evaluation.radius;
  const isZero = pointer.isZeroVector || rVal < 1e-10;
  const px = isZero ? 0 : evaluation.cos * R_PX;
  const py = isZero ? 0 : -evaluation.sin * R_PX;

  // Arc path from (R_ARC, 0) counterclockwise by principalRad
  const arcR = 30;
  const theta = evaluation.principalRad;
  const arcPath =
    !isZero && theta > 1e-6
      ? (() => {
          const endX = arcR * Math.cos(theta);
          const endY = -arcR * Math.sin(theta);
          const largeArc = theta > Math.PI ? 1 : 0;
          return `M ${arcR} 0 A ${arcR} ${arcR} 0 ${largeArc} 0 ${endX.toFixed(2)} ${endY.toFixed(2)}`;
        })()
      : "";

  // Reference angle arc (from nearest horizontal axis to pointer when in Q2/Q3/Q4)
  const refArcR = 42;
  const refArcPath =
    !evaluation.isDegenerate && evaluation.quadrantCode !== "Q1"
      ? (() => {
          const sx = evaluation.cos >= 0 ? refArcR : -refArcR;
          const ex = refArcR * evaluation.cos;
          const ey = -refArcR * evaluation.sin;
          const sweep =
            evaluation.quadrantCode === "Q2" || evaluation.quadrantCode === "Q4" ? 1 : 0;
          return `M ${sx} 0 A ${refArcR} ${refArcR} 0 0 ${sweep} ${ex.toFixed(2)} ${ey.toFixed(2)}`;
        })()
      : "";

  // Right-angle square at (px, 0) when non-degenerate and legs are large enough visually
  const sqSize = Math.min(11, Math.abs(px) * 0.32, Math.abs(py) * 0.32);
  const rightAngleSquare =
    showTriangle && !evaluation.isDegenerate && sqSize >= 4
      ? (() => {
          const dx = px >= 0 ? -sqSize : sqSize;
          const dy = py <= 0 ? -sqSize : sqSize;
          return `M ${(px + dx).toFixed(1)} 0 L ${(px + dx).toFixed(1)} ${dy.toFixed(1)} L ${px.toFixed(1)} ${dy.toFixed(1)}`;
        })()
      : "";

  const computeDragAngle = (clientX: number, clientY: number) => {
    const el = svgRef.current;
    if (!el || !onDragAngleDeg) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = -(clientY - cy);
    if (Math.hypot(dx, dy) < 6) return;
    const degVal = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
    onDragAngleDeg(Number(degVal.toFixed(1)));
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!interactiveDrag || !onDragAngleDeg) return;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    computeDragAngle(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    computeDragAngle(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const pointerColor = pointer.color || "#22d3ee";

  return (
    <div className="rounded-xl border border-[#233044] bg-[#080d16] p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: pointerColor }}
          />
          <span className="font-semibold text-slate-100">
            {showTriangle
              ? t("Círculo e Triângulo Trigonométrico (1:1)", "Trigonometric Circle & Triangle (1:1)")
              : t("Círculo Trigonométrico (1:1)", "Trigonometric Circle (1:1)")}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
          <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200">
            r = {fmt(rVal, en, 4)}
          </span>
          <span className="px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-700/50 text-cyan-200">
            {en ? evaluation.quadrantLabelEn : evaluation.quadrantLabelPt}
          </span>
        </div>
      </div>

      {/* Strict 1:1 square viewBox — never distorts circles into ellipses */}
      <svg
        ref={svgRef}
        viewBox="-174 -174 348 348"
        className={`w-full max-w-[440px] max-h-[420px] aspect-square mx-auto block select-none ${
          interactiveDrag ? "cursor-crosshair" : ""
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        role="img"
        aria-label={t(
          `Representação trigonométrica do ponteiro em ${fmt(evaluation.principalDeg, en, 2)} graus`,
          `Trigonometric representation of pointer at ${fmt(evaluation.principalDeg, en, 2)} degrees`
        )}
      >
        {/* Subtle Cartesian Grid */}
        {[-1, -0.5, 0.5, 1].map((g) => {
          const u = g * R_PX;
          return (
            <g key={g}>
              <line x1={-152} y1={u} x2={152} y2={u} stroke="#162133" strokeWidth="0.7" />
              <line x1={u} y1={-152} x2={u} y2={152} stroke="#162133" strokeWidth="0.7" />
            </g>
          );
        })}

        {/* Main Cartesian Axes */}
        <line x1={-156} y1={0} x2={156} y2={0} stroke="#475569" strokeWidth="1.1" />
        <line x1={0} y1={-156} x2={0} y2={156} stroke="#475569" strokeWidth="1.1" />

        {/* Special Angle Radial Guides (30°, 45°, 60°, etc.) */}
        {[30, 45, 60, 120, 135, 150, 210, 225, 240, 300, 315, 330].map((degTick) => {
          const rad = (degTick * Math.PI) / 180;
          const x1 = Math.cos(rad) * (R_PX - 4);
          const y1 = -Math.sin(rad) * (R_PX - 4);
          const x2 = Math.cos(rad) * (R_PX + 4);
          const y2 = -Math.sin(rad) * (R_PX + 4);
          return (
            <line
              key={degTick}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#334155"
              strokeWidth="0.9"
            />
          );
        })}

        {/* Primary Circle of Radius r */}
        <circle
          cx={0}
          cy={0}
          r={R_PX}
          fill="none"
          stroke="#3b5170"
          strokeWidth="1.4"
        />

        {/* Cardinal Axis Labels (strictly inside [-174, 174] with zero clipping) */}
        <text x={168} y={-7} textAnchor="end" fill="#94a3b8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
          +X (0°)
        </text>
        <text x={-168} y={-7} textAnchor="start" fill="#94a3b8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
          −X (180°)
        </text>
        <text x={0} y={-160} textAnchor="middle" fill="#94a3b8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
          +Y (90°)
        </text>
        <text x={0} y={168} textAnchor="middle" fill="#94a3b8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
          −Y (270°)
        </text>

        {/* Sibling pointers from same source (dimmed context, clickable) */}
        {showSiblingPointers &&
          allPointers.map((sib) => {
            if (sib.id === pointer.id || sib.isZeroVector) return null;
            const sx = Math.cos(sib.principalRad) * R_PX;
            const sy = -Math.sin(sib.principalRad) * R_PX;
            return (
              <g
                key={sib.id}
                opacity={0.34}
                style={{ cursor: onSelectPointer ? "pointer" : "default" }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPointer?.(sib);
                }}
              >
                <title>{en ? sib.labelEn : sib.labelPt}</title>
                <line x1={0} y1={0} x2={sx} y2={sy} stroke={sib.color} strokeWidth="1.2" strokeDasharray="3 3" />
                <circle cx={sx} cy={sy} r={3.2} fill={sib.color} />
              </g>
            );
          })}

        {/* Shaded Right Triangle (ONLY when non-degenerate!) */}
        {showTriangle && !evaluation.isDegenerate && (
          <polygon
            points={`0,0 ${px.toFixed(2)},0 ${px.toFixed(2)},${py.toFixed(2)}`}
            fill={pointerColor}
            fillOpacity="0.14"
            stroke="none"
          />
        )}

        {/* Right-angle marker */}
        {rightAngleSquare && (
          <path
            d={rightAngleSquare}
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="1.1"
          />
        )}

        {/* Reference angle arc (amber dashed) */}
        {refArcPath && (
          <path
            d={refArcPath}
            fill="none"
            stroke="#fbbf24"
            strokeWidth="1.2"
            strokeDasharray="3 2"
            opacity="0.8"
          />
        )}

        {/* Principal angular arc */}
        {arcPath && (
          <path
            d={arcPath}
            fill="none"
            stroke={pointerColor}
            strokeWidth="2"
            opacity="0.85"
          />
        )}

        {/* Optional Chord from (r, 0) to (X, Y) */}
        {showChord && !isZero && theta > 1e-6 && (
          <line
            x1={R_PX}
            y1={0}
            x2={px}
            y2={py}
            stroke="#a78bfa"
            strokeWidth="1.4"
            strokeDasharray="4 3"
          />
        )}

        {/* Horizontal Projection X = r cos(θ) */}
        {!isZero && Math.abs(px) > 1 && (
          <g>
            <line
              x1={0}
              y1={0}
              x2={px}
              y2={0}
              stroke="#38bdf8"
              strokeWidth="2.4"
            />
            {!evaluation.isDegenerate && (
              <line
                x1={0}
                y1={py}
                x2={px}
                y2={py}
                stroke="#38bdf8"
                strokeWidth="0.9"
                strokeDasharray="3 3"
                opacity="0.55"
              />
            )}
            <text
              x={px / 2}
              y={py <= 0 ? 14 : -7}
              textAnchor="middle"
              fill="#7dd3fc"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              X={fmt(evaluation.signedX, en, 2)}
            </text>
          </g>
        )}

        {/* Vertical Projection Y = r sin(θ) */}
        {!isZero && Math.abs(py) > 1 && (
          <g>
            <line
              x1={px}
              y1={0}
              x2={px}
              y2={py}
              stroke="#fbbf24"
              strokeWidth="2.4"
            />
            {!evaluation.isDegenerate && (
              <line
                x1={0}
                y1={0}
                x2={0}
                y2={py}
                stroke="#fbbf24"
                strokeWidth="0.9"
                strokeDasharray="3 3"
                opacity="0.55"
              />
            )}
            <text
              x={px >= 0 ? px + 7 : px - 7}
              y={py / 2 + 3}
              textAnchor={px >= 0 ? "start" : "end"}
              fill="#fde68a"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              Y={fmt(evaluation.signedY, en, 2)}
            </text>
          </g>
        )}

        {/* Selected Pointer Hypotenuse / Vector */}
        {!isZero && (
          <g>
            <line
              x1={0}
              y1={0}
              x2={px}
              y2={py}
              stroke={pointerColor}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            {/* Hypotenuse label */}
            {!evaluation.isDegenerate && (
              <text
                x={px * 0.52 + (py <= 0 ? -10 : 10)}
                y={py * 0.52 + (px >= 0 ? -8 : 11)}
                textAnchor="middle"
                fill="#e2e8f0"
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
              >
                r={fmt(rVal, en, 2)}
              </text>
            )}
            {/* Tip point */}
            <circle
              cx={px}
              cy={py}
              r={5.5}
              fill={pointerColor}
              stroke="#ffffff"
              strokeWidth="1.6"
            />
            {/* Coordinates label near tip */}
            <text
              x={px * 1.12}
              y={py * 1.12 + (py > 20 ? 8 : -4)}
              textAnchor="middle"
              fill="#ffffff"
              fontSize="9.5"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              ({fmt(evaluation.signedX, en, 2)}, {fmt(evaluation.signedY, en, 2)})
            </text>
          </g>
        )}

        {/* Origin dot */}
        <circle cx={0} cy={0} r={3.5} fill="#fbbf24" stroke="#080d16" strokeWidth="1" />
      </svg>

      {/* Degenerate / Axis / Drag Status Caption */}
      {isZero ? (
        <div className="rounded-lg bg-rose-950/35 border border-rose-500/40 px-3 py-2 text-[11px] font-mono text-rose-200">
          {t(
            "Vetor resultante nulo (r = 0): direção angular indefinida; não há triângulo trigonométrico.",
            "Null resultant vector (r = 0): angular direction is undefined; no trigonometric triangle exists."
          )}
        </div>
      ) : !showTriangle ? null : evaluation.isDegenerate ? (
        <div className="rounded-lg bg-amber-950/30 border border-amber-500/35 px-3 py-2 text-[11px] font-mono text-amber-200">
          {t(
            `Triângulo degenerado sobre ${evaluation.quadrantLabelPt}: um dos catetos é zero e não há área nem ângulo reto interno.`,
            `Degenerate triangle on ${evaluation.quadrantLabelEn}: one leg is zero and there is no area or internal right angle.`
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
          <span>
            {t("Ângulo de referência", "Reference angle")}:{" "}
            <strong className="text-amber-300">
              {fmt(evaluation.referenceAngleDeg, en, 2)}°
            </strong>
          </span>
          <span>
            {t("Catetos (comprimentos)", "Legs (lengths)")}:{" "}
            <strong className="text-sky-300">|X|={fmt(evaluation.adjacentLength, en, 3)}</strong>,{" "}
            <strong className="text-amber-300">|Y|={fmt(evaluation.oppositeLength, en, 3)}</strong>
          </span>
          {interactiveDrag && (
            <span className="text-cyan-300/80">
              {t("Arraste no círculo", "Drag on circle")}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
