// Solves Ax = b with Gaussian elimination and partial pivoting.
import { fmt } from './matrix';
import { copyOf } from './steps';
export function gaussElimination(A, b, mode = 'full') {
    const n = A.length;
    // Build the augmented matrix.
    const a = [];
    for (let i = 0; i < n; i++) {
        a.push([]);
        for (let j = 0; j < n; j++)
            a[i].push(A[i][j]);
        a[i].push(b[i]);
    }
    // Set the threshold for treating a pivot as zero.
    let norm = 0;
    for (let i = 0; i < n; i++) {
        let s = 0;
        for (let j = 0; j < n; j++)
            s += Math.abs(A[i][j]);
        if (s > norm)
            norm = s;
    }
    const tol = 10 * n * 2.220446049250313e-16 * (norm > 0 ? norm : 1);
    // Save steps for the animation when requested.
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
    // Eliminate entries below each pivot.
    for (let i = 0; i < n; i++) {
        // Move the largest available pivot into place.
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
        // Swap rows if needed.
        if (pv !== i) {
            for (let j = 0; j <= n; j++) {
                const t = a[i][j];
                a[i][j] = a[pv][j];
                a[pv][j] = t;
            }
            swaps.push([i, pv]);
            save({ kind: 'swap', note: `Swap R${i + 1} ↔ R${pv + 1}`, rows: [i, pv], pivot: [i, i] });
        }
        // Clear entries below the pivot.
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
            a[k][i] = 0;
            save({ kind: 'eliminate', note: `R${k + 1} → R${k + 1} − (${fmt(m)}) × R${i + 1}`, rows: [k, i], pivot: [i, i], cells, multiplier: m });
        }
        saveColumn({ kind: 'eliminate', note: `Column ${i + 1} eliminated${pv !== i ? ` (swapped R${i + 1} ↔ R${pv + 1})` : ''}`, pivot: [i, i] });
    }
    // Solve from the last row upward.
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
