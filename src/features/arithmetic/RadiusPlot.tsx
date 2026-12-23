import { useEffect, useId, useMemo, useRef, useState, type RefObject } from "react";
import { circleBounds, type DiagonalCircle as Circle } from "../../math/diagonalCircles";
import { chordBounds, type SymmetricChord } from "../../math/symmetricChords";
import { Tool } from "./GeometryControls";

export interface RadiusPlotLayers {
  minimumRadius?: boolean;
  circles: boolean;
  chords: boolean;
  points: boolean;
  lengths: boolean;
  extendedLength: boolean;
  midpoints: boolean;
  pythagoras: boolean;
  pythagorasMirror: boolean;
  hyperbola: boolean;
  diagonal: boolean;
}

interface Props {
  n: number;
  circles: Circle[];
  selected: Circle | null;
  reference: Circle | null;
  chords: SymmetricChord[];
  selectedChordIndex: number | null;
  hoveredChordIndex: number | null;
  isolateChord: boolean;
  layers: RadiusPlotLayers;
  svgRef: RefObject<SVGSVGElement | null>;
  labels: boolean;
  en: boolean;
  title: string;
  onSelectCircle: (circle: Circle) => void;
  onSelectChord: (pairIndex: number) => void;
  onHoverChord: (pairIndex: number | null) => void;
}

const home = { x: 0, y: 0, zoom: 1 };
const CYAN = "#57e2ea";
const GOLD = "#fbbf24";
const VIOLET = "#a78bfa";
const MAGENTA = "#ff96cd";
const clamp = (z: number) => Math.max(0.45, Math.min(256, z));
const coord = (p: number, en: boolean) =>
  p.toLocaleString(en ? "en-US" : "pt-BR", { useGrouping: false, maximumFractionDigits: 3 });

function ticks(from: number, to: number, gap: number) {
  const power = 10 ** Math.floor(Math.log10(Math.max(gap, 1e-6)));
  const step = ([1, 2, 5, 10].find((x) => power * x >= gap) ?? 10) * power;
  const lines: number[] = [];
  for (let i = Math.ceil(from / step); i <= Math.floor(to / step); ++i) {
    lines.push(+(i * step).toPrecision(12));
  }
  return lines;
}

export function RadiusPlot({
  n,
  circles,
  selected,
  reference,
  chords,
  selectedChordIndex,
  hoveredChordIndex,
  isolateChord,
  layers,
  svgRef,
  labels,
  en,
  title,
  onSelectCircle,
  onSelectChord,
  onHoverChord,
}: Props) {
  const id = useId();
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 680, h: 510 });
  const [view, setView] = useState(home);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(false);

  const { w, h } = size;
  const small = w < 460;

  // Unified 1:1 conformal bounding box: covers circles (if visible & present) AND all symmetric chords!
  const { lo, hi } = useMemo(() => {
    const cb = chordBounds(chords);
    const activeCircles = layers.circles
      ? reference
        ? [...circles, reference]
        : circles
      : [];
    if (activeCircles.length === 0) return cb;
    const rb = circleBounds(activeCircles);
    return {
      lo: Math.min(rb.lo, cb.lo),
      hi: Math.max(rb.hi, cb.hi),
    };
  }, [circles, reference, chords, layers.circles]);

  const span = Math.max(hi - lo, 1);
  const base = (Math.min(w, h) - (small ? 48 : 76)) / span;
  // Single uniform scale guarantees strict 1:1 aspect ratio (circles NEVER appear as ellipses!)
  const scale = base * view.zoom;
  const mid = (lo + hi) / 2;
  const x0 = mid - (w / 2 + view.x) / scale;
  const y0 = mid - (h / 2 - view.y) / scale;
  const x1 = x0 + w / scale;
  const y1 = y0 + h / scale;
  const X = (x: number) => (x - x0) * scale;
  const Y = (y: number) => h - (y - y0) * scale;

  const labelSize = small ? 10.5 : 11.5;
  const gap = (small ? 52 : 65) / scale;
  const gridX = ticks(x0, x1, gap);
  const gridY = ticks(y0, y1, gap);
  const fmt = (value: number) => coord(value, en);

  const focusChordIndex = hoveredChordIndex ?? selectedChordIndex;
  const activeChord =
    chords.find((c) => c.pairIndex === focusChordIndex) ??
    chords.find((c) => c.pairIndex === selectedChordIndex) ??
    chords[0] ??
    null;

  const displayedChords = useMemo(() => {
    if (isolateChord && activeChord) return [activeChord];
    return chords;
  }, [isolateChord, activeChord, chords]);

  // Unique divisor endpoints across all displayed chords (zero duplication!)
  const uniquePoints = useMemo(() => {
    const map = new Map<string, { x: number; y: number; pairIndex: number; isFocused: boolean }>();
    for (const ch of displayedChords) {
      const isFocused = activeChord?.pairIndex === ch.pairIndex;
      const pts: [number, number][] = ch.isDegenerate ? [ch.A] : [ch.A, ch.B];
      for (const [px, py] of pts) {
        const key = `${px},${py}`;
        const prev = map.get(key);
        if (!prev || isFocused) {
          map.set(key, { x: px, y: py, pairIndex: ch.pairIndex, isFocused });
        }
      }
    }
    return Array.from(map.values());
  }, [displayedChords, activeChord]);

  const caption = reference
    ? `${title} · n = ${reference.a.n} · r = √${fmt(reference.r2)}`
    : title;

  useEffect(() => {
    const el = frame.current!;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 100 && height > 100) setSize({ w: Math.round(width), h: Math.round(height) });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => setView(home), [n, lo, hi, w, h]);

  useEffect(() => {
    const el = svgRef.current!;
    const wheel = (event: WheelEvent) => {
      if (!event.deltaY || event.shiftKey) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? el.clientHeight : 1;
      const delta = Math.max(-160, Math.min(160, event.deltaY * unit));
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const dx = event.clientX - rect.left - rect.width / 2;
      const dy = event.clientY - rect.top - rect.height / 2;
      setView((v) => {
        const zoom = clamp(v.zoom * Math.exp(-delta * 0.002));
        return {
          zoom,
          x: dx + ((v.x - dx) * zoom) / v.zoom,
          y: dy + ((v.y - dy) * zoom) / v.zoom,
        };
      });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [svgRef]);

  function zoomBy(factor: number) {
    setView((v) => {
      const zoom = clamp(v.zoom * factor);
      return { zoom, x: (v.x * zoom) / v.zoom, y: (v.y * zoom) / v.zoom };
    });
  }

  function distToSegment(px: number, py: number, xA: number, yA: number, xB: number, yB: number) {
    const dx = xB - xA;
    const dy = yB - yA;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-6) return Math.hypot(px - xA, py - yA);
    const t = Math.max(0, Math.min(1, ((px - xA) * dx + (py - yA) * dy) / len2));
    return Math.hypot(px - (xA + t * dx), py - (yA + t * dy));
  }

  function chooseAt(px: number, py: number) {
    // 1. Prioritize clicking a symmetric chord if chords layer is visible
    if (layers.chords) {
      let bestChord: SymmetricChord | null = null;
      let bestDist = 11;
      for (const ch of displayedChords) {
        const d = distToSegment(px, py, X(ch.A[0]), Y(ch.A[1]), X(ch.B[0]), Y(ch.B[1]));
        if (d < bestDist) {
          bestDist = d;
          bestChord = ch;
        }
      }
      if (bestChord) {
        onSelectChord(bestChord.pairIndex);
        return;
      }
    }

    // 2. Otherwise select nearest diagonal circle
    if (layers.circles && circles.length > 0) {
      let closest = 12;
      let next: Circle | null = null;
      for (const c of circles) {
        const distance = Math.abs(Math.hypot(px - X(c.h), py - Y(c.h)) - scale * c.r);
        if (distance < closest) {
          closest = distance;
          next = c;
        }
      }
      if (next && next !== selected) onSelectCircle(next);
    }
  }

  // Log-spaced hyperbola xy = n
  const path = useMemo(() => {
    if (!layers.hyperbola || !(x1 > 0 && y1 > 0)) return "";
    const min = Math.max(n / y1, x0, 1e-4);
    const max = y0 > 0 ? Math.min(n / y0, x1) : x1;
    if (max <= min) return "";
    return Array.from({ length: 241 }, (_, i) => {
      const x = min * (max / min) ** (i / 240);
      return `${i ? "L" : "M"}${((x - x0) * scale).toFixed(2)},${(h - (n / x - y0) * scale).toFixed(2)}`;
    }).join("");
  }, [layers.hyperbola, x0, y0, x1, y1, scale, h, n]);

  // Collision-free smart label placer
  const occupied: [number, number, number, number][] = uniquePoints.map(({ x, y }) => [
    X(x) - 5,
    Y(y) - 5,
    X(x) + 5,
    Y(y) + 5,
  ]);
  function placeLabel(
    key: string,
    text: string,
    x: number,
    y: number,
    fill: string,
    align: "start" | "middle" | "end" = "middle",
    force = false
  ) {
    if (!labels && !force) return null;
    const width = text.length * labelSize * 0.61;
    const left = align === "start" ? x : align === "end" ? x - width : x - width / 2;
    const top = y - labelSize;
    if ((left + width > w - 52 && top < 126) || left < 8 || left + width > w - 5 || top < 5 || y > h - 22) {
      return null;
    }
    if (!force && occupied.some(([l, t, r, b]) => left < r && left + width > l && top < b && y > t)) {
      return null;
    }
    occupied.push([left - 4, top - 4, left + width + 4, y + 4]);
    return (
      <text
        key={key}
        x={x}
        y={y}
        textAnchor={align}
        fill={fill}
        fontWeight="600"
        stroke="#08121e"
        strokeWidth={3.8}
        paintOrder="stroke"
        pointerEvents="none"
      >
        {text}
      </text>
    );
  }

  const circleContainsFocusedChord = (c: Circle) =>
    focusChordIndex !== null && (c.a.index === focusChordIndex || c.b.index === focusChordIndex);

  return (
    <div className="rx-plot" ref={frame} data-testid="radius-plot-stage">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label={caption}
        xmlns="http://www.w3.org/2000/svg"
        fontFamily="'JetBrains Mono', ui-monospace, monospace"
        fontSize={labelSize}
        style={{ touchAction: view.zoom === 1 ? "pan-y" : "none", cursor: "grab" }}
        onDoubleClick={() => setView(home)}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const map = touches.current;
          map.set(e.pointerId, { x: e.clientX, y: e.clientY });
          moved.current = map.size > 1;
        }}
        onPointerMove={(e) => {
          const map = touches.current;
          const prev = map.get(e.pointerId);
          if (!prev) return;
          const dx = e.clientX - prev.x;
          const dy = e.clientY - prev.y;
          if (!moved.current && Math.hypot(dx, dy) < 4) return;
          moved.current = true;
          map.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (map.size === 1) {
            setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
          } else if (map.size === 2) {
            const other = Array.from(map.entries()).find(([key]) => key !== e.pointerId)![1];
            const distance = Math.max(1, Math.hypot(prev.x - other.x, prev.y - other.y));
            const factor = Math.hypot(e.clientX - other.x, e.clientY - other.y) / distance;
            const rect = e.currentTarget.getBoundingClientRect();
            const px = (prev.x + other.x - rect.width) / 2 - rect.left;
            const py = (prev.y + other.y - rect.height) / 2 - rect.top;
            setView((v) => {
              const zoom = clamp(v.zoom * factor);
              return {
                zoom,
                x: px + dx / 2 + ((v.x - px) * zoom) / v.zoom,
                y: py + dy / 2 + ((v.y - py) * zoom) / v.zoom,
              };
            });
          }
        }}
        onPointerUp={(e) => {
          if (!touches.current.delete(e.pointerId) || moved.current) return;
          const rect = e.currentTarget.getBoundingClientRect();
          chooseAt(e.clientX - rect.left, e.clientY - rect.top);
        }}
        onLostPointerCapture={(e) => {
          touches.current.delete(e.pointerId);
        }}
        onPointerCancel={(e) => {
          touches.current.delete(e.pointerId);
        }}
      >
        <title>{caption}</title>
        <defs>
          <radialGradient id={id}>
            <stop stopColor="#112036" />
            <stop offset="1" stopColor="#080f1c" />
          </radialGradient>
        </defs>
        <rect width={w} height={h} fill={`url(#${id})`} />

        {/* 1:1 Cartesian Grid */}
        <g fill="#8b9cb4" fontSize={small ? 10 : 11}>
          {gridX.map((x) => (
            <g key={x}>
              <path d={`M${X(x)} 0V${h}`} stroke={x === 0 ? "#466077" : "#1a293c"} />
              {X(x) >= Math.max(22, fmt(x).length * 3.5) &&
                X(x) < w - Math.max(12, fmt(x).length * 3.5) && (
                  <text textAnchor="middle" x={X(x)} y={h - 9}>
                    {fmt(x)}
                  </text>
                )}
            </g>
          ))}
          {gridY.map((y) => (
            <g key={y}>
              <path d={`M0 ${Y(y)}H${w}`} stroke={y === 0 ? "#466077" : "#1a293c"} />
              {Y(y) > 15 && Y(y) < h - 24 && (
                <text x={8} y={Y(y) - 4}>
                  {fmt(y)}
                </text>
              )}
            </g>
          ))}
        </g>

        {/* Diagonal y = x (dashed gray) */}
        {layers.diagonal && (
          <path
            d={`M${X(y0)} ${h}L${X(y1)} 0`}
            stroke="#7288a4"
            strokeDasharray="4 6"
            opacity="0.65"
          />
        )}

        {/* Diagonal Circles Layer (cyan) */}
        {layers.circles && (
          <g>
            {circles.map((c) => {
              if (c === selected) return null;
              const containsChord = circleContainsFocusedChord(c);
              const dimmed = hoveredChordIndex !== null && !containsChord;
              return (
                <circle
                  key={`${c.a.index}-${c.b.index}`}
                  cx={X(c.h)}
                  cy={Y(c.h)}
                  r={c.r * scale}
                  fill="none"
                  stroke={containsChord ? CYAN : "#91a5ff"}
                  strokeWidth={containsChord ? 1.85 : circles.length > 12 ? 1 : 1.5}
                  opacity={
                    containsChord
                      ? 0.82
                      : dimmed
                      ? 0.08
                      : Math.max(0.12, 0.72 / Math.sqrt(circles.length))
                  }
                />
              );
            })}
            {reference && (
              <g fill="none" stroke={MAGENTA}>
                <circle
                  cx={X(reference.h)}
                  cy={Y(reference.h)}
                  r={reference.r * scale}
                  strokeWidth={2}
                  strokeDasharray="7 5"
                />
                <circle cx={X(reference.h)} cy={Y(reference.h)} r={7} strokeWidth={1.8} />
              </g>
            )}
            {selected && (() => {
              const cx = X(selected.h);
              const cy = Y(selected.h);
              const radius = selected.r * scale;
              const dimmed =
                hoveredChordIndex !== null && !circleContainsFocusedChord(selected);
              return (
                <g opacity={dimmed ? 0.25 : 1}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={radius}
                    fill={CYAN}
                    fillOpacity="0.038"
                    stroke={CYAN}
                    strokeOpacity="0.09"
                    strokeWidth={7}
                  />
                  <circle cx={cx} cy={cy} r={radius} fill="none" stroke={CYAN} strokeWidth={2.2} />
                  <path d={`M${cx} ${cy}h${radius}m0 -4v8`} stroke={CYAN} strokeWidth={1.5} fill="none" />
                  <circle cx={cx} cy={cy} r={4.2} fill={CYAN} stroke="#072132" strokeWidth={1.6} />
                  {radius > 16 && placeLabel("c-diag", "C", cx, cy - 10, CYAN)}
                  {radius > 55 &&
                    placeLabel("r-diag", `r = √${fmt(selected.r2)}`, cx + radius * 0.56, cy - 9, CYAN)}
                </g>
              );
            })()}
          </g>
        )}

        {/* Hyperbola xy = n */}
        {layers.hyperbola && path && (
          <path d={path} fill="none" stroke="#38bdf8" strokeWidth={1.6} opacity="0.72" />
        )}

        {/* Optional Pythagorean Right Isosceles Triangle (A=(a,b), B=(b,a), P=(a,a) or mirrored P=(b,b)) */}
        {layers.pythagoras && activeChord && !activeChord.isDegenerate && (() => {
          const P = layers.pythagorasMirror ? activeChord.pythagorasHigh : activeChord.pythagorasLow;
          const ax = X(activeChord.A[0]);
          const ay = Y(activeChord.A[1]);
          const bx = X(activeChord.B[0]);
          const by = Y(activeChord.B[1]);
          const px = X(P[0]);
          const py = Y(P[1]);
          const legPx = Math.abs(bx - px);
          const sq = Math.min(12, Math.max(5, legPx * 0.16));
          const dirX = layers.pythagorasMirror ? -1 : 1;
          const dirY = layers.pythagorasMirror ? 1 : -1;

          return (
            <g pointerEvents="none" data-testid="pythagorean-chord-triangle">
              <polygon
                points={`${ax},${ay} ${bx},${by} ${px},${py}`}
                fill="rgba(99, 102, 241, 0.16)"
                stroke="#818cf8"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
              {/* 90° right-angle square marker at P */}
              {legPx > 14 && (
                <polyline
                  points={`${px + dirX * sq},${py} ${px + dirX * sq},${py + dirY * sq} ${px},${py + dirY * sq}`}
                  fill="none"
                  stroke="#a5b4fc"
                  strokeWidth={1.4}
                />
              )}
              <circle cx={px} cy={py} r={3.5} fill="#818cf8" stroke="#08121e" strokeWidth={1.2} />
              {legPx > 26 && (
                <>
                  {placeLabel(
                    "pyth-p",
                    `P(${P[0]},${P[1]})`,
                    px + (layers.pythagorasMirror ? 10 : -10),
                    py + (layers.pythagorasMirror ? -8 : 14),
                    "#a5b4fc",
                    layers.pythagorasMirror ? "start" : "end"
                  )}
                  {placeLabel(
                    "pyth-leg-h",
                    `k=${activeChord.k}`,
                    (px + bx) / 2,
                    py + (layers.pythagorasMirror ? -7 : 14),
                    "#c7d2fe",
                    "middle"
                  )}
                  {placeLabel(
                    "pyth-leg-v",
                    `k=${activeChord.k}`,
                    px + (layers.pythagorasMirror ? 10 : -10),
                    (py + ay) / 2 + 4,
                    "#c7d2fe",
                    layers.pythagorasMirror ? "start" : "end"
                  )}
                </>
              )}
            </g>
          );
        })()}

        {layers.extendedLength && activeChord && (() => {
          // x + y = a + b also gives the tangent when a = b.
          const sum = activeChord.a + activeChord.b;
          const color = "#fde047";
          return (
            <g pointerEvents="none" data-testid="extended-chord">
              <line x1={X(0)} y1={Y(sum)} x2={X(sum)} y2={Y(0)}
                stroke={color} strokeWidth={2.5} strokeLinecap="round" />
              <circle cx={X(0)} cy={Y(sum)} r={4} fill={color} />
              <circle cx={X(sum)} cy={Y(0)} r={4} fill={color} />
              {placeLabel("ext-y", `(0, ${sum})`, X(0) + 9, Y(sum) - 8, color, "start")}
              {placeLabel("ext-x", `(${sum}, 0)`, X(sum) + 9, Y(0) - 8, color, "start")}
            </g>
          );
        })()}

        {/* Symmetric Chords Layer (gold — zero duplicates!) */}
        {layers.chords &&
          displayedChords.map((ch) => {
            const isFocus = activeChord?.pairIndex === ch.pairIndex;
            const dimmed = focusChordIndex !== null && !isFocus;
            const ax = X(ch.A[0]);
            const ay = Y(ch.A[1]);
            const bx = X(ch.B[0]);
            const by = Y(ch.B[1]);
            const mx = X(ch.midpoint[0]);
            const my = Y(ch.midpoint[1]);

            if (ch.isDegenerate) {
              return (
                <g
                  key={`ch-deg-${ch.a}`}
                  className="cursor-pointer"
                  onMouseEnter={() => onHoverChord(ch.pairIndex)}
                  onMouseLeave={() => onHoverChord(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectChord(ch.pairIndex);
                  }}
                >
                  <circle
                    cx={ax}
                    cy={ay}
                    r={isFocus ? 9 : 6.5}
                    fill="rgba(251, 191, 36, 0.2)"
                    stroke={GOLD}
                    strokeWidth={isFocus ? 2 : 1.4}
                    strokeDasharray="2 2"
                  />
                  {layers.lengths &&
                    placeLabel(`len-${ch.a}`, "d = 0", ax + 11, ay - 9, GOLD, "start", isFocus)}
                </g>
              );
            }

            return (
              <g
                key={`ch-${ch.a}-${ch.b}`}
                className="cursor-pointer"
                opacity={dimmed ? 0.25 : 1}
                onMouseEnter={() => onHoverChord(ch.pairIndex)}
                onMouseLeave={() => onHoverChord(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectChord(ch.pairIndex);
                }}
              >
                {/* Wide invisible hit target for easy hover/selection */}
                <line x1={ax} y1={ay} x2={bx} y2={by} stroke="transparent" strokeWidth={12} />
                {isFocus && (
                  <line
                    x1={ax}
                    y1={ay}
                    x2={bx}
                    y2={by}
                    stroke={GOLD}
                    strokeWidth={6}
                    opacity={0.22}
                    strokeLinecap="round"
                  />
                )}
                <line
                  x1={ax}
                  y1={ay}
                  x2={bx}
                  y2={by}
                  stroke={isFocus ? "#fde047" : GOLD}
                  strokeWidth={isFocus ? 2.6 : 1.65}
                  strokeLinecap="round"
                />
                {layers.lengths &&
                  placeLabel(
                    `len-${ch.a}-${ch.b}`,
                    ch.exactLabel,
                    mx + 8,
                    my - 8,
                    isFocus ? "#fef08a" : GOLD,
                    "start",
                    isFocus
                  )}
              </g>
            );
          })}

        {/* Midpoints Layer M = (c, c) (violet — distinct from diagonal circle center C = (h, h)!) */}
        {layers.midpoints &&
          displayedChords.map((ch) => {
            const isFocus = activeChord?.pairIndex === ch.pairIndex;
            const mx = X(ch.midpoint[0]);
            const my = Y(ch.midpoint[1]);
            return (
              <g key={`mid-${ch.a}-${ch.b}`} pointerEvents="none">
                <polygon
                  points={`${mx},${my - (isFocus ? 5.5 : 4)} ${mx + (isFocus ? 5.5 : 4)},${my} ${mx},${my + (isFocus ? 5.5 : 4)} ${mx - (isFocus ? 5.5 : 4)},${my}`}
                  fill={VIOLET}
                  stroke="#08121e"
                  strokeWidth={1.3}
                />
                {isFocus &&
                  placeLabel(
                    `mid-lbl-${ch.a}`,
                    `M(${fmt(ch.c)},${fmt(ch.c)})`,
                    mx - 9,
                    my + 14,
                    "#ddd6fe",
                    "end",
                    true
                  )}
              </g>
            );
          })}

        {layers.minimumRadius && activeChord && (() => {
          const p = Math.sqrt(n);
          const m = activeChord.c;
          const green = "#6ee7b7";
          return (
            <g pointerEvents="none" data-testid="minimum-radius-layer">
              <line x1={X(0)} y1={Y(0)} x2={X(p)} y2={Y(p)} stroke={green} strokeWidth={3} />
              {!activeChord.isDegenerate && (
                <>
                  <line x1={X(p)} y1={Y(p)} x2={X(m)} y2={Y(m)} stroke={VIOLET} strokeWidth={2} strokeDasharray="5 4" />
                  <circle cx={X(m)} cy={Y(m)} r={4} fill={VIOLET} />
                  {!layers.midpoints && placeLabel("minimum-m", "M", X(m)+10, Y(m)+15, VIOLET)}
                </>
              )}
              <circle cx={X(p)} cy={Y(p)} r={7} stroke={green} strokeWidth={2} fill="none" />
              {placeLabel("minimum-p", activeChord.isDegenerate ? "P = M" : "P", X(p)-10, Y(p)-10, green, "end")}
              {placeLabel("minimum-op", "√" + 2*n, X(p/2)-8, Y(p/2)-8, green, "end")}
            </g>
          );
        })()}

        {/* Divisor Endpoints Layer (amber / white) */}
        {layers.points &&
          uniquePoints.map(({ x, y, pairIndex, isFocused }) => {
            const px = X(x);
            const py = Y(y);
            const dimmed = focusChordIndex !== null && !isFocused;
            return (
              <g
                key={`pt-${x}-${y}`}
                opacity={dimmed ? 0.35 : 1}
                className="cursor-pointer"
                onMouseEnter={() => onHoverChord(pairIndex)}
                onMouseLeave={() => onHoverChord(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectChord(pairIndex);
                }}
              >
                <circle cx={px} cy={py} r={isFocused ? 8 : 6} fill={GOLD} opacity={isFocused ? 0.25 : 0.14} />
                <circle
                  cx={px}
                  cy={py}
                  r={isFocused ? 4.5 : 3.6}
                  fill={isFocused ? "#ffffff" : GOLD}
                  stroke="#08121e"
                  strokeWidth={1.5}
                >
                  <title>({x}, {y})</title>
                </circle>
                {(isFocused || uniquePoints.length <= 8) &&
                  (placeLabel(`pt-l-${x}-${y}`, `(${x},${y})`, px + 8, py - 9, isFocused ? "#ffffff" : "#ffda9e", "start") ??
                    placeLabel(`pt-l2-${x}-${y}`, `(${x},${y})`, px - 8, py - 9, isFocused ? "#ffffff" : "#ffda9e", "end") ??
                    placeLabel(`pt-l3-${x}-${y}`, `(${x},${y})`, px + 8, py + 17, isFocused ? "#ffffff" : "#ffda9e", "start"))}
              </g>
            );
          })}
      </svg>

      <div className="rx-zoom">
        <Tool
          icon="add"
          label={en ? "Zoom in" : "Aproximar"}
          disabled={view.zoom >= 256}
          onClick={() => zoomBy(1.4)}
        />
        <Tool
          icon="minus"
          label={en ? "Zoom out" : "Afastar"}
          disabled={view.zoom <= 0.45}
          onClick={() => zoomBy(1 / 1.4)}
        />
        <Tool icon="fit" label={en ? "Fit plot" : "Enquadrar gráfico"} onClick={() => setView(home)} />
      </div>
    </div>
  );
}
