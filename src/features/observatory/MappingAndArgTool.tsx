import React, { useEffect, useMemo, useState } from "react";
import type { Complex, FunctionId } from "../../types/math";
import { FUNCTION_REGISTRY, evaluateFunctionFast } from "../../math/functionRegistry";
import { evaluateArgumentPrinciple } from "../../math/argumentPrinciple";
import { ScientificChart } from "../../components/ScientificChart";
import { MathView } from "../../components/MathView";
import { formatComplex } from "../../math/complex";

interface MappingAndArgToolProps {
  functionId: FunctionId;
  selectedPoint: Complex;
  onSelectPoint: (s: Complex) => void;
}

type CurveKind = "circle" | "rectangle" | "segment" | "vertical";

export const MappingAndArgTool: React.FC<MappingAndArgToolProps> = ({
  functionId,
  selectedPoint,
  onSelectPoint,
}) => {
  const [curveKind, setCurveKind] = useState<CurveKind>("circle");
  const [centerRe, setCenterRe] = useState(0.5);
  const [centerIm, setCenterIm] = useState(14.1347);
  const [radius, setRadius] = useState(0.4);
  const [rectW, setRectW] = useState(1.0);
  const [rectH, setRectH] = useState(16.0);
  const [tParam, setTParam] = useState(0.12);
  const [playing, setPlaying] = useState(false);

  const meta = FUNCTION_REGISTRY[functionId];
  const isClosed = curveKind === "circle" || curveKind === "rectangle";

  const paramFn = useMemo(() => {
    return (t: number): Complex => {
      const u = ((t % 1) + 1) % 1;
      if (curveKind === "circle") {
        const ang = 2 * Math.PI * u;
        return { re: centerRe + radius * Math.cos(ang), im: centerIm + radius * Math.sin(ang) };
      }
      if (curveKind === "rectangle") {
        // Counterclockwise rectangle centered at (centerRe, centerIm)
        const hw = rectW / 2;
        const hh = rectH / 2;
        if (u < 0.25) {
          const s = u / 0.25;
          return { re: centerRe - hw + s * rectW, im: centerIm - hh };
        }
        if (u < 0.5) {
          const s = (u - 0.25) / 0.25;
          return { re: centerRe + hw, im: centerIm - hh + s * rectH };
        }
        if (u < 0.75) {
          const s = (u - 0.5) / 0.25;
          return { re: centerRe + hw - s * rectW, im: centerIm + hh };
        }
        const s = (u - 0.75) / 0.25;
        return { re: centerRe - hw, im: centerIm + hh - s * rectH };
      }
      if (curveKind === "vertical") {
        return { re: centerRe, im: centerIm - rectH / 2 + u * rectH };
      }
      // Segment from center - radius to center + radius along horizontal
      return { re: centerRe - radius + 2 * radius * u, im: centerIm };
    };
  }, [curveKind, centerRe, centerIm, radius, rectW, rectH]);

  // Animation loop
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setTParam((prev) => (prev + dt * 0.14) % 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  // Evaluate contour & argument principle
  const analysis = useMemo(() => {
    if (isClosed) {
      return evaluateArgumentPrinciple(functionId, paramFn, 220, 5);
    }
    const contourPoints: Complex[] = [];
    const imagePoints: Complex[] = [];
    for (let i = 0; i <= 240; i++) {
      const s = paramFn(i / 240);
      const [wr, wi] = evaluateFunctionFast(functionId, s.re, s.im);
      contourPoints.push(s);
      imagePoints.push({ re: wr, im: wi });
    }
    return {
      deltaArgRadians: NaN,
      windingNumberRaw: NaN,
      windingNumberRounded: 0,
      samplesEvaluated: 241,
      minModulusOnContour: 0,
      maxModulusOnContour: 0,
      reliable: false,
      warnings: ["Curva aberta: o Princípio do Argumento requer um contorno fechado simples."],
      contourPoints,
      imagePoints,
    };
  }, [functionId, paramFn, isClosed]);

  const currentS = paramFn(tParam);
  const [curWr, curWi] = evaluateFunctionFast(functionId, currentS.re, currentS.im);

  const clampImg = (v: number) => (Number.isFinite(v) && Math.abs(v) < 40 ? v : null);

  return (
    <div className="space-y-4">
      {/* Control Bar */}
      <div className="bg-[#0f131e] border border-slate-800/90 rounded-lg p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Domain-to-Codomain Mapping & Princípio do Argumento
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Acompanhe a imagem de curvas sob <MathView math={`w = ${meta.latex}`} className="text-cyan-300" /> e estime{" "}
              <MathView math="N - P = \frac{1}{2\pi i}\oint_\gamma \frac{f'(s)}{f(s)}\,ds" className="text-teal-300" />
            </p>
          </div>

          {/* Quick presets for Argument Principle */}
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => {
                setCurveKind("circle");
                setCenterRe(0.5);
                setCenterIm(14.1347);
                setRadius(0.4);
              }}
              className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-teal-300 hover:border-teal-500 cursor-pointer"
            >
              Círculo em ρ₁ (N−P=+1)
            </button>
            <button
              type="button"
              onClick={() => {
                setCurveKind("circle");
                setCenterRe(1.0);
                setCenterIm(0);
                setRadius(0.35);
              }}
              className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-rose-300 hover:border-rose-500 cursor-pointer"
            >
              Círculo no polo s=1 (N−P=−1)
            </button>
            <button
              type="button"
              onClick={() => {
                setCurveKind("rectangle");
                setCenterRe(0.5);
                setCenterIm(20.0);
                setRectW(1.2);
                setRectH(18.0);
              }}
              className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-cyan-300 hover:border-cyan-500 cursor-pointer"
            >
              Retângulo [ρ₁, ρ₂, ρ₃]
            </button>
            <button
              type="button"
              onClick={() => {
                setCenterRe(Number(selectedPoint.re.toFixed(4)));
                setCenterIm(Number(selectedPoint.im.toFixed(4)));
              }}
              className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:border-cyan-500 cursor-pointer"
            >
              Centrar em s atual
            </button>
          </div>
        </div>

        {/* Parameter Inputs */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs font-mono">
          <select
            value={curveKind}
            onChange={(e) => setCurveKind(e.target.value as CurveKind)}
            className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-slate-200"
          >
            <option value="circle">Circunferência</option>
            <option value="rectangle">Retângulo</option>
            <option value="vertical">Reta vertical</option>
            <option value="segment">Segmento horiz.</option>
          </select>

          <label className="bg-slate-950 border border-slate-800 rounded px-2 py-1 flex items-center gap-1">
            <span className="text-slate-500">σ₀</span>
            <input
              type="number"
              step="0.1"
              value={centerRe}
              onChange={(e) => setCenterRe(parseFloat(e.target.value) || 0)}
              className="w-full bg-transparent text-right text-slate-200 outline-none"
            />
          </label>
          <label className="bg-slate-950 border border-slate-800 rounded px-2 py-1 flex items-center gap-1">
            <span className="text-slate-500">t₀</span>
            <input
              type="number"
              step="0.5"
              value={centerIm}
              onChange={(e) => setCenterIm(parseFloat(e.target.value) || 0)}
              className="w-full bg-transparent text-right text-slate-200 outline-none"
            />
          </label>

          {curveKind === "circle" || curveKind === "segment" ? (
            <label className="bg-slate-950 border border-slate-800 rounded px-2 py-1 flex items-center gap-1">
              <span className="text-slate-500">r</span>
              <input
                type="number"
                step="0.05"
                min="0.02"
                value={radius}
                onChange={(e) => setRadius(Math.max(0.02, parseFloat(e.target.value) || 0.2))}
                className="w-full bg-transparent text-right text-slate-200 outline-none"
              />
            </label>
          ) : (
            <>
              <label className="bg-slate-950 border border-slate-800 rounded px-2 py-1 flex items-center gap-1">
                <span className="text-slate-500">Δσ</span>
                <input
                  type="number"
                  step="0.2"
                  min="0.05"
                  value={rectW}
                  onChange={(e) => setRectW(Math.max(0.05, parseFloat(e.target.value) || 1))}
                  className="w-full bg-transparent text-right text-slate-200 outline-none"
                />
              </label>
              <label className="bg-slate-950 border border-slate-800 rounded px-2 py-1 flex items-center gap-1">
                <span className="text-slate-500">Δt</span>
                <input
                  type="number"
                  step="1"
                  min="0.1"
                  value={rectH}
                  onChange={(e) => setRectH(Math.max(0.1, parseFloat(e.target.value) || 1))}
                  className="w-full bg-transparent text-right text-slate-200 outline-none"
                />
              </label>
            </>
          )}

          <div className="flex items-center gap-1.5 col-span-2 sm:col-span-1">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className={`flex-1 py-1 rounded border cursor-pointer font-semibold ${
                playing
                  ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                  : "bg-cyan-500/15 border-cyan-500/40 text-cyan-300"
              }`}
            >
              {playing ? "Pausar" : "Animar"}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-mono">
          <span className="text-slate-400">Parâmetro τ ∈ [0, 1]:</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.002"
            value={tParam}
            onChange={(e) => setTParam(parseFloat(e.target.value))}
            className="flex-1 accent-cyan-400"
          />
          <span className="text-cyan-300 w-12 text-right">{tParam.toFixed(3)}</span>
          <button
            type="button"
            onClick={() => onSelectPoint(currentS)}
            className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-cyan-300 cursor-pointer"
          >
            Sincronizar s(τ)
          </button>
        </div>
      </div>

      {/* Synchronized Domain vs Codomain Plots */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#0f131e] border border-slate-800/90 rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-slate-200 font-semibold">Plano de Entrada (Domínio s)</span>
            <span className="text-cyan-300">s(τ) = {formatComplex(currentS, 4)}</span>
          </div>
          <ScientificChart
            height={280}
            equalAspect={curveKind === "circle"}
            xLabel="Re(s)"
            yLabel="Im(s)"
            series={[
              {
                id: "gamma",
                label: "Contorno γ(τ)",
                color: "#38bdf8",
                xs: analysis.contourPoints.map((p) => p.re),
                ys: analysis.contourPoints.map((p) => p.im),
                lineWidth: 2,
              },
            ]}
            highlightPoint={{ x: currentS.re, y: currentS.im, color: "#57f2c4" }}
          />
        </div>

        <div className="bg-[#0f131e] border border-slate-800/90 rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-slate-200 font-semibold">
              Plano de Saída (Contradomínio {meta.symbol})
            </span>
            <span className="text-teal-300">
              w(τ) = {formatComplex({ re: curWr, im: curWi }, 4)}
            </span>
          </div>
          <ScientificChart
            height={280}
            equalAspect
            xLabel={`Re ${meta.symbol}`}
            yLabel={`Im ${meta.symbol}`}
            series={[
              {
                id: "f-gamma",
                label: `Imagem f(γ(τ))`,
                color: "#57f2c4",
                xs: analysis.imagePoints.map((p) => p.re),
                ys: analysis.imagePoints.map((p) => clampImg(p.im)),
                lineWidth: 1.8,
              },
              {
                id: "origin",
                label: "Origem (0, 0)",
                color: "#fb7185",
                xs: [0],
                ys: [0],
                mode: "markers",
                markerShape: "cross",
                markerRadius: 6,
              },
            ]}
            highlightPoint={
              Number.isFinite(curWr) && Math.abs(curWr) < 40 && Math.abs(curWi) < 40
                ? { x: curWr, y: curWi, color: "#fbbf24" }
                : null
            }
          />
        </div>
      </div>

      {/* Argument Principle Telemetry */}
      <div className="bg-[#0f131e] border border-slate-800/90 rounded-lg p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Resultado Numérico do Princípio do Argumento
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
              analysis.reliable
                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                : "bg-amber-500/15 text-amber-300 border-amber-500/30"
            }`}
          >
            {analysis.reliable ? "Estimativa numérica consistente" : "Atenção / Restrição"}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-mono text-xs">
          <div className="bg-slate-950/60 border border-slate-800 rounded p-2">
            <div className="text-[10px] text-slate-500">N − P (arredondado)</div>
            <div className="text-base font-bold text-teal-300">
              {isClosed ? analysis.windingNumberRounded : "—"}
            </div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded p-2">
            <div className="text-[10px] text-slate-500">Enrolamento bruto</div>
            <div className="text-sm font-semibold text-slate-200">
              {isClosed ? analysis.windingNumberRaw.toFixed(5) : "—"}
            </div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded p-2">
            <div className="text-[10px] text-slate-500">Δ arg f (rad)</div>
            <div className="text-sm font-semibold text-cyan-300">
              {isClosed ? `${analysis.deltaArgRadians.toFixed(4)}` : "—"}
            </div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded p-2">
            <div className="text-[10px] text-slate-500">min |f| no contorno</div>
            <div className="text-sm font-semibold text-slate-200">
              {isClosed ? analysis.minModulusOnContour.toExponential(2) : "—"}
            </div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded p-2">
            <div className="text-[10px] text-slate-500">Amostras adaptativas</div>
            <div className="text-sm font-semibold text-slate-200">{analysis.samplesEvaluated}</div>
          </div>
        </div>

        {analysis.warnings.length > 0 && (
          <div className="text-[11px] text-amber-300 bg-amber-950/20 border border-amber-500/30 rounded px-2.5 py-1.5 space-y-0.5">
            {analysis.warnings.map((w, idx) => (
              <div key={idx}>⚠ {w}</div>
            ))}
          </div>
        )}

        <p className="text-[11px] text-slate-400">
          Classificação epistemológica: <strong>estimativa numérica</strong> via subdivisão adaptativa e desdobramento do argumento principal (não constitui demonstração formal certificada por aritmética de intervalos).
        </p>
      </div>
    </div>
  );
};
