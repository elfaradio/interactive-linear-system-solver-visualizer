// Matrix Inversion method (Lecture 7: x = A⁻¹ b, "Gauss-Jordan Matrix Inversion Method").
//   1. make [A | I]
//   2. Gauss–Jordan with partial pivoting until it becomes [I | A⁻¹]
//   3. x = A⁻¹ · b
// (The cofactor formula A⁻¹ = adj(A) / det A gives the same matrix but only suits small n.)
import { fmt } from './matrix';
import { copyOf } from './steps';
export function matrixInversion(A, b, mode = 'full') {
    const n = A.length;
    // ---- [A | I] ----
    const a = [];
    for (let i = 0; i < n; i++) {
        a.push([]);
        for (let j = 0; j < n; j++)
            a[i].push(A[i][j]);
        for (let j = 0; j < n; j++)
            a[i].push(i === j ? 1 : 0);
    }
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
    const w = 2 * n; // width of [A | I]
    saveMajor({ kind: 'start', note: 'Start with [A | I]' });
    for (let i = 0; i < n; i++) {
        // partial pivoting
        let pv = i;
        for (let k = i + 1; k < n; k++) {
            if (Math.abs(a[k][i]) > Math.abs(a[pv][i]))
                pv = k;
        }
        if (Math.abs(a[pv][i]) <= tol) {
            saveMajor({ kind: 'error', note: 'A is singular — the inverse does not exist', pivot: [i, i] });
            return { ok: false, x: null, steps, swaps, error: 'Matrix is singular: inverse does not exist', flops, final: a, inverse: null };
        }
        save({ kind: 'pivot', note: `Pivot for column ${i + 1}: ${fmt(a[pv][i])} (row ${pv + 1})`, pivot: [pv, i] });
        if (pv !== i) {
            for (let j = 0; j < w; j++) {
                const t = a[i][j];
                a[i][j] = a[pv][j];
                a[pv][j] = t;
            }
            swaps.push([i, pv]);
            save({ kind: 'swap', note: `Swap R${i + 1} ↔ R${pv + 1}`, rows: [i, pv], pivot: [i, i] });
        }
        // normalize pivot row
        const p = a[i][i];
        const ncells = [];
        for (let j = 0; j < w; j++) {
            a[i][j] = a[i][j] / p;
            ncells.push([i, j]);
        }
        flops += w;
        save({ kind: 'normalize', note: `R${i + 1} → R${i + 1} ÷ ${fmt(p)}`, rows: [i], pivot: [i, i], cells: ncells });
        // eliminate in all other rows
        for (let k = 0; k < n; k++) {
            if (k !== i) {
                const m = a[k][i];
                if (m === 0)
                    continue;
                const cells = [];
                for (let j = 0; j < w; j++) {
                    a[k][j] = a[k][j] - m * a[i][j];
                    cells.push([k, j]);
                }
                flops += 2 * w;
                a[k][i] = 0;
                save({ kind: 'eliminate', note: `R${k + 1} → R${k + 1} − (${fmt(m)}) × R${i + 1}`, rows: [k, i], pivot: [i, i], cells, multiplier: m });
            }
        }
        saveColumn({ kind: 'eliminate', note: `Column ${i + 1} reduced`, pivot: [i, i] });
    }
    // ---- read A⁻¹ from the right half ----
    const inv = [];
    for (let i = 0; i < n; i++) {
        inv.push([]);
        for (let j = 0; j < n; j++)
            inv[i].push(a[i][n + j]);
    }
    // ---- x = A⁻¹ · b ----
    const x = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
            x[i] += inv[i][j] * b[j];
        }
    }
    flops += 2 * n * n;
    saveMajor({ kind: 'done', note: `Inverse found. x = A⁻¹ b → [${x.map((v) => fmt(v)).join(', ')}]`, x: x.slice() });
    return { ok: true, x, steps, swaps, flops, final: a, inverse: inv };
}
/** Inverse only (used for the condition number). Returns null if A is singular. */
export function invert(A) {
    return matrixInversion(A, new Array(A.length).fill(0), 'none').inverse;
}
