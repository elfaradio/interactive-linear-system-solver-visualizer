import { gaussElimination } from "./gauss";
import { gaussJordan } from "./gaussJordan";
import { matrixInversion } from "./inverse";
import { cramer } from "./cramer";
import { iterate, TERMINATION_TEXT, } from "./iterative";
import { computeMetrics } from "./metrics";
export const METHODS = [
    { id: "gauss", name: "Gaussian Elimination", short: "Gauss", kind: "direct" },
    {
        id: "gauss-jordan",
        name: "Gauss–Jordan",
        short: "Gauss–Jordan",
        kind: "direct",
    },
    { id: "inverse", name: "Matrix Inversion", short: "Inverse", kind: "direct" },
    { id: "cramer", name: "Cramer's Rule", short: "Cramer", kind: "direct" },
    { id: "jacobi", name: "Jacobi", short: "Jacobi", kind: "iterative" },
    {
        id: "gauss-seidel",
        name: "Gauss–Seidel",
        short: "Gauss–Seidel",
        kind: "iterative",
    },
];
export const methodName = (id) => METHODS.find((m) => m.id === id).name;
export const isIterative = (id) => id === "jacobi" || id === "gauss-seidel";
/** Theoretical operation counts (flops) for dense n×n systems. */
export function theoryFlops(id, n, iterations = 0) {
    switch (id) {
        case "gauss":
            return (2 / 3) * n ** 3 + 2 * n * n;
        case "gauss-jordan":
            return n ** 3 + n * n;
        case "inverse":
            return 2 * n ** 3 + 2 * n * n;
        case "cramer":
            return (n + 1) * (2 / 3) * n ** 3;
        case "jacobi":
        case "gauss-seidel":
            return iterations * 4 * n * n; // update + residual check, per iteration
    }
}
/**
 * Estimated working memory in bytes (8 bytes per double). These are ESTIMATES based on the
 * arrays each method allocates — browsers do not give a reliable per-call memory measurement.
 */
export function memoryEstimate(id, n) {
    switch (id) {
        case "gauss":
        case "gauss-jordan":
            return 8 * (n * (n + 1) + n);
        case "inverse":
            return 8 * (n * 2 * n + n);
        case "cramer":
            return 8 * (2 * n * n + 2 * n);
        case "jacobi":
        case "gauss-seidel":
            return 8 * (n * n + 4 * n);
    }
}
export function runMethod(id, A, b, record, iterOpts = {}) {
    if (isIterative(id)) {
        const r = iterate(A, b, id, iterOpts);
        const ok = r.termination === "converged";
        return {
            method: id,
            ok,
            x: r.x,
            iter: r,
            status: TERMINATION_TEXT[r.termination],
            termination: r.termination,
        };
    }
    const r = id === "gauss"
        ? gaussElimination(A, b, record)
        : id === "gauss-jordan"
            ? gaussJordan(A, b, record)
            : id === "cramer"
                ? cramer(A, b, record)
                : // :id === "cramer"
                    // ? cramer(A, b, record)
                    matrixInversion(A, b, record);
    return {
        method: id,
        ok: r.ok,
        x: r.x,
        direct: r,
        error: r.error,
        status: r.ok ? "Solved" : (r.error ?? "Failed"),
    };
}
const now = () => typeof performance !== "undefined" ? performance.now() : Date.now();
/**
 * Computation time only (no recording, no drawing, no I/O).
 * Repeats the solve in batches long enough for the timer resolution, then reports the
 * median over `batches` batches.
 */
export function timeMethod(id, A, b, iterOpts = {}, batches = 5) {
    const opts = { ...iterOpts, keepVectors: false };
    // calibrate repeats so one batch takes ≥ ~10 ms
    let reps = 1;
    let dt = 0;
    for (;;) {
        const t0 = now();
        for (let r = 0; r < reps; r++)
            runMethod(id, A, b, "none", opts);
        dt = now() - t0;
        if (dt >= 10 || reps >= 1 << 16)
            break;
        reps *= dt < 1 ? 8 : 2;
    }
    // very slow solves: fewer repeats so the app stays responsive
    if (reps === 1 && dt > 1500)
        return dt;
    if (reps === 1 && dt > 300)
        batches = Math.min(batches, 3);
    const times = [];
    for (let k = 0; k < batches; k++) {
        const t0 = now();
        for (let r = 0; r < reps; r++)
            runMethod(id, A, b, "none", opts);
        times.push((now() - t0) / reps);
    }
    times.sort((a, c) => a - c);
    return times[Math.floor(times.length / 2)];
}
export function compareAll(A, b, xTrue, iterOpts = {}, methods = METHODS.map((m) => m.id)) {
    const n = A.length;
    return methods.map((id) => {
        const out = runMethod(id, A, b, "none", {
            ...iterOpts,
            keepVectors: false,
        });
        const usable = out.x && out.x.every(Number.isFinite);
        const metrics = usable ? computeMetrics(A, b, out.x, xTrue) : null;
        const timeMs = out.ok || out.iter ? timeMethod(id, A, b, iterOpts) : null;
        return {
            method: id,
            status: out.status,
            ok: out.ok,
            x: usable ? out.x : null,
            metrics,
            timeMs,
            iterations: out.iter ? out.iter.iterations : null,
            memoryBytes: memoryEstimate(id, n),
            flops: out.direct?.flops ?? out.iter?.flops ?? 0,
            swaps: out.direct?.swaps.length ?? 0,
            rowOrder: out.iter?.rowOrder ?? null,
        };
    });
}
/** Simple, rule-based method suggestion. */
export function recommend(c, conv) {
    if (c.kind !== "unique")
        return {
            method: null,
            reason: c.kind === "none"
                ? "No exact solution exists"
                : "Solution is not unique",
        };
    const rho = conv?.rhoGaussSeidel ?? null;
    if (c.illConditioned)
        return {
            method: "gauss",
            reason: "Ill-conditioned: use elimination with pivoting",
        };
    if (c.n >= 30 &&
        (conv?.dominance === "strict" || (rho !== null && rho < 0.9))) {
        return {
            method: "gauss-seidel",
            reason: "Large and diagonally dominant: iterations are cheap",
        };
    }
    return {
        method: "gauss",
        reason: "Small dense system: elimination is fastest and exact",
    };
}
