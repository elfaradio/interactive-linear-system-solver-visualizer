// Jacobi uses the previous iteration's values; Gauss–Seidel uses new values immediately.
// Both stop when the residual meets the absolute and relative tolerances.
import { applyRowOrder, diagonalRowOrder } from './convergence';
export const TERMINATION_TEXT = {
    'converged': 'Converged',
    'max-iterations': 'Iteration limit reached',
    'invalid-diagonal': 'Zero diagonal entry',
    'non-finite': 'Numbers overflowed (non-finite)',
    'diverging': 'Diverging',
    'stagnation': 'Stagnated',
};
const EPS = 2.220446049250313e-16;
// Measures the largest residual.
function residual(a, b, x) {
    const n = a.length;
    let r = 0;
    for (let i = 0; i < n; i++) {
        let s = b[i];
        for (let j = 0; j < n; j++)
            s -= a[i][j] * x[j];
        if (Math.abs(s) > r || Number.isNaN(s))
            r = Math.abs(s);
    }
    return r;
}
// Copies the input and prepares it for iteration.
function prepare(A, b, opts) {
    const n = A.length;
    let a = [];
    let bb = [];
    for (let i = 0; i < n; i++) {
        a.push(A[i].slice());
        bb.push(b[i]);
    }
    let norm = 0;
    for (let i = 0; i < n; i++) {
        let s = 0;
        for (let j = 0; j < n; j++)
            s += Math.abs(a[i][j]);
        if (s > norm)
            norm = s;
    }
    const small = 10 * n * EPS * (norm > 0 ? norm : 1);
    const badDiagonal = () => {
        for (let i = 0; i < n; i++)
            if (Math.abs(a[i][i]) <= small)
                return true;
        return false;
    };
    let rowOrder = null;
    if (opts.reorder && badDiagonal()) {
        rowOrder = diagonalRowOrder(a);
        const r = applyRowOrder(a, bb, rowOrder);
        a = r.A;
        bb = r.b;
    }
    // Find the largest value in b for the stopping test.
    let bnorm = 0;
    for (let i = 0; i < n; i++)
        if (Math.abs(bb[i]) > bnorm)
            bnorm = Math.abs(bb[i]);
    return { a, b: bb, rowOrder, bad: badDiagonal(), target: (opts.atol ?? 1e-6) + (opts.rtol ?? 1e-6) * bnorm };
}
// Jacobi iteration.
export function jacobi(A, bIn, opts = {}) {
    const n = A.length;
    const maxIter = opts.maxIter ?? 500;
    const keep = opts.keepVectors ?? n <= 50;
    const { a, b, rowOrder, bad, target } = prepare(A, bIn, opts);
    const x0 = opts.x0 ? opts.x0.slice() : new Array(n).fill(0); // old vector
    const x = new Array(n).fill(0); // new vector
    const history = [];
    let res = residual(a, b, x0);
    history.push({ k: 0, x: keep ? x0.slice() : null, change: NaN, residual: res });
    if (bad)
        return { method: 'jacobi', x: x0, iterations: 0, termination: 'invalid-diagonal', history, rowOrder, flops: 0 };
    if (res <= target)
        return { method: 'jacobi', x: x0, iterations: 0, termination: 'converged', history, rowOrder, flops: 0 };
    const res0 = res;
    let termination = 'max-iterations';
    let it = 0, flat = 0, flops = 0;
    while (it < maxIter) {
        it++;
        // Calculate every new value from the previous vector.
        for (let i = 0; i < n; i++) {
            let ss = b[i];
            for (let j = 0; j < n; j++) {
                if (i !== j)
                    ss -= a[i][j] * x0[j];
            }
            x[i] = ss / a[i][i];
        }
        // Measure the change and prepare for the next iteration.
        let change = 0;
        for (let i = 0; i < n; i++) {
            const d = Math.abs(x[i] - x0[i]);
            if (d > change || Number.isNaN(d))
                change = d;
            x0[i] = x[i];
        }
        res = residual(a, b, x);
        flops += 4 * n * n;
        history.push({ k: it, x: keep ? x.slice() : null, change, residual: res });
        // Check for convergence or failure.
        if (!Number.isFinite(res) || !Number.isFinite(change)) {
            termination = 'non-finite';
            break;
        }
        if (res <= target) {
            termination = 'converged';
            break;
        }
        if (it >= 5 && res > 1e8 * Math.max(res0, Number.MIN_VALUE)) {
            termination = 'diverging';
            break;
        }
        let xmax = 1;
        for (let i = 0; i < n; i++)
            if (Math.abs(x[i]) > xmax)
                xmax = Math.abs(x[i]);
        if (change <= 4 * EPS * xmax) {
            flat++;
            if (flat >= 3) {
                termination = 'stagnation';
                break;
            }
        }
        else
            flat = 0;
    }
    return { method: 'jacobi', x: x.slice(), iterations: it, termination, history, rowOrder, flops };
}
// Gauss–Seidel iteration.
export function gaussSeidel(A, bIn, opts = {}) {
    const n = A.length;
    const maxIter = opts.maxIter ?? 500;
    const keep = opts.keepVectors ?? n <= 50;
    const { a, b, rowOrder, bad, target } = prepare(A, bIn, opts);
    const x = opts.x0 ? opts.x0.slice() : new Array(n).fill(0); // updated in place
    const history = [];
    let res = residual(a, b, x);
    history.push({ k: 0, x: keep ? x.slice() : null, change: NaN, residual: res });
    if (bad)
        return { method: 'gauss-seidel', x, iterations: 0, termination: 'invalid-diagonal', history, rowOrder, flops: 0 };
    if (res <= target)
        return { method: 'gauss-seidel', x, iterations: 0, termination: 'converged', history, rowOrder, flops: 0 };
    const res0 = res;
    let termination = 'max-iterations';
    let it = 0, flat = 0, flops = 0;
    while (it < maxIter) {
        it++;
        let change = 0;
        // Use each new value immediately.
        for (let i = 0; i < n; i++) {
            let ss = b[i];
            for (let j = 0; j < n; j++) {
                if (i !== j)
                    ss -= a[i][j] * x[j];
            }
            const tmp = ss / a[i][i];
            const d = Math.abs(tmp - x[i]);
            if (d > change || Number.isNaN(d))
                change = d;
            x[i] = tmp;
        }
        res = residual(a, b, x);
        flops += 4 * n * n;
        history.push({ k: it, x: keep ? x.slice() : null, change, residual: res });
        if (!Number.isFinite(res) || !Number.isFinite(change)) {
            termination = 'non-finite';
            break;
        }
        if (res <= target) {
            termination = 'converged';
            break;
        }
        if (it >= 5 && res > 1e8 * Math.max(res0, Number.MIN_VALUE)) {
            termination = 'diverging';
            break;
        }
        let xmax = 1;
        for (let i = 0; i < n; i++)
            if (Math.abs(x[i]) > xmax)
                xmax = Math.abs(x[i]);
        if (change <= 4 * EPS * xmax) {
            flat++;
            if (flat >= 3) {
                termination = 'stagnation';
                break;
            }
        }
        else
            flat = 0;
    }
    return { method: 'gauss-seidel', x: x.slice(), iterations: it, termination, history, rowOrder, flops };
}
// Runs the selected iterative method.
export function iterate(A, b, method, opts = {}) {
    return method === 'jacobi' ? jacobi(A, b, opts) : gaussSeidel(A, b, opts);
}
