import { useEffect, useMemo, useState } from "react";
import {
  continuousChain,
  syncedChain,
  tipDifference,
  sampleLayers,
  maxTime,
} from "../../math/continuousLayers";
import {
  compareLayerChains,
  layerVectorPath,
  type LayerDial,
} from "../../math/layerRotation";
import { Arrow } from "./LayerOrbitalPaths";
import { SvgZoomToolbar, useSvgCamera } from "./useSvgCamera";
import {
  evaluateWeightedPendulum,
  type WeightedPendulumState,
} from "../../math/normalizedRadiusZeta";

interface Props {
  aligned: boolean;
  showDelta: boolean;
  nextColor: string;
  moving: boolean;
  setMoving: (moving: boolean) => void;
  x: number;
  rows: { a: number; color: string; age: number }[];
  held: LayerDial[];
  active: number;
  select: (a: number) => void;
  compare: boolean;
  trail: boolean;
  en: boolean;
  weightedPendulum?: WeightedPendulumState | null;
}

const fmt = (v: number) => String(+v.toFixed(3));

const buttonClass = (active: boolean) =>
  `px-2.5 py-1.5 rounded-md border cursor-pointer text-[11px] leading-tight transition ${
    active
      ? "bg-cyan-950 text-cyan-200 border-cyan-600 font-medium"
      : "bg-slate-950/60 border-slate-700 text-slate-400 hover:text-white hover:border-slate-500"
  }`;

export function ContinuousChain({
  aligned,
  showDelta,
  nextColor,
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
  weightedPendulum = null,
}: Props) {
  const t = (pt: string, eng: string) => (en ? eng : pt);
  const camera = useSvgCamera(146);
  const [lockedExtent, setLockedExtent] = useState<number | null>(null);
  const isWeighted = Boolean(
    weightedPendulum &&
      (weightedPendulum.lengthMode !== "normalized_radius" || weightedPendulum.energy.valid)
  );
  const isNormalizedZeta = Boolean(
    isWeighted && weightedPendulum?.lengthMode === "normalized_radius"
  );
  const isPairDistance = Boolean(
    isWeighted && weightedPendulum?.lengthMode === "pair_distance_radical"
  );
  const layers = rows.map((d) => d.a);
  const harmonic = continuousChain(x, layers, moving);
  const synced = aligned || showDelta ? syncedChain(x, moving) : null;
  const baseChain = aligned ? synced! : harmonic;
  const chain = isWeighted && weightedPendulum
    ? {
        steps: weightedPendulum.steps.map((s) => ({ a: s.a, from: s.from, to: s.to })),
        re: weightedPendulum.re,
        im: weightedPendulum.im,
        length: weightedPendulum.tipDistance,
      }
    : baseChain;
  const delta = !isWeighted && showDelta && synced ? tipDifference(harmonic, synced) : null;
  const other = delta ? (aligned ? harmonic : synced) : null;
  const growing = chain.steps.length > rows.length;
  const n = Math.floor(x);
  const target = Math.ceil(x);
  const square =
    aligned && moving && Number.isInteger(Math.sqrt(target))
      ? compareLayerChains(target)
      : null;
  const start = Math.min(n, maxTime - 1);

  // Hold the harmonic layer set through the left limit. At a square the
  // actual endpoint is a separate dot, never a fictitious connecting line.
  const curve = useMemo(() => {
    if (!showDelta) return [];
    const fixed = sampleLayers(start, "integer", 1);
    return Array.from({ length: 65 }, (_, i) => {
      const time = start + i / 64;
      return tipDifference(
        continuousChain(time, fixed, moving),
        syncedChain(time, moving),
      ).length;
    });
  }, [showDelta, start, moving]);

  const peak = Math.max(1, ...curve, delta?.length ?? 0);
  const ref = compare ? layerVectorPath(held, "chain", "born", moving) : null;

  // A newborn arrow adds a unit to the endpoint. Never draw a trail across that jump.
  const birth = layers[layers.length - 1] ** 2;
  const span = Math.max(
    0,
    aligned
      ? Math.min(x - 1, 1)
      : Math.min(
          x - birth,
          moving ? 2 / layers.reduce((v, a) => v + 1 / a, 0) : 2,
        ),
  );
  const history =
    trail && span > 0
      ? Array.from({ length: 33 }, (_, i) => {
          const xv = x - (span * i) / 32;
          if (isWeighted && weightedPendulum) {
            const w = evaluateWeightedPendulum(
              xv,
              weightedPendulum.sigma,
              aligned ? "synced" : "harmonic",
              moving,
              weightedPendulum.lengthMode
            );
            return { x: w.re, y: w.im };
          }
          const { re, im } = aligned
            ? syncedChain(xv, moving)
            : continuousChain(xv, layers, moving);
          return { x: re, y: im };
        })
      : [];

  const vertices = [
    { x: 0, y: 0 },
    ...chain.steps.map((s) => s.to),
    ...(other?.steps ?? []).map((s) => s.to),
    ...(ref?.steps ?? []).map((s) => s.to),
  ];
  const autoExtent = Math.max(
    2,
    ...[...vertices, ...history].map((p) =>
      Math.max(Math.abs(p.x), Math.abs(p.y)),
    ),
  );

  useEffect(() => {
    if ((camera.hasInteracted || camera.followTip) && lockedExtent === null) {
      setLockedExtent(autoExtent);
    }
  }, [camera.hasInteracted, camera.followTip, lockedExtent, autoExtent]);

  const extent = lockedExtent ?? autoExtent;
  const scale = 124 / extent;
  const stride = Math.max(1, Math.ceil(extent / 4));
  const screen = ({ x: px, y: py }: { x: number; y: number }) => ({
    x: px * scale,
    y: -py * scale,
  });
  const tip = screen({ x: chain.re, y: chain.im });

  useEffect(() => {
    if (!camera.followTip) return;
    camera.setCam((prev) =>
      Math.abs(prev.cx - tip.x) < 1e-4 && Math.abs(prev.cy - tip.y) < 1e-4
        ? prev
        : { ...prev, cx: tip.x, cy: tip.y }
    );
  }, [camera.followTip, tip.x, tip.y, camera.setCam]);

  const visHalf = camera.half;
  const minGridX = Math.floor((camera.cam.cx - visHalf) / (stride * scale)) - 1;
  const maxGridX = Math.ceil((camera.cam.cx + visHalf) / (stride * scale)) + 1;
  const minGridY = Math.floor((camera.cam.cy - visHalf) / (stride * scale)) - 1;
  const maxGridY = Math.ceil((camera.cam.cy + visHalf) / (stride * scale)) + 1;
  const gridRangeX =
    maxGridX - minGridX <= 60
      ? Array.from({ length: maxGridX - minGridX + 1 }, (_, i) => minGridX + i)
      : [-4, -3, -2, -1, 0, 1, 2, 3, 4];
  const gridRangeY =
    maxGridY - minGridY <= 60
      ? Array.from({ length: maxGridY - minGridY + 1 }, (_, i) => minGridY + i)
      : [-4, -3, -2, -1, 0, 1, 2, 3, 4];

  const handleFitContent = () => {
    setLockedExtent(autoExtent);
    const freshScale = 124 / autoExtent;
    const pts = [...vertices, ...history].map((p) => ({
      x: p.x * freshScale,
      y: -p.y * freshScale,
    }));
    camera.fitBounds(pts, 1.18);
  };

  const handleResetCamera = () => {
    setLockedExtent(null);
    camera.reset();
  };

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-slate-200 font-medium">
          {t("Caminho vetorial", "Vector path")}
        </span>
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label={t("Referencial do caminho vetorial", "Vector path frame")}
        >
          <button
            type="button"
            className={buttonClass(moving)}
            aria-pressed={moving}
            onClick={() => setMoving(true)}
          >
            {t("Ponta a ponta", "Tip to tail")}
          </button>
          <button
            type="button"
            className={buttonClass(!moving)}
            aria-pressed={!moving}
            onClick={() => setMoving(false)}
          >
            {t("Ponta a ponta fixa", "Fixed tip to tail")}
          </button>
        </div>
      </div>

      <SvgZoomToolbar
        zoom={camera.cam.zoom}
        onZoomIn={camera.zoomIn}
        onZoomOut={camera.zoomOut}
        onFit={handleFitContent}
        onReset={handleResetCamera}
        followTip={camera.followTip}
        onToggleFollowTip={() => {
          const next = !camera.followTip;
          if (next && lockedExtent === null) setLockedExtent(autoExtent);
          camera.setFollowTip(next);
        }}
        en={en}
      />

      <svg
        ref={camera.svgRef}
        viewBox={camera.viewBox}
        preserveAspectRatio="xMidYMid meet"
        data-testid="continuous-chain-svg"
        data-zoom={camera.cam.zoom.toFixed(3)}
        className="w-full max-h-[340px] block mx-auto rounded bg-[#060a12]/60 border border-slate-800/70 touch-none select-none cursor-grab active:cursor-grabbing"
        role="img"
        aria-label={t("Cadeia contínua de setas", "Continuous arrow chain")}
        {...camera.svgEventHandlers}
      >
        {gridRangeX.map((k) => {
          const u = k * stride * scale;
          return (
            <g key={`gx-${k}`}>
              <line
                x1={u}
                y1={camera.cam.cy - visHalf - 40}
                x2={u}
                y2={camera.cam.cy + visHalf + 40}
                stroke={k ? "#1e293b" : "#475569"}
                strokeWidth={(k ? 0.7 : 1.1) / Math.max(1, camera.cam.zoom * 0.55)}
              />
              {k !== 0 && (
                <text
                  x={u}
                  y={11 / Math.max(1, camera.cam.zoom * 0.5)}
                  textAnchor="middle"
                  fontSize={8 / Math.max(1, camera.cam.zoom * 0.45)}
                  fill="#859ab8"
                >
                  {k * stride}
                </text>
              )}
            </g>
          );
        })}
        {gridRangeY.map((k) => {
          const u = k * stride * scale;
          return (
            <line
              key={`gy-${k}`}
              x1={camera.cam.cx - visHalf - 40}
              y1={u}
              x2={camera.cam.cx + visHalf + 40}
              y2={u}
              stroke={k ? "#1e293b" : "#475569"}
              strokeWidth={(k ? 0.7 : 1.1) / Math.max(1, camera.cam.zoom * 0.55)}
            />
          );
        })}
        {ref?.steps.map((d) => (
          <Arrow
            key={d.a}
            from={screen(d.from)}
            to={screen(d.to)}
            stroke="#cbd5e1"
            dashed
            opacity={0.65}
          />
        ))}
        {other?.steps.map((d) => (
          <Arrow
            key={d.a}
            from={screen(d.from)}
            to={screen(d.to)}
            stroke="#ff8796"
            opacity={0.45}
            dashed
          />
        ))}
        {history.length > 0 && (
          <polyline
            points={history
              .map((p) => [scale * p.x, -scale * p.y].join(","))
              .join(" ")}
            stroke="#52dafa"
            strokeWidth="1.6"
            opacity=".52"
            fill="none"
          />
        )}
        <Arrow
          from={{ x: 0, y: 0 }}
          to={tip}
          stroke="#f8fafc"
          dashed
          opacity={0.55}
        />
        {chain.steps.map((d, i) => {
          const { color, age } = rows[i] ?? { color: nextColor, age: Infinity };
          const from = screen(d.from);
          const to = screen(d.to);
          return (
            <g
              key={d.a}
              onClick={rows[i] ? () => select(d.a) : undefined}
              style={{ cursor: rows[i] ? "pointer" : "default" }}
            >
              <title>a = {fmt(d.a)}</title>
              {age < 0.22 && (
                <circle
                  cx={to.x}
                  cy={to.y}
                  r="9"
                  fill="#ffcf58"
                  opacity={0.65 * (1 - age / 0.22)}
                />
              )}
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={d.a === active ? color : "transparent"}
                opacity=".25"
                strokeWidth="9"
              />
              {Math.hypot(to.x - from.x, to.y - from.y) < 1e-6 ? (
                <circle cx={from.x} cy={from.y} r="3.2" fill={color} stroke="#ffffff" strokeWidth="0.9" />
              ) : (
                <Arrow from={from} to={to} stroke={color} />
              )}
            </g>
          );
        })}
        {delta && synced && delta.length > 0 && (
          <g pointerEvents="none">
            <circle
              cx={scale * synced.re}
              cy={-scale * synced.im}
              r="3"
              fill="#ff6078"
            />
            <Arrow
              from={screen({ x: synced.re, y: synced.im })}
              to={screen({ x: harmonic.re, y: harmonic.im })}
              stroke="#ff6078"
            />
          </g>
        )}
        <circle r="2.7" fill="#f8fafc" />
        <text x={6} y={11} fontSize="8.5" fill="#94a3b8">
          0
        </text>
        <circle
          cx={tip.x}
          cy={tip.y}
          r="5"
          stroke="white"
          strokeWidth="1.3"
          fill="none"
        />
      </svg>

      {/* Unified metrics footer matching Discrete Dynamics (LayerOrbitalPaths) */}
      <div className="flex flex-wrap justify-between gap-2 font-mono text-amber-200 text-[11.5px]">
        <span>
          {isNormalizedZeta ? "P_σ" : moving ? t("Ponta", "Tip") : "R"} = ({fmt(chain.re)}, {fmt(chain.im)})
        </span>
        <span>
          {isNormalizedZeta && weightedPendulum
            ? `|P_σ| = ${fmt(weightedPendulum.tipDistance)} · |P_σ|² = ${fmt(weightedPendulum.tipDistanceSq)}`
            : `${moving ? t("Distância", "Distance") : "|R|"} = ${fmt(chain.length)}`}
        </span>
        <span>
          {t("Vetores", "Vectors")}: {chain.steps.length}
        </span>
      </div>
      {isWeighted && weightedPendulum && (
        <div className="flex flex-wrap justify-between gap-2 font-mono text-[10px] text-slate-400">
          <span>
            {t("Escala visual:", "Visual scale:")} 1 u = {fmt(scale * camera.cam.zoom)} u SVG ({t("distinta de L_a", "distinct from L_a")})
          </span>
          {isNormalizedZeta ? (
            <span className="text-cyan-300">
              E_σ = Σ L² = {String(+weightedPendulum.energy.energyE.toFixed(6))}
            </span>
          ) : isPairDistance ? (
            <span className="text-amber-200">
              Lₐ = √2·|x/a − a| · Σ Lₐ = {fmt(weightedPendulum.totalLengthSum)}
            </span>
          ) : (
            <span className="text-slate-300">
              Σ Lₐ = {fmt(weightedPendulum.totalLengthSum)}
            </span>
          )}
        </div>
      )}

      <p className="text-[11px] text-slate-400 leading-relaxed">
        {moving
          ? t(
              "Cada seta nasce para a direita e acompanha os giros das anteriores desde a². O tracejado liga a origem à ponta.",
              "Each arrow starts pointing right and inherits earlier turns since a². The dashed line connects origin to tip.",
            )
          : t(
              "Cada seta começa na ponta da anterior e mantém a direção local de sua própria camada. O tracejado indica a resultante.",
              "Each arrow starts at the previous tip and keeps its own layer's local direction. The dashed line shows the resultant.",
            )}
      </p>

      {aligned && (
        <p className="text-[11px]" style={{ color: nextColor }}>
          {growing
            ? t(
                `Camada ${chain.steps.length} em formação · ${fmt(100 * (x - n))}%`,
                `Layer ${chain.steps.length} growing · ${fmt(100 * (x - n))}%`,
              )
            : t(
                "A nova seta cresce durante o último passo antes de cada quadrado.",
                "New arrows grow over the last step before each square.",
              )}
        </p>
      )}

      {square?.birth && square.joints.length === 0 && (
        <p className="text-[11px] text-cyan-200">
          {target - 1} → {target} ·{" "}
          {t(
            "As setas anteriores giram juntas 90°. Só a nova camada revela o par",
            "Earlier arrows rotate together by 90°. Only the new layer reveals the pair",
          )}{" "}
          {Math.sqrt(target)} × {Math.sqrt(target)}.
        </p>
      )}

      {delta && (
        <div className="mt-2 pt-2 border-t border-slate-800 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            <strong className="text-rose-300">|Δ| = {fmt(delta.length)}</strong>
            <span className="text-slate-400">
              Δ ({fmt(delta.x)}, {fmt(delta.y)}) ·{" "}
              {delta.degrees === null ? "—" : fmt(delta.degrees) + "°"}
            </span>
          </div>
          <svg
            viewBox="0 0 300 62"
            className="w-full block"
            role="img"
            aria-label={t(
              "Distância entre pontas no intervalo",
              "Tip separation over the interval",
            )}
          >
            <path d="M16 6V44H284" stroke="#48617e" fill="none" />
            <polyline
              points={curve
                .map((v, i) =>
                  [16 + (268 * i) / 64, 44 - (36 * v) / peak].join(","),
                )
                .join(" ")}
              stroke="#ff8796"
              strokeWidth="1.6"
              fill="none"
            />
            <line
              x1={16 + 268 * (x - start)}
              x2={16 + 268 * (x - start)}
              y1="5"
              y2="44"
              stroke="#94a3b8"
              strokeDasharray="2 3"
            />
            <circle
              cx={16 + 268 * (x - start)}
              cy={44 - (36 * delta.length) / peak}
              r="3"
              fill="white"
            />
            <g fill="#cbd5e1" fontSize="10" textAnchor="middle">
              <text x="16" y="58">
                {start}
              </text>
              <text x="150" y="58">
                |Δ(x)|
              </text>
              <text x="284" y="58">
                {start + 1}
              </text>
            </g>
          </svg>
          <p className="text-[11px] text-slate-400">
            {t(
              "Seta vermelha do sincronizado ao harmônico. O tracejado rosa mostra o outro modelo.",
              "Red arrow from synced to harmonic. Pink dashes show the other model.",
            )}
          </p>
        </div>
      )}
    </div>
  );
}
