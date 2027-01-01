<p align="center">
  <a href="https://syncsavvy.github.io/zeta-lab/"><img src="./.github/readme/zeta.svg" width="100%" alt="Zeta Lab — trajetória de ζ(½ + it) no plano complexo para t de 0 a 100. O ponto dourado marca a origem."></a>
</p>

<p align="center">
  <strong>Explore os números primos, desenhe pares de divisores e acompanhe a função zeta no plano complexo.</strong>
</p>

<p align="center">
  <a href="https://syncsavvy.github.io/zeta-lab/"><strong>Abrir Zeta Lab</strong></a> &nbsp;·&nbsp;
  <a href="https://syncsavvy.github.io/zeta-lab/#camadas?n=12&amp;mode=logRatio">Camadas &amp; Fases</a> &nbsp;·&nbsp;
  <a href="https://syncsavvy.github.io/zeta-lab/#modular">Geometria Modular</a> &nbsp;·&nbsp;
  <a href="https://syncsavvy.github.io/zeta-lab/#research">Caderno de pesquisa</a> &nbsp;·&nbsp;
  <a href="https://syncsavvy.github.io/prime-research-lab/">Prime Research Lab</a>
</p>

<p align="center">
  <a href="https://github.com/SyncSavvy/zeta-lab/actions/workflows/pages.yml"><img alt="Publicação no GitHub Pages" src="https://img.shields.io/github/actions/workflow/status/SyncSavvy/zeta-lab/pages.yml?branch=main&amp;label=Site&amp;labelColor=182943"></a>
  <a href="./package.json"><img alt="React 19" src="https://img.shields.io/badge/React-19-61dafb?labelColor=182943"></a>
  <a href="./package.json"><img alt="TypeScript 6" src="https://img.shields.io/badge/TypeScript-6-75baff?labelColor=182943"></a>
  <a href="./package.json"><img alt="Three.js e WebGL" src="https://img.shields.io/badge/Three.js-WebGL-bc9aff?labelColor=182943"></a>
</p>

## Para onde vão quatro pontos quando passamos de 12 para 13?

Marque os pontos de coordenadas inteiras positivas na hipérbole $xy=n$. Cada divisor $x$ de $n$ determina exatamente um ponto $(x,n/x)$. Clique em uma figura para abrir o caso no laboratório.

<p align="center">
  <a href="https://syncsavvy.github.io/zeta-lab/#plano?n=12"><img src="./.github/readme/12.svg" width="386" alt="12 tem seis divisores. Os pares (1,12), (2,6) e (3,4) e seus reflexos pertencem à hipérbole."></a>
  <a href="https://syncsavvy.github.io/zeta-lab/#plano?n=13"><img src="./.github/readme/13.svg" width="386" alt="13 é primo. Só (1,13) e (13,1) aparecem na hipérbole."></a>
</p>

Em **12**, os pares $2 × 6$ e $3 × 4$ acrescentam dois pontos cada, porque trocar a ordem dos fatores reflete o ponto na diagonal. Em **13**, restam apenas as duas ordens de $1 × 13$. É assim que um primo aparece nesse desenho.

**Experimente com [16](https://syncsavvy.github.io/zeta-lab/#plano?n=16).** Antes de contar, tente prever o que acontece com o reflexo de $(4,4)$.

<details>
<summary>Conferir a resposta</summary>

São cinco pontos. Os pares $(1,16)$ e $(2,8)$ têm reflexos distintos. Já $(4,4)$ está na diagonal e coincide com seu reflexo. Todo quadrado perfeito tem um número ímpar de divisores positivos pelo mesmo motivo.

[Explorar os raios de 16](https://syncsavvy.github.io/zeta-lab/#raios?n=16)

</details>

## Onde fica o 6 entre o 4 e o 9?

Em **Geometria 2D → Espaço Φ(n) → Primos e semiprimos**, abra o [triângulo de três eixos](https://syncsavvy.github.io/zeta-lab/#semiprimos?n=6&dim=3) ou o [tetraedro de quatro eixos](https://syncsavvy.github.io/zeta-lab/#semiprimos?n=14&dim=4). Selecione um número para ver os expoentes. Arraste o tetraedro para girá-lo e use **Salvar SVG** para guardar a vista.

Com **Ajustar eixos a n** ativo, o laboratório inclui os fatores primos de n e completa a vista com os menores primos disponíveis. Compare [11](https://syncsavvy.github.io/zeta-lab/#semiprimos?n=11&dim=4) nos eixos 2, 3, 5 e 11 com [77](https://syncsavvy.github.io/zeta-lab/#semiprimos?n=77&dim=4) nos eixos 2, 3, 7 e 11. Cada figura mostra apenas os eixos indicados. Desmarque a opção para voltar aos primeiros três ou quatro primos.

Cada passo multiplica por um primo. O primeiro nível contém os primos dos eixos escolhidos. No segundo, os quadrados ficam nos vértices e cada produto de dois primos distintos ocupa o ponto médio de uma aresta. Por exemplo, $\Phi(6)=(\Phi(4)+\Phi(9))/2$. A projeção preserva os pontos médios. A distância na tela depende da orientação.

## Dos pares de fatores às fases

Abra [Camadas & Fases com 12](https://syncsavvy.github.io/zeta-lab/#camadas?n=12&mode=logRatio) e compare $(1,12)$, $(2,6)$ e $(3,4)$. O produto permanece igual a 12, mas a razão entre os fatores diminui. A tabela mede essa separação por $u=\ln(b/a)$, com $a\leq b$.

Para $s=\sigma+it$, a diferença entre as fases de $a^{-s}$ e $b^{-s}$ é $t\,u$ módulo $2\pi$. Ao variar $t$, observe qual dos três pares completa primeiro uma volta relativa.

[Consultar o protocolo do experimento](./docs/RESEARCH.md#qst-0004--camadas--fases) · [Explorar a dinâmica dos primos](https://syncsavvy.github.io/zeta-lab/#dynamics)

## O que acontece na coluna zero?

Em **Camadas Aritméticas**, escolha [Tabela estendida em ℤ](https://syncsavvy.github.io/zeta-lab/#camadas?n=12&path=integers). Por padrão, a tabela espelha os pares da original em $|n| \ge a^2$ e marca zero em todas as camadas. Ative **Mostrar pares invertidos** para incluir também os múltiplos com $0 < |n| < a^2$. Uma célula vazia indica que $a$ não divide $n$. O valor orientado é $D_a(n)=(|n|/a-a)\sqrt{2}$ e a distância é $|D_a(n)|$.

Experimente **±4**. Na camada 2, os dois zeros dourados ficam em $-4$ e $4$. Na coluna central, todas as camadas se alinham e a camada 2 marca $-2\sqrt{2}$. Em [Rotação](https://syncsavvy.github.io/zeta-lab/#camadas?n=12&mode=rotation&path=integers), adotamos $j=n/a-a$ quartos de volta para avançar 90° a cada múltiplo. A coluna zero repete ↓, ←, ↑, →. Com **Sincronizar n** ativo, os demais painéis acompanham $|n|$. O zero preserva o último natural. Os filtros de primos e quadrados usam o módulo. A orientação personalizada se aplica somente à tabela em ℤ.

## Como ler a capa

Cada ponto da curva representa **um valor de ζ**. A coordenada horizontal é a parte real do resultado e a vertical é a parte imaginária. A entrada percorre a linha crítica $s=1/2+it$, com $t$ de 0 a 100. Quando a curva passa pela origem dourada, a função vale zero.

No **Complex Observatory**, compare a trajetória de saída com o gráfico de $|\zeta(1/2+it)|$ perto de $t=14{,}135$. A aproximação da origem em uma vista corresponde a um vale na outra. A figura usa 2.001 amostras numéricas. Para avaliar a precisão, consulte os [métodos numéricos](./docs/NUMERICAL_METHODS.md).

## Guia do laboratório

| Atalho | Ambiente | Experimento |
| :---: | --- | --- |
| <kbd>Alt</kbd> + <kbd>1</kbd> | Complex Observatory | Compare ζ e Γ por cores, em relevo 3D ou na esfera de Riemann. |
| <kbd>Alt</kbd> + <kbd>2</kbd> | Arithmetic Geometry | Selecione um par de divisores e acompanhe o triângulo no plano e em 3D. |
| <kbd>Alt</kbd> + <kbd>3</kbd> | Prime Observatory | Compare a contagem de primos com suas aproximações e isole a contribuição de um par de zeros na fórmula explícita. |
| <kbd>Alt</kbd> + <kbd>4</kbd> | Trigonometria & Spin | Acompanhe rotações no círculo unitário e explore as cordas dos divisores. |
| <kbd>Alt</kbd> + <kbd>5</kbd> | [Research Lab](https://syncsavvy.github.io/zeta-lab/#research) | Registre uma observação, restaure o estado do experimento e exporte o caderno em JSON ou Markdown. |
| <kbd>Alt</kbd> + <kbd>6</kbd> | Fases Aritméticas | Some os vetores ponta a ponta e compare as somas parciais de Dirichlet com a série alternada de η. |
| <kbd>Alt</kbd> + <kbd>7</kbd> | [Geometria Modular](https://syncsavvy.github.io/zeta-lab/#modular) | Procure padrões de divisibilidade nas colunas e identifique interseções entre camadas. |

## Executar localmente

Use Node.js 24, a mesma versão do [fluxo de publicação](./.github/workflows/pages.yml).

```bash
git clone https://github.com/SyncSavvy/zeta-lab.git
cd zeta-lab
npm ci
npm run dev
```

Abra o endereço exibido pelo Vite. Para validar uma alteração, execute `npm test` e `npm run build`. Depois, use `npm run preview` para conferir a versão compilada.

## Documentação

- **Matemática** · [Fundamentos](./docs/MATHEMATICAL_FOUNDATIONS.md) · [Métodos numéricos](./docs/NUMERICAL_METHODS.md) · [Validação](./docs/VALIDATION.md)
- **Projeto** · [Arquitetura](./docs/ARCHITECTURE.md) · [Plano de implementação](./docs/IMPLEMENTATION_PLAN.md) · [Histórico](./docs/CHANGELOG.md)
- **Pesquisa** · [Experimentos](./docs/RESEARCH.md) · [Biblioteca do Prime Research Lab](https://syncsavvy.github.io/prime-research-lab/library/) · [Demonstrações](https://syncsavvy.github.io/prime-research-lab/provas/)

<p align="center"><a href="https://syncsavvy.github.io/zeta-lab/"><strong>Explorar o Zeta Lab ↗</strong></a></p>
