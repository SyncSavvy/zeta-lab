# Numerical Methods & Computational Limits

| Function / Task | Numerical Method | Effective Precision | Known Limitations |
|---|---|---|---|
| $\Gamma(s)$ | Lanczos ($g=7$, 9 coefficients) for $\operatorname{Re}(s)\ge\frac{1}{2}$ + overflow-safe Euler reflection for $\operatorname{Re}(s)<\frac{1}{2}$ | ~13–14 digits (Float64) | Overflows for $\operatorname{Re}(s)>170$; poles flagged at $s \in \mathbb{Z}_{\le 0}$ |
| $\zeta(s)$ | Euler–Maclaurin with $N = \operatorname{clamp}(\lceil 0.68|t|\rceil + 12, 12, 600)$ + 10 Bernoulli terms; functional equation $\chi(s)\zeta(1-s)$ for $\operatorname{Re}(s)<0$; Laurent $(s-1)^{-1}+\gamma$ near $s=1$ | ~12–13 digits for $|t| \le 350$ | Accuracy degrades for $|t| > 350$ (capped $N=600$) and deep left plane $\operatorname{Re}(s) < -40$ |
| $\zeta'(s)$ | 4th-order central finite difference on $\zeta(s)$ with adaptive $h$ | ~11 digits | Finite-difference cancellation near poles or high $|t|$ |
| $\eta(s)$ | $(1 - 2^{1-s})\zeta(s)$ with analytic Taylor expansion $\ln 2 + (\gamma\ln 2 - \frac{1}{2}\ln^2 2)(s-1)$ for $|s-1| < 10^{-5}$ | ~12–13 digits | Avoids naive $0 \cdot \infty$ cancellation at $s=1$ |
| $\xi(s)$ | Symmetry $\xi(s)=\xi(1-s)$ to $\operatorname{Re}\ge \frac{1}{2}$, log-space Lanczos $\Gamma(s/2+1)/(s/2)$, analytic limit $\xi(1)=\frac{1}{2}$ | ~12 digits | Exponential decay $e^{-\pi|t|/4}$ underflows Float64 near $|t| > 800$ |
| $\operatorname{Li}(x)$ | Composite Simpson quadrature on substitution $t = e^u$ over $[\ln 2, \ln x]$ | ~11–12 digits | Practical UI range $x \le 50,000$ |
| Primality | 12-base Miller–Rabin in exact `BigInt` | **Exact (deterministic)** for $n < 3.317 \times 10^{24}$ | Labeled *probabilistic* above Sorenson–Webster bound |
| Shared-Circle Bridges | Exact `BigInt` integer square root + factor search on $h = |n-m|/2$ | **Exact** | Trial-divisor cap ($2 \times 10^6$) prevents UI freezes for huge $|n-m|$ |
| Argument Principle | Adaptive bisection (depth $\le 5$) with principal-argument unwrapping | Numerical estimate | Requires contour clear of zeros/poles; not a certified interval-arithmetic proof |
| Complex Dynamics | Parallel Web Worker iteration with status codes (`converged`, `escaped`, `singularity`, `zero_derivative`, `indeterminate`) | Float64 | Escape radius is heuristic for transcendental/meromorphic maps; maxIter exhaustion never forced into a basin |
