import { useState } from "react";
import { useObservatory } from "../state/ObservatoryContext";
import { getParesDivisores } from "../math/divisor";
import { pointerTriangle } from "../math/pointerTriangle";
import { PairTriangleVisualizer } from "./PairTriangleVisualizer";
import { PointerTriangle, pretty } from "./PointerTriangle";
import { TrigSpinMode } from "./TrigSpinMode";

export function TrigWorkspace() {
  const {
    lang,
    pointerSource: source,
    selectedNatural: n,
    setSelectedNatural,
    selectedPairIndex,
    setEnv,
  } = useObservatory();
  const en = lang === "en",
    t = (pt: string, us: string) => (en ? us : pt);
  const [tab, setTab] = useState(0);
  const [index, setIndex] = useState(source?.index ?? 0);
  const [angle, setAngle] = useState(
    source?.entries[index]?.angle ?? Math.PI / 4,
  );
  const [draft, setDraft] = useState<string | null>(null);
  const [unit, setUnit] = useState("°");
  const [number, setNumber] = useState(String(n));
  const [custom, setCustom] = useState(!source);
  const [point, setPoint] = useState(["1", "1"]);
  const factor = unit === "°" ? Math.PI / 180 : 1;
  function apply(v: number) {
    setAngle(v);
    setCustom(true);
    setDraft(null);
  }
  const coord = point.map((v) => Number(v.replace(",", ".")));
  const valid =
    point.every((v) => v.trim() !== "") &&
    coord.every(Number.isFinite) &&
    coord.some((v) => v !== 0);
  const modes = [
    t("Ponteiros", "Pointers"),
    t("Triângulos dos divisores", "Divisor triangles"),
    t(
      "Círculo de distribuição dos naturais",
      "Natural number distribution circle",
    ),
  ];
  return (
    <section className="trig-space">
      <div className="trig-modes cl-modes">
        {modes.map((s, i) => (
          <button key={s} aria-pressed={i === tab} onClick={() => setTab(i)}>
            {s}
          </button>
        ))}
        {source && (
          <button onClick={() => setEnv(source.origin)}>
            ←{" "}
            {source.origin === "phases"
              ? t("Fases", "Phases")
              : t("Camadas", "Layers")}
          </button>
        )}
      </div>
      {tab === 2 ? (
        <TrigSpinMode />
      ) : (
        <div className="overflow-auto">
          <div className="max-w-[1200px] mx-auto p-3 sm:p-6 space-y-4">
            {tab === 0 ? (
              <>
                <div className="trig-tools">
                  <h2>
                    {t("Trigonometria dos ponteiros", "Pointer trigonometry")}
                  </h2>
                  {source && (
                    <select
                      aria-label={t("Ponteiro", "Pointer")}
                      value={custom ? "" : index}
                      onChange={(e) => {
                        const i = Number(e.target.value);
                        setIndex(i);
                        setAngle(source.entries[i].angle);
                        setDraft(null);
                        setCustom(false);
                      }}
                    >
                      {custom && (
                        <option value="" disabled>
                          {t("Manual", "Manual")}
                        </option>
                      )}
                      {source.entries.map((v, i) => (
                        <option key={i} value={i}>
                          {v.label} · {pretty(pointerTriangle(v.angle).degrees)}
                          °
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="trig-card">
                  <PointerTriangle angle={angle} en={en} />
                  <div className="trig-tools">
                    <label>
                      θ{" "}
                      <input
                        aria-label={t("Ângulo", "Angle")}
                        value={draft ?? pretty(angle / factor)}
                        inputMode="decimal"
                        onChange={(e) => {
                          const raw = e.target.value;
                          setDraft(raw);
                          const v = Number(raw.replace(",", "."));
                          if (raw.trim() && Number.isFinite(v)) {
                            setAngle(v * factor);
                            setCustom(true);
                          }
                        }}
                        onBlur={() => setDraft(null)}
                      />
                    </label>
                    <select
                      value={unit}
                      aria-label={t("Unidade", "Unit")}
                      onChange={(e) => {
                        setUnit(e.target.value);
                        setDraft(null);
                      }}
                    >
                      <option>°</option>
                      <option>rad</option>
                    </select>
                    {[0, 30, 45, 60, 90, 180, 270].map((v) => (
                      <button
                        key={v}
                        onClick={() => apply((v * Math.PI) / 180)}
                      >
                        {v}°
                      </button>
                    ))}
                  </div>
                  <input
                    className="w-full accent-cyan-400"
                    type="range"
                    min={0}
                    max={360}
                    step=".1"
                    aria-label={t("Girar ponteiro", "Rotate pointer")}
                    value={pointerTriangle(angle).degrees}
                    onChange={(e) => apply((+e.target.value * Math.PI) / 180)}
                  />
                  <div className="trig-tools">
                    {t("Direção de um vetor", "Vector direction")}
                    {point.map((v, i) => (
                      <label key={i}>
                        {i ? "y" : "x"}{" "}
                        <input
                          value={v}
                          inputMode="decimal"
                          onChange={(e) =>
                            setPoint(
                              point.map((old, j) =>
                                i === j ? e.target.value : old,
                              ),
                            )
                          }
                        />
                      </label>
                    ))}
                    <button
                      disabled={!valid}
                      onClick={() => apply(Math.atan2(coord[1], coord[0]))}
                    >
                      {t("Usar direção", "Use direction")}
                    </button>
                    {!valid && (
                      <span>
                        {t(
                          "Informe um vetor não nulo.",
                          "Enter a nonzero vector.",
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <>
                <form
                  className="trig-tools"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setSelectedNatural(Number(number));
                  }}
                >
                  <label>
                    n ={" "}
                    <input
                      type="number"
                      min={1}
                      max={1000000}
                      required
                      value={number}
                      onChange={(e) => setNumber(e.target.value)}
                    />
                  </label>
                  <button>{t("Ir", "Go")}</button>
                </form>
                <PairTriangleVisualizer
                  key={n}
                  n={n}
                  pares={getParesDivisores(n)}
                  initialPairIndex={selectedPairIndex}
                />
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
