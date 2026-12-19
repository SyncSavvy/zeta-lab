import { useId, useState } from "react";
import type { NumberTraits } from "../../math/numberTraits";
import { Tool } from "./GeometryControls";

type Kind = keyof NumberTraits["flags"];
const indicators: [Kind, string, string, string][] = [
  ["prime", "Primo", "Prime", "#fb7185"],
  ["twin", "Gêmeo", "Twin prime", "#e879f9"],
  ["pythagorean", "Pitagórico", "Pythagorean", "#fde047"],
  ["square", "Quadrado", "Square", "#a3e635"],
  ["cubic", "Cubo", "Cube", "#a78bfa"],
  ["interprime", "Interprimo", "Interprime", "#fbbf24"],
  ["composite", "Composto", "Composite", "#38bdf8"],
];

export function NumberIndicators({ traits, en }: { traits: NumberTraits; en: boolean }) {
  const { n, flags, twinInfo, interprime, triples } = traits;
  const [open, setOpen] = useState<Kind | null>(null);
  const id = useId();
  const t = (pt: string, english: string) => en ? english : pt;
  const answer = (value: boolean) => value ? t("Sim", "Yes") : t("Não", "No");
  const reason = (key: Kind) => {
    switch (key) {
      case "prime":
        return flags.prime
          ? t(`Os únicos divisores positivos de ${n} são 1 e ${n}.`, `The only positive divisors of ${n} are 1 and ${n}.`)
          : t("Um primo tem exatamente dois divisores positivos.", "A prime has exactly two positive divisors.");
      case "twin":
        return flags.twin
          ? t("Pares de primos com diferença 2", "Prime pairs differing by 2") + " · " +
            twinInfo.twinPairsOfN.map(([p,q]) => `(${p}, ${q})`).join(" · ")
          : t("O número precisa ser primo e ter outro primo a duas unidades de distância.",
              "The number must be prime and have another prime two units away.");
      case "pythagorean":
        return flags.pythagorean
          ? triples.map(({a,b,c}) => `${a} × ${b} = ${n}  →  ${a}² + ${b}² = ${c}²`).join("  ·  ")
          : t(`Nenhum par de fatores de ${n} forma um triângulo retângulo com hipotenusa inteira.`,
              `No factor pair of ${n} forms a right triangle with an integer hypotenuse.`);
      case "square":
        return flags.square ? `${Math.round(Math.sqrt(n))}² = ${n}` :
          t(`A raiz quadrada de ${n} não é inteira.`, `The square root of ${n} is not an integer.`);
      case "cubic":
        return flags.cubic ? `${Math.round(Math.cbrt(n))}³ = ${n}` :
          t(`A raiz cúbica de ${n} não é inteira.`, `The cube root of ${n} is not an integer.`);
      case "interprime":
        return t("Média de dois primos consecutivos", "Mean of two consecutive primes") +
          (flags.interprime ? ` · (${interprime.p1} + ${interprime.p2}) / 2 = ${n}` : ".");
      case "composite":
        return t("Um número composto tem mais de dois divisores positivos.",
          "A composite number has more than two positive divisors.");
    }
  };
  return <div className="number-indicators" onKeyDown={e => { if (e.key === "Escape") setOpen(null); }}>
    <div className="number-flags" role="group" aria-label={t(`Propriedades de ${n}`, `Properties of ${n}`)}>
      <b>n = {n}</b>
      {indicators.map(([key, pt, english, color]) =>
        <button key={key} type="button" data-trait={key} data-match={flags[key]} aria-expanded={key === open}
          aria-label={`${t(pt, english)} · ${answer(flags[key])}`} aria-controls={id}
          onClick={() => setOpen(open === key ? null : key)}>
          <i aria-hidden="true" style={flags[key] ? { color } : undefined} />
          {t(pt, english)}
        </button>
      )}
    </div>
    <span className="sr-only" role="status">
      {n} · {indicators.filter(([key]) => flags[key]).map(([,pt,english]) => t(pt,english)).join(", ")}
    </span>
    <div className="number-reason" id={id} hidden={!open}>
      {open && <>
        <span><strong>{answer(flags[open])}.</strong> {reason(open)}</span>
        <Tool icon="close" label={t("Fechar explicação", "Close explanation")} onClick={() => setOpen(null)} />
      </>}
    </div>
  </div>;
}
