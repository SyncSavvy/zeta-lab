# Riemann Zeta Observatory

*An Interactive Laboratory for Complex Analysis and Analytic Number Theory.*

**Riemann Zeta Observatory** unifies the analytic complex-plane observatory originally prototyped in `older.html` (`Riemann_Zeta_Visualisation`) with the arithmetic geometry, divisor circles, Gaussian integers, trigonometry/spin, and set-theory investigations of `zeta-lab` inside a single modular React + TypeScript + Vite application.

## Key Environments

1. **Complex Observatory** (`Alt+1`)
   - Native Web Worker–accelerated 2D Domain Colouring (`Wegert Grid`, `3D Relief`, `Luminous`, `Phase Portrait`, `Modulus Magma`) with progressive preview → crisp rendering and zero-wait recoloring.
   - Native Three.js WebGL **3D Complex Landscape** ($z = \operatorname{asinh}|f(s)|$) and **Riemann Sphere** ($\widehat{\mathbb{C}}$).
   - Extensible **Function Registry** (11 complex functions: $\zeta, \eta, \Gamma, \xi, \zeta', \zeta'/\zeta, 1/\zeta, \pi^{-s/2}\Gamma(s/2)\zeta(s), \exp, \sin, \cos$) + synchronized side-by-side **Compare** mode.
   - **Advanced Complex Inspector** with multi-point pinning, status classification (poles, removable singularities, undefined $\arg(0)$), $\zeta'(s)$, $\zeta(1-s)$, $\xi(s)$, functional-equation residual, and JSON / CSV / LaTeX export.
   - **Critical Line Explorer** ($|\zeta(\frac{1}{2}+it)|$, Hardy's real-valued $Z(t)$, Gram points, Wave Superposition), **Output Trajectory** distinguishing $\sigma = \frac{1}{2}$ from arbitrary $\sigma$, and **Domain-to-Codomain Mapping + Argument Principle** contour estimator.
2. **Arithmetic Geometry** (`Alt+2`)
   - [Plane & 3D](https://syncsavvy.github.io/zeta-lab/#plano?n=29) is the default Euclidean view. The central indicators show all matching properties of the current natural number simultaneously. Select a label to see its criterion or example. The Pythagorean indicator tests for factor pairs with an integer hypotenuse, as in the number browser.
   - [Euclidean radii explorer](https://syncsavvy.github.io/zeta-lab/#raios?n=16) — pick two distinct unordered factor pairs via the ranked bars, isolate their circle or pin it across integers. For pairs $(a,b),(c,d)$ with $ab=cd=n$, the centre is $(h,h)$ with $h=(a+b+c+d)/2$ and $r^2=(a^2+b^2+c^2+d^2)/2=2n+((b-a)^2+(d-c)^2)/2$. The square pair contributes a single plotted point. For more than 120 circles, only the background arcs are sampled; all ranks remain selectable. `Plano e 3D` retains the original origin-centred circles, movable triangle and orbital view.
   - Interactive 2D divisor circles $x^2 + y^2 = R$, hyperbola $xy = n$, selected right-triangle overlay, synchronized 3D geometric orbital model, and KaTeX formulas for $r = \sqrt{R}$ and $\theta = \arctan(\bar{d}/d)$.
   - **Shared Circles Explorer** ($R \leftrightarrow n$, Jacobi exact count $k(R)$, Brahmagupta–Fibonacci composition, exact `BigInt` difference-factorization vs divisor-spectrum bridge solvers).
   - Preserves `PairTriangleVisualizer`, `RiemannZetaCard`, `SolutionsCards`, `PrimeFactorTree`, and `VonNeumannMode`, plus one-click transfer of $z = d + i\bar{d}$ to the Complex Observatory.
3. **Prime Observatory** (`Alt+3`)
   - Riemann Explicit Formula reconstruction of Chebyshev's $\psi_0(x)$ from conjugate zero pairs with truncation error and individual pair isolation.
   - Prime counting & approximations ($\pi(x), x/\ln x, \operatorname{Li}(x), R(x), \theta(x), \psi(x), M(x)$), Interactive Euler Product $\prod (1-p^{-s})^{-1}$, Zero Statistics & $N(T)$ vs GUE Wigner surmise, and deterministic `BigInt` Miller–Rabin primality testing.
4. **Trigonometria & Spin** (`Alt+4`)
   - Preserves interactive unit-circle, arithmetic spiral, and complex-projection divisor-chord networks (with fixed click closure and listener cleanup).
5. **Research Lab** (`Alt+5`)
   - Reproducible experiment notebook with epistemological tags, state capture & restoration, and JSON / Markdown export, seeded with investigations from `ia.md` and `docs/matemática/INVESTIGACAO_MATEMATICA.md`.
6. **Arithmetic Phases / Fases Aritméticas** (`Alt+6`)
   - Synchronized two-plane observatory (1:1 conformal input plane $s = \sigma + it$ with vertical zero panorama + independent output plane for tip-to-tail phasor walks and Euler–Maclaurin asymptotic spirals), adapted from `SyncSavvy/prime-research-lab@54e18260438baa7e57f814c63d62cd28e3c3980f`.
   - Supports four modes (Partial Dirichlet, Alternating Eta $\eta(s)$, Analytic Continuation $\zeta(s)$ with certified vs. heuristic error separation, and Primes $\Omega=1$ vs. Semiprimes $\Omega=2$ with least-prime-factor cutoff), 3-stop guided trail, multiplicative composite decomposition ($n = 12 = 2^2 \cdot 3$, $\Phi(12)$, divisor pairs, and exact `BigInt` neighbor comparison $12 \to 13$ vs. $20 \to 21$), and bidirectional bridges with Complex Observatory and Arithmetic Geometry.

## Commands

```bash
npm install
npm run dev
npm test
npm run build
npm run preview
```

## Documentation

- [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) — Stage 0 audit & migration plan
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Modular architecture & data flow
- [docs/MATHEMATICAL_FOUNDATIONS.md](docs/MATHEMATICAL_FOUNDATIONS.md) — Formal definitions & theorems
- [docs/NUMERICAL_METHODS.md](docs/NUMERICAL_METHODS.md) — Algorithms, precision & limitations
- [docs/VALIDATION.md](docs/VALIDATION.md) — Mathematical test suite & acceptance verification
- [docs/RESEARCH.md](docs/RESEARCH.md) — Continuity of mathematical investigations
- [docs/CHANGELOG.md](docs/CHANGELOG.md) — Evolution log
