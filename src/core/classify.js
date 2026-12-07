
// Classifies a system by comparing the ranks of A and [A | b].

import { augment, copyMat, normInfMat, scaleTol, swapRows } from './matrix';
import { invert } from './inverse';

export function numericalRank(Min, tol = scaleTol(Min)) {
    const M = copyMat(Min);
    const rows = M.length, cols = M[0].length;
    const nrm = normInfMat(M) || 1;
    let r = 0;
    let minPivot = Infinity, maxRejected = 0;
    for (let c = 0; c < cols && r < rows; c++) {
        let p = r, big = Math.abs(M[r][c]);
        for (let i = r + 1; i < rows; i++)
            if (Math.abs(M[i][c]) > big) {
                big = Math.abs(M[i][c]);
                p = i;
            }
        if (big <= tol) {
            if (big > maxRejected)
                maxRejected = big;
            continue;
        }
        if (big < minPivot)
            minPivot = big;
        swapRows(M, p, r);
        for (let i = r + 1; i < rows; i++) {
            const m = M[i][c] / M[r][c];
            if (m === 0)
                continue;
            for (let j = c; j < cols; j++)
                M[i][j] -= m * M[r][j];
        }
        r++;
    }
    return { rank: r, tol, minPivotRel: minPivot === Infinity ? 0 : minPivot / nrm, maxRejectedRel: maxRejected / nrm };
}
export function classify(A, b) {
    const n = A.length;
    const rA = numericalRank(A);
    const rAb = numericalRank(augment(A, b));
    let kind;
    if (rA.rank === n)
        kind = 'unique';
    else if (rA.rank < rAb.rank)
        kind = 'none';
    else
        kind = 'infinite';

    const relTol = rA.tol / (normInfMat(A) || 1);
    const uncertain = (rA.rank > 0 && rA.minPivotRel < 1e4 * relTol) ||
        rA.maxRejectedRel > 0 ||
        rAb.maxRejectedRel > 0;
    let cond = null;
    if (kind === 'unique' && n <= 400) {
        const inv = invert(A);
        cond = inv ? normInfMat(A) * normInfMat(inv) : Infinity;
    }
    const illConditioned = cond !== null && cond > 1e8;
    return { kind, n, rankA: rA.rank, rankAb: rAb.rank, tol: rA.tol, cond, uncertain, illConditioned };
}
