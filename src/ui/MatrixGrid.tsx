// Shows the working matrix with highlights for pivot, swapped rows and changed cells.
// Large matrices are drawn as a heatmap summary instead of numbers.
import { Mat, fmt } from '../core/matrix';
import { DirectStep } from '../core/steps';
import { Heatmap } from './Heatmap';

interface Props {
  M: Mat;
  /** Column index where the right-hand block starts (b, or I / A⁻¹). */
  split: number;
  step?: DirectStep;
  rightLabel?: string;
}

export function MatrixGrid({ M, split, step, rightLabel = 'b' }: Props) {
  const rows = M.length, cols = M[0]?.length ?? 0;
  if (rows > 10 || cols > 12) {
    return <Heatmap M={M} split={split} pivot={step?.pivot} rows={step?.rows} />;
  }
  const changed = new Set((step?.cells ?? []).map(([r, c]) => `${r},${c}`));
  const swapRows = step?.kind === 'swap' ? new Set(step.rows) : new Set<number>();
  const target = step?.kind === 'eliminate' || step?.kind === 'normalize' || step?.kind === 'back' ? step.rows?.[0] : undefined;
  const source = step?.kind === 'eliminate' ? step.rows?.[1] : undefined;

  return (
    <div className="matrix-wrap">
      <table className="matrix">
        <thead>
          <tr>
            <th></th>
            {Array.from({ length: cols }, (_, j) => (
              <th key={j} className={j === split ? 'split' : ''}>
                {j < split ? `x${j + 1}` : cols - split === 1 ? rightLabel : `${rightLabel}${j - split + 1}`}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {M.map((row, i) => (
            <tr
              key={i}
              className={[
                swapRows.has(i) ? 'row-swap' : '',
                target === i ? 'row-target' : '',
                source === i ? 'row-source' : '',
              ].join(' ')}
            >
              <th>R{i + 1}</th>
              {row.map((v, j) => {
                const isPivot = step?.pivot && step.pivot[0] === i && step.pivot[1] === j && step.kind !== 'done';
                const cls = [
                  j === split ? 'split' : '',
                  isPivot ? 'pivot' : '',
                  changed.has(`${i},${j}`) ? 'changed' : '',
                  Math.abs(v) < 1e-14 ? 'zero' : '',
                ].join(' ');
                return (
                  <td key={j + (changed.has(`${i},${j}`) ? `-${step?.note}` : '')} className={cls}>
                    {fmt(v, 3)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
