// Step records produced by the direct methods. The UI replays these to animate the work.

export type StepKind =
  | 'start'
  | 'pivot'
  | 'swap'
  | 'eliminate'
  | 'normalize'
  | 'back'
  | 'replace'
  | 'det'
  | 'done'
  | 'error';

export interface DirectStep {
  kind: StepKind;
  M: number[][];            // copy of the working matrix after this step
  note: string;             // short caption, e.g. "R2 → R2 − (1.5) × R1"
  pivot?: [number, number]; // pivot position [row, col]
  rows?: number[];          // rows involved
  cells?: [number, number][]; // cells changed by this step
  multiplier?: number;
  x?: (number | null)[];    // solution values known so far
}

/**
 * 'full'    – save every row operation (small systems)
 * 'summary' – save one step per pivot column (large systems)
 * 'none'    – save nothing (timing runs)
 */
export type RecordMode = 'full' | 'summary' | 'none';

export function autoRecordMode(n: number): RecordMode {
  if (n <= 8) return 'full';
  if (n <= 60) return 'summary';
  return 'none';
}

export interface DirectResult {
  ok: boolean;
  x: number[] | null;
  steps: DirectStep[];
  swaps: [number, number][];
  error?: string;
  flops: number;
  final: number[][];
}

/** Copy a matrix (used when saving a step). */
export function copyOf(a: number[][]): number[][] {
  const c: number[][] = [];
  for (let i = 0; i < a.length; i++) c.push(a[i].slice());
  return c;
}
