import { MathView } from "../../components/MathView";

export function LayerFormula({ en, count }: { en: boolean; count: number }) {
  const t = (pt: string, us: string) => (en ? us : pt);
  let partialSum = 0;
  for (let a = 1; a <= count; a++) partialSum += 1 / (a * a);
  return (
    <details className="ml-auto max-w-full rounded-lg border border-cyan-900/60 bg-[#090e18] px-3 py-2">
      <summary className="cursor-pointer text-cyan-200">
        <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-2 align-middle text-sm">
          <MathView math="\theta_a(n)=\dfrac{\pi}{2a}(n-a^2)" />
          <MathView math="\dfrac{\omega_a}{\omega_1}=\dfrac{1}{a}" />
          <span className="text-amber-200">ζ(2)</span>
        </span>
      </summary>
      <div className="mt-2 max-w-xs space-y-2 border-t border-slate-800 pt-2">
        <p>
          {t(
            "A fórmula descreve a fase harmônica local. A soma usa as camadas inteiras ocupadas em n = ⌊x⌋. No modo discreto, cada seta mantém a última fase entre múltiplos.",
            "The formula gives local harmonic phase. The sum uses occupied integer layers at n = ⌊x⌋. Discrete arrows hold their last phase between multiples.",
          )}
        </p>
        <MathView
          className="text-sm text-cyan-200"
          math="\sum_{a=1}^{\infty}\left(\frac{\omega_a}{\omega_1}\right)^2=\sum_{a=1}^{\infty}\frac{1}{a^2}=\zeta(2)=\frac{\pi^2}{6}"
        />
        <p>
          {t(
            "Soma parcial de todas as camadas nascidas",
            "Partial sum over all layers born",
          )}
          {" (1 ≤ a ≤ "}
          {count}
          {") "}
          <strong className="font-mono text-amber-200">
            ≈ {partialSum.toFixed(6).replace(".", en ? "." : ",")}
          </strong>
        </p>
      </div>
    </details>
  );
}
