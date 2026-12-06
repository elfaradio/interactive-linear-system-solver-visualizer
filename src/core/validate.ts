// Input parsing and validation (section 2.1).
//  • dimensions: A must be n×n, b must have n entries
//  • every entry must be a number, and finite (no NaN / Infinity)
// CSV format: one equation per line, n coefficients followed by b
//   e.g.  4,1,6
//         2,3,8
import { Mat, Vec } from './matrix';

export const MAX_EDIT_N = 10;   // size limit for the cell editor
export const MAX_N = 500;       // practical limit for dense storage in the browser

export interface CellError { r: number; c: number; msg: string }

export interface Parsed {
  ok: boolean;
  A: Mat;
  b: Vec;
  errors: CellError[];
  message?: string;
}

export function parseNumber(s: string): number | null {
  const t = s.trim();
  if (t === '') return null;
  // allow simple fractions like 1/3
  const frac = /^([+-]?\d*\.?\d+(?:e[+-]?\d+)?)\s*\/\s*([+-]?\d*\.?\d+(?:e[+-]?\d+)?)$/i.exec(t);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t)) return NaN;
  return Number(t);
}

/** Validate a grid of strings: rows of [a_i1 … a_in, b_i]. Column index n is b. */
export function validateGrid(cells: string[][]): Parsed {
  const n = cells.length;
  const errors: CellError[] = [];
  const A: Mat = [];
  const b: Vec = [];
  if (n === 0) return { ok: false, A, b, errors, message: 'The system is empty' };
  for (let i = 0; i < n; i++) {
    if (cells[i].length !== n + 1) {
      return { ok: false, A, b, errors, message: `Row ${i + 1} has ${cells[i].length - 1} coefficients, expected ${n}` };
    }
    const row: number[] = [];
    for (let j = 0; j <= n; j++) {
      const v = parseNumber(cells[i][j]);
      if (v === null) errors.push({ r: i, c: j, msg: 'Missing value' });
      else if (Number.isNaN(v)) errors.push({ r: i, c: j, msg: 'Not a number' });
      else if (!Number.isFinite(v)) errors.push({ r: i, c: j, msg: 'Value is not finite' });
      if (j < n) row.push(v ?? NaN); else b.push(v ?? NaN);
    }
    A.push(row);
  }
  if (errors.length) {
    const e = errors[0];
    const where = e.c === n ? `b${e.r + 1}` : `a${e.r + 1}${e.c + 1}`;
    return { ok: false, A, b, errors, message: `${e.msg} at ${where}${errors.length > 1 ? ` (+${errors.length - 1} more)` : ''}` };
  }
  return { ok: true, A, b, errors };
}

/** Parse CSV / whitespace separated text into a cell grid. */
export function parseCSV(text: string): { cells: string[][] | null; message?: string } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l !== '' && !l.startsWith('#'));
  if (lines.length === 0) return { cells: null, message: 'File is empty' };
  const cells = lines.map((l) => l.split(/[,;\t ]+/).map((s) => s.trim()));
  const n = cells.length;
  if (n > MAX_N) return { cells: null, message: `Too large: maximum ${MAX_N} equations` };
  for (let i = 0; i < n; i++) {
    if (cells[i].length !== n + 1) {
      return { cells: null, message: `Line ${i + 1} has ${cells[i].length} values; each line needs ${n + 1} (n coefficients + b)` };
    }
  }
  return { cells };
}

export function systemToCSV(A: Mat, b: Vec): string {
  return A.map((row, i) => [...row, b[i]].join(',')).join('\n');
}
