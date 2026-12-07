// Gauss–Jordan Elimination (Lecture 7).
//   for each column i:
//     1. partial pivoting: bring the largest |a[k][i]| (k >= i) to row i
//     2. normalize the pivot row:   R_i = R_i / a[i][i]
//     3. eliminate in EVERY other row (above and below):   R_k = R_k − a[k][i] · R_i
//   At the end the left part is the identity, so x is the last column. No back substitution.
import { fmt } from './matrix';
import { copyOf } from './steps';
export function gaussJordan(A, b, mode = 'full') {
    const n = A.length;
    // ---- augmented matrix [A | b] ----
    const a = [];
    for (let i = 0; i < n; i++) {
        a.push([]);
        for (let j = 0; j < n; j++)
            a[i].push(A[i][j]);
        a[i].push(b[i]);
    }
    // ---- tolerance for a "zero" pivot ----
    let norm = 0;
    for (let i = 0; i < n; i++) {
        let s = 0;
        for (let j = 0; j < n; j++)
            s += Math.abs(A[i][j]);
        if (s > norm)
            norm = s;
    }
    const tol = 10 * n * 2.220446049250313e-16 * (norm > 0 ? norm : 1);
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
    for (let i = 0; i < n; i++) {
        // partial pivoting
        let pv = i;
        for (let k = i + 1; k < n; k++) {
            if (Math.abs(a[k][i]) > Math.abs(a[pv][i]))
                pv = k;
        }
        if (Math.abs(a[pv][i]) <= tol) {
            saveMajor({ kind: 'error', note: `Zero pivot in column ${i + 1} — no unique solution`, pivot: [i, i] });
            return { ok: false, x: null, steps, swaps, error: 'Zero pivot: matrix is singular', flops, final: a };
        }
        save({ kind: 'pivot', note: `Pivot for column ${i + 1}: ${fmt(a[pv][i])} (row ${pv + 1})`, pivot: [pv, i] });
        if (pv !== i) {
            for (let j = 0; j <= n; j++) {
                const t = a[i][j];
                a[i][j] = a[pv][j];
                a[pv][j] = t;
            }
            swaps.push([i, pv]);
            save({ kind: 'swap', note: `Swap R${i + 1} ↔ R${pv + 1}`, rows: [i, pv], pivot: [i, i] });
        }
        // normalize the pivot row
        const p = a[i][i];
        const ncells = [];
        for (let j = 0; j <= n; j++) {
            a[i][j] = a[i][j] / p;
            ncells.push([i, j]);
        }
        flops += n + 1;
        save({ kind: 'normalize', note: `R${i + 1} → R${i + 1} ÷ ${fmt(p)}`, rows: [i], pivot: [i, i], cells: ncells });
        // eliminate column i from all other rows
        for (let k = 0; k < n; k++) {
            if (k !== i) {
                const m = a[k][i];
                if (m === 0)
                    continue;
                const cells = [];
                for (let j = 0; j <= n; j++) {
                    a[k][j] = a[k][j] - m * a[i][j];
                    cells.push([k, j]);
                }
                flops += 2 * (n + 1);
                a[k][i] = 0;
                save({ kind: 'eliminate', note: `R${k + 1} → R${k + 1} − (${fmt(m)}) × R${i + 1}`, rows: [k, i], pivot: [i, i], cells, multiplier: m });
            }
        }
        saveColumn({ kind: 'eliminate', note: `Column ${i + 1} reduced${pv !== i ? ` (swapped R${i + 1} ↔ R${pv + 1})` : ''}`, pivot: [i, i] });
    }
    // x is the last column
    const x = [];
    for (let i = 0; i < n; i++)
        x.push(a[i][n]);
    saveMajor({ kind: 'done', note: 'Left side is the identity — read x from the last column', x: x.slice() });
    return { ok: true, x, steps, swaps, flops, final: a };
}
