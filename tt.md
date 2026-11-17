# NumberLab — Documento de Continuidade e Base Teórica: Trigonometria e Spin
> **Destinatário:** IA / ChatGPT (e colaboradores do projeto ZetaLab / NumberLab)  
> **Objetivo:** Fornecer o contexto matemático, estrutural e computacional completo da seção de **Trigonometria, Spin, Divisores e Projeções Complexas** para propor extensões conceituais, refinamentos teóricos e novas funcionalidades para os toques finais da aplicação.

---

## 1. Visão Geral e Filosofia do Projeto

O **NumberLab** investiga a convergência entre:
1. **Teoria Analítica e Algébrica dos Números:** Divisibilidade, primalidade, função totiente de Euler $\varphi(n)$, funções aritméticas $\sigma_0(n)$ e $\sigma_1(n)$, e a Função Zeta de Riemann $\zeta(s)$.
2. **Trigonometria e Análise Harmônica Discreta:** Mapeamento de inteiros sobre variedades circulares e espirais, raízes da unidade e projeções no plano complexo $\mathbb{C}$.
3. **Física Matemática e Analogias Quânticas:** Modelo de **Spin discreto** derivado da paridade, simetrias de inversão de fase $(-1)^n$ e conexões entre divisores como operadores de acoplamento (*hopping network*).
4. **Geometria Diofantina e Inteiros de Gauss:** Pares de divisores $(a,b)$ gerando triângulos retângulos invariantes de área $A = n/2$ e circunferências $x^2 + y^2 = R$ no anel $\mathbb{Z}[i]$.

---

## 2. A Parte de Trigonometria e Spin: Formulação Matemática

### 2.1. O Mapeamento Trigonométrico no Círculo Unitário

Dado um conjunto discreto de inteiros $\{1, 2, 3, \dots, N\}$, cada número $n$ é mapeado para uma fase angular no círculo trigonométrico:

$$\theta_n = \frac{2\pi n}{N} \quad (\text{ou com rotação de fase inicial a partir do topo: } \theta'_n = \theta_n - \frac{\pi}{2})$$

No plano complexo $\mathbb{C}$, cada número corresponde a um fasor unitário:

$$z_n = e^{i \theta_n} = \cos\left(\frac{2\pi n}{N}\right) + i \sin\left(\frac{2\pi n}{N}\right)$$

Quando $N$ é fixo, o conjunto $\{z_1, z_2, \dots, z_N\}$ forma o grupo cíclico multiplicativo das **raízes $N$-ésimas da unidade**:

$$\mu_N = \left\{ z \in \mathbb{C} : z^N = 1 \right\}$$

### 2.2. A Analogia de Spin: Paridade e Álgebra $\mathbb{Z}_2$

O modelo define uma analogia quântica direta entre a paridade aritmética e o **Spin**:

$$\text{Spin}(n) = \begin{cases} \text{Up } (\uparrow), & \text{se } n \text{ é ímpar } (n \equiv 1 \pmod 2) \quad [\text{Cor Ciano: } \texttt{\#22d3ee}] \\ \text{Down } (\downarrow), & \text{se } n \text{ é par } (n \equiv 0 \pmod 2) \quad [\text{Cor Rosa/Magenta: } \texttt{\#f472b6}] \end{cases}$$

#### Justificativa Física e Matemática:
1. **Inversão de Fase de Férmions:** Na mecânica quântica, a rotação de $2\pi$ de um férmion (spin $1/2$) inverte o sinal de sua função de onda: $\psi \to -\psi = e^{i\pi}\psi$. A adição sucessiva de 1 na reta dos inteiros inverte o spin com operador paridade $(-1)^n$.
2. **Cadeia de Spin 1D:** A sequência $\{1, 2, 3, \dots\}$ pode ser vista como uma cadeia antiferromagnética de spins alternados: $\uparrow, \downarrow, \uparrow, \downarrow, \dots$.
3. **Primos e Spin:** Com exceção do primo par fundamental $p = 2$ (o único com Spin Down), **todos os números primos possuem estritamente Spin Up** ($\uparrow$).

---

## 3. Redes de Conexão: Cordas de Divisores e Ressonâncias Harmônicas

No visualizador trigonométrico (`TrigSpinMode.tsx` e `render/canvas.ts`), para cada número $n \in \{1, \dots, N\}$, são traçadas cordas no interior do círculo unitário conectando $n$ a cada um de seus divisores próprios $d \mid n$ ($d \ne 1, d \ne n$):

$$\text{Corda: } \overline{z_n z_d} \quad \text{onde } z_n = e^{i 2\pi n/N} \text{ e } z_d = e^{i 2\pi d/N}$$

- **Classificação das Cordas:**
  - **Fatores Primos:** Se $d$ é primo, a corda recebe a cor amarelo-ouro (`#fbbf24`), indicando ressonância atômica fundamental.
  - **Divisores Compostos:** Se $d$ é composto, a corda recebe cor azul (`#3b82f6`), indicando harmônico intermediário.
- **Topologia Harmônica:** A densidade local de cordas reflete a função contagem de divisores $\sigma_0(n)$, e os nós com maior número de cordas convergem para números altamente compostos ($12, 24, 36, 48, 60, \dots$).

---

## 4. Modos de Visualização Implementados

### 4.1. Modo Círculo (`circle`)
- Disposição equidistante no círculo unitário com raio $r_0$.
- O raio do nó visual varia com o número de divisores: $r_{\text{nó}} = 3 + 1.5 \cdot \sigma_0(n)$.
- Indicadores de ângulos cardeais: $0^\circ, 30^\circ, 60^\circ, 90^\circ, \dots, 330^\circ$.

### 4.2. Modo Espiral Aritmética (`spiral`)
- Mapeamento em espiral parabólica / arquimediana (conexão com a Espiral de Ulam e de Sacks):
  $$\theta_n = 0.3 \cdot n, \qquad r_n = a + b\sqrt{n}$$
- Revela alinhamentos curvilíneos e raios de densidade de números primos correspondentes a polinômios geradores (como o polinômio de Euler $f(k) = k^2 + k + 41$).

### 4.3. Modo Projeção Complexa (`complex`)
- Projeção no plano de Argand-Gauss com eixos cartesianos $\text{Re}$ e $\text{Im}$.
- Vetores de fase orientados conectando a origem aos pontos $z_n = \cos(\theta_n) + i\sin(\theta_n)$.

---

## 5. Relações Métricas e Trigonométricas dos Pares Divisores

Na aba de Geometria e Divisores (`PairTriangleVisualizer.tsx` e `CircleDivisorPlot.tsx`), cada número $n$ com seu conjunto de pares de divisores:

$$P(n) = \left\{ (a, b) : a \cdot b = n, \quad 1 \le a \le b \right\}$$

gera uma família de **triângulos retângulos fundamentais**:

### 5.1. Triângulo Retângulo Associado
- **Cateto Adjacente (Base):** $a \in \mathbb{R}^+$ (Eixo $X$).
- **Cateto Oposto (Altura):** $b \in \mathbb{R}^+$ (Eixo $Y$).
- **Hipotenusa (Raio):** $r = \sqrt{a^2 + b^2}$, com $R = r^2 = a^2 + b^2$.
- **Área Invariante:**
  $$\text{Área} = \frac{a \cdot b}{2} = \frac{n}{2} \quad (\text{Constante para todos os pares de } n)$$

### 5.2. Relações Trigonométricas Exatas
Para cada par divisor $(a, b)$:

$$\cos(\alpha) = \frac{a}{\sqrt{a^2+b^2}} = \frac{a}{\sqrt{R}}, \qquad \sin(\alpha) = \frac{b}{\sqrt{a^2+b^2}} = \frac{b}{\sqrt{R}}$$

$$\tan(\alpha) = \frac{b}{a}, \qquad \cot(\alpha) = \frac{a}{b}$$

$$\alpha = \arctan\left(\frac{b}{a}\right), \qquad \beta = 90^\circ - \alpha = \arctan\left(\frac{a}{b}\right)$$

### 5.3. A Circunferência no Plano $\mathbb{R}^2$ e Inteiros de Gauss $\mathbb{Z}[i]$
Cada par $(a,b)$ situa-se na circunferência:

$$x^2 + y^2 = R = a^2 + b^2$$

- No anel dos Inteiros de Gauss, $z = a + bi$ possui norma $N(z) = a^2 + b^2 = R$.
- A simetria involutiva $T_n(d) = n/d$ equivale à reflexão pela bissetriz $y = x$.
- **Identidade da Circunferência:** $R = (a+b)^2 - 2n = (a-b)^2 + 2n$.

---

## 6. Arquitetura de Código Atual

Os arquivos-chave que governam este subsistema são:

| Arquivo | Papel e Responsabilidade |
|---|---|
| `src/math/engine.ts` | Modelos matemáticos: `NumberProfile`, `TrigPoint`, cálculo de totiente $\varphi(n)$, crivo, divisores, spin e geração de pontos angulares. |
| `src/render/canvas.ts` | Motor gráfico 2D em HTML5 Canvas: renderização dos modos `circle`, `spiral` e `complex`, detecção de hover e desenho de cordas de divisores. |
| `src/components/TrigSpinMode.tsx` | Componente de visualização em tela cheia da Trigonometria & Spin, painel de controle interativo e filtros. |
| `src/components/PairTriangleVisualizer.tsx` | Visualizador de triângulos retângulos dos divisores, quadrado métrico e razões trigonométricas $(\sin, \cos, \tan, \sec, \csc, \cot)$. |
| `src/components/CircleDivisorPlot.tsx` | Gráfico interativo SVG das circunferências $x^2 + y^2 = R$ com coordenadas $(x, y)$ de todas as bolinhas (pontos inteiros) e rótulos $r^2$. |
| `src/math/divisor.ts` | Aritmética de divisores, pares $(a,b)$, circunferências $R = a^2+b^2$, pontos inteiros via soma de quadrados, interprimos e primos gêmeos. |
| `src/math/zeta.ts` | Função Zeta de Riemann $\zeta(s)$, coloração de domínio complexo (*domain coloring*) e conexão de Euler com os números primos. |

---

## 7. Desafios, Ideias e Perguntas para o ChatGPT Propor Melhorias

Pedimos que você (ChatGPT), ao ler este documento, avalie as seguintes frentes de expansão para enriquecer a aplicação:

### A. Generalização do Conceito de Spin
1. **Além de $\mathbb{Z}_2$:** Atualmente o Spin é binário $(\uparrow / \downarrow)$ baseado na paridade $(n \pmod 2)$. Como poderíamos estendê-lo para:
   - **Spin-1 (Ternário):** Baseado em resíduos módulo 3 ($n \equiv 0, 1, 2 \pmod 3$) ou módulo 4 ($1, i, -1, -i$ nos Inteiros de Gauss).
   - **Representação em Esfera de Bloch:** Mapear o perfil de cada número em um vetor de estado quântico $|\psi_n\rangle = \cos(\theta/2)|0\rangle + e^{i\phi}\sin(\theta/2)|1\rangle$.

### B. Espectro de Frequências e Transformada de Fourier Discreta (DFT)
2. Se considerarmos a função indicadora de divisores ou de primos como um sinal discreto sobre o círculo trigonométrico, qual é o espectro harmônico resultante? Podemos exibir uma visualização de ressonância ou batimento?

### C. Operadores de Rede e Matriz de Adjacência
3. A rede de cordas de divisores define um grafo direcionado acíclico (DAG) ponderado. Quais métricas de grafos (autovalores do Laplaciano, centralidade de autovetor) revelariam propriedades inéditas sobre os números?

### D. Conexão entre o Spin e os Zeros da Função Zeta
4. Na hipótese de Riemann e na física de matrizes aleatórias (conjetura de Montgomery-Odlyzko), os zeros na reta crítica $\mathrm{Re}(s) = 1/2$ comportam-se como níveis de energia de sistemas quânticos caóticos. Haveria uma forma visual de correlacionar a fase de $\zeta(1/2 + it)$ com as fases dos nós trigonométricos?

---

*Fim do documento de contexto técnico.*

