# Linear System Solver and Visualizer

CSE 4746 Numerical Methods Lab · Project 03 · International Islamic University Chittagong

An interactive web app that solves **Ax = b** with six methods written from scratch:
Gaussian elimination (partial pivoting), Gauss–Jordan, matrix inversion, Cramer's rule, Jacobi and Gauss–Seidel.
It animates every step, checks whether the system has a unique solution, compares the methods,
and runs size / conditioning / initial-guess experiments.

No math library is used anywhere. Each algorithm is written as plain, direct loops (the same
style as a lab-assignment program): pivot search, row swap, elimination, back substitution.
React is used only to draw the interface; every chart is hand-drawn SVG.

---

## 1. Running it

### Option A: just open it (no install)
Double-click `dist-standalone/LinearSystemSolver.html`. It works offline in any modern browser
(Chrome, Edge, Firefox).

### Option B: from source
Requires Node.js 18 or newer.

```bash
npm install
npm run dev          # opens the app at http://localhost:5173
npm test             # runs every test case, writes docs/TEST_RESULTS.md
npm run build        # production build into dist/
npm run standalone   # rebuilds the single-file HTML in dist-standalone/
```

---

## 2. How to use it

### System panel (left)
- **Examples**: every test case from section 4 of the brief, the worked examples from Lecture 7,
  and the circuit example.
- **Size − / +**: change n (1 to 10 in the editor). Type values straight into the cells.
  The shaded last column is **b**. Fractions such as `1/3` are allowed.
- **Random**: a random diagonally dominant system of the current size.
- **Import CSV / Export CSV**: see input format below.
- **Generate**: Hilbert, tridiagonal (4, −1), random dense, or random diagonally dominant systems
  of any size from 2 to 500. These use x\* = all ones and b = A·x\*, so the exact answer is known.
- **Status**: unique / no solution / infinitely many, rank of A and [A | b], condition number,
  warnings for ill-conditioned or nearly singular systems, and a suggested method.

### Solve tab
1. Pick a method.
2. For Jacobi / Gauss–Seidel, set the initial guess (blank = zeros; one number = same value for
   all), tolerances and max iterations. Diagonal dominance and the spectral radius are shown,
   which tells you whether the iteration will converge.
3. Press **Solve**, then use **Start / Pause / Resume**, **previous / next step**, **jump to end**,
   **reset**, the **speed** slider, or drag the progress bar.
4. The result appears at the end: solution, residual, relative residual, backward error, forward
   error (when the exact answer is known), computation time and estimated memory.
5. For 2×2 systems a graph shows the two lines.
6. For singular systems the app shows the classification instead of a fake answer:
   the general solution `x = x0 + t·v` (infinitely many) or the least-squares best fit
   (no solution), clearly marked as **not** an exact solution.

Highlights in the step view: **amber** = pivot, **green** = changed cells, **blue** = swapped rows,
**purple** = pivot row. Systems larger than 10 are shown as a heatmap, with one step per column.

### Compare tab
Runs all six methods on the same system with the same initial guess and tolerances.
Shows a table, time and residual bar charts, and exports CSV / PNG.

### Experiments tab
- **Size experiment**: choose a matrix type and sizes. Plots time vs n and forward error vs n on
  log–log axes, and compares the observed growth of time with the theoretical cost.
- **Initial guess**: Jacobi and Gauss–Seidel from zero, ones, random and far starting vectors.

### Circuit tab
A 3-loop resistor circuit. Change the resistors or voltages and the loop currents update.
**Open in Solve** loads the circuit's system so you can watch it being solved step by step.

### Exports
| What | Where |
|---|---|
| Solution vector | Result card → *Solution CSV* |
| Iteration history | Result card → *Iterations CSV* |
| Comparison table | Compare → *Table CSV* |
| Experiment results | Experiments → *Results CSV*, *CSV* |
| Charts and graph | *PNG* button on every chart |
| The system itself | System panel → *Export CSV* |

---

## 3. Input format (CSV)

One equation per line: the n coefficients followed by b, separated by commas, semicolons,
tabs or spaces. Lines starting with `#` are ignored.

```
# 4x + y = 6
# 2x + 3y = 8
4,1,6
2,3,8
```

Validation rejects: wrong number of values on a line, empty cells, text that is not a number,
and non-finite values (for example `1e400`). The first problem is reported with its position,
for example "Not a number at a12".

---

## 4. Project structure

```
src/
  core/                 numerical code (no UI, no libraries)
    matrix.ts           dense matrix helpers, norms, scale-aware tolerance
    validate.ts         input parsing and validation, CSV
    classify.ts         numerical rank, unique / none / infinite, condition number
    gauss.ts            Gaussian elimination with partial pivoting
    gaussJordan.ts      Gauss–Jordan / RREF with pivoting
    inverse.ts          inverse by Gauss–Jordan on [A | I], x = A⁻¹ b
    cramer.ts           determinant by elimination, Cramer's rule x_i = D_i / D
    iterative.ts        jacobi() and gaussSeidel(), each a plain loop
    convergence.ts      diagonal dominance, row reordering, spectral radius
    metrics.ts          residual, relative residual, forward and backward error
    special.ts          parametric solution, least squares
    generators.ts       test systems, Hilbert, tridiagonal, random, circuit
    steps.ts            step records used by the animation
    solve.ts            method runner, timing, memory estimate, comparison, suggestion
  report/export.ts      CSV and PNG export
  ui/                   React components (input, step player, plots, tabs)
tests/run.ts            all test cases → docs/TEST_RESULTS.md
docs/METHODS.md         theory, formulas, worked examples, design notes
docs/TEST_RESULTS.md    latest test output
```

The numerical code never imports the UI. Each solver records its steps as plain data, and the
interface only replays that list, so the maths can be tested on its own (`npm test`).

---

## 5. Design choices

- **Web app (React + TypeScript)**: runs anywhere without installing Python or a compiler, and
  makes smooth animation easy. TypeScript catches mistakes in the numerical code.
- **Double precision**: JavaScript numbers are IEEE-754 doubles, as the brief requires.
- **Dense storage**: `number[][]`, row-major. Simple and fine up to n ≈ 500 in a browser.
  Sparse matrices (the tridiagonal test) are stored densely, but the elimination skips
  zero multipliers, so tridiagonal systems run much faster than dense ones (see experiments).
- **Infinity norm** everywhere, as recommended.
- **Scale-aware tolerance**: a pivot is treated as zero when
  `|pivot| ≤ 10 · max(rows, cols) · ε · ||A||∞` (ε = 2.22 × 10⁻¹⁶).
- **Timing** is measured with `performance.now()` on separate runs that do not record steps or draw
  anything. Fast solves are repeated in batches of at least 10 ms; the median of 5 batches is reported.
- **Memory** is **estimated** from the arrays each method allocates (8 bytes per number);
  browsers do not offer a reliable per-call memory measurement.

## 6. Limitations

- Size limits: cell editor up to 10 × 10, generated / imported systems up to 500 × 500.
  Cramer's rule is limited to n ≤ 60 because it needs n + 1 determinants (Lecture 7: not for large systems).
  Matrix inversion at n = 500 takes several seconds.
- The spectral radius is estimated with the power method (n ≤ 150) and is an estimate.
- Forward error needs a known exact solution; for typed-in systems it shows "unknown".
- Least squares uses the normal equations, which square the condition number; it is meant for
  small inconsistent systems.
- Long computations run on the main thread, so the page pauses briefly for very large systems.

## 7. External libraries and their roles

| Library | Role |
|---|---|
| React, React DOM | drawing the user interface only |
| Vite, @vitejs/plugin-react, esbuild | development server and bundling |
| TypeScript, tsx | type checking and running the tests |

No library is used for any numerical algorithm, chart or file format.
