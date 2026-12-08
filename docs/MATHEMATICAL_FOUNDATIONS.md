# Mathematical Foundations

## 1. Complex Special Functions (NIST DLMF Chapters 5 & 25)

- **Riemann Zeta:** $\zeta(s) = \sum_{n=1}^\infty n^{-s}$ for $\operatorname{Re}(s) > 1$, analytically continued to $\mathbb{C}\setminus\{1\}$ via the functional equation $\zeta(s) = \chi(s)\zeta(1-s)$ with $\chi(s) = 2^s \pi^{s-1}\sin(\frac{\pi s}{2})\Gamma(1-s)$. Simple pole at $s=1$ with residue $1$.
- **Dirichlet Eta:** $\eta(s) = (1 - 2^{1-s})\zeta(s)$, entire on $\mathbb{C}$ with removable cancellation $\eta(1) = \ln 2$.
- **Completed Zeta & Riemann Xi:** $\Lambda(s) = \pi^{-s/2}\Gamma(s/2)\zeta(s)$ satisfies $\Lambda(s)=\Lambda(1-s)$; $\xi(s) = \frac{1}{2}s(s-1)\Lambda(s)$ is entire with $\xi(0)=\xi(1)=1/2$ and $\xi(s)=\xi(1-s)$.
- **Hardy's $Z$-function:** $Z(t) = e^{i\theta(t)}\zeta(\frac{1}{2}+it) \in \mathbb{R}$ is a real-analytic function of $t \in \mathbb{R}$, where $\theta(t) = \operatorname{Im}\ln\Gamma(\frac{1}{4}+\frac{it}{2}) - \frac{t}{2}\ln\pi$. Sign changes of $Z(t)$ locate non-trivial zeros on the critical line.
- **Argument Principle:** For a simple closed counterclockwise contour $\gamma$ avoiding zeros and poles of meromorphic $f$,
  $$\frac{1}{2\pi i}\oint_\gamma \frac{f'(s)}{f(s)}\,ds = N - P.$$

## 2. Analytic Number Theory

- **Euler Product:** $\zeta(s) = \prod_{p \in \mathbb{P}}(1 - p^{-s})^{-1}$ converges absolutely for $\operatorname{Re}(s) > 1$.
- **Logarithmic Integral Convention:** We adopt the offset logarithmic integral $\operatorname{Li}(x) = \int_2^x \frac{dt}{\ln t}$ ($\operatorname{Li}(2)=0$) and $\operatorname{li}(x) = \operatorname{Li}(x) + \operatorname{li}(2)$ for Riemann's $R(x) = \sum_{k \ge 1}\frac{\mu(k)}{k}\operatorname{li}(x^{1/k})$.
- **Riemann Explicit Formula for Chebyshev's $\psi_0(x)$:** For $x > 1$ (taking the midpoint value $\frac{1}{2}(\psi(x^+) + \psi(x^-))$ at prime powers),
  $$\psi_0(x) = x - \sum_{\rho}\frac{x^\rho}{\rho} - \ln(2\pi) - \frac{1}{2}\ln(1 - x^{-2}),$$
  summed symmetrically over conjugate pairs $\rho, \bar{\rho}$.

## 3. Arithmetic Geometry (Preserved from `ia.md` & `INVESTIGACAO_MATEMATICA.md`)

- For $n \in \mathbb{N}^+$, $D(n) = \{d \in \mathbb{N}^+ : d \mid n\}$, complementary divisor $\bar{d} = n/d$, canonical pairs $P(n) = \{(d,\bar{d}) : d \mid n, d \le \sqrt{n}\}$.
- Squared radius / Gaussian norm: $R = d^2 + \bar{d}^2 = N(d + i\bar{d})$; geometric radius $r = \sqrt{R}$.
- Identities: $R = (d+\bar{d})^2 - 2n$, $R - 2n = (d-\bar{d})^2 \ge 0$ (equality iff $d=\bar{d}$, i.e., $n$ is a square).
- Distinct canonical pairs of fixed $n$ yield distinct $R$, hence $|\mathcal{R}(n)| = \lceil \tau(n)/2 \rceil$.
- Exact strictly-positive representation count: $k(R) = (r_2(R) - 4I_{\square}(R) + 4I_{2\square}(R))/8$.
- **Difference-Factorization Theorem:** Distinct $n, m$ share a circle $R$ iff $\exists s, t \in \mathbb{N}^+$ with $(s-t)(s+t) = 2(n-m)$, $\Delta_n = s^2 - 4n$ and $\Delta_m = t^2 - 4m$ non-negative squares, and $s \equiv \sqrt{\Delta_n} \pmod 2$, $t \equiv \sqrt{\Delta_m} \pmod 2$.
