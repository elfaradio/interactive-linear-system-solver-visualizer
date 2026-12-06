import { Vec } from '../core/matrix';
import { IterOptions } from '../core/iterative';
import { parseNumber } from '../core/validate';

export interface IterSettings {
  x0: string;
  atol: string;
  rtol: string;
  maxIter: string;
  reorder: boolean;
}

export const DEFAULT_ITER: IterSettings = { x0: '', atol: '1e-6', rtol: '1e-6', maxIter: '500', reorder: true };

/** Turn the text settings into solver options (or an error message). */
export function parseIter(s: IterSettings, n: number): { opts: IterOptions | null; error: string | null } {
  const atol = parseNumber(s.atol);
  const rtol = parseNumber(s.rtol);
  const maxIter = parseNumber(s.maxIter);
  if (atol === null || !Number.isFinite(atol) || atol < 0) return { opts: null, error: 'Absolute tolerance must be a number ≥ 0' };
  if (rtol === null || !Number.isFinite(rtol) || rtol < 0) return { opts: null, error: 'Relative tolerance must be a number ≥ 0' };
  if (atol === 0 && rtol === 0) return { opts: null, error: 'At least one tolerance must be above 0' };
  if (maxIter === null || !Number.isInteger(maxIter) || maxIter < 1 || maxIter > 100000) return { opts: null, error: 'Max iterations must be a whole number from 1 to 100000' };
  let x0: Vec | undefined;
  const t = s.x0.trim();
  if (t !== '') {
    const parts = t.split(/[,;\s]+/).filter(Boolean).map((v) => parseNumber(v));
    if (parts.length === 1 && parts[0] !== null && Number.isFinite(parts[0])) x0 = new Array(n).fill(parts[0]);
    else if (parts.length !== n) return { opts: null, error: `Initial guess needs ${n} values (or one value for all)` };
    else if (parts.some((v) => v === null || !Number.isFinite(v))) return { opts: null, error: 'Initial guess has an invalid value' };
    else x0 = parts as number[];
  }
  return { opts: { x0, atol, rtol, maxIter, reorder: s.reorder }, error: null };
}
