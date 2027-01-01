import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { ArithmeticLayersView } from "./ArithmeticLayersView";
import { IntegerLayersInspector } from "./IntegerLayersInspector";

afterEach(() => vi.unstubAllGlobals());

it("opens the signed grid beside the existing views and never selects a global zero", () => {
  vi.stubGlobal("window", { location: { hash: "#camadas?n=16&path=integers" } });
  const select = vi.fn();
  const html = renderToStaticMarkup(
    <ArithmeticLayersView en={false} globalN={16} initialLayer={2} onSelectGlobalN={select} />
  );
  expect(html).toContain("Tabela + Ondas");
  expect(html).toContain("Ondas &amp; Periodicidade");
  expect(html).toContain("Tabela estendida em ℤ");
  expect(html).toContain("n ∈ ℤ");
  for (const control of ["Ocultar primos", "Ocultar classificação", "Sincronizar n", "Explorar padrões", "Mostrar pares invertidos"])
    expect(html).toContain(control);
  expect(html).toContain("n=-4, a=2, D=0");
  expect(html).toContain("n=-3, a=2, antes do nascimento");
  expect(html).toContain("n=4, a=2, D=0");
  for (let a = 1; a <= 12; a++) {
    expect(html).toContain(`n=0, a=${a}, D=−${a === 1 ? "" : a}√2`);
  }
  expect(html).not.toMatch(/NaN|Infinity|undefined/);
  expect(select).not.toHaveBeenCalled();
});

it("shows rotation through zero on an English deep link", () => {
  vi.stubGlobal("window", { location: { hash: "#camadas?n=12&mode=rotation&path=integers" } });
  const html = renderToStaticMarkup(
    <ArithmeticLayersView en globalN={12} initialLayer={1} onSelectGlobalN={vi.fn()} />
  );
  expect(html).toContain("Extended table over ℤ");
  expect(html).toContain("n=0, a=2, D=−2√2 · ←");
  expect(html).toContain("n=0, a=3, D=−3√2 · ↑");
  expect(html).toContain("n=0, a=4, D=−4√2 · →");
  expect(html).not.toContain("Layer oscillators");
});

it("separates the signed coordinate, length and empty positions in the inspector", () => {
  const inspector = (n: number) => renderToStaticMarkup(
    <IntegerLayersInspector n={n} a={2} en go={vi.fn()} />
  );
  expect(inspector(-2)).toContain("D = −√2");
  expect(inspector(-2)).toContain("|D| = √2");
  expect(inspector(-3)).toContain("Empty cell");
  expect(inspector(0)).toContain("Every positive integer divides zero");
});

it("classifies the column even when the selected layer is empty", () => {
  const inspect = (n: number) => renderToStaticMarkup(
    <IntegerLayersInspector n={n} a={8} en={false} go={vi.fn()} />
  );
  for (const n of [19, -19]) expect(inspect(n)).toContain("19 é primo");
  for (const n of [0, 1, -1, 21, 169]) expect(inspect(n)).not.toContain("é primo");
});
