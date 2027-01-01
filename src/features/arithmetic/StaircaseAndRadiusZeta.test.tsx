import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getCanonicalDivisorPairs } from "../../math/arithmeticGeometry";
import { RadiusExplorer } from "./RadiusExplorer";
import { RadiusZetaPanel } from "./RadiusZetaPanel";
import { StaircaseLayersExplorer } from "./StaircaseLayersExplorer";

afterEach(() => vi.unstubAllGlobals());

describe("StaircaseLayersExplorer & RadiusZetaPanel UI", () => {
  it("renders n=20 staircase view with canonical chords 19√2, 8√2, √2 and intermediate toggle OFF by default", () => {
    const html = renderToStaticMarkup(
      <StaircaseLayersExplorer
        n={20}
        en={false}
        selectNatural={vi.fn()}
        back={vi.fn()}
        onOpenRadiusZeta={vi.fn()}
        onOpenPendulumZeta={vi.fn()}
      />
    );
    expect(html).toContain("Escada de 90° e camadas");
    expect(html).toContain("3 divisores canônicos");
    expect(html).toContain("19√2");
    expect(html).toContain("8√2");
    expect(html).toContain("√2");
    expect(html).toContain("Revelar intermediárias");
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain("Hélice espacial auxiliar 3D");
    expect(html).toContain("Tabela aritmética sincronizada");
    expect(html).toContain("Comparação consecutiva: n = 20 → 21");
    expect(html).not.toMatch(/NaN|Infinity|undefined/);
  });

  it("renders all boundary acceptance cases (1, 4, 6, 12, 19, 21, 36) cleanly without NaN/Infinity", () => {
    for (const val of [1, 4, 6, 12, 19, 21, 36]) {
      const html = renderToStaticMarkup(
        <StaircaseLayersExplorer n={val} en={false} selectNatural={vi.fn()} />
      );
      expect(html).toContain(`n = ${val}`);
      expect(html).not.toMatch(/NaN|Infinity|undefined/);
    }
    const html19 = renderToStaticMarkup(
      <StaircaseLayersExplorer n={19} en={false} selectNatural={vi.fn()} />
    );
    expect(html19).toContain("19 é primo");
    expect(html19).toContain("18√2");
  });

  it("renders RadiusExplorer with Escada e camadas, Raios e ζ(2), and preserved Trapézios multiplicativos", () => {
    const html = renderToStaticMarkup(
      <RadiusExplorer
        n={20}
        pairs={getCanonicalDivisorPairs(20)}
        selectNatural={vi.fn()}
        en={false}
      />
    );
    expect(html).toContain("Escada e camadas");
    expect(html).toContain("Raios e ζ(2)");
    expect(html).toContain("Trapézios multiplicativos");
    expect(html).toContain("Círculos incidentes na linha a = 1");
    expect(html).not.toMatch(/NaN|Infinity|undefined/);
  });

  it("opens Escada e camadas or Raios e ζ(2) directly via #raios?n=20&view=...", () => {
    vi.stubGlobal("window", { location: { hash: "#raios?n=20&view=escada" } });
    const htmlEscada = renderToStaticMarkup(
      <RadiusExplorer
        n={20}
        pairs={getCanonicalDivisorPairs(20)}
        selectNatural={vi.fn()}
        en={false}
      />
    );
    expect(htmlEscada).toContain('data-testid="staircase-layers-explorer"');

    vi.stubGlobal("window", { location: { hash: "#raios?n=20&view=zeta" } });
    const htmlZeta = renderToStaticMarkup(
      <RadiusExplorer
        n={20}
        pairs={getCanonicalDivisorPairs(20)}
        selectNatural={vi.fn()}
        en={false}
      />
    );
    expect(htmlZeta).toContain('data-testid="radius-zeta-panel"');
  });

  it("renders RadiusZetaPanel with exact integer vs interpolated differentiation and rank-swap counterexample", () => {
    const html = renderToStaticMarkup(
      <RadiusZetaPanel
        n={20}
        en={false}
        back={vi.fn()}
        onOpenStaircase={vi.fn()}
        onOpenPendulumZeta={vi.fn()}
      />
    );
    expect(html).toContain("Raios e ζ(2)");
    expect(html).toContain("5/16");
    expect(html).toContain("Divisor inteiro");
    expect(html).toContain("Interpolada");
    expect(html).toContain("-65/32");
    expect(html).toContain("Comparar em Pêndulos e ζ");
    expect(html).not.toMatch(/NaN|Infinity|undefined/);
  });
});
