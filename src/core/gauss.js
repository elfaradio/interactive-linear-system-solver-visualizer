// Gaussian Elimination with partial pivoting (Lecture 7, "Gauss Elimination Method with Pivoting").
//   1. make the augmented matrix [A | b]
//   2. for each column i: find the row with the largest |a[k][i]| (k >= i) and swap it up
//   3. eliminate below the pivot:  R_k = R_k − m · R_i,   m = a[k][i] / a[i][i]
//   4. back substitution
import { fmt } from './matrix';
import { copyOf } from './steps';
export function gaussElimination(A, b, mode = 'full') {
    const n = A.length;
    // ---- augmented matrix [A | b] ----
    const a = [];
    for (let i = 0; i < n; i++) {
        a.push([]);
        for (let j = 0; j < n; j++)
            a[i].push(A[i][j]);
        a[i].push(b[i]);
    }
    // ---- tolerance for a "zero" pivot: 10 · n · eps · ||A||∞ ----
    let norm = 0;
    for (let i = 0; i < n; i++) {
        let s = 0;
        for (let j = 0; j < n; j++)
            s += Math.abs(A[i][j]);
        if (s > norm)
            norm = s;
    }
    const tol = 10 * n * 2.220446049250313e-16 * (norm > 0 ? norm : 1);
    // ---- step saving (for the animation) ----
    const steps = [];
    const save = (s) => { if (mode === 'full')
        steps.push({ ...s, M: copyOf(a) }); };
    const saveMajor = (s) => { if (mode !== 'none')
        steps.push({ ...s, M: copyOf(a) }); };
    const saveColumn = (s) => { if (mode === 'summary')
        steps.push({ ...s, M: copyOf(a) }); };
    const swaps = [];
    let flops = 0;
    saveMajor({ kind: 'start', note: 'Start with the augmented matrix [A | b]' });
    // ---- forward elimination ----
    for (let i = 0; i < n; i++) {
        // partial pivoting: largest |a[k][i]| in rows i..n-1
        let pv = i;
        for (let k = i + 1; k < n; k++) {
            if (Math.abs(a[k][i]) > Math.abs(a[pv][i]))
                pv = k;
        }
        if (Math.abs(a[pv][i]) <= tol) {
            saveMajor({ kind: 'error', note: `No usable pivot in column ${i + 1} — matrix is singular`, pivot: [i, i] });
            return { ok: false, x: null, steps, swaps, error: 'Zero pivot: matrix is singular or nearly singular', flops, final: a };
        }
        save({ kind: 'pivot', note: `Pivot for column ${i + 1}: ${fmt(a[pv][i])} (row ${pv + 1})`, pivot: [pv, i] });
        // swap rows i and pv
        if (pv !== i) {
            for (let j = 0; j <= n; j++) {
                const t = a[i][j];
                a[i][j] = a[pv][j];
                a[pv][j] = t;
            }
            swaps.push([i, pv]);
            save({ kind: 'swap', note: `Swap R${i + 1} ↔ R${pv + 1}`, rows: [i, pv], pivot: [i, i] });
        }
        // eliminate below the pivot
        for (let k = i + 1; k < n; k++) {
            const m = a[k][i] / a[i][i];
            flops += 1;
            if (m === 0)
                continue;
            const cells = [];
            for (let j = i; j <= n; j++) {
                a[k][j] = a[k][j] - m * a[i][j];
                cells.push([k, j]);
            }
            flops += 2 * (n + 1 - i);
            a[k][i] = 0; // exact zero under the pivot
            save({ kind: 'eliminate', note: `R${k + 1} → R${k + 1} − (${fmt(m)}) × R${i + 1}`, rows: [k, i], pivot: [i, i], cells, multiplier: m });
        }
        saveColumn({ kind: 'eliminate', note: `Column ${i + 1} eliminated${pv !== i ? ` (swapped R${i + 1} ↔ R${pv + 1})` : ''}`, pivot: [i, i] });
    }
    // ---- back substitution ----
    const x = new Array(n).fill(0);
    const known = new Array(n).fill(null);
    for (let i = n - 1; i >= 0; i--) {
        x[i] = a[i][n];
        for (let j = i + 1; j < n; j++) {
            x[i] = x[i] - a[i][j] * x[j];
        }
        x[i] = x[i] / a[i][i];
        flops += 2 * (n - i);
        known[i] = x[i];
        save({ kind: 'back', note: `Back substitution: x${i + 1} = ${fmt(x[i])}`, rows: [i], x: known.slice() });
    }
    saveMajor({ kind: 'done', note: 'Done — solution found', x: known.slice() });
    return { ok: true, x, steps, swaps, flops, final: a };
}
/** Plain solve without steps (used by least squares). Returns null if singular. */
export function solveGauss(A, b) {
    return gaussElimination(A, b, 'none').x;
}
