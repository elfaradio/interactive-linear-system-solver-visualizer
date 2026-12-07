// Cramer's Rule (Lecture 7).
//   D   = det(A)                      — must not be 0
//   D_i = det(A with column i replaced by b)
//   x_i = D_i / D
// Determinants are found by elimination with partial pivoting:
//   det = (product of the pivots) × (−1)^(number of row swaps)
// Lecture 7: "one would not use Cramer's rule to solve a large system", so it is limited to n ≤ 60.
import { fmt } from "./matrix";
import { copyOf } from "./steps";
export const MAX_CRAMER_N = 60;
/**
 * Determinant by Gaussian elimination with partial pivoting.
 * A pivot with |pivot| <= tol counts as zero (then det = 0).
 */
export function determinant(M, tol = 0) {
    const n = M.length;
    const a = [];
    for (let i = 0; i < n; i++)
        a.push(M[i].slice());
    let det = 1;
    for (let i = 0; i < n; i++) {
        let pv = i;
        for (let k = i + 1; k < n; k++) {
            if (Math.abs(a[k][i]) > Math.abs(a[pv][i]))
                pv = k;
        }
        if (Math.abs(a[pv][i]) <= tol)
            return 0;
        if (pv !== i) {
            for (let j = 0; j < n; j++) {
                const t = a[i][j];
                a[i][j] = a[pv][j];
                a[pv][j] = t;
            }
            det = -det; // a row swap changes the sign
        }
        det = det * a[i][i];
        for (let k = i + 1; k < n; k++) {
            const m = a[k][i] / a[i][i];
            for (let j = i; j < n; j++) {
                a[k][j] = a[k][j] - m * a[i][j];
            }
        }
    }
    return det;
}
export function cramer(A, b, mode = "full") {
    const n = A.length;
    const steps = [];
    const save = (M, s) => {
        if (mode === "full")
            steps.push({ ...s, M: copyOf(M) });
    };
    const saveMajor = (M, s) => {
        if (mode !== "none")
            steps.push({ ...s, M: copyOf(M) });
    };
    // [A | b] for the first picture
    const ab = [];
    for (let i = 0; i < n; i++)
        ab.push([...A[i], b[i]]);
    saveMajor(ab, { kind: "start", note: "Start with A and b" });
    if (n > MAX_CRAMER_N) {
        return {
            ok: false,
            x: null,
            steps,
            swaps: [],
            error: `Cramer's rule is limited to n ≤ ${MAX_CRAMER_N} (it needs n + 1 determinants)`,
            flops: 0,
            final: ab,
        };
    }
    // tolerance for a "zero" pivot (same rule as Gaussian elimination): 10 · n · eps · ||A||∞
    let norm = 0;
    for (let i = 0; i < n; i++) {
        let s = 0;
        for (let j = 0; j < n; j++)
            s += Math.abs(A[i][j]);
        if (s > norm)
            norm = s;
    }
    const tol = 10 * n * 2.220446049250313e-16 * (norm > 0 ? norm : 1);
    // ---- D = det(A) ----
    const D = determinant(A, tol);
    let flops = (2 / 3) * n * n * n;
    const Acells = [];
    save(A, { kind: "det", note: `D = det(A) = ${fmt(D)}`, cells: Acells });
    if (D === 0) {
        saveMajor(A, {
            kind: "error",
            note: "D = 0 — no unique solution (no solution or infinitely many)",
        });
        return {
            ok: false,
            x: null,
            steps,
            swaps: [],
            error: "Determinant is zero: no unique solution",
            flops,
            final: A,
        };
    }
    // ---- D_i: replace column i with b ----
    const x = new Array(n).fill(0);
    const known = new Array(n).fill(null);
    let last = A;
    for (let c = 0; c < n; c++) {
        const Ai = [];
        for (let i = 0; i < n; i++) {
            Ai.push([]);
            for (let j = 0; j < n; j++)
                Ai[i].push(j === c ? b[i] : A[i][j]);
        }
        const cells = [];
        for (let i = 0; i < n; i++)
            cells.push([i, c]);
        save(Ai, {
            kind: "replace",
            note: `Replace column ${c + 1} with b`,
            cells,
            rows: [],
        });
        const Di = determinant(Ai);
        flops += (2 / 3) * n * n * n + 1;
        x[c] = Di / D;
        known[c] = x[c];
        save(Ai, {
            kind: "det",
            note: `D${c + 1} = ${fmt(Di)}  →  x${c + 1} = D${c + 1} / D = ${fmt(x[c])}`,
            cells,
            x: known.slice(),
        });
        last = Ai;
    }
    saveMajor(mode === "full" ? last : A, {
        kind: "done",
        note: "Done — every x found as D_i / D",
        x: known.slice(),
    });
    return { ok: true, x, steps, swaps: [], flops, final: A };
}
