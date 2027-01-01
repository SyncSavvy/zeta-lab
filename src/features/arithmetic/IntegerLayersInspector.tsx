import { isPrime } from "../../math/engine";
import { getLayerColor } from "../../math/arithmeticLayers";
import { INTEGER_LIMIT, evaluateIntegerLayerCell, formatIntegerLayerCell } from "../../math/integerLayers";
import { formatKRoot2 } from "../../math/symmetricChords";

interface IntegerLayersInspectorProps {
  hideClassification?: boolean;
  origin?: number | null;
  n: number;
  a: number;
  en: boolean;
  go: (n: number, a: number) => void;
}

export function IntegerLayersInspector({ n, a, en, go, hideClassification = false, origin = null }: IntegerLayersInspectorProps) {
  const cell = evaluateIntegerLayerCell(n, a);
  const t = (pt: string, eng: string) => en ? eng : pt;
  const square = a * a;
  const fields = cell.state === "occupied" ? [
    [t("Produto", "Product"), `${cell.pairLabel} = ${n}`],
    ["k = |b| − a", `${Math.abs(cell.b)} − ${a} = ${cell.k}`],
    [t("Valor orientado", "Signed value"), `D = ${cell.exactLabel}`],
    [t("Distância", "Distance"), `|D| = ${formatKRoot2(Math.abs(cell.k))}`],
    origin === null ? ["j = b − a", String(cell.turns)] : ["θ(0)", `${origin}°`],
    [t("Fase", "Phase"), `${formatIntegerLayerCell(cell, "rotation", en, origin)}  ${formatIntegerLayerCell(cell, "degrees", en, origin)}`],
  ] : [];
  return (
    <aside aria-label={t("Inspetor em ℤ", "Inspector over ℤ")}
      className="bg-[#0e1521] border border-[#233044] rounded-xl p-3.5 space-y-3.5 text-xs">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
        <span className="font-semibold text-slate-100 text-[13px]">{t("Célula em ℤ", "Cell in ℤ")}</span>
        <span className="font-mono font-semibold" style={{ color: getLayerColor(a) }}>n = {n} · a = {a}</span>
      </div>
      {!hideClassification && isPrime(Math.abs(n)) && (
        <div className="text-rose-300 font-semibold">
          ● {Math.abs(n)} {t("é primo", "is prime")} · {t("Divisores positivos", "Positive divisors")} 1 {t("e", "and")} {Math.abs(n)}
        </div>
      )}
      {cell.state === "empty" ? (
        <div className="space-y-2">
          <p className="text-slate-300">
            {t(`Célula vazia. ${n} não é múltiplo de ${a}.`, `Empty cell. ${n} is not a multiple of ${a}.`)}
          </p>
          <div className="flex flex-wrap gap-2">
            {[n - cell.remainder, n - cell.remainder + a].filter((m) => Math.abs(m) <= INTEGER_LIMIT).map((m) => (
              <button type="button" key={m} onClick={() => go(m, a)}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono cursor-pointer">
                n = {m}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <dl className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
          {fields.map(([name, value]) => (
            <div key={name} className="bg-slate-950/70 border border-slate-800 rounded-md px-2.5 py-1.5">
              <dt className="text-slate-400">{name}</dt>
              <dd className="font-semibold text-cyan-200">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="space-y-2">
        <div className="text-slate-300">{t("Zeros da camada e centro", "Layer zeros and center")}</div>
        <div className="grid grid-cols-3 gap-1.5 font-mono">
          {[-square, 0, square].map((m) => (
            <button type="button" key={m} onClick={() => go(m, a)} aria-pressed={n === m}
              className={`border rounded-md py-1.5 cursor-pointer hover:bg-slate-800 ${m === 0 ? "text-cyan-300" : "text-amber-300"} ${m === n ? "border-current bg-slate-800" : "border-slate-700"}`}>
              {m > 0 ? "+" : ""}{m}
            </button>
          ))}
        </div>
        <p className="text-slate-400 leading-relaxed">
          {n === 0 && origin !== null
            ? t(`Todo inteiro positivo divide zero. Todas as fases começam em ${origin}°.`,
                `Every positive integer divides zero. All phases start at ${origin}°.`)
            : n === 0
            ? t("Todo inteiro positivo divide zero. As marcas se alinham nessa coluna, com D = −a√2. Em Rotação, as fases se repetem a cada quatro camadas.",
                "Every positive integer divides zero. All marks line up here, with D = −a√2. In Rotation, the phases repeat every four layers.")
            : t("D tem o mesmo valor em n e −n. Em cada camada, a fase avança 90° a cada múltiplo, inclusive ao passar por zero.",
                "D is the same at n and −n. Each layer advances 90° per multiple, even across zero.")}
        </p>
        {n !== 0 && (
          <button type="button" onClick={() => go(-n, a)}
            className="px-2 py-1 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-300 font-mono text-[11px] cursor-pointer">
            {t("Ver reflexo", "Show reflection")} · n = {-n}
          </button>
        )}
      </div>
    </aside>
  );
}
