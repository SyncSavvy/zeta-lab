# Geometrias comparadas

[Experimento após publicação](https://syncsavvy.github.io/zeta-lab/#camadas?n=10&mode=rotation&path=continuous) · [Revisão científica em QST-0004](https://github.com/SyncSavvy/prime-research-lab/issues/78)

Em Camadas Aritméticas, selecione Rotação → Dinâmica contínua → Inteiras → Comparar as pontas (Δ). O painel fica abaixo das cadeias. Mantenha o referencial móvel e abra Buscar colisões → 10 ↔ 13 para fixar o primeiro caso e inspecionar o segundo.

## O que a extremidade perde

Sejam H e S as cadeias harmônica e sincronizada no mesmo referencial. Para cada camada $a$, tome os vetores dos segmentos, subtraindo a origem de cada seta da sua ponta. Defina $\delta_a=H_a-S_a$. Na última unidade de tempo antes de um quadrado, o segmento ainda ausente em H vale zero. O vetor complexo completo preserva as diferenças por camada, não os dois estados originais separadamente.

$$
\Delta=\sum_{a=1}^m\delta_a,\quad E=\sum_a|\delta_a|^2,\quad
I=2\sum_{a<b}\Re(\delta_a\overline{\delta_b}),\quad |\Delta|^2=E+I.
$$

A última igualdade vem da expansão do quadrado. Por Cauchy–Schwarz, $0\le C=|\Delta|^2/(mE)\le1$ quando $E>0$. O painel calcula $I$ por subtração e omite $C$ se $E\le10^{-20}$. Valores residuais próximos de zero podem ser arredondamento. Não confundir com a deformação entre naturais consecutivos.

### Exemplo proposto para revisão independente

Em quartos de volta, no referencial móvel dos inteiros, as orientações são
$h_a=(n-a^2)\sum_{j\le a}1/j$ e
$s_a=\sum_{j\le a}(\lfloor n/j\rfloor-\lfloor a^2/j\rfloor)$.
A primeira camada coincide. Escreva $e(r)=\exp(i\pi r/2)$.

| n | $(h_2,s_2)$ | $(h_3,s_3)$ | $\Delta$ |
|---|---|---|---|
| 10 | $(9,9)$ | $(11/6,2)$ | $1+e(11/6)$ |
| 13 | $(27/2,13)$ | $(22/3,7)$ | $e(3/2)+e(10/3)$ |

Em 13, os dois termos sincronizados se anulam. Nos dois resultados a separação angular entre os dois termos unitários restantes é $11\pi/12$. Logo

$$
|\Delta(10)|^2=|\Delta(13)|^2=2-2\cos(\pi/12).
$$

Já $E(10)=2-2\cos(\pi/12)$ e $E(13)=(2-\sqrt2)+(2-\sqrt3)$. Assim a distância isolada não separa sequer esses dois exemplos, um composto e um primo. As direções diferem. Não é uma colisão dos vetores completos.

## Espectro e varredura

A transformada discreta percorre as camadas em ordem crescente com índice inicial zero. $F_k=\sum_a\delta_a e^{-2\pi i k(a-1)/m}$. A frequência zero é $\Delta$. As barras representam $|F_k|^2/m$, cuja soma vale E por Parseval. A inversa usa os coeficientes complexos completos. O CSV associa por posição a linha da camada a e a frequência k = a−1, índices de domínios diferentes.

A busca percorre 1 a 1000 sem interpolação. Filtra diferenças de módulos até 10⁻⁹ e diferenças de energia acima de 10⁻⁸. O filtro vetorial também exige distância complexa até 10⁻⁹. O menor módulo considera apenas E acima de 10⁻²⁰. Resultados em Float64 são candidatos. Use CSV · 1–1000 para auditoria, mantendo o referencial indicado no nome.

## Modelos auxiliares

- Toro e produto usam o inteiro inferior, camadas 2 até a raiz inteira e divisibilidade por restos exatos. O produto vazio vale 1. A unidade é apresentada separadamente. A coordenada hiperbólica u aparece para pares ocupados.
- Nascimento suave compara comprimentos linear e cúbico antes do quadrado. Não altera o modelo harmônico ou sincronizado.
- Rotações 3D compara produtos de quatérnios unitários em ordens opostas. Os eixos cíclicos são uma escolha experimental. A projeção não identifica um spin físico.

Execute npm test e npm run build. Ao revisar, confira os dois referenciais, o nascimento em 8,5 e 9, a troca de camada, a inversão e a exportação no celular.
