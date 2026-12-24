# Geometria modular — Legendre

A aba `#modular` representa cada faixa por $n=a^2+k$, com $0\le k\le 2a$ e $1\le a\le999$. Para $k>0$, vale $a^2<n<(a+1)^2$. Um primo $p\le a$ ocupa a posição se e somente se $k\equiv-a^2\pmod p$. Todo composto nessa faixa tem um divisor primo $\le a$; portanto o crivo completo deixa precisamente os primos.

A malha permite navegar as coordenadas, selecionar subconjuntos de primos, ver interseções e inspecionar o número, seus fatores e resíduos. A cobertura parcial pode deixar compostos sem marca; isso não muda o indicador de primalidade, calculado por crivo exato de menores fatores primos. Quadrados ($k=0$) são fronteiras, não entram na contagem da faixa.

A contagem de primos na faixa selecionada não é uma prova da conjectura universal de Legendre. A pesquisa permanece aberta na [Issue #60](https://github.com/SyncSavvy/prime-research-lab/issues/60). A representação é uma reformulação exata de divisibilidade, sem reivindicação de ganho algorítmico ou originalidade.

Núcleo: `src/math/modularGeometry.ts`. Testes: `src/math/__tests__/modularGeometry.test.ts` (divisão direta, cobertura total versus parcial, fronteiras e limite máximo).
