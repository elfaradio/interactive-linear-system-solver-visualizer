// Test systems: the cases from section 4 of the brief, the worked examples from
// Lecture 7, generated matrices (Hilbert, tridiagonal, random dense) and a circuit.
import { matVec, zerosMat } from './matrix';
/** Seeded random generator (mulberry32) so experiments are reproducible. */
export function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
export const ones = (n) => new Array(n).fill(1);
export function hilbert(n) {
    const H = zerosMat(n, n);
    for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++)
            H[i][j] = 1 / (i + j + 1);
    return H;
}
export function tridiagonal(n, diag = 4, off = -1) {
    const T = zerosMat(n, n);
    for (let i = 0; i < n; i++) {
        T[i][i] = diag;
        if (i > 0)
            T[i][i - 1] = off;
        if (i < n - 1)
            T[i][i + 1] = off;
    }
    return T;
}
/** Random dense matrix in [-1, 1]; `dominant` adds to the diagonal so iterative methods converge. */
export function randomDense(n, seed = 1, dominant = false) {
    const r = rng(seed);
    const A = zerosMat(n, n);
    for (let i = 0; i < n; i++) {
        let s = 0;
        for (let j = 0; j < n; j++) {
            A[i][j] = 2 * r() - 1;
            s += Math.abs(A[i][j]);
        }
        if (dominant)
            A[i][i] = s + 1;
    }
    return A;
}
/** Build a system with known solution x* = ones, b = A x*. */
export function withKnownSolution(id, name, A, x) {
    const xTrue = x ?? ones(A.length);
    return { id, name, A, b: matVec(A, xTrue), xTrue };
}
export const GEN_LABEL = {
    hilbert: 'Hilbert (ill-conditioned)',
    tridiagonal: 'Tridiagonal 4, −1 (sparse)',
    random: 'Random dense',
    'random-dominant': 'Random dense, diagonally dominant',
};
export function generate(kind, n, seed = 1) {
    switch (kind) {
        case 'hilbert': return withKnownSolution(`hilbert-${n}`, `Hilbert ${n}×${n}`, hilbert(n));
        case 'tridiagonal': return withKnownSolution(`tri-${n}`, `Tridiagonal ${n}×${n}`, tridiagonal(n));
        case 'random': return withKnownSolution(`rand-${n}`, `Random ${n}×${n}`, randomDense(n, seed));
        case 'random-dominant': return withKnownSolution(`randd-${n}`, `Random dominant ${n}×${n}`, randomDense(n, seed, true));
    }
}
export const DEFAULT_CIRCUIT = { R1: 10, R2: 20, R3: 15, R4: 5, R5: 10, V1: 12, V2: 6 };
export function circuitSystem(c) {
    return {
        id: 'circuit',
        name: 'Circuit (mesh currents)',
        A: [
            [c.R1 + c.R4, -c.R4, 0],
            [-c.R4, c.R2 + c.R4 + c.R5, -c.R5],
            [0, -c.R5, c.R3 + c.R5],
        ],
        b: [c.V1, 0, -c.V2],
        xTrue: null,
        labels: ['I1', 'I2', 'I3'],
        unit: 'A',
    };
}
/** Preset list shown in the app. */
export function presets() {
    return [
        { id: 't1', name: 'Test 1 · Unique 2×2', A: [[4, 1], [2, 3]], b: [6, 8], xTrue: [1, 2] },
        { id: 't2', name: 'Test 2 · Zero pivot', A: [[0, 2], [1, 3]], b: [4, 7], xTrue: [1, 2] },
        { id: 't3', name: 'Test 3 · Infinite solutions', A: [[1, 2], [2, 4]], b: [3, 6], xTrue: null },
        { id: 't4', name: 'Test 4 · No solution', A: [[1, 2], [2, 4]], b: [3, 7], xTrue: null },
        { id: 't5', name: 'Test 5 · Iterations diverge', A: [[1, 2], [3, 4]], b: [3, 7], xTrue: [1, 1] },
        { ...generate('hilbert', 6), id: 't6', name: 'Test 6 · Hilbert 6×6' },
        { ...generate('tridiagonal', 10), id: 't7', name: 'Test 7 · Tridiagonal 10×10' },
        { ...generate('random', 5, 7), id: 't8', name: 'Test 8 · Random dense 5×5' },
        { id: 'l1', name: 'Lecture · Gauss elimination', A: [[2, 1, 1], [3, 2, 3], [1, 4, 9]], b: [10, 18, 16], xTrue: [7, -9, 5] },
        { id: 'l2', name: 'Lecture · Matrix inversion', A: [[3, 1, 2], [2, -3, -1], [1, 2, 1]], b: [3, -3, 4], xTrue: [1, 2, -1] },
        { id: 'l3', name: 'Lecture · Jacobi example', A: [[5, 2, 1], [1, 4, 2], [1, 2, 5]], b: [12, 15, 20], xTrue: [1, 2, 3] },
        { id: 'l4', name: 'Lecture · Cramer example', A: [[2, 3], [4, -1]], b: [12, 10], xTrue: [3, 2] },
        { ...circuitSystem(DEFAULT_CIRCUIT) },
    ];
}
