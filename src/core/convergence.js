// Checks diagonal dominance and estimates convergence for Jacobi and Gauss–Seidel.
import { zerosMat, zerosVec, normInfVec } from './matrix';
export function diagonalDominance(A) {
    const n = A.length;
    let strict = true;
    for (let i = 0; i < n; i++) {
        let off = 0;
        for (let j = 0; j < n; j++)
            if (j !== i)
                off += Math.abs(A[i][j]);
        const d = Math.abs(A[i][i]);
        if (d < off)
            return 'none';
        if (d === off)
            strict = false;
    }
    return strict ? 'strict' : 'weak';
}
// Reorders rows to improve the diagonal and returns the selected row order.
export function diagonalRowOrder(A) {
    const n = A.length;
    const used = new Array(n).fill(false);
    const perm = new Array(n).fill(-1);
    // Assign columns with fewer nonzero entries first.
    const order = [...Array(n).keys()].sort((a, b) => {
        let ca = 0, cb = 0;
        for (let i = 0; i < n; i++) {
            if (A[i][a] !== 0)
                ca++;
            if (A[i][b] !== 0)
                cb++;
        }
        return ca - cb;
    });
    for (const c of order) {
        let best = -1, bestV = -1;
        for (let i = 0; i < n; i++) {
            if (used[i])
                continue;
            // Choose the row with the strongest relative entry in this column.
            let rowSum = 0;
            for (let j = 0; j < n; j++)
                rowSum += Math.abs(A[i][j]);
            const v = rowSum > 0 ? Math.abs(A[i][c]) / rowSum : 0;
            if (v > bestV) {
                bestV = v;
                best = i;
            }
        }
        perm[c] = best;
        used[best] = true;
    }
    return perm;
}
// Builds the matrix that describes one iteration.
export function iterationMatrix(A, method) {
    const n = A.length;
    for (let i = 0; i < n; i++)
        if (A[i][i] === 0)
            return null;
    const T = zerosMat(n, n);
    if (method === 'jacobi') {
        // Jacobi uses values from the previous iteration.
        for (let i = 0; i < n; i++)
            for (let j = 0; j < n; j++)
                if (i !== j)
                    T[i][j] = -A[i][j] / A[i][i];
        return T;
    }
    // Build each column using forward substitution.
    for (let col = 0; col < n; col++) {
        const t = zerosVec(n);
        for (let i = 0; i < n; i++) {
            let s = i < col ? -A[i][col] : 0; // Contribution from entries above the diagonal.
            for (let j = 0; j < i; j++)
                s -= A[i][j] * t[j];
            t[i] = s / A[i][i];
        }
        for (let i = 0; i < n; i++)
            T[i][col] = t[i];
    }
    return T;
}
// Estimates the spectral radius using repeated matrix-vector products.
export function spectralRadius(T, iters = 400) {
    const n = T.length;
    let v = zerosVec(n);
    // Use a fixed start vector so results are repeatable.
    let s = 12345;
    for (let i = 0; i < n; i++) {
        s = (s * 1103515245 + 12345) % 2147483648;
        v[i] = s / 2147483648 + 0.1;
    }
    let nv = normInfVec(v);
    for (let i = 0; i < n; i++)
        v[i] /= nv;
    let logSum = 0, count = 0;
    const warm = Math.floor(iters / 2);
    for (let k = 0; k < iters; k++) {
        const w = zerosVec(n);
        for (let i = 0; i < n; i++) {
            let t = 0;
            for (let j = 0; j < n; j++)
                t += T[i][j] * v[j];
            w[i] = t;
        }
        nv = normInfVec(w);
        if (nv === 0 || !Number.isFinite(nv))
            return nv === 0 ? 0 : Infinity;
        if (k >= warm) {
            logSum += Math.log(nv);
            count++;
        }
        for (let i = 0; i < n; i++)
            w[i] /= nv;
        v = w;
    }
    return Math.exp(logSum / count);
}
// Skip the spectral-radius estimate for large matrices.
export function convergenceInfo(A) {
    const n = A.length;
    const dominance = diagonalDominance(A);
    if (n > 150)
        return { dominance, rhoJacobi: null, rhoGaussSeidel: null };
    const Tj = iterationMatrix(A, 'jacobi');
    const Tg = iterationMatrix(A, 'gauss-seidel');
    return {
        dominance,
        rhoJacobi: Tj ? spectralRadius(Tj) : null,
        rhoGaussSeidel: Tg ? spectralRadius(Tg) : null,
    };
}
export function applyRowOrder(A, b, perm) {
    return { A: perm.map((p) => A[p].slice()), b: perm.map((p) => b[p]) };
}
