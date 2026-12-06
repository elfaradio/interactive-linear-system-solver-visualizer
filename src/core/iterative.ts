// Jacobi and Gauss–Seidel iteration (Lecture 7).
//   Jacobi:        x_i(new) = ( b_i − Σ_{j≠i} a_ij · x_j(OLD) ) / a_ii      — uses only the previous vector
//   Gauss–Seidel:  x_i(new) = ( b_i − Σ_{j≠i} a_ij · x_j(LATEST) ) / a_ii   — uses new values at once
//
// Stopping test (brief, section 2.4), residual based:
//   ||b − A x||∞ ≤ atol + rtol · ||b||∞
// The change ||x(k) − x(k−1)||∞ is recorded too, but only as extra information.
import { applyRowOrder, diagonalRowOrder } from './convergence';

export type IterMethod = 'jacobi' | 'gauss-seidel';

export type Termination =
  | 'converged'
  | 'max-iterations'
  | 'invalid-diagonal'
  | 'non-finite'
  | 'diverging'
  | 'stagnation';

export const TERMINATION_TEXT: Record<Termination, string> = {
  'converged': 'Converged',
  'max-iterations': 'Iteration limit reached',
  'invalid-diagonal': 'Zero diagonal entry',
  'non-finite': 'Numbers overflowed (non-finite)',
  'diverging': 'Diverging',
  'stagnation': 'Stagnated',
};

export interface IterOptions {
  x0?: number[];       // initial guess (default: all zeros)
  atol?: number;       // absolute tolerance (default 1e-6)
  rtol?: number;       // relative tolerance (default 1e-6)
  maxIter?: number;    // default 500
  reorder?: boolean;   // swap rows to fix a zero diagonal
  keepVectors?: boolean; // keep x of every iteration (for the table)
}

export interface IterRecord {
  k: number;
  x: number[] | null;
  change: number;   // ||x(k) − x(k−1)||∞
  residual: number; // ||b − A x(k)||∞
}

export interface IterResult {
  method: IterMethod;
  x: number[];
  iterations: number;
  termination: Termination;
  history: IterRecord[];
  rowOrder: number[] | null;
  flops: number;
}

const EPS = 2.220446049250313e-16;

/** ||b − A x||∞ */
function residual(a: number[][], b: number[], x: number[]): number {
  const n = a.length;
  let r = 0;
  for (let i = 0; i < n; i++) {
    let s = b[i];
    for (let j = 0; j < n; j++) s -= a[i][j] * x[j];
    if (Math.abs(s) > r || Number.isNaN(s)) r = Math.abs(s);
  }
  return r;
}

/** Shared setup: copy A and b, check the diagonal, reorder rows if asked. */
function prepare(A: number[][], b: number[], opts: IterOptions) {
  const n = A.length;
  let a: number[][] = [];
  let bb: number[] = [];
  for (let i = 0; i < n; i++) { a.push(A[i].slice()); bb.push(b[i]); }

  let norm = 0;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < n; j++) s += Math.abs(a[i][j]);
    if (s > norm) norm = s;
  }
  const small = 10 * n * EPS * (norm > 0 ? norm : 1);

  const badDiagonal = () => {
    for (let i = 0; i < n; i++) if (Math.abs(a[i][i]) <= small) return true;
    return false;
  };

  let rowOrder: number[] | null = null;
  if (opts.reorder && badDiagonal()) {
    rowOrder = diagonalRowOrder(a);
    const r = applyRowOrder(a, bb, rowOrder);
    a = r.A;
    bb = r.b;
  }

  // ||b||∞ for the stopping test
  let bnorm = 0;
  for (let i = 0; i < n; i++) if (Math.abs(bb[i]) > bnorm) bnorm = Math.abs(bb[i]);

  return { a, b: bb, rowOrder, bad: badDiagonal(), target: (opts.atol ?? 1e-6) + (opts.rtol ?? 1e-6) * bnorm };
}

// =====================================================================
// Jacobi
// =====================================================================
export function jacobi(A: number[][], bIn: number[], opts: IterOptions = {}): IterResult {
  const n = A.length;
  const maxIter = opts.maxIter ?? 500;
  const keep = opts.keepVectors ?? n <= 50;
  const { a, b, rowOrder, bad, target } = prepare(A, bIn, opts);

  const x0: number[] = opts.x0 ? opts.x0.slice() : new Array(n).fill(0); // old vector
  const x: number[] = new Array(n).fill(0);                               // new vector

  const history: IterRecord[] = [];
  let res = residual(a, b, x0);
  history.push({ k: 0, x: keep ? x0.slice() : null, change: NaN, residual: res });

  if (bad) return { method: 'jacobi', x: x0, iterations: 0, termination: 'invalid-diagonal', history, rowOrder, flops: 0 };
  if (res <= target) return { method: 'jacobi', x: x0, iterations: 0, termination: 'converged', history, rowOrder, flops: 0 };

  const res0 = res;
  let termination: Termination = 'max-iterations';
  let it = 0, flat = 0, flops = 0;

  while (it < maxIter) {
    it++;

    // new values from the OLD vector only
    for (let i = 0; i < n; i++) {
      let ss = b[i];
      for (let j = 0; j < n; j++) {
        if (i !== j) ss -= a[i][j] * x0[j];
      }
      x[i] = ss / a[i][i];
    }

    // change between iterations, then copy new → old
    let change = 0;
    for (let i = 0; i < n; i++) {
      const d = Math.abs(x[i] - x0[i]);
      if (d > change || Number.isNaN(d)) change = d;
      x0[i] = x[i];
    }

    res = residual(a, b, x);
    flops += 4 * n * n;
    history.push({ k: it, x: keep ? x.slice() : null, change, residual: res });

    // stopping tests
    if (!Number.isFinite(res) || !Number.isFinite(change)) { termination = 'non-finite'; break; }
    if (res <= target) { termination = 'converged'; break; }
    if (it >= 5 && res > 1e8 * Math.max(res0, Number.MIN_VALUE)) { termination = 'diverging'; break; }
    let xmax = 1;
    for (let i = 0; i < n; i++) if (Math.abs(x[i]) > xmax) xmax = Math.abs(x[i]);
    if (change <= 4 * EPS * xmax) { flat++; if (flat >= 3) { termination = 'stagnation'; break; } } else flat = 0;
  }

  return { method: 'jacobi', x: x.slice(), iterations: it, termination, history, rowOrder, flops };
}

// =====================================================================
// Gauss–Seidel
// =====================================================================
export function gaussSeidel(A: number[][], bIn: number[], opts: IterOptions = {}): IterResult {
  const n = A.length;
  const maxIter = opts.maxIter ?? 500;
  const keep = opts.keepVectors ?? n <= 50;
  const { a, b, rowOrder, bad, target } = prepare(A, bIn, opts);

  const x: number[] = opts.x0 ? opts.x0.slice() : new Array(n).fill(0); // updated in place

  const history: IterRecord[] = [];
  let res = residual(a, b, x);
  history.push({ k: 0, x: keep ? x.slice() : null, change: NaN, residual: res });

  if (bad) return { method: 'gauss-seidel', x, iterations: 0, termination: 'invalid-diagonal', history, rowOrder, flops: 0 };
  if (res <= target) return { method: 'gauss-seidel', x, iterations: 0, termination: 'converged', history, rowOrder, flops: 0 };

  const res0 = res;
  let termination: Termination = 'max-iterations';
  let it = 0, flat = 0, flops = 0;

  while (it < maxIter) {
    it++;
    let change = 0;

    // each new value is used immediately (x already holds new x_j for j < i)
    for (let i = 0; i < n; i++) {
      let ss = b[i];
      for (let j = 0; j < n; j++) {
        if (i !== j) ss -= a[i][j] * x[j];
      }
      const tmp = ss / a[i][i];
      const d = Math.abs(tmp - x[i]);
      if (d > change || Number.isNaN(d)) change = d;
      x[i] = tmp;
    }

    res = residual(a, b, x);
    flops += 4 * n * n;
    history.push({ k: it, x: keep ? x.slice() : null, change, residual: res });

    if (!Number.isFinite(res) || !Number.isFinite(change)) { termination = 'non-finite'; break; }
    if (res <= target) { termination = 'converged'; break; }
    if (it >= 5 && res > 1e8 * Math.max(res0, Number.MIN_VALUE)) { termination = 'diverging'; break; }
    let xmax = 1;
    for (let i = 0; i < n; i++) if (Math.abs(x[i]) > xmax) xmax = Math.abs(x[i]);
    if (change <= 4 * EPS * xmax) { flat++; if (flat >= 3) { termination = 'stagnation'; break; } } else flat = 0;
  }

  return { method: 'gauss-seidel', x: x.slice(), iterations: it, termination, history, rowOrder, flops };
}

/** Run either method by name. */
export function iterate(A: number[][], b: number[], method: IterMethod, opts: IterOptions = {}): IterResult {
  return method === 'jacobi' ? jacobi(A, b, opts) : gaussSeidel(A, b, opts);
}
