# Validation & Test Report

Automated mathematical validation runs via **Vitest** (`npm test`) in [src/math/__tests__/mathCore.test.ts](../src/math/__tests__/mathCore.test.ts).

## Coverage Matrix

| Category | Verified Mathematical Properties |
|---|---|
| **12.1 Riemann Zeta** | $\zeta(0)=-\frac{1}{2}$, $\zeta(-1)=-\frac{1}{12}$, $\zeta(2)=\frac{\pi^2}{6}$, $\zeta(4)=\frac{\pi^4}{90}$; trivial zeros $\zeta(-2n)=0$ ($n=1..6$); simple pole at $s=1$ with residue $1$; first 10 non-trivial zeros evaluated analytically (never hardcoded); conjugate symmetry $\zeta(\bar{s})=\overline{\zeta(s)}$; functional equation residual $< 10^{-9}$ including $t=99.5$; dynamic zero & Gram point scanning |
| **12.2 Special Functions** | $\Gamma(1)=1$, $\Gamma(\frac{1}{2})=\sqrt{\pi}$, $\Gamma(s+1)=s\Gamma(s)$ across left half-plane; $\xi(0)=\xi(1)=\frac{1}{2}$ and $\xi(s)=\xi(1-s)$; $\eta(1)=\ln 2$ removable singularity; $\zeta'(0)=-\frac{1}{2}\ln(2\pi)$; $\arg(0) = \text{null}$ |
| **12.3 Arithmetic Geometry** | Divisor pairs, $R=(d+\bar{d})^2-2n$, $R-2n=(d-\bar{d})^2$, $R \ge 2n$ with equality iff square, $|\mathcal{R}(n)| = \lceil\tau(n)/2\rceil$; reference shared circles $R=50, 65, 145$; exhaustive verification of Jacobi formula $k(R)$ for $R \in [1, 500]$; Brahmagupta–Fibonacci composition; exhaustive equivalence of divisor-spectrum vs difference-factorization `BigInt` solvers; non-transitivity counterexample $8\sim 28\sim 100$ with $8\not\sim 100$; exact `BigInt` bridge beyond `Number.MAX_SAFE_INTEGER` ($n > 4\times 10^{16}$) |
| **12.4 Analytic Number Theory** | $\pi(100)=25$, $\pi(1000)=168$, $\pi(10000)=1229$; deterministic Miller–Rabin on $2^{61}-1$ and strong pseudoprime $341550071728321$; $\mu(n)$, $\Lambda(n)$, $\operatorname{Li}(1000)$, $R(1000)$; Euler product convergence to $\pi^2/6$ at $s=2$; explicit formula $\psi_0(x)$ RMS error reduction from $K=0$ to $K=30$ zeros |
| **12.5 Complex Dynamics & Argument Principle** | Mandelbrot $c=0$ (converged) vs $c=2$ (escaped); Newton iteration on $\zeta(s)$ converging to $\rho_1 = \frac{1}{2} + 14.13472514i$; fixed-point solver finding Dottie number $\cos(z)=z$ ($\approx 0.739085$, attracting); Argument Principle yielding $N-P = -1$ around $s=1$ and $N-P = +1$ around $\rho_1$ |
