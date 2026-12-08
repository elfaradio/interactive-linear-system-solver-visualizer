# Linear System Solver and Visualizer

CSE 4746 Numerical Methods Lab · Project 03 · International Islamic University Chittagong

An interactive web app that solves **Ax = b** with six methods written from scratch:
Gaussian elimination (partial pivoting), Gauss–Jordan, matrix inversion, Cramer's rule, Jacobi and Gauss–Seidel.
It visualizes solver steps where practical, checks whether the system has a unique solution,
compares the methods, and runs size / conditioning / initial-guess experiments.

No math library is used anywhere. Each algorithm is written as plain, direct loops (the same
style as a lab-assignment program): pivot search, row swap, elimination and back substitution.
React handles the interface and interaction; every chart is drawn as SVG.

---

## 1. Running it

### Run from source
Requires Node.js 18 or newer.

```bash
npm install
npm run dev          # starts the app at http://localhost:5173
npm test             # runs every test case, writes docs/TEST_RESULTS.md
npm run build        # production build into dist/
```

### Production build and deployment
`npm run build` creates the deployable static site in `dist/`. To check that build locally,
run `npm run preview`. For Vercel, use `npm run build` as the build command and `dist` as the
output directory (Vercel usually detects these settings automatically). `dist/` is generated
output and is ignored by Git; Vercel creates it during deployment from the source files.

---

## 2. How to use it

### System panel (left)
- **Examples**: every test case from section 4 of the brief and the circuit example.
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
   all), tolerances and max iterations. Diagonal dominance and, when available, an estimated
   spectral radius are shown to help assess convergence.
3. Press **Solve**, then use **Start / Pause / Resume**, **previous / next step**, **jump to end**,
   **reset**, the **speed** slider, or drag the progress bar.
4. The graph and any special classification appear after you press **Solve**. The result appears
   at the end: solution, residual, relative residual, backward error, forward
   error (when the exact answer is known), computation time and estimated memory.
5. For 2×2 systems, the two-line graph appears after solving; iterative methods also animate their
   guesses on the graph as well as in the step view.
6. For singular systems up to size 60, the app shows the classification instead of a fake answer:
   the general solution `x = x0 + t·v` (infinitely many) or the least-squares best fit
   (no solution), clearly marked as **not** an exact solution. Larger systems are classified
   without computing these additional results.

Highlights in the step view: **amber** = pivot, **green** = changed cells, **blue** = swapped rows,
**purple** = pivot row. Systems larger than 10 are shown as a heatmap. For direct methods, steps
are summarized as one step per column above size 8; animation is skipped above size 60.

### Compare tab
Runs all six methods on the same system; the iterative methods share the initial guess and
tolerances from the Solve tab.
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
| Experiment results | Experiments → size *Results CSV* or initial-guess *CSV* |
| Charts and 2×2 graph | *PNG* button where available |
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
  App.jsx, main.jsx     React app and entry point
  styles.css            application styles
  core/                 numerical code (plain JavaScript, no UI dependencies)
    matrix.js           dense matrix helpers, norms, scale-aware tolerance
    validate.js         input parsing and validation, CSV
    classify.js         numerical rank, solution classification, condition number
    gauss.js            Gaussian elimination with partial pivoting
    gaussJordan.js      Gauss–Jordan / RREF with pivoting
    inverse.js          inverse by Gauss–Jordan on [A | I], x = A⁻¹ b
    cramer.js           determinant by elimination and Cramer's rule
    iterative.js        Jacobi and Gauss–Seidel iterations
    convergence.js      diagonal dominance, row reordering, spectral-radius estimate
    metrics.js          residual, relative residual, forward and backward error
    special.js          parametric solution and least squares
    generators.js       test systems, Hilbert, tridiagonal, random, circuit
    steps.js            step records used by the animation
    solve.js            method runner, timing, memory estimate, comparison, suggestion
  report/export.js      CSV and PNG export
  ui/                   React components (input, step player, plots, tabs)
tests/run.js            all test cases → docs/TEST_RESULTS.md
docs/METHODS.md         theory, formulas, worked examples, design notes
docs/TEST_RESULTS.md    test output generated by npm test
```

The numerical code never imports the UI. Each solver records its steps as plain data, and the
interface only replays that list, so the maths can be tested on its own (`npm test`).

---

## 5. Design choices

- **Web app (React + JavaScript)**: runs in a browser without installing Python or a compiler.
  React handles the interface; the numerical methods are separate plain JavaScript modules.
- **Double precision**: JavaScript numbers are IEEE-754 doubles, as the brief requires.
- **Dense storage**: nested arrays of numbers, row-major. Simple and fine up to n ≈ 500 in a browser.
  Sparse matrices (the tridiagonal test) are stored densely, but the elimination skips
  zero multipliers, so tridiagonal systems run much faster than dense ones (see experiments).
- **Infinity norm** everywhere, as recommended.
- **Scale-aware tolerance**: a pivot is treated as zero when
  `|pivot| ≤ 10 · max(rows, cols) · ε · ||A||∞` (ε = 2.22 × 10⁻¹⁶).
- **Timing** is measured with `performance.now()` on separate runs that do not record steps or draw
  anything. Runs are repeated in batches of about 10 ms where practical, and the median of up to
  five batches is reported; very slow solves use fewer batches.
- **Memory** is **estimated** from the arrays each method allocates (8 bytes per number);
  browsers do not offer a reliable per-call memory measurement.

## 6. Limitations

- Size limits: cell editor up to 10 × 10, generated / imported systems up to 500 × 500.
  Cramer's rule is limited to n ≤ 60 because it needs n + 1 determinants (Lecture 7: not for large systems).
  Matrix inversion at n = 500 may take several seconds, depending on the device.
- The spectral radius is estimated with the power method (n ≤ 150) and is an estimate.
- Forward error needs a known exact solution; for typed-in systems it shows "unknown".
- Least squares uses the normal equations, which square the condition number; it is meant for
  small inconsistent systems.
- Long computations run on the main thread, so the page pauses briefly for very large systems.

## 7. External libraries and their roles

| Library | Role |
|---|---|
| React, React DOM | user interface and interaction |
| Vite, @vitejs/plugin-react | development server and production bundling |
| tsx | runs the test script |

No library is used for any numerical algorithm, chart or file format.
