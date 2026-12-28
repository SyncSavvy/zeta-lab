import { ContinuousLayers } from "./ContinuousLayers";
import { useState, useEffect } from "react";
import { MathView } from "../../components/MathView";
import { layerDials } from "../../math/layerRotation";
import { LayerOrbitalPaths } from "./LayerOrbitalPaths";
import { extractDiscretePointers } from "../../math/trigonometryLab";
import { useObservatory } from "../../state/ObservatoryContext";

export function LayerDials({
  n,
  start,
  end,
  en,
  go,
  continuous, setContinuous,
  spiral, naturalPath, setNaturalPath,
}: {
  n: number;
  start: number;
  end: number;
  en: boolean;
  go: (n: number, a?: number) => void;
  continuous: boolean; setContinuous: (enabled: boolean) => void;
  spiral: boolean; naturalPath: boolean; setNaturalPath: (enabled: boolean) => void;
}) {
  const [play, setPlay] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [draft, setDraft] = useState<string | null>(null);
  const [invalidDraft, setInvalidDraft] = useState(false);
  const { openTrigonometryFromPointer, arithmeticRep, continuousDynamics } = useObservatory();
  const { dials, re, im } = layerDials(n);
  const openDiscreteTrig = (layerA = 1) => {
    setPlay(false);
    const pointers = extractDiscretePointers(n, !naturalPath, "born");
    const snap = pointers.find((p) => p.layerA === layerA) ?? pointers[0];
    if (!snap) return;
    const hash =
      typeof window !== "undefined" && window.location.hash.startsWith("#camadas")
        ? window.location.hash
        : `#camadas?n=${n}&mode=rotation${naturalPath ? "&path=natural" : ""}`;
    openTrigonometryFromPointer(
      snap,
      {
        fromEnv: "arithmetic",
        hash,
        arithmeticRep,
        euclideanSubMode: "layers",
        layersContinuous: false,
        selectedNatural: n,
        continuousX: continuousDynamics.x,
        layerA: snap.layerA,
        labelPt: `Dinâmica discreta (n = ${n}, a = ${snap.layerA})`,
        labelEn: `Discrete dynamics (n = ${n}, a = ${snap.layerA})`,
      },
      "triangle"
    );
  };
  const partialSum = dials.reduce((sum, { a }) => sum + 1 / (a * a), 0);
  const t = (pt: string, eng: string) => (en ? eng : pt);
  const step = (dir: number) =>
    n < start || n > end
      ? start
      : n + dir > end
        ? start
        : n + dir < start
          ? end
          : n + dir;
  useEffect(() => {
    if (!play) return;
    const timer = window.setTimeout(() => go(step(1)), 900 / speed);
    return () => window.clearTimeout(timer);
  }, [play, n, start, end, go, speed]);
  useEffect(() => {
    setDraft(null);
    setInvalidDraft(false);
  }, [n]);
  const resetDraft = () => {
    setDraft(null);
    setInvalidDraft(false);
  };
  const commitDraft = () => {
    setPlay(false);
    const value = (draft ?? String(n)).trim();
    const target = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(target) || target < 1 || target > 100_000) {
      setInvalidDraft(true);
      return;
    }
    resetDraft();
    go(target);
  };
  const arrowClass = "min-h-12 min-w-12 sm:min-h-8 sm:min-w-8 rounded-lg border border-slate-600 bg-slate-800/70 text-base text-white cursor-pointer hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-cyan-400";
  return (
    <section className="bg-[#0e1521] rounded-xl border border-[#233044] p-3 space-y-2 text-xs text-slate-300">
      <div className="cl-modes">
        {[false, true].map(value => (
          <button type="button" key={String(value)} aria-pressed={continuous === value}
            onClick={() => { setPlay(false); resetDraft(); setContinuous(value); }}>
            {value ? t("Dinâmica contínua", "Continuous dynamics") : t("Dinâmica discreta", "Discrete dynamics")}
          </button>
        ))}
      </div>
      {continuous ? <ContinuousLayers n={n} en={en} go={go} /> : <>
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="w-full text-sm text-white font-semibold sm:w-auto">
          {t("Osciladores das camadas", "Layer oscillators")}
        </h3>
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 font-mono sm:w-auto">
          <div className="flex min-w-0 max-w-full items-center gap-2">
            <button
              type="button"
              className={arrowClass}
              aria-label={t("Anterior", "Previous")}
              onClick={() => {
                setPlay(false);
                resetDraft();
                go(step(-1));
              }}
            >
              ◀
            </button>
            <form className="flex min-w-0 items-center gap-2" onSubmit={event => { event.preventDefault(); commitDraft(); }}>
              <label className="flex min-w-0 items-center gap-1 font-semibold">
                <span>n =</span>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  enterKeyHint="go"
                  aria-label={t("Ir para número dos osciladores", "Go to oscillator number")}
                  aria-invalid={invalidDraft}
                  value={draft ?? String(n)}
                  onFocus={() => setPlay(false)}
                  onChange={event => { setPlay(false); setDraft(event.currentTarget.value); setInvalidDraft(false); }}
                  className="min-h-12 w-[4.5rem] min-w-0 rounded-md border border-slate-600 bg-slate-950 px-1 text-center text-base text-white focus:border-cyan-400 focus:outline-none sm:min-h-8 sm:text-sm"
                />
              </label>
              <button type="submit" className="min-h-12 min-w-12 rounded-md bg-cyan-900/60 px-2 text-cyan-200 cursor-pointer hover:bg-cyan-900 sm:min-h-8 sm:min-w-8">
                {t("Ir", "Go")}
              </button>
            </form>
            <button
              type="button"
              className={arrowClass}
              aria-label={t("Próximo", "Next")}
              onClick={() => {
                setPlay(false);
                resetDraft();
                go(step(1));
              }}
            >
              ▶
            </button>
          </div>
          <button
            type="button"
            disabled={start === end}
            onClick={() => { resetDraft(); setPlay(!play); }}
            className="min-h-12 min-w-12 rounded-lg px-4 text-sm bg-cyan-900/60 text-cyan-200 cursor-pointer hover:bg-cyan-900 disabled:opacity-40 sm:min-h-8 sm:px-3"
          >
            {play ? t("Pausar", "Pause") : t("Animar", "Play")}
          </button>
          {invalidDraft && (
            <p role="status" className="basis-full text-xs text-rose-300">
              {t("Digite um inteiro entre 1 e 100000.", "Enter an integer between 1 and 100000.")}
            </p>
          )}
        </div>
        <span className="font-mono text-amber-200">
          {t("Soma unitária", "Unit sum")} Σ iᵏ = {re} {im < 0 ? "−" : "+"}{" "}
          {Math.abs(im)}i
        </span>
        <button
          type="button"
          onClick={() => openDiscreteTrig(1)}
          className="px-2.5 py-1.5 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 font-mono text-[11px] cursor-pointer transition"
          title={t("Analisar ponteiros em Trigonometria & Spin", "Analyze pointers in Trigonometry & Spin")}
        >
          ∿ {t("Analisar trigonometria", "Analyze trigonometry")}
        </button>
        <details className="ml-auto max-w-full rounded-lg border border-cyan-900/60 bg-[#090e18] px-3 py-2">
          <summary className="cursor-pointer text-cyan-200">
            <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-2 align-middle text-sm">
              <MathView math="\theta_a(n)=\dfrac{\pi}{2a}(n-a^2)" />
              <MathView math="\dfrac{\omega_a}{\omega_1}=\dfrac{1}{a}" />
              <span className="text-amber-200">ζ(2)</span>
            </span>
          </summary>
          <div className="mt-2 max-w-xs space-y-2 border-t border-slate-800 pt-2">
            <p>{t(
              "A fase contínua coincide com a seta nas células ocupadas. Entre elas, a seta mantém a última fase.",
              "Continuous phase matches the arrow at occupied cells. Between them, the arrow holds its last phase."
            )}</p>
            <MathView className="text-sm text-cyan-200" math="\sum_{a=1}^{\infty}\left(\frac{\omega_a}{\omega_1}\right)^2=\sum_{a=1}^{\infty}\frac{1}{a^2}=\zeta(2)=\frac{\pi^2}{6}" />
            <p>
              {t("Soma parcial de todas as camadas nascidas", "Partial sum over all layers born")}
              {" (1 ≤ a ≤ "}{dials.length}{") "}
              <strong className="font-mono text-amber-200">
                ≈ {partialSum.toFixed(6).replace(".", en ? "." : ",")}
              </strong>
            </p>
          </div>
        </details>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <label className="flex flex-1 min-w-[160px] items-center gap-2 font-mono text-slate-400">
          <span>{start}</span>
          <input type="range" min={start} max={end} step={1} value={n}
            aria-label={t("Número dos osciladores", "Oscillator number")}
            disabled={start === end} className="min-w-0 w-full h-7 accent-cyan-400 cursor-pointer"
            onPointerDown={() => setPlay(false)}
            onChange={event => { setPlay(false); resetDraft(); go(event.currentTarget.valueAsNumber); }} />
          <span>{end}</span>
        </label>
        <label className="flex items-center gap-2 text-slate-400">
          {t("Velocidade", "Speed")}
          <select className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-cyan-200"
            value={speed} onChange={event => setSpeed(Number(event.target.value))}>
            {[0.5, 1, 2].map(v => <option key={v} value={v}>{v}×</option>)}
          </select>
        </label>
      </div>
      <LayerOrbitalPaths naturalPath={naturalPath} setNaturalPath={setNaturalPath}
        onSelect={k => { setPlay(false); resetDraft(); go(k); }} dials={dials} en={en} animate={play} duration={600 / speed} />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-1.5 max-h-64 overflow-y-auto">
        {dials.map((d) => {
          const k = d.k;
          const scale = Math.max(4, 4 * Math.ceil(k / 4));
          const r = spiral ? (27 * k) / scale : 27;
          const turns = Math.min(k, 12);
          const path =
            spiral && k > 0
              ? Array.from({ length: turns * 12 + 1 }, (_, j) => {
                  const u = k - turns + j / 12,
                    theta = (u * Math.PI) / 2;
                  return (
                    (j ? "L" : "M") +
                    ((27 * u) / scale) * Math.cos(theta) +
                    "," +
                    ((-27 * u) / scale) * Math.sin(theta)
                  );
                }).join(" ")
              : "";
          return (
            <button
              key={d.a}
              disabled={!d.active}
              onClick={() => {
                setPlay(false);
                go(n, d.a);
              }}
              className={`rounded-lg p-1 font-mono text-[11px] disabled:opacity-80 [overflow-wrap:anywhere] ${d.active ? "cursor-pointer text-cyan-200 bg-cyan-950/50 border border-cyan-700/60" : "text-slate-400 bg-slate-950/50 border border-transparent"}`}
            >
              a={d.a} · {spiral ? d.spiral : d.complex}
              <svg viewBox="-34 -34 68 68" className="mx-auto w-16">
                <circle r="27" fill="none" stroke="#40506a" />
                <path d="M-30 0H30 M0 -30V30" stroke="#334155" />
                {path && (
                  <path
                    d={path}
                    stroke="currentColor"
                    strokeOpacity=".65"
                    fill="none"
                  />
                )}
                <g
                  style={{
                    transform: `rotate(${-90 * k}deg)`,
                    transition: play && n !== start ? "transform 480ms ease-in-out" : "none",
                  }}
                >
                  <line x2={r} stroke="currentColor" strokeWidth="2" />
                  {r > 0 ? (
                    <path
                      d={`M${r - 6} -4 L${r + 1} 0 L${r - 6} 4Z`}
                      fill="currentColor"
                    />
                  ) : (
                    <circle r="3" fill="currentColor" />
                  )}
                </g>
              </svg>
              k={k} · T={4 * d.a}
            </button>
          );
        })}
      </div>
      <p className="text-slate-400">
        {t(
          "Em ciano, camadas ocupadas. As demais mantêm a última fase e ficam fora da soma. T é o período em n.",
          "Cyan layers are occupied. Others hold their last phase and are excluded from the sum. T is the period in n.",
        )}
        {spiral &&
          t(
            " Escala individual, até as últimas 3 voltas.",
            " Individual scales, up to the last 3 turns.",
          )}
      </p>
      </>}
    </section>
  );
}
