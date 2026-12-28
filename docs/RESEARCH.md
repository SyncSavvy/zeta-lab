# Research Continuity Log

This document preserves and connects the original mathematical investigations of `zeta-lab` with the expanded **Riemann Zeta Observatory** laboratory.

## Preserved Source Documents (Unmodified)
- [ia.md](../ia.md) — Original continuity log on divisor pairs, Gaussian norms $R = a^2 + b^2$, and shared circles.
- [tt.md](../tt.md) — Theoretical notes on Trigonometry, discrete Spin ($\mathbb{Z}_2$ parity), and divisor-chord networks.
- [docs/matemática/INVESTIGACAO_MATEMATICA.md](matemática/INVESTIGACAO_MATEMATICA.md) — Formal proofs of the exact positive-area formula $k(R)$, Difference-Factorization Theorem, Parity Theorem, non-transitivity counterexample ($8 \sim 28 \sim 100, 8 \not\sim 100$), and exact `BigInt` bridge algorithm.

## Integrated Research Capabilities
1. **Bidirectional Shared-Circle Exploration (`Arithmetic Geometry → Circunferências compartilhadas`):**
   - Implements both the spectral-intersection solver and the difference-factorization solver in exact `BigInt` side by side, allowing live benchmarking and cross-verification of open Questions A, B, and C from `ia.md`.
2. **Cross-Domain Bridge ($\mathbb{Z}[i] \to \mathbb{C}$):**
   - Any canonical divisor pair $(d, \bar{d})$ can be sent as $z = d + i\bar{d}$ directly to the Complex Observatory for experimental evaluation under $\zeta, \Gamma, \xi$, etc., explicitly classified as experimental tooling without asserting unproved theoretical equivalences.
3. **Reproducible Research Lab (`Alt+6`):**
   - Pre-seeded with three structured investigations (Shared-Circle Bridges, Chebyshev Explicit Formula $\psi_0(x)$, and Newton $\zeta$ Attraction Basins) with explicit epistemological tags distinguishing theorems, exact computations, numerical approximations, experimental observations, conjectures, and counterexamples.

## QST-0004 · Camadas & Fases

[Proposta científica e demonstração para revisão](https://github.com/SyncSavvy/prime-research-lab/pull/77) · [Abrir caso 12 após publicação](https://syncsavvy.github.io/zeta-lab/#camadas?n=12&mode=logRatio)

**Estado científico** — Identidades derivadas, revisão independente pendente. **Engenharia** — Modo opcional, sem substituir a tabela radical, os caminhos de setas ou os modelos de tempo contínuo.

A célula ocupada de ordem a representa um par a ≤ b, ab = n. A tabela mostra u = ln(b/a) arredondado. O painel calcula com a razão original em Float64. A fase de a⁻ˢ menos a de b⁻ˢ é +tu. O produto tem argumento −t ln n módulo 2π. O círculo destaca a camada discreta em amarelo, o vetor relativo em ciano e a média complexa em magenta. O módulo dessa média mede alinhamento. Fₜ conta pares ordenados e desconta a duplicação da diagonal. A série de Fₜ é ζ(s+it)ζ(s−it) para Re(s)>1, com s independente do parâmetro real t nesse enunciado. A animação calcula somas finitas.

### Roteiro de reprodução

1. Em Camadas, escolher Fases · ln(b/a), selecionar 2 × 6 e expandir Camadas & Fases no inspetor. Conferir u ≈ 1,0986.
2. Abrir em Fases, usar t = 0 e conferir R = 1, L₀ = 3, F₀ = 6. Animar t com os controles existentes. Registrar n, par, σ, t e precisão ao comparar observações. O atalho γ₁ é um controle exploratório.
3. Selecionar 3 × 4 e usar Abrir na tabela para transportar a seleção. Voltar à Geometria restaura o ponto original.
4. Em 9, selecionar 1 × 9 e t = π/u. Espera-se |Lₜ| próximo de zero e Fₜ próximo de −1. Em 360 o painel fica fixado, pois o gráfico de soma parcial aceita até 80 termos.
5. Para cada mudança, verificar os casos acima em desktop e celular, rodar npm test e npm run build e registrar separadamente estado científico, regressões, limites e publicação. Preservar os modos anteriores e seus links. Encaminhar hipóteses ao Prime Research Lab antes de promovê-las.

## Geometrias comparadas · QST-0004

[Modelo, prova proposta e roteiro de reprodução](GEOMETRIAS_COMPARADAS.md). Estado científico em revisão independente.
