# Dinâmica dos Primos · Alt+7

[Experimento interativo](https://syncsavvy.github.io/zeta-lab/#dynamics) · [Núcleo](../src/math/primeDynamics.ts) · [Testes](../src/math/__tests__/primeDynamics.test.ts)

Nota de investigação e demonstrações elementares. Não há alegação de prioridade, verificação formal ou prova da hipótese de Riemann (HR). Os números da tela usam Float64. A referência de ζ é calculada separadamente por Euler–Maclaurin.

## I. Projeção finita do toro

Para cada primo p, tome $z_p(t)=\exp(-it\log p)$. A fatoração única fornece

$$z_n(t)=\prod_p z_p(t)^{v_p(n)}.$$

Cada inteiro usa apenas um conjunto finito de coordenadas. Se $\sum k_p\log p=0$ para inteiros de suporte finito, exponenciar e separar sinais dá duas fatorações do mesmo inteiro. Logo todo $k_p=0$. Para qualquer caráter não constante de uma projeção finita, a média em $[-T,T]$ é $\sin(T\omega)/(T\omega)\to0$ com $\omega=\sum k_p\log p\ne0$. Por aproximação uniforme por polinômios trigonométricos, as médias de funções contínuas nessa projeção tendem às médias uniformes. A tela mostra seis coordenadas, incluindo os fatores do número escolhido. A densidade não controla a soma infinita na faixa crítica.

## II. Energia

Escreva $s=\sigma+it$, $S_N=\sum_{n=1}^N n^{-s}$ e $E_N=\sum_{n=1}^N n^{-2\sigma}$. Comparação com a integral de $x^{-2\sigma}$ dá, para σ positivo,

- Se $\sigma<1/2$, então $E_N\sim N^{1-2\sigma}/(1-2\sigma)$.
- Se $\sigma=1/2$, então $E_N=\log N+\gamma+O(1/N)$.
- Se $\sigma>1/2$, então $E_N\to\zeta(2\sigma)$.

Em particular $E_{2N}-E_N\to\log 2$ no limiar. Energia é uma norma matemática. Não pressupõe um sistema físico.

## III. Centro de massa de três pontas

**Proposição.** Fixe $\sigma>0$ e $t\ne0$. Defina

$$x=N+1/2,\quad q=e^{\pi/|t|},\quad r=q^{1-\sigma},\quad m+u=qx-1/2,\quad m=\lfloor qx-1/2\rfloor.$$

Então $0\le u<1$ e

$$C_N=\frac{rS_N+(1-u)S_m+uS_{m+1}}{1+r}
=\zeta(s)+O_s(N^{-1-\sigma}).$$

Os pesos são não negativos e somam 1. O cálculo de C usa somente somas finitas e s. As três pontas não precisam ser distintas.

**Prova.** Para $f(y)=y^{-s}$, o erro de substituir a integral em $[j-1/2,j+1/2]$ por $f(j)$ é limitado por $|s(s+1)|(j-1/2)^{-\sigma-2}/24$, por Taylor com resto integral. A soma dos erros para $j>N$ é $O_s(x^{-1-\sigma})$. Para $\sigma>1$ subtraia de ζ a cauda integral e esses erros. Como a série de erros converge localmente uniformemente em $\sigma>0$, a mesma identidade continua analiticamente para esse semiplano, exceto no polo. Assim,

$$S_N=\zeta(s)+F(x)+O_s(x^{-1-\sigma}),\qquad F(x)=x^{1-s}/(1-s).$$

Interpolar F entre $m+1/2$ e $m+3/2$ no ponto $qx$ acrescenta erro de módulo no máximo $|s|(m+1/2)^{-1-\sigma}/8$, pois $F''(y)=-sy^{-s-1}$. Por construção $F(qx)=-rF(x)$. Na combinação ponderada os termos principais se cancelam, provando a proposição.

A estimativa é assintótica para s fixo. Não implica erro decrescente em todo passo. Quando t se aproxima de zero, q pode ficar enorme. A interface limita t a [2,50] e N a 512 na primeira linha. O zoom mostra a trajetória posterior a N centrada na referência. A meia volta se refere a F, não à fase de cada termo individual.

**Consequência.** Em um zero, $C_N=O_s(N^{-1-\sigma})$. Fora dos zeros, $C_N\to\zeta(s)\ne0$. Logo aproximar a origem por esse processo reproduz o problema dos zeros. A construção sozinha não seleciona a linha crítica.

## IV. Interferência

Para N fixo e $a_n=n^{-\sigma}$,

$$|S_N|^2-E_N=2\sum_{m<n}a_ma_n\cos(t\log(n/m)).$$

A média da potência em $[-T,T]$ substitui o cosseno por $\operatorname{sinc}(T\log(n/m))$, com $\operatorname{sinc}(x)=\sin(x)/x$ e valor 1 em zero. Essa é a expressão integrada na tela, sem amostragem temporal. A janela independe do instante t. Para N fixo o excesso médio tende a zero. Uma cota direta é $2T^{-1}\sum_{m<n}a_ma_n/\log(n/m)$. Não se trocaram os limites em T e N.

## V. O que a positividade permite concluir

A matriz sinc é de Gram das exponenciais no espaço de quadrado integrável da janela com medida normalizada. A forma quadrática é a média de um módulo ao quadrado, portanto não negativa. Isto vale para quaisquer coeficientes e não implica que o valor em um instante seja diferente de zero.

**Controle negativo.** Fixe $0<a<1$ com $a\ne1/2$. Considere

$$G_a(s)=(1+2^{a-s})\zeta(s).$$

Na região de convergência absoluta os coeficientes são $b_n=1+2^a\mathbf 1_{2\mid n}$, positivos e limitados acima e abaixo. A energia ponderada tem o mesmo limiar de convergência e a mesma positividade de Gram. Entretanto, $G_a(a+i\pi/\log 2)=0$ pelo fator extra. Este é um contraexemplo à suficiência dessas propriedades para uma classe de séries, não à HR. Os coeficientes modificados perdem a multiplicatividade completa, pois $b_4\ne b_2^2$.

## Reprodução

Rode `npm test` e `npm run build -- --base=/zeta-lab/`. Abra Alt+7, escolha ρ₁ e N=128. Compare as quatro linhas. Em seguida mantenha t e varie σ para 0,25 e 0,75. A distância ao valor analítico pode ficar pequena sem que o centro se aproxime da origem. Aumente T mantendo N fixo e compare a média com a energia.

Próxima questão: quais desigualdades para correlações em janelas finitas usam de fato a multiplicatividade completa e deixam de valer para o controle negativo? É preciso obter controle pontual adicional para dizer algo sobre zeros.

### Controle numérico independente

Em N = 1024 e t = 14,134725141734695, somas diretas com mpmath (50 casas decimais) deram os valores arredondados abaixo.

| σ | distância de C à origem | distância de C a ζ | distância de S a ζ |
|---|---:|---:|---:|
| 0,25 | 0,21985523 | 2,195 × 10⁻⁵ | 12,793505 |
| 0,50 | 3,7824 × 10⁻⁶ | 3,7824 × 10⁻⁶ | 2,2630832 |
| 0,75 | 0,17951265 | 6,515 × 10⁻⁷ | 0,40019914 |

O valor decimal de t aproxima a ordenada do primeiro zero. A tabela não certifica raízes.
