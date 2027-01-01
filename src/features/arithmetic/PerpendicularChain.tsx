import { useEffect, useMemo, useState } from "react";
import {
  comparePerpendicularWithOriginal,
  evaluatePerpendicularSystem,
  type PerpendicularSystemState,
} from "../../math/perpendicularFrames";
import { getContinuousLayerColor } from "../../math/trigonometryLab";
import { Arrow } from "./LayerOrbitalPaths";
import { SvgZoomToolbar, useSvgCamera } from "./useSvgCamera";
import {
  evaluateWeightedPendulum,
  type WeightedPendulumState,
} from "../../math/normalizedRadiusZeta";
import type { PerpendicularOverlayFlags } from "../../state/ObservatoryContext";

interface PerpendicularChainProps {
  x: number;
  sys: PerpendicularSystemState;
  active: number;
  select: (a: number) => void;
  trail: boolean;
  overlays: PerpendicularOverlayFlags;
  en: boolean;
  weightedPendulum?: WeightedPendulumState | null;
}

const fmt = (v: number, digits = 3) => {
  const clean = Math.abs(v) < 1e-10 ? 0 : v;
  return String(+clean.toFixed(digits));
};

const degStr = (rad: number) => {
  const d = (((rad * 180) / Math.PI) % 360 + 360) % 360;
  const clean = Math.abs(d - 360) < 1e-7 || Math.abs(d) < 1e-7 ? 0 : d;
  return `${fmt(clean, 1)}°`;
};

export function PerpendicularChain({
  x,
  sys,
  active,
  select,
  trail,
  overlays,
  en,
  weightedPendulum = null,
}: PerpendicularChainProps) {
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

  const comparison = useMemo(
    () => (overlays.compareOriginal && !isWeighted ? comparePerpendicularWithOriginal(x, true) : null),
    [overlays.compareOriginal, isWeighted, x]
  );

  // Tip trajectory trail since last birth (never connect across square jump)
  const birth = sys.steps[sys.steps.length - 1]?.birthN ?? 1;
  const span = Math.max(
    0,
    Math.min(x - birth, 2 / Math.max(1, sys.maxHarmonicH))
  );
  const history = useMemo(() => {
    if (!trail || span <= 1e-5) return [];
    return Array.from({ length: 33 }, (_, i) => {
      const xv = x - (span * i) / 32;
      if (isWeighted && weightedPendulum) {
        const w = evaluateWeightedPendulum(
          xv,
          weightedPendulum.sigma,
          "perpendicular",
          true,
          weightedPendulum.lengthMode
        );
        return { x: w.re, y: w.im };
      }
      const s = evaluatePerpendicularSystem(xv);
      return { x: s.re, y: s.im };
    });
  }, [trail, span, x, isWeighted, weightedPendulum]);

  const tipWorld = isWeighted && weightedPendulum
    ? { x: weightedPendulum.re, y: weightedPendulum.im }
    : { x: sys.re, y: sys.im };

  // Fit bounds smoothly over active chain (weighted or unit), optional zero ref, optional comparison, and trail
  const vertices: { x: number; y: number }[] = [
    { x: 0, y: 0 },
    ...(isWeighted && weightedPendulum
      ? weightedPendulum.steps.map((s) => s.to)
      : sys.steps.map((s) => s.to)),
    ...history,
  ];
  if (overlays.showZeroRef) vertices.push(sys.referenceZero.to);
  if (comparison) {
    for (const s of comparison.orig.steps) vertices.push(s.to);
  }

  const autoExtent = Math.max(
    isWeighted ? 1.2 : 2,
    ...vertices.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y)))
  );

  // Lock reference extent when user zooms/pans/follows tip so scale stays rock-solid during animation!
  useEffect(() => {
    if ((camera.hasInteracted || camera.followTip) && lockedExtent === null) {
      setLockedExtent(autoExtent);
    }
  }, [camera.hasInteracted, camera.followTip, lockedExtent, autoExtent]);

  const extent = lockedExtent ?? autoExtent;
  const scale = 120 / extent;
  const stride = Math.max(1, Math.ceil(extent / 4));
  const screen = ({ x: px, y: py }: { x: number; y: number }) => ({
    x: px * scale,
    y: -py * scale,
  });

  const tip = screen(tipWorld);

  // Track tip automatically while preserving exact zoom when followTip is active
  useEffect(() => {
    if (!camera.followTip) return;
    camera.setCam((prev) =>
      Math.abs(prev.cx - tip.x) < 1e-4 && Math.abs(prev.cy - tip.y) < 1e-4
        ? prev
        : { ...prev, cx: tip.x, cy: tip.y }
    );
  }, [camera.followTip, tip.x, tip.y, camera.setCam]);

  // Dynamic grid ticks covering the full visible viewBox (supports panning & zoom out)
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
    const freshScale = 120 / autoExtent;
    const pts = vertices.map((p) => ({ x: p.x * freshScale, y: -p.y * freshScale }));
    camera.fitBounds(pts, 1.18);
  };

  const handleResetCamera = () => {
    setLockedExtent(null);
    camera.reset();
  };

  const newlyBorn = sys.steps.filter((s) => s.isNearBirth);

  // SVG arc helper in SVG screen coordinates (y flipped: screen angle = -mathAngle)
  const makeArcPath = (
    cx: number,
    cy: number,
    rPx: number,
    startMathRad: number,
    deltaMathRad: number
  ) => {
    const sx = cx + rPx * Math.cos(startMathRad);
    const sy = cy - rPx * Math.sin(startMathRad);
    const ex = cx + rPx * Math.cos(startMathRad + deltaMathRad);
    const ey = cy - rPx * Math.sin(startMathRad + deltaMathRad);
    const largeArc = Math.abs(deltaMathRad) > Math.PI ? 1 : 0;
    const sweep = deltaMathRad >= 0 ? 0 : 1; // CCW in math = sweep 0 in SVG
    return `M ${sx.toFixed(1)} ${sy.toFixed(1)} A ${rPx.toFixed(1)} ${rPx.toFixed(1)} 0 ${largeArc} ${sweep} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  };

  // Right-angle corner square at joint (cx, cy) between unit vectors uPrev and uCurr
  const makeRightAngleSquare = (
    cx: number,
    cy: number,
    uPrevX: number,
    uPrevY: number,
    uCurrX: number,
    uCurrY: number,
    sizePx: number
  ) => {
    // Convert math unit vectors to SVG screen direction (y flipped)
    const ax = uPrevX * sizePx;
    const ay = -uPrevY * sizePx;
    const bx = uCurrX * sizePx;
    const by = -uCurrY * sizePx;
    return `M ${(cx + ax).toFixed(1)} ${(cy + ay).toFixed(1)} L ${(cx + ax + bx).toFixed(1)} ${(cy + ay + by).toFixed(1)} L ${(cx + bx).toFixed(1)} ${(cy + by).toFixed(1)}`;
  };

  const peakDiff = comparison
    ? Math.max(0.5, ...comparison.trajectoryDiffCurve, comparison.tipDelta.length)
    : 1;

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-slate-200 font-medium">
          {t("Caminho vetorial (Referenciais perpendiculares)", "Vector path (Perpendicular frames)")}
        </span>
        <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200 font-mono text-[10px]">
          {t("Experimental · Ωₐ = (π/2)Hₐ", "Experimental · Ωₐ = (π/2)Hₐ")}
        </span>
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
        data-testid="perp-chain-svg"
        data-zoom={camera.cam.zoom.toFixed(3)}
        className="w-full max-h-[340px] block mx-auto rounded bg-[#060a12]/60 border border-slate-800/70 touch-none select-none cursor-grab active:cursor-grabbing"
        role="img"
        aria-label={t(
          "Caminho vetorial com referenciais perpendiculares",
          "Vector path with perpendicular reference frames"
        )}
        {...camera.svgEventHandlers}
      >
        {/* Grid covering visible 1:1 viewBox */}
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

        {/* Comparison overlay: Original Harmonic chain (translucent dashed rose) */}
        {comparison && (
          <g>
            {comparison.orig.steps.map((s) => (
              <Arrow
                key={`orig-${s.a}`}
                from={screen(s.from)}
                to={screen(s.to)}
                stroke="#fb7185"
                dashed
                opacity={0.5}
              />
            ))}
            {comparison.tipDelta.length > 0 && (
              <g pointerEvents="none">
                <circle
                  cx={screen({ x: comparison.orig.re, y: comparison.orig.im }).x}
                  cy={screen({ x: comparison.orig.re, y: comparison.orig.im }).y}
                  r={3.5}
                  fill="#fb7185"
                />
                <Arrow
                  from={screen({ x: comparison.orig.re, y: comparison.orig.im })}
                  to={tip}
                  stroke="#f43f5e"
                />
              </g>
            )}
          </g>
        )}

        {/* Tip trajectory trail */}
        {history.length > 0 && (
          <polyline
            points={history
              .map((p) => [scale * p.x, -scale * p.y].join(","))
              .join(" ")}
            stroke="#52dafa"
            strokeWidth="1.5"
            opacity="0.5"
            fill="none"
          />
        )}

        {/* Auxiliary Reference Zero (Layer 0, Θ_0 = -90° ↓, neutral dashed, excluded from tip) */}
        {overlays.showZeroRef && (
          <g
            onClick={() => select(0)}
            style={{ cursor: "pointer" }}
          >
            <title>
              {t(
                "Referencial zero (auxiliar): Θ₀ = −90° (não é camada aritmética)",
                "Reference zero (auxiliary): Θ₀ = −90° (not an arithmetic layer)"
              )}
            </title>
            <Arrow
              from={screen(sys.referenceZero.from)}
              to={screen(sys.referenceZero.to)}
              stroke={active === 0 ? "#e2e8f0" : "#94a3b8"}
              dashed
              opacity={active === 0 ? 0.95 : 0.72}
            />
            <text
              x={screen(sys.referenceZero.to).x + 6}
              y={screen(sys.referenceZero.to).y - 2}
              fill="#94a3b8"
              fontSize="8.5"
              fontFamily="JetBrains Mono, monospace"
            >
              Ref. 0 (−90°)
            </text>
            {/* 90° birth arc from Layer 0 (-π/2) to Layer 1 birth (0°) */}
            {overlays.showBirthArcs && (
              <path
                d={makeArcPath(0, 0, Math.min(22, scale * 0.32), -Math.PI / 2, Math.PI / 2)}
                fill="none"
                stroke="#94a3b8"
                strokeWidth="1.2"
                strokeDasharray="2 2"
              />
            )}
            {overlays.showPerpMarks &&
              sys.steps[0] &&
              Math.abs(sys.steps[0].dotWithPrev) < 0.08 && (
                <path
                  d={makeRightAngleSquare(
                    0,
                    0,
                    sys.referenceZero.vx,
                    sys.referenceZero.vy,
                    sys.steps[0].vx,
                    sys.steps[0].vy,
                    Math.min(10, scale * 0.18)
                  )}
                  fill="none"
                  stroke="#cbd5e1"
                  strokeWidth="1.2"
                />
              )}
          </g>
        )}

        {/* Resultant vector dashed */}
        <Arrow from={{ x: 0, y: 0 }} to={tip} stroke="#f8fafc" dashed opacity={0.5} />

        {/* Perpendicular Chain Steps + Geometric Overlays */}
        {sys.steps.map((st, idx) => {
          const wStep = isWeighted && weightedPendulum ? weightedPendulum.steps[idx] : null;
          const from = screen(wStep ? wStep.from : st.from);
          const to = screen(wStep ? wStep.to : st.to);
          const color = getContinuousLayerColor(st.a);
          const isSelected = active === st.a;
          const prevStep = idx > 0 ? sys.steps[idx - 1] : null;
          const prevVx = prevStep ? prevStep.vx : sys.referenceZero.vx;
          const prevVy = prevStep ? prevStep.vy : sys.referenceZero.vy;
          const showJointDecor = idx > 0 || overlays.showZeroRef;
          const segPxLen = Math.hypot(to.x - from.x, to.y - from.y);
          const localAxisLen = Math.min(28, Math.max(10, segPxLen * 0.48));
          const arcR = Math.min(20, Math.max(7, segPxLen * 0.34));
          const sqLen = Math.min(10, Math.max(4, segPxLen * 0.22));

          // Birth zero direction for layer a is inheritedAngleRad + π/2
          const birthZeroAngle = st.inheritedAngleRad + Math.PI / 2;
          const localYAngle = birthZeroAngle + Math.PI / 2;

          return (
            <g
              key={st.a}
              onClick={() => select(st.a)}
              style={{ cursor: "pointer" }}
            >
              <title>
                a={st.a} · φ={degStr(st.ownPhasePrincipalRad)} · Θ={degStr(st.absolutePrincipalRad)}
                {wStep ? ` · L=${fmt(wStep.mathLength, 5)} (q=${fmt(wStep.q, 5)})` : " · L=1"}
              </title>

              {/* Local Reference Frame (predecessor direction + perpendicular birth zero) */}
              {overlays.showLocalFrames && showJointDecor && (
                <g opacity={isSelected ? 0.85 : 0.42} pointerEvents="none">
                  {/* Inherited direction extension */}
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={from.x + prevVx * localAxisLen}
                    y2={from.y - prevVy * localAxisLen}
                    stroke="#64748b"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  {/* Perpendicular 0° birth direction */}
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={from.x + Math.cos(birthZeroAngle) * localAxisLen}
                    y2={from.y - Math.sin(birthZeroAngle) * localAxisLen}
                    stroke={color}
                    strokeWidth="1"
                    strokeDasharray="3 2"
                  />
                </g>
              )}

              {/* Local X and Y Axes at joint (active or <= 6 layers) */}
              {overlays.showLocalAxes &&
                showJointDecor &&
                (isSelected || sys.steps.length <= 6) && (
                  <g opacity={isSelected ? 0.9 : 0.5} pointerEvents="none">
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={from.x + Math.cos(birthZeroAngle) * (localAxisLen * 1.15)}
                      y2={from.y - Math.sin(birthZeroAngle) * (localAxisLen * 1.15)}
                      stroke="#38bdf8"
                      strokeWidth="1.1"
                    />
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={from.x + Math.cos(localYAngle) * (localAxisLen * 0.95)}
                      y2={from.y - Math.sin(localYAngle) * (localAxisLen * 0.95)}
                      stroke="#fbbf24"
                      strokeWidth="1.1"
                    />
                    {isSelected && (
                      <>
                        <text
                          x={from.x + Math.cos(birthZeroAngle) * (localAxisLen * 1.28)}
                          y={from.y - Math.sin(birthZeroAngle) * (localAxisLen * 1.28) + 3}
                          fill="#38bdf8"
                          fontSize="7.5"
                          fontFamily="JetBrains Mono, monospace"
                          textAnchor="middle"
                        >
                          x′
                        </text>
                        <text
                          x={from.x + Math.cos(localYAngle) * (localAxisLen * 1.1)}
                          y={from.y - Math.sin(localYAngle) * (localAxisLen * 1.1) + 3}
                          fill="#fbbf24"
                          fontSize="7.5"
                          fontFamily="JetBrains Mono, monospace"
                          textAnchor="middle"
                        >
                          y′
                        </text>
                      </>
                    )}
                  </g>
                )}

              {/* Birth 90° Arc */}
              {overlays.showBirthArcs && idx > 0 && (
                <path
                  d={makeArcPath(from.x, from.y, arcR, st.inheritedAngleRad, Math.PI / 2)}
                  fill="none"
                  stroke={st.isNearBirth ? "#fbbf24" : color}
                  strokeWidth={st.isNearBirth ? "1.8" : "1.1"}
                  opacity={st.isNearBirth ? 0.95 : 0.55}
                  pointerEvents="none"
                />
              )}

              {/* Right-Angle Perpendicularity Square Marker (at birth or whenever orthogonal) */}
              {overlays.showPerpMarks &&
                idx > 0 &&
                (st.isNearBirth || Math.abs(st.dotWithPrev) < 0.08) && (
                  <g pointerEvents="none">
                    <path
                      d={makeRightAngleSquare(
                        from.x,
                        from.y,
                        prevVx,
                        prevVy,
                        st.vx,
                        st.vy,
                        sqLen
                      )}
                      fill={st.isNearBirth ? "rgba(251, 191, 36, 0.22)" : "none"}
                      stroke={st.isNearBirth ? "#fbbf24" : "#e2e8f0"}
                      strokeWidth={st.isNearBirth ? "1.6" : "1.1"}
                    />
                    {st.isNearBirth && (
                      <circle
                        cx={from.x}
                        cy={from.y}
                        r={12}
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth="1.2"
                        opacity="0.55"
                      />
                    )}
                  </g>
                )}

              {/* Selection glow & primary arrow */}
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={isSelected ? color : "transparent"}
                opacity="0.25"
                strokeWidth="9"
              />
              {st.turnAge < 0.22 && (
                <circle
                  cx={to.x}
                  cy={to.y}
                  r="8"
                  fill="#fbbf24"
                  opacity={0.6 * (1 - st.turnAge / 0.22)}
                />
              )}
              {wStep && wStep.mathLength < 1e-9 ? (
                <circle cx={from.x} cy={from.y} r="3.2" fill={color} stroke="#ffffff" strokeWidth="0.9" />
              ) : (
                <Arrow from={from} to={to} stroke={color} />
              )}

              {/* Compact angle labels (Absolute and/or Relative) */}
              {(overlays.showAbsoluteAngles || overlays.showRelativeAngles) &&
                (isSelected || sys.steps.length <= 6) && (
                  <text
                    x={(from.x + to.x) / 2 + -st.vy * 11}
                    y={(from.y + to.y) / 2 - st.vx * 11 + 3}
                    textAnchor="middle"
                    fill={isSelected ? "#ffffff" : color}
                    fontSize="8"
                    fontFamily="JetBrains Mono, monospace"
                    stroke="#080d16"
                    strokeWidth="2.5"
                    paintOrder="stroke"
                    pointerEvents="none"
                  >
                    {overlays.showAbsoluteAngles && overlays.showRelativeAngles
                      ? `Θ=${degStr(st.absolutePrincipalRad)} (Δ${degStr(st.relativeToPrevPrincipalRad)})`
                      : overlays.showAbsoluteAngles
                      ? degStr(st.absolutePrincipalRad)
                      : `Δ${degStr(st.relativeToPrevPrincipalRad)}`}
                  </text>
                )}
            </g>
          );
        })}

        {/* Origin & Resultant Tip */}
        <circle r="2.7" fill="#f8fafc" />
        <text x={6} y={11} fontSize="8.5" fill="#94a3b8">
          0
        </text>
        <circle cx={tip.x} cy={tip.y} r="5" stroke="white" strokeWidth="1.3" fill="none" />
      </svg>

      {/* Unified metrics footer matching Discrete & Continuous chains */}
      <div className="flex flex-wrap justify-between gap-2 font-mono text-amber-200 text-[11.5px]">
        <span>
          {isNormalizedZeta ? "P_σ" : t("Ponta", "Tip")} = ({fmt(tipWorld.x)}, {fmt(tipWorld.y)})
        </span>
        <span>
          {isNormalizedZeta && weightedPendulum
            ? `|P_σ| = ${fmt(weightedPendulum.tipDistance)} · |P_σ|² = ${fmt(weightedPendulum.tipDistanceSq)}`
            : isWeighted && weightedPendulum
            ? `${t("Distância", "Distance")} = ${fmt(weightedPendulum.tipDistance)}`
            : `${t("Distância", "Distance")} = ${fmt(sys.length)}`}
        </span>
        <span>
          {t("Vetores", "Vectors")}: {sys.steps.length}
        </span>
      </div>
      {isWeighted && weightedPendulum && (
        <div className="flex flex-wrap justify-between gap-2 font-mono text-[10px] text-slate-400">
          <span>
            {t("Escala visual:", "Visual scale:")} 1 u = {fmt(scale * camera.cam.zoom, 1)} u SVG ({t("distinta de L_a", "distinct from L_a")})
          </span>
          {isNormalizedZeta ? (
            <span className="text-cyan-300">
              E_σ = Σ L² = {fmt(weightedPendulum.energy.energyE, 6)}
            </span>
          ) : isPairDistance ? (
            <span className="text-amber-200">
              Lₐ = √2·|x/a − a| · Σ Lₐ = {fmt(weightedPendulum.totalLengthSum, 4)}
            </span>
          ) : (
            <span className="text-slate-300">
              Σ Lₐ = {fmt(weightedPendulum.totalLengthSum, 4)}
            </span>
          )}
        </div>
      )}

      {/* Fresh perpendicular birth highlight banner */}
      {newlyBorn.length > 0 && (
        <div className="rounded-md bg-amber-500/12 border border-amber-400/40 px-2.5 py-1.5 font-mono text-[11px] text-amber-200">
          {newlyBorn.map((nb) => (
            <div key={nb.a}>
              ∟ {t(`Nascimento perpendicular de a = ${nb.a} em x = ${nb.birthN}`, `Perpendicular birth of a = ${nb.a} at x = ${nb.birthN}`)} ·{" "}
              Θ_{nb.a} = {degStr(nb.absolutePrincipalRad)} · v_{nb.a}·v_{nb.a - 1} = {fmt(nb.dotWithPrev, 4)} · det = {fmt(nb.detWithPrev, 4)}
            </div>
          ))}
        </div>
      )}

      {/* Experimental Comparison vs Original Harmonic Model (Section 7) */}
      {comparison && (
        <div className="mt-2 pt-2.5 border-t border-slate-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            <strong className="text-rose-300">
              {t("Comparação com Harmônico original", "Comparison vs Original harmonic")}: |Δ| ={" "}
              {fmt(comparison.tipDelta.length)}
            </strong>
            <span className="text-slate-400">
              {t("Perp.", "Perp.")} ({fmt(comparison.perp.re)}, {fmt(comparison.perp.im)}) vs{" "}
              {t("Orig.", "Orig.")} ({fmt(comparison.orig.re)}, {fmt(comparison.orig.im)})
            </span>
          </div>

          {/* Per-layer angular differences */}
          <div className="flex flex-wrap gap-1.5 font-mono text-[10.5px]">
            {comparison.layerDiffs.slice(0, 8).map((ld) => (
              <span
                key={ld.a}
                className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300"
              >
                a={ld.a}: Δθ ={" "}
                <strong className={Math.abs(ld.diffDeg) < 0.05 ? "text-emerald-300" : "text-amber-300"}>
                  {ld.diffDeg > 0 ? "+" : ""}
                  {fmt(ld.diffDeg, 1)}°
                </strong>
              </span>
            ))}
            {comparison.layerDiffs.length > 8 && (
              <span className="text-slate-500">+{comparison.layerDiffs.length - 8}</span>
            )}
          </div>

          {/* Trajectory separation curve over [floor(x), floor(x)+1] */}
          <svg
            viewBox="0 0 300 62"
            className="w-full block"
            role="img"
            aria-label={t(
              "Evolução temporal da distância entre as pontas dos dois modelos",
              "Time evolution of tip separation between both models"
            )}
          >
            <path d="M16 6V44H284" stroke="#48617e" fill="none" />
            <polyline
              points={comparison.trajectoryDiffCurve
                .map((v, i) =>
                  [16 + (268 * i) / 64, 44 - (36 * v) / peakDiff].join(",")
                )
                .join(" ")}
              stroke="#fb7185"
              strokeWidth="1.6"
              fill="none"
            />
            <line
              x1={16 + 268 * (x - comparison.intervalStart)}
              x2={16 + 268 * (x - comparison.intervalStart)}
              y1="5"
              y2="44"
              stroke="#94a3b8"
              strokeDasharray="2 3"
            />
            <circle
              cx={16 + 268 * (x - comparison.intervalStart)}
              cy={44 - (36 * comparison.tipDelta.length) / peakDiff}
              r="3"
              fill="white"
            />
            {comparison.birthEventsInInterval.map((ev) => {
              const bx = 16 + 268 * (ev.atX - comparison.intervalStart);
              return (
                <circle key={ev.a} cx={bx} cy={44} r="3.2" fill="#fbbf24">
                  <title>
                    {t(`Nascimento a=${ev.a} em x=${ev.atX}`, `Birth a=${ev.a} at x=${ev.atX}`)}
                  </title>
                </circle>
              );
            })}
            <g fill="#cbd5e1" fontSize="10" textAnchor="middle">
              <text x="16" y="58">
                {comparison.intervalStart}
              </text>
              <text x="150" y="58">
                |P_perp(x) − P_orig(x)|
              </text>
              <text x="284" y="58">
                {comparison.intervalStart + 1}
              </text>
            </g>
          </svg>

          <p className="text-[10.5px] text-slate-400 leading-relaxed">
            {t(
              "Tracejado rosa = Harmônico original; seta vermelha = Δ entre pontas. Ambos compartilham Ωₐ = (π/2)Hₐ, porém os deslocamentos de nascimento perpendicular (a ≥ 3) geram trajetórias distintas — os modelos não são equivalentes.",
              "Dashed pink = Original harmonic; red arrow = tip Δ. Both share Ωₐ = (π/2)Hₐ, yet perpendicular birth offsets (a ≥ 3) yield distinct trajectories — the models are not equivalent."
            )}
          </p>
        </div>
      )}
    </div>
  );
}
