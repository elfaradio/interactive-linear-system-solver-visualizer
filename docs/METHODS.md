# Method notes: theory, formulas, worked examples

This file covers section 2.8 of the brief (mathematical foundations, formulas, worked examples,
assumptions, advantages, limitations and use cases). It follows Lecture 7 (Linear Equations).
The app's interface is kept free of formulas; this is where they live.

Notation: A is n × n, b and x are vectors of length n, all norms are the infinity norm:
`||v||∞ = max |vᵢ|` and `||A||∞ = max over rows of Σⱼ |aᵢⱼ|`.

---

## 1. Does a solution exist? (classification)

From Lecture 7, "Existence of Solution". Using numerical ranks:

| rank(A) | rank([A \| b]) | Result |
|---|---|---|
| n | n | unique solution |
| r < n | r | infinitely many solutions (dependent equations) |
| r | r + 1 | no solution (inconsistent equations) |

**Numerical rank** is found by row reduction with partial pivoting. A pivot is treated as zero when

```
|pivot| ≤ tol = 10 · max(rows, cols) · ε · ||A||∞      (ε = 2.22 × 10⁻¹⁶)
```

The tolerance grows with the size and scale of the matrix, so multiplying every equation by 1000
does not change the answer.

**Uncertainty.** If an accepted pivot is within a factor 10⁴ of the tolerance, or an entry that was
treated as zero was not exactly zero, the app shows "Nearly singular — classification is uncertain".

**Condition number.** `cond∞(A) = ||A||∞ · ||A⁻¹||∞`, with A⁻¹ from our own Gauss–Jordan code.
Above 10⁸ the app warns that the system is ill-conditioned. The lecture's example
`x − 2y = −2, 0.45x − 0.91y = −1` has cond∞ ≈ 873: the lines are almost parallel, so small changes in the data move the intersection a lot.

**Singular systems.** The app never shows an arbitrary vector as "the" solution:
- infinitely many: the general solution `x = x₀ + t₁v₁ + … ` read from the RREF
  (free variables = columns without a pivot);
- no solution: the least-squares best fit from `AᵀA x = Aᵀ b` (minimum-norm when that is also
  singular), labelled as *not* an exact solution.

Example (test 3): `x + 2y = 3, 2x + 4y = 6` → rank 1 → `x = [3, 0] + t·[−2, 1]`.
Example (test 4): `x + 2y = 3, 2x + 4y = 7` → rank(A) = 1, rank([A|b]) = 2 → no solution;
best fit `x ≈ [0.68, 1.36]`, residual 0.4.

---

## 2. Gaussian elimination with partial pivoting

**Idea.** Reduce [A | b] to an upper triangular system, then back-substitute.

**Algorithm** (Lecture 7, "Gauss Elimination Method with Pivoting"):
```
for k = 1 … n
    p = row (k … n) with the largest |a_pk|           ← partial pivoting
    if |a_pk| ≤ tol: stop, matrix is singular
    swap rows k and p
    for i = k+1 … n
        m = a_ik / a_kk                                ← multiplier
        row_i = row_i − m · row_k
back substitution:
    x_n = b_n / a_nn
    x_i = ( b_i − Σ_{j>i} a_ij x_j ) / a_ii,   i = n−1 … 1
```

**Worked example** (Lecture 7, Example 6.11): `2x + y + z = 10, 3x + 2y + 3z = 18, x + 4y + 9z = 16`.

| Step | Operation | Matrix after the step |
|---|---|---|
| 1 | pivot 3 in row 2 → swap R1 ↔ R2 | [3 2 3 \| 18], [2 1 1 \| 10], [1 4 9 \| 16] |
| 2 | R2 → R2 − (0.6667)·R1 | [0 −0.3333 −1 \| −2] |
| 3 | R3 → R3 − (0.3333)·R1 | [0 3.3333 8 \| 10] |
| 4 | pivot 3.3333 in row 3 → swap R2 ↔ R3 | |
| 5 | R3 → R3 − (−0.1)·R2 | [0 0 −0.2 \| −1] |
| 6 | back substitution | z = 5, y = −9, x = 7 |

The lecture (without pivoting) gets the same answer x = 7, y = −9, z = 5. With pivoting the
multipliers are never larger than 1 in size, which keeps round-off errors small.

**Cost.** About ⅔n³ flops for elimination + n² for back substitution.
**Advantages.** Fast, exact apart from round-off, stable with partial pivoting.
**Limitations.** O(n³) work and O(n²) memory; does not exploit sparsity (except that our code skips
zero multipliers).
**Use it for** small to medium dense systems: the default choice.

---

## 3. Gauss–Jordan elimination

**Idea.** Like Gauss, but each pivot row is divided by its pivot and the variable is removed from
**every** other row, above and below. The result is the reduced row echelon form (RREF), and
x is read directly from the last column; no back substitution is needed.

```
for each column k
    choose the largest pivot in rows k … n, swap it up (partial pivoting)
    row_k = row_k / a_kk                              ← normalize
    for every i ≠ k:  row_i = row_i − a_ik · row_k    ← eliminate above and below
```

**Worked example** (test 1): `4x + y = 6, 2x + 3y = 8`.
R1 ÷ 4 → [1 0.25 | 1.5]; R2 − 2·R1 → [0 2.5 | 5]; R2 ÷ 2.5 → [0 1 | 2];
R1 − 0.25·R2 → [1 0 | 1]. So x = 1, y = 2.

**Cost.** About n³ flops, roughly 50 % more than Gaussian elimination (Lecture 7).
**Advantages.** Simple to read off the answer; gives the RREF, which is also used for the rank and
the parametric solution.
**Limitations.** More work than Gauss for one right-hand side.
**Use it for** finding the RREF or rank, and for computing the inverse.

---

## 4. Matrix inversion method

**Idea.** `x = A⁻¹ b` (Lecture 7). The lecture computes A⁻¹ with the adjoint/cofactor formula,
`A⁻¹ = adj(A) / det A`, but notes that this is "unsuitable for large systems". The app uses the
**Gauss–Jordan matrix inversion method** from the same lecture: reduce `[A | I]` to `[I | A⁻¹]`,
then multiply A⁻¹ by b.

**Worked example** (Lecture 7): `3x + y + 2z = 3, 2x − 3y − z = −3, x + 2y + z = 4`.
The app finds
```
A⁻¹ = [ −0.125   0.375   0.625 ]   = (1/8) · [ −1   3    5 ]
      [ −0.375   0.125   0.875 ]            [ −3   1    7 ]
      [  0.875  −0.625  −1.375 ]            [  7  −5  −11 ]
```
which is exactly adj(A)/det A with det A = 8 from the lecture, and x = A⁻¹b = [1, 2, −1].

**Cost.** About 2n³ flops for the inverse + 2n² for the product: the most expensive of the three
direct methods, and usually the least accurate (residuals about 3–5 times larger than Gauss in our tests).
**Advantages.** Once A⁻¹ is known, any new b is solved with one matrix–vector product.
**Limitations.** Most work, extra round-off, fails for singular A.
**Use it for** many right-hand sides with the same A, or when the inverse itself is needed.

---

## 4b. Cramer's rule

**Idea** (Lecture 7): `xᵢ = Dᵢ / D`, where `D = det A` and `Dᵢ` is the determinant of A with
column i replaced by b. It works only when D ≠ 0; if D = 0 there is no unique solution.

```
D = det(A)                    if D = 0: stop, no unique solution
for i = 1 … n
    Aᵢ = A with column i replaced by b
    Dᵢ = det(Aᵢ)
    xᵢ = Dᵢ / D
```

Each determinant is computed by elimination with partial pivoting:
`det = (product of the pivots) × (−1)^(number of row swaps)`. The lecture's cofactor expansion
needs about n! terms, which is impossible beyond small n.

**Worked example** (Lecture 7): `2x₁ + 3x₂ = 12, 4x₁ − x₂ = 10`.
D = −2 − 12 = −14, D₁ = −12 − 30 = −42, D₂ = 20 − 48 = −28 → x₁ = 3, x₂ = 2.

Lab assignment example: `27x + 6y − z = 85, 6x + 15y + 2z = 72, x + y + 54z = 110` gives
D = 19893, D₁ = 48250, D₂ = 71078, D₃ = 38313 → x = 2.425, y = 3.573, z = 1.926 (the app matches).

**Cost.** n + 1 determinants of about ⅔n³ flops each, so about ⅔n⁴: the most expensive method.
The app limits it to n ≤ 60.
**Advantages.** Simple formula; each unknown can be found on its own.
**Limitations.** Far too slow for large n (Lecture 7: "one would not use Cramer's rule to solve a
large system"); fails when D = 0.
**Use it for** 2 × 2 and 3 × 3 systems, by hand or for checking.

---

## 5. Jacobi iteration

**Idea.** Rewrite equation i to solve for xᵢ and update **all** components from the previous vector:

```
xᵢ⁽ᵏ⁺¹⁾ = ( bᵢ − Σ_{j≠i} aᵢⱼ xⱼ⁽ᵏ⁾ ) / aᵢᵢ
```

**Worked example** (Lecture 7): `5x + 2y + z = 12, x + 4y + 2z = 15, x + 2y + 5z = 20`, start (0, 0, 0).

| k | x | y | z |
|---|---|---|---|
| 1 | 2.40 | 3.75 | 4.00 |
| 2 | 0.10 | 1.15 | 2.02 |
| 3 | 1.536 | 2.715 | 3.52 |

Iterations 1 and 2 match the lecture table exactly. (In the lecture's table, y⁽³⁾ is printed as 1.72;
the formula gives y⁽³⁾ = ¼(15 − 0.10 − 2·2.02) = 2.715.) The exact answer is (1, 2, 3); with
tolerance 10⁻⁶ Jacobi needs 33 iterations.

**Cost.** About 2n² flops per iteration (dense).
**Advantages.** Very simple; each component can be updated independently (parallel).
**Limitations.** Slowest of the two iterative methods; may diverge.
**Use it for** large, sparse, diagonally dominant systems.

---

## 6. Gauss–Seidel iteration

**Idea.** Same as Jacobi, but each new component is used **as soon as it is computed**:

```
xᵢ⁽ᵏ⁺¹⁾ = ( bᵢ − Σ_{j<i} aᵢⱼ xⱼ⁽ᵏ⁺¹⁾ − Σ_{j>i} aᵢⱼ xⱼ⁽ᵏ⁾ ) / aᵢᵢ
```

On the same example, k = 1 gives (2.40, 3.15, 2.26) and the method converges in **10** iterations
instead of 33.

**Cost.** About 2n² flops per iteration, usually fewer iterations than Jacobi.
**Advantages.** Faster convergence than Jacobi (Lecture 7); needs only one vector in memory.
**Limitations.** Updates are sequential (not parallel); may still diverge.
**Use it for** the same problems as Jacobi when speed matters.

---

## 7. Convergence of the iterative methods

**Sufficient condition** (Lecture 7): strict row diagonal dominance, `|aᵢᵢ| > Σ_{j≠i} |aᵢⱼ|` for
every row. It is sufficient, **not** necessary: failing it does not prove divergence.

**Exact condition.** Write the iteration as `x⁽ᵏ⁺¹⁾ = T x⁽ᵏ⁾ + c`:
- Jacobi: `T = −D⁻¹(L + U)`
- Gauss–Seidel: `T = −(D + L)⁻¹ U`

(D = diagonal, L = strictly lower, U = strictly upper part of A.) The iteration converges for every
starting vector **if and only if** the spectral radius `ρ(T) = max |λ(T)| < 1`. The app estimates
ρ(T) with the power method (the average growth rate of ||Tᵏv||, which also works for complex
eigenvalue pairs). The eigenvalue background is at the end of Lecture 7.

**Example (test 5).** A = [[1, 2], [3, 4]] is not diagonally dominant.
Jacobi: T = [[0, −2], [−0.75, 0]], eigenvalues ±√1.5, so ρ = 1.2247.
Gauss–Seidel: ρ = 1.5. Both > 1, so both diverge from x⁽⁰⁾ = 0, which the app reports as
"Diverging", even though the system has the unique solution [1, 1] (found by all direct methods).
Failure of an iterative method says nothing about whether the system is consistent.

**Zero diagonal.** If some aᵢᵢ ≈ 0 the update divides by zero. With "Fix zero diagonal by reordering
rows" turned on, rows are reordered so each diagonal entry is as large as possible relative to its
row. The new order is reported (for test 2, rows become R2, R1). With it turned off the method stops
with "Zero diagonal entry".

**Stopping rule** (residual based):
```
||b − A x⁽ᵏ⁾||∞ ≤ atol + rtol · ||b||∞        (defaults: atol = rtol = 10⁻⁶, 500 iterations)
```
The change `||x⁽ᵏ⁾ − x⁽ᵏ⁻¹⁾||∞` is recorded and plotted, but is never used alone to claim
convergence.

**Termination reasons:** converged · iteration limit reached · zero diagonal entry ·
numbers overflowed (non-finite) · diverging (residual grew more than 10⁸ times its start) ·
stagnated (iterates stopped changing but the residual test is not met).

---

## 8. Errors

| Metric | Definition | Needs exact x\*? |
|---|---|---|
| Residual | `r = b − A x̂`, report `‖r‖∞` | no |
| Relative residual | `‖r‖∞ / ‖b‖∞` | no |
| Forward error | `‖x̂ − x*‖∞` (relative: ÷ `‖x*‖∞`) | yes |
| Backward error | `‖r‖∞ / (‖A‖∞ ‖x̂‖∞ + ‖b‖∞)` | no |

**Why a small residual can come with a large error.** The two are linked by

```
‖x̂ − x*‖ / ‖x*‖  ≤  cond(A) · ‖r‖ / ‖b‖
```

so for an ill-conditioned matrix a tiny residual still allows a large error. The Hilbert matrix
(`aᵢⱼ = 1/(i + j − 1)`, x\* = ones) shows this clearly. Results from Gaussian elimination:

| n | cond∞ | residual | forward error |
|---|---|---|---|
| 4 | 2.8 × 10⁴ | 1.1 × 10⁻¹⁶ | 6.1 × 10⁻¹³ |
| 6 | 2.9 × 10⁷ | 0 | 5.3 × 10⁻¹⁰ |
| 8 | 3.4 × 10¹⁰ | 4.4 × 10⁻¹⁶ | 4.2 × 10⁻⁷ |
| 10 | 3.5 × 10¹³ | 2.2 × 10⁻¹⁶ | 3.0 × 10⁻⁴ |
| 12 | — | pivot below tolerance: reported as numerically singular | |

The residual stays at round-off level, while the forward error grows roughly like cond × ε.
Gaussian elimination with partial pivoting is backward stable (tiny backward error); the
inaccuracy comes from the problem itself, not from the method.

---

## 9. Practical application: circuit analysis

Three loops (meshes) share resistors R4 and R5. Let I1, I2, I3 be the clockwise loop currents
(amperes). Kirchhoff's voltage law (the sum of voltage rises equals the sum of drops in each
loop) gives:

```
Loop 1:  (R1 + R4)·I1 − R4·I2                 = V1
Loop 2:  −R4·I1 + (R2 + R4 + R5)·I2 − R5·I3   = 0
Loop 3:          −R5·I2 + (R3 + R5)·I3        = −V2
```

- **A** (ohms): the diagonal holds the total resistance around each loop; off-diagonal entries are
  minus the shared resistance between two loops. A is symmetric and diagonally dominant, so all
  five methods work, including Jacobi and Gauss–Seidel.
- **b** (volts): the sources in each loop. V2 opposes the clockwise direction of loop 3, hence −V2.
- **x** (amperes): the loop currents. A negative value means the current flows counter-clockwise.
  The current in a shared resistor is the difference of the two loop currents.

With R1 = 10, R2 = 20, R3 = 15, R4 = 5, R5 = 10 Ω, V1 = 12 V, V2 = 6 V:

```
[ 15   −5    0 ] [I1]   [ 12]
[ −5   35  −10 ] [I2] = [  0]     →  I1 = 0.8182 A, I2 = 0.0545 A, I3 = −0.2182 A
[  0  −10   25 ] [I3]   [ −6]
```

Check: current in R4 = I1 − I2 = 0.7636 A; in R5 = I2 − I3 = 0.2727 A.

---

## 10. What the experiments show

Run them in the **Experiments** tab (or see `docs/TEST_RESULTS.md`).

- **Dense random systems:** time grows close to n³ for the three direct methods. At n = 200 our
  run gave Gauss ≈ 54 ms, Gauss–Jordan ≈ 111 ms, inversion ≈ 300 ms, matching the expected
  ratio of about 1 : 1.5 : 3. Inversion also has the largest residual.
- **Tridiagonal (sparse, diagonally dominant):** Jacobi and Gauss–Seidel converge in a fixed
  number of iterations (19 and 12) whatever the size, because ρ(T) stays near 0.5 and 0.25.
  Elimination also runs closer to n² than n³ here (measured ≈ n^1.8), because zero multipliers are skipped.
- **Hilbert (ill-conditioned):** see section 8. The forward error grows quickly with n,
  and by n = 12 the matrix is numerically singular at double precision.
- **Initial guess:** on the 50 × 50 tridiagonal system, starting from zero takes 19 (Jacobi) and
  12 (Gauss–Seidel) iterations; starting from 1000 takes 29 and 19; starting from the exact answer
  (ones) takes 0. For divergent systems (ρ > 1) no starting vector helps.
