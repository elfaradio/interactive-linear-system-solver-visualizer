// Basic matrix / vector helpers. Everything is hand-written (no math libraries).
// Storage format: dense, row-major arrays of JavaScript numbers (IEEE-754 double precision).
/** Machine epsilon for double precision. */
export const EPS = 2.220446049250313e-16;
export function zerosVec(n) {
    const v = new Array(n);
    for (let i = 0; i < n; i++)
        v[i] = 0;
    return v;
}
export function zerosMat(r, c) {
    const M = new Array(r);
    for (let i = 0; i < r; i++)
        M[i] = zerosVec(c);
    return M;
}
export function identity(n) {
    const I = zerosMat(n, n);
    for (let i = 0; i < n; i++)
        I[i][i] = 1;
    return I;
}
export function copyVec(v) {
    return v.slice();
}
export function copyMat(A) {
    const B = new Array(A.length);
    for (let i = 0; i < A.length; i++)
        B[i] = A[i].slice();
    return B;
}
/** y = A x */
export function matVec(A, x) {
    const n = A.length;
    const y = zerosVec(n);
    for (let i = 0; i < n; i++) {
        const row = A[i];
        let s = 0;
        for (let j = 0; j < row.length; j++)
            s += row[j] * x[j];
        y[i] = s;
    }
    return y;
}
/** C = A B */
export function matMul(A, B) {
    const r = A.length, k = B.length, c = B[0].length;
    const C = zerosMat(r, c);
    for (let i = 0; i < r; i++) {
        for (let p = 0; p < k; p++) {
            const a = A[i][p];
            if (a === 0)
                continue;
            for (let j = 0; j < c; j++)
                C[i][j] += a * B[p][j];
        }
    }
    return C;
}
export function transpose(A) {
    const r = A.length, c = A[0].length;
    const T = zerosMat(c, r);
    for (let i = 0; i < r; i++)
        for (let j = 0; j < c; j++)
            T[j][i] = A[i][j];
    return T;
}
export function subVec(a, b) {
    const r = zerosVec(a.length);
    for (let i = 0; i < a.length; i++)
        r[i] = a[i] - b[i];
    return r;
}
/** Infinity norm of a vector: max |v_i| */
export function normInfVec(v) {
    let m = 0;
    for (let i = 0; i < v.length; i++) {
        const a = Math.abs(v[i]);
        if (a > m || Number.isNaN(a))
            m = a;
    }
    return m;
}
/** Infinity norm of a matrix: max absolute row sum */
export function normInfMat(A) {
    let m = 0;
    for (let i = 0; i < A.length; i++) {
        let s = 0;
        for (let j = 0; j < A[i].length; j++)
            s += Math.abs(A[i][j]);
        if (s > m)
            m = s;
    }
    return m;
}
/** [A | b] */
export function augment(A, b) {
    const M = new Array(A.length);
    for (let i = 0; i < A.length; i++)
        M[i] = [...A[i], b[i]];
    return M;
}
/**
 * Scale-aware tolerance used for numerical rank and near-zero pivots:
 *   tol = 10 · max(rows, cols) · eps · ||M||∞
 * A pivot with |pivot| <= tol is treated as zero.
 */
export function scaleTol(M) {
    const rows = M.length, cols = M[0]?.length ?? 0;
    const nrm = normInfMat(M);
    return 10 * Math.max(rows, cols) * EPS * (nrm > 0 ? nrm : 1);
}
export function isFiniteVec(v) {
    for (let i = 0; i < v.length; i++)
        if (!Number.isFinite(v[i]))
            return false;
    return true;
}
export function swapRows(M, i, j) {
    const t = M[i];
    M[i] = M[j];
    M[j] = t;
}
/** Short number formatting for display. */
export function fmt(x, digits = 4) {
    if (x === null || x === undefined)
        return "—";
    if (Number.isNaN(x))
        return "NaN";
    if (!Number.isFinite(x))
        return x > 0 ? "∞" : "−∞";
    if (x === 0)
        return "0";
    const a = Math.abs(x);
    if (a >= 1e5 || a < 1e-4)
        return x.toExponential(2).replace("e+", "e");
    const s = x.toFixed(digits);
    // trim trailing zeros
    const t = s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
    return t === "-0" ? "0" : t;
}
/** Short time formatting: µs (< 0.01 ms) or ms. */
export function formatTime(ms) {
    if (ms === null || ms === undefined || !Number.isFinite(ms))
        return "—";
    if (ms < 0.01)
        return `${(ms * 1000).toFixed(2)} µs`;
    return `${fmt(ms, 3)} ms`;
}
