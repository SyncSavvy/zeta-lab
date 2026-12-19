import { useEffect, useId, useMemo, useRef, useState, type RefObject } from "react";
import { circleBounds, type DiagonalCircle as Circle } from "../../math/diagonalCircles";
import { Tool } from "./GeometryControls";

interface Props {
  circles: Circle[];
  selected: Circle;
  reference: Circle | null;
  svgRef: RefObject<SVGSVGElement | null>;
  labels: boolean;
  curve: boolean;
  en: boolean;
  title: string;
  onSelect: (circle: Circle) => void;
}

const home = { x: 0, y: 0, zoom: 1 };
const cyan = "#57e2ea", gold = "#ffc36e", magenta = "#ff96cd";
const clamp = (z: number) => Math.max(.5, Math.min(256, z));
const coord = (p: number, en: boolean) => p.toLocaleString(en ? "en-US" : "pt-BR", { useGrouping: false });

function ticks(from: number, to: number, gap: number) {
  const power = 10 ** Math.floor(Math.log10(gap));
  const step = ([1, 2, 5, 10].find(x => power * x >= gap) ?? 10) * power;
  const lines: number[] = [];
  for (let i = Math.ceil(from / step); i <= Math.floor(to / step); ++i) {
    lines.push(+(i * step).toPrecision(12));
  }
  return lines;
}

export function RadiusPlot({ circles, selected, reference, svgRef, labels, curve, en, title, onSelect }: Props) {
  const id = useId();
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 680, h: 510 });
  const [view, setView] = useState(home);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(false);
  const { w, h } = size;
  const small = w < 460;
  const { a, b, r, h: centre } = selected;
  const n = a.n;
  const { lo, hi } = circleBounds(reference ? [...circles, reference] : circles);
  const span = hi - lo;
  const base = (Math.min(w, h) - (small ? 48 : 76)) / span;
  const scale = base * view.zoom;
  const mid = (lo + hi) / 2;
  const x0 = mid - (w / 2 + view.x) / scale;
  const y0 = mid - (h / 2 - view.y) / scale;
  const x1 = x0 + w / scale, y1 = y0 + h / scale;
  const X = (x: number) => (x - x0) * scale;
  const Y = (y: number) => h - (y - y0) * scale;
  const cx = X(centre), cy = Y(centre);
  const radius = r * scale;
  const labelSize = small ? 11 : 12;
  const gap = (small ? 52 : 65) / scale;
  const gridX = ticks(x0, x1, gap);
  const gridY = ticks(y0, y1, gap);
  const points = [a, b].flatMap(({d, dBar}) => d === dBar ? [[d, d]] : [[d, dBar], [dBar, d]]);
  const fmt = (value: number) => coord(value, en);
  const caption = reference ? `${title} · n = ${reference.a.n} · r = √${fmt(reference.r2)}` : title;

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
      // Leave ordinary wheel scrolling to the surrounding workspace.
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const dx = event.clientX - rect.left - rect.width / 2;
      const dy = event.clientY - rect.top - rect.height / 2;
      setView(v => {
        const zoom = clamp(v.zoom * Math.exp(-event.deltaY * .004));
        return { zoom, x: dx + (v.x - dx) * zoom / v.zoom, y: dy + (v.y - dy) * zoom / v.zoom };
      });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [svgRef]);

  function zoomBy(factor: number) {
    setView(v => {
      const zoom = clamp(v.zoom * factor);
      return { zoom, x: v.x * zoom / v.zoom, y: v.y * zoom / v.zoom };
    });
  }

  function chooseAt(x: number, y: number) {
    let closest = 12;
    let next = selected;
    for (const c of circles) {
      const distance = Math.abs(Math.hypot(x - X(c.h), y - Y(c.h)) - scale * c.r);
      if (distance < closest) {
        closest = distance;
        next = c;
      }
    }
    if (next !== selected) onSelect(next);
  }

  // Log-spaced sampling maintains detail on the two branches of xy = n near the axes.
  const path = useMemo(() => {
    if (!(x1 > 0 && y1 > 0)) return "";
    const min = Math.max(n / y1, x0);
    const max = y0 > 0 ? Math.min(n / y0, x1) : x1;
    if (max <= min) return "";
    return Array.from({ length: 241 }, (_, i) => {
      const x = min * (max / min) ** (i / 240);
      return `${i ? "L" : "M"}${((x - x0) * scale).toFixed(2)},${(h - (n / x - y0) * scale).toFixed(2)}`;
    }).join("");
  }, [x0, y0, x1, y1, scale, h, n]);

  // Suppress colliding annotations while keeping every point and the exact inspector.
  const occupied = points.map(([x, y]) => [X(x) - 5, Y(y) - 5, X(x) + 5, Y(y) + 5]);
  function label(key: string, text: string, x: number, y: number, fill: string, align: "start" | "middle" | "end" = "middle") {
    const width = text.length * labelSize * .62;
    const left = align === "start" ? x : align === "end" ? x - width : x - width / 2;
    const top = y - labelSize;
    if (!labels || (left + width > w - 55 && top < 125) || left < 8 || left + width > w - 5 || top < 5 || y > h - 23) return null;
    if (occupied.some(([l,t,r,b]) => left < r && left + width > l && top < b && y > t)) return null;
    occupied.push([left - 5, top - 6, left + width + 5, y + 6]);
    return <text key={key} x={x} y={y} textAnchor={align} fill={fill} fontWeight="600"
      stroke="#08121e" strokeWidth={4} paintOrder="stroke">{text}</text>;
  }

  return <div className="rx-plot" ref={frame}>
    <svg ref={svgRef} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={caption}
      xmlns="http://www.w3.org/2000/svg" fontFamily="ui-monospace, monospace" fontSize={labelSize}
      style={{ touchAction: view.zoom === 1 ? "pan-y" : "none", cursor: "grab" }}
      onPointerDown={e => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const map = touches.current;
        map.set(e.pointerId, { x: e.clientX, y: e.clientY });
        moved.current = map.size > 1;
      }}
      onPointerMove={e => {
        const map = touches.current, prev = map.get(e.pointerId);
        if (!prev) return;
        const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
        if (!moved.current && Math.hypot(dx, dy) < 4) return;
        moved.current = true;
        map.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (map.size === 1) {
          setView(v => ({ ...v, x: v.x + dx, y: v.y + dy }));
        } else if (map.size === 2) {
          const other = Array.from(map.entries()).find(([key]) => key !== e.pointerId)![1];
          const distance = Math.max(1, Math.hypot(prev.x - other.x, prev.y - other.y));
          const factor = Math.hypot(e.clientX - other.x, e.clientY - other.y) / distance;
          const rect = e.currentTarget.getBoundingClientRect();
          const px = (prev.x + other.x - rect.width) / 2 - rect.left;
          const py = (prev.y + other.y - rect.height) / 2 - rect.top;
          setView(v => {
            const zoom = clamp(v.zoom * factor);
            return { zoom, x: px + dx/2 + (v.x-px)*zoom/v.zoom, y: py + dy/2 + (v.y-py)*zoom/v.zoom };
          });
        }
      }}
      onPointerUp={e => {
        if (!touches.current.delete(e.pointerId) || moved.current) return;
        const rect = e.currentTarget.getBoundingClientRect();
        chooseAt(e.clientX - rect.left, e.clientY - rect.top);
      }}
      onLostPointerCapture={e => { touches.current.delete(e.pointerId); }}
      onPointerCancel={e => { touches.current.delete(e.pointerId); }}>
      <title>{caption}</title>
      <defs>
        <radialGradient id={id}>
          <stop stopColor="#112036" /><stop offset="1" stopColor="#080f1c" />
        </radialGradient>
      </defs>
      <rect width={w} height={h} fill={`url(#${id})`} />
      <g fill="#8b9cb4" fontSize={small ? 10 : 11}>
        {gridX.map(x => <g key={x}>
          <path d={`M${X(x)} 0V${h}`} stroke={x === 0 ? "#466077" : "#1a293c"} />
          {X(x) >= Math.max(22, fmt(x).length*3.5) && X(x) < w-Math.max(12, fmt(x).length*3.5) && <text textAnchor="middle" x={X(x)} y={h-9}>{fmt(x)}</text>}
        </g>)}
        {gridY.map(y => <g key={y}>
          <path d={`M0 ${Y(y)}H${w}`} stroke={y === 0 ? "#466077" : "#1a293c"} />
          {Y(y) > 15 && Y(y) < h-24 && <text x={8} y={Y(y)-4}>{fmt(y)}</text>}
        </g>)}
      </g>
      <path d={`M${X(y0)} ${h}L${X(y1)} 0`} stroke="#7288a4" strokeDasharray="4 6" opacity=".65" />
      {circles.map(c => c !== selected && <circle key={`${c.a.index}-${c.b.index}`}
        cx={X(c.h)} cy={Y(c.h)} r={c.r*scale} fill="none" stroke="#91a5ff"
        strokeWidth={circles.length > 12 ? 1 : 1.7} opacity={Math.max(.12, .85 / Math.sqrt(circles.length))} />)}
      {curve && <path d={path} fill="none" stroke={gold} strokeWidth={1.7} opacity=".88" />}
      {reference && <g fill="none" stroke={magenta}>
        <circle cx={X(reference.h)} cy={Y(reference.h)} r={reference.r*scale} strokeWidth={2} strokeDasharray="7 5" />
        <circle cx={X(reference.h)} cy={Y(reference.h)} r={7} strokeWidth={1.8} />
      </g>}
      <circle cx={cx} cy={cy} r={radius} fill={cyan} fillOpacity=".042" stroke={cyan} strokeOpacity=".09" strokeWidth={7} />
      <circle cx={cx} cy={cy} r={radius} fill="none" stroke={cyan} strokeWidth={2.3} />
      <path d={`M${cx} ${cy}h${radius}m0 -4v8`} stroke={cyan} strokeWidth={1.6} fill="none" />
      <circle cx={cx} cy={cy} r={4.5} fill={cyan} stroke="#072132" strokeWidth={1.7} />
      {points.map(([x,y]) => <g key={x}>
        <circle cx={X(x)} cy={Y(y)} r={7.5} fill={gold} opacity=".17" />
        <circle cx={X(x)} cy={Y(y)} r={4} fill={gold} stroke="#162130" strokeWidth={1.5}>
          <title>({x}, {y})</title>
        </circle>
      </g>)}
      {radius > 16 && label("c", "C", cx, cy - 10, cyan)}
      {radius > 55 && label("r", `r = √${fmt(selected.r2)}`, cx + radius * .56, cy - 9, cyan)}
      {radius > 16 && points.map(([x,y]) => {
        const name = `(${x}, ${y})`;
        return label(String(x), name, X(x)+9, Y(y)-10, "#ffda9e", "start")
          ?? label(String(x), name, X(x)-9, Y(y)-10, "#ffda9e", "end")
          ?? label(String(x), name, X(x)+9, Y(y)+19, "#ffda9e", "start");
      })}
    </svg>
    <div className="rx-zoom">
      <Tool icon="add" label={en ? "Zoom in" : "Aproximar"} disabled={view.zoom >= 256} onClick={() => zoomBy(1.4)} />
      <Tool icon="minus" label={en ? "Zoom out" : "Afastar"} disabled={view.zoom <= .5} onClick={() => zoomBy(1/1.4)} />
      <Tool icon="fit" label={en ? "Fit plot" : "Enquadrar gráfico"} onClick={() => setView(home)} />
    </div>
  </div>;
}
