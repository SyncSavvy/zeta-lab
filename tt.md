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

## 8. Expansão Unificada da Geometria Aritmética (Implementada)

A seção **◎ Arithmetic Geometry** foi expandida para conectar rigorosamente pares divisores, circunferências euclidianas, círculo trigonométrico unitário, inteiros de Gauss ($\mathbb{Z}[i]$), equilíbrio multiplicativo e coordenadas hiperbólico-logarítmicas em um sistema sincronizado com seletor interno de representações e modo de **comparação simultânea de 2 vistas**.

### 8.1. Círculo Trigonométrico dos Divisores e Recuperação Radial

Para todo par divisor $(a, b)$ com $ab = n$, $R = a^2 + b^2$ e $r = \sqrt{R}$, a normalização radial sobre $S^1$ define:

$$u = \frac{a + bi}{\sqrt{R}} = e^{i\theta} = \cos\theta + i\sin\theta, \qquad \cos\theta = \frac{a}{\sqrt{R}}, \quad \sin\theta = \frac{b}{\sqrt{R}}.$$

**Identidade Fundamental de Recuperação:**

$$\sin(2\theta) = 2\sin\theta\cos\theta = \frac{2ab}{R} = \frac{2n}{R} \quad\Longrightarrow\quad \boxed{R\sin(2\theta) = 2n}, \qquad r(\theta) = \sqrt{\frac{2n}{\sin(2\theta)}}.$$

Assim, para $n$ fixo, o arco positivo $\theta \in (0, \pi/2)$ de $S^1$ parametriza integralmente a hipérbole $xy = n$ via:

$$x(\theta) = r(\theta)\cos\theta = \sqrt{n\cot\theta}, \qquad y(\theta) = r(\theta)\sin\theta = \sqrt{n\tan\theta}.$$

No componente `TrigonometricCircleView.tsx`, o arraste contínuo sobre o arco $Q_1$ reconstrói dinamicamente $(x(\theta), y(\theta))$ na hipérbole, distinguindo explicitamente **soluções reais contínuas** de **pares divisores inteiros** $(d, \bar{d})$ e animando o colapso radial das circunferências originais preservando $\theta$.

### 8.2. Projeção Gaussiana, Retificação da Hipérbole e Pontos Racionais

Sob a quadratura complexa $z = a + bi \mapsto z^2$:

$$z^2 = (a^2 - b^2) + i(2ab) = (a^2 - b^2) + 2ni.$$

Logo, toda a hipérbole $ab = n$ é transformada exatamente na **reta horizontal** $\operatorname{Im}(z^2) = 2n$. Sua normalização radial produz um **ponto racional exato** sobre $S^1$:

$$w = \frac{z^2}{|z|^2} = \frac{a^2 - b^2}{R} + i\frac{2n}{R} = e^{2i\theta},$$

satisfazendo a identidade pitagórica induzida em aritmética exata (`BigInt`):

$$(a^2 - b^2)^2 + (2n)^2 = R^2.$$

Dividindo $(|a^2 - b^2|, 2n, R)$ por $g = \gcd(|a^2 - b^2|, 2n, R)$ obtém-se diretamente a terna pitagórica primitiva associada (ou o caso degenerado $w = i$ quando $a = b$). No componente `GaussianDoubleAngleView.tsx`, a homotopia contínua $z \mapsto z^{1+\tau} \mapsto w$ ($\tau \in [0, 2]$) anima a retificação da hipérbole na reta $\operatorname{Im}(z^2) = 2n$ seguida da projeção radial em $S^1$.

### 8.3. Equilíbrio Multiplicativo $E(a, b)$ e $E(n)$

Define-se o **equilíbrio multiplicativo** de um par positivo $(a, b)$ e do inteiro $n$ como:

$$E(a, b) = \frac{2ab}{a^2 + b^2} = \sin(2\theta) \in (0, 1], \qquad E(n) = \max_{ab = n} E(a, b).$$

Como $R(d) = d^2 + (n/d)^2$ é estritamente decrescente para $d \in (0, \sqrt{n}]$, o máximo $E(n)$ é atingido exatamente no maior divisor $d^* \le \sqrt{n}$:

- **Quadrados perfeitos:** $n = k^2 \iff d^* = \sqrt{n} \iff E(n) = 1$.
- **Caracterização estrutural de primos ($n > 1$):** $n \in \mathbb{P} \iff d^* = 1 \iff E(n) = \frac{2n}{1 + n^2}$. *(Trata-se de uma equivalência estrutural exata, não de um algoritmo de primalidade mais rápido que a divisão por tentativa.)*

### 8.4. Geometria Hiperbólica e Plano Logarítmico

Introduzindo a **coordenada de desproporção** $t = \ln(b/a) \ge 0$:

$$a = \sqrt{n}\,e^{-t/2}, \qquad b = \sqrt{n}\,e^{t/2},$$

$$\frac{R}{2n} = \frac{e^{-t} + e^t}{2} = \cosh t, \qquad E(a, b) = \frac{1}{\cosh t} = \operatorname{sech} t, \qquad \tan\theta = \frac{b}{a} = e^t.$$

No plano logarítmico $(\ln a, \ln b)$, a hipérbole $ab = n$ torna-se a reta afim:

$$\ln a + \ln b = \ln n,$$

com todos os pares $(d, \bar{d})$ e $(\bar{d}, d)$ dispostos simetricamente em torno do **ponto de equilíbrio** $M = \left(\frac{\ln n}{2}, \frac{\ln n}{2}\right)$, eliminando a compressão visual de inteiros grandes (como $n = 360$ ou $n = 2310$).

### 8.5. Decisões Arquiteturais da Expansão

| Módulo | Responsabilidade |
|---|---|
| `src/math/arithmeticTransformations.ts` | Núcleo matemático puro (`BigInt` exato para $z^2$, frações irredutíveis de $w$, ternas pitagóricas induzidas, $E(n)$, reconstrução $r(\theta)$ e coordenadas hiperbólico-logarítmicas), sem enumerar pontos extras das circunferências. |
| `src/math/arithmeticGeometry.ts` | Integra `transformations: PairTransformationMetrics` diretamente em `CanonicalDivisorPair`, garantindo fonte única de verdade. |
| `src/features/arithmetic/DivisorGeometry2D.tsx` | Preservado integralmente como representação **Geometria Euclidiana**. |
| `src/features/arithmetic/TrigonometricCircleView.tsx` | Círculo unitário $S^1$, animação de normalização radial, bissetriz de $45^\circ$ e reconstrução interativa da hipérbole $xy = n$ via arraste no arco $Q_1$. |
| `src/features/arithmetic/GaussianDoubleAngleView.tsx` | Homotopia animada $z \to z^2 \to w$, visualização dupla reta $\operatorname{Im}(z^2) = 2n$ + círculo racional $w = e^{2i\theta}$ e painel de ternas pitagóricas exatas. |
| `src/features/arithmetic/HyperbolicLogView.tsx` | Plano logarítmico $(\ln a, \ln b)$, curvas $\cosh t$ e $\operatorname{sech} t$, e observatório de distribuição do equilíbrio multiplicativo $E(k)$ em intervalos. |
| `src/features/arithmetic/ArithmeticGeometryEnv.tsx` & `ObservatoryContext.tsx` | Seletor interno de representações + modo de **comparação sincronizada de 2 vistas** compartilhando `n`, par selecionado, cores e `trianglePoint`. |

---

*Fim do documento de contexto técnico.*

