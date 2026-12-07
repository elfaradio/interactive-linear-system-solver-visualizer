// Optional extensions (section 5 of the brief):
//  • Parametric solution for consistent rank-deficient systems:  x = x0 + t1·v1 + t2·v2 + …
//  • Least-squares solution for inconsistent systems (normal equations AᵀA x = Aᵀb),
//    choosing the minimum-norm solution when AᵀA is itself singular.
// Both are built on our own Gauss–Jordan / Gaussian elimination code.
import { matVec, normInfVec, subVec, transpose, matMul, zerosVec } from './matrix';
import { solveGauss } from './gauss';
/**
 * Reduced row echelon form of [A | b] (Gauss–Jordan that skips columns with no pivot).
 * Columns without a pivot are the free variables.
 */
function rrefAugmented(A, b) {
    const rows = A.length, n = A[0].length;
    const a = [];
    for (let i = 0; i < rows; i++)
        a.push([...A[i], b[i]]);
    let norm = 0;
    for (let i = 0; i < rows; i++) {
        let s = 0;
        for (let j = 0; j < n; j++)
            s += Math.abs(A[i][j]);
        if (s > norm)
            norm = s;
    }
    const tol = 10 * Math.max(rows, n) * 2.220446049250313e-16 * (norm > 0 ? norm : 1);
    const pivotCols = [];
    let r = 0; // current pivot row
    for (let c = 0; c < n && r < rows; c++) {
        let pv = r;
        for (let k = r + 1; k < rows; k++)
            if (Math.abs(a[k][c]) > Math.abs(a[pv][c]))
                pv = k;
        if (Math.abs(a[pv][c]) <= tol) {
            for (let k = r; k < rows; k++)
                a[k][c] = 0; // no pivot: free variable
            continue;
        }
        for (let j = 0; j <= n; j++) {
            const t = a[r][j];
            a[r][j] = a[pv][j];
            a[pv][j] = t;
        }
        const p = a[r][c];
        for (let j = 0; j <= n; j++)
            a[r][j] = a[r][j] / p;
        for (let k = 0; k < rows; k++) {
            if (k !== r) {
                const m = a[k][c];
                for (let j = 0; j <= n; j++)
                    a[k][j] = a[k][j] - m * a[r][j];
            }
        }
        pivotCols.push(c);
        r++;
    }
    return { R: a, pivotCols };
}
/** General solution of a consistent system from the RREF of [A | b]. */
export function parametricSolution(A, b) {
    const n = A[0].length;
    const { R, pivotCols } = rrefAugmented(A, b);
    const free = [];
    for (let c = 0; c < n; c++)
        if (!pivotCols.includes(c))
            free.push(c);
    const x0 = zerosVec(n);
    pivotCols.forEach((c, r) => { x0[c] = R[r][n]; });
    const dirs = free.map((f) => {
        const v = zerosVec(n);
        v[f] = 1;
        pivotCols.forEach((c, r) => { v[c] = -R[r][f]; });
        return v;
    });
    return { x0, dirs, free };
}
export function leastSquares(A, b) {
    const At = transpose(A);
    const N = matMul(At, A);
    const c = matVec(At, b);
    let x = solveGauss(N, c);
    let minimumNorm = false;
    if (!x) {
        // Normal equations are always consistent; take the solution with the smallest ||x||:
        // x = x0 + V t, with (VᵀV) t = −Vᵀ x0
        const p = parametricSolution(N, c);
        const V = p.dirs; // vectors
        const k = V.length;
        const G = [];
        const h = [];
        for (let i = 0; i < k; i++) {
            G.push([]);
            for (let j = 0; j < k; j++) {
                let s = 0;
                for (let t = 0; t < p.x0.length; t++)
                    s += V[i][t] * V[j][t];
                G[i].push(s);
            }
            let s = 0;
            for (let t = 0; t < p.x0.length; t++)
                s -= V[i][t] * p.x0[t];
            h.push(s);
        }
        const tvec = solveGauss(G, h) ?? zerosVec(k);
        x = p.x0.slice();
        for (let i = 0; i < k; i++)
            for (let t = 0; t < x.length; t++)
                x[t] += tvec[i] * V[i][t];
        minimumNorm = true;
    }
    return { x, residual: normInfVec(subVec(b, matVec(A, x))), minimumNorm };
}
