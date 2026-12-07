// One entry point for all five methods, plus timing, memory estimates,
// method comparison and size experiments (sections 2.5 and 2.6).
import { Mat, Vec } from "./matrix";
import { gaussElimination } from "./gauss";
import { gaussJordan } from "./gaussJordan";
import { matrixInversion } from "./inverse";
import { cramer } from "./cramer";
import {
  iterate,
  IterOptions,
  IterResult,
  Termination,
  TERMINATION_TEXT,
} from "./iterative";
import { DirectResult, RecordMode } from "./steps";
import { computeMetrics, Metrics } from "./metrics";
import { Classification } from "./classify";
import { ConvergenceInfo } from "./convergence";

export type MethodId =
  | "gauss"
  | "gauss-jordan"
  | "inverse"
  | "cramer"
  | "jacobi"
  | "gauss-seidel";

export const METHODS: {
  id: MethodId;
  name: string;
  short: string;
  kind: "direct" | "iterative";
}[] = [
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

export const methodName = (id: MethodId) =>
  METHODS.find((m) => m.id === id)!.name;
export const isIterative = (id: MethodId) =>
  id === "jacobi" || id === "gauss-seidel";

/** Theoretical operation counts (flops) for dense n×n systems. */
export function theoryFlops(id: MethodId, n: number, iterations = 0): number {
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
export function memoryEstimate(id: MethodId, n: number): number {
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

export interface RunOutput {
  method: MethodId;
  ok: boolean;
  x: Vec | null;
  direct?: DirectResult;
  iter?: IterResult;
  error?: string;
  status: string;
  termination?: Termination;
}

export function runMethod(
  id: MethodId,
  A: Mat,
  b: Vec,
  record: RecordMode,
  iterOpts: IterOptions = {},
): RunOutput {
  if (isIterative(id)) {
    const r = iterate(A, b, id as "jacobi" | "gauss-seidel", iterOpts);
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
  const r =
    id === "gauss"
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

const now = () =>
  typeof performance !== "undefined" ? performance.now() : Date.now();

/**
 * Computation time only (no recording, no drawing, no I/O).
 * Repeats the solve in batches long enough for the timer resolution, then reports the
 * median over `batches` batches.
 */
export function timeMethod(
  id: MethodId,
  A: Mat,
  b: Vec,
  iterOpts: IterOptions = {},
  batches = 5,
): number {
  const opts = { ...iterOpts, keepVectors: false };
  // calibrate repeats so one batch takes ≥ ~10 ms
  let reps = 1;
  let dt = 0;
  for (;;) {
    const t0 = now();
    for (let r = 0; r < reps; r++) runMethod(id, A, b, "none", opts);
    dt = now() - t0;
    if (dt >= 10 || reps >= 1 << 16) break;
    reps *= dt < 1 ? 8 : 2;
  }
  // very slow solves: fewer repeats so the app stays responsive
  if (reps === 1 && dt > 1500) return dt;
  if (reps === 1 && dt > 300) batches = Math.min(batches, 3);
  const times: number[] = [];
  for (let k = 0; k < batches; k++) {
    const t0 = now();
    for (let r = 0; r < reps; r++) runMethod(id, A, b, "none", opts);
    times.push((now() - t0) / reps);
  }
  times.sort((a, c) => a - c);
  return times[Math.floor(times.length / 2)];
}

export interface CompareRow {
  method: MethodId;
  status: string;
  ok: boolean;
  x: Vec | null;
  metrics: Metrics | null;
  timeMs: number | null;
  iterations: number | null;
  memoryBytes: number;
  flops: number;
  swaps: number;
  rowOrder: number[] | null;
}

export function compareAll(
  A: Mat,
  b: Vec,
  xTrue: Vec | null | undefined,
  iterOpts: IterOptions = {},
  methods: MethodId[] = METHODS.map((m) => m.id),
): CompareRow[] {
  const n = A.length;
  return methods.map((id) => {
    const out = runMethod(id, A, b, "none", {
      ...iterOpts,
      keepVectors: false,
    });
    const usable = out.x && out.x.every(Number.isFinite);
    const metrics = usable ? computeMetrics(A, b, out.x!, xTrue) : null;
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
export function recommend(
  c: Classification,
  conv: ConvergenceInfo | null,
): { method: MethodId | null; reason: string } {
  if (c.kind !== "unique")
    return {
      method: null,
      reason:
        c.kind === "none"
          ? "No exact solution exists"
          : "Solution is not unique",
    };
  const rho = conv?.rhoGaussSeidel ?? null;
  if (c.illConditioned)
    return {
      method: "gauss",
      reason: "Ill-conditioned: use elimination with pivoting",
    };
  if (
    c.n >= 30 &&
    (conv?.dominance === "strict" || (rho !== null && rho < 0.9))
  ) {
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
