// Classify Ax = b using numerical ranks of A and [A | b] (Lecture 7 "Existence of Solution"):
//   rank(A) = rank([A|b]) = n   → unique solution
//   rank(A) < rank([A|b])       → no solution (inconsistent)
//   rank(A) = rank([A|b]) < n   → infinitely many solutions
// Plus a condition estimate  cond∞(A) = ||A||∞ · ||A⁻¹||∞  for unique systems.
import { Mat, Vec, augment, copyMat, normInfMat, scaleTol, swapRows } from './matrix';
import { invert } from './inverse';

export type SystemKind = 'unique' | 'none' | 'infinite';

export interface RankInfo {
  rank: number;
  tol: number;
  /** Smallest accepted pivot, relative to ||M||∞ (how close we were to rank loss). */
  minPivotRel: number;
  /** Largest rejected entry, relative to ||M||∞. */
  maxRejectedRel: number;
}

/** Numerical rank by row reduction with partial pivoting and a scale-aware tolerance. */
export function numericalRank(Min: Mat, tol = scaleTol(Min)): RankInfo {
  const M = copyMat(Min);
  const rows = M.length, cols = M[0].length;
  const nrm = normInfMat(M) || 1;
  let r = 0;
  let minPivot = Infinity, maxRejected = 0;
  for (let c = 0; c < cols && r < rows; c++) {
    let p = r, big = Math.abs(M[r][c]);
    for (let i = r + 1; i < rows; i++) if (Math.abs(M[i][c]) > big) { big = Math.abs(M[i][c]); p = i; }
    if (big <= tol) { if (big > maxRejected) maxRejected = big; continue; }
    if (big < minPivot) minPivot = big;
    swapRows(M, p, r);
    for (let i = r + 1; i < rows; i++) {
      const m = M[i][c] / M[r][c];
      if (m === 0) continue;
      for (let j = c; j < cols; j++) M[i][j] -= m * M[r][j];
    }
    r++;
  }
  return { rank: r, tol, minPivotRel: minPivot === Infinity ? 0 : minPivot / nrm, maxRejectedRel: maxRejected / nrm };
}

export interface Classification {
  kind: SystemKind;
  n: number;
  rankA: number;
  rankAb: number;
  tol: number;
  /** cond∞(A), only for unique systems (n ≤ 400). */
  cond: number | null;
  /** True when the decision is close to the tolerance (nearly singular). */
  uncertain: boolean;
  illConditioned: boolean;
}

export function classify(A: Mat, b: Vec): Classification {
  const n = A.length;
  const rA = numericalRank(A);
  const rAb = numericalRank(augment(A, b));
  let kind: SystemKind;
  if (rA.rank === n) kind = 'unique';
  else if (rA.rank < rAb.rank) kind = 'none';
  else kind = 'infinite';

  // Near-singular: an accepted pivot within a factor 1e4 of the tolerance, or a rejected
  // (treated-as-zero) entry that was not exactly zero → the rank decision is uncertain.
  const relTol = rA.tol / (normInfMat(A) || 1);
  const uncertain =
    (rA.rank > 0 && rA.minPivotRel < 1e4 * relTol) ||
    rA.maxRejectedRel > 0 ||
    rAb.maxRejectedRel > 0;

  let cond: number | null = null;
  if (kind === 'unique' && n <= 400) {
    const inv = invert(A);
    cond = inv ? normInfMat(A) * normInfMat(inv) : Infinity;
  }
  const illConditioned = cond !== null && cond > 1e8;
  return { kind, n, rankA: rA.rank, rankAb: rAb.rank, tol: rA.tol, cond, uncertain, illConditioned };
}
