// Final answer: solution vector and error / performance numbers.
import { fmt, Vec } from '../core/matrix';
import { Metrics } from '../core/metrics';
import { RunOutput, memoryEstimate, methodName } from '../core/solve';
import { downloadCSV } from '../report/export';
import { IconDownload } from './Icons';
import { Sys } from './SystemPanel';

function bytes(b: number): string {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(2)} MB`;
}

export function ResultCard({ sys, run, metrics, timeMs }: { sys: Sys; run: RunOutput; metrics: Metrics | null; timeMs: number | null | 'pending' }) {
  const n = sys.A.length;
  const x = run.x;
  const showX = x && x.every(Number.isFinite);
  const good = run.ok;
  const iter = run.iter;
  const exportSolution = () => {
    if (!x) return;
    downloadCSV(`solution-${run.method}.csv`, [
      ['variable', 'value'],
      ...x.map((v, i) => [sys.labels?.[i] ?? `x${i + 1}`, v]),
    ]);
  };
  const exportHistory = () => {
    if (!iter) return;
    const head = ['iteration', 'residual', 'change', ...(iter.history[0].x ? Array.from({ length: n }, (_, i) => `x${i + 1}`) : [])];
    downloadCSV(`iterations-${run.method}.csv`, [head, ...iter.history.map((h) => [h.k, h.residual, Number.isNaN(h.change) ? '' : h.change, ...(h.x ?? [])])]);
  };

  return (
    <section className="card result">
      <div className="card-title">
        <h2>Result</h2>
        <span className={`chip ${good ? 'green' : 'red'}`}>{run.status}</span>
      </div>
      <div className="muted small">{methodName(run.method)}{iter ? ` · ${iter.iterations} iteration${iter.iterations === 1 ? '' : 's'}` : ''}
        {iter?.rowOrder ? ` · rows reordered to ${iter.rowOrder.map((r) => `R${r + 1}`).join(', ')}` : ''}
        {run.direct && run.direct.swaps.length > 0 ? ` · ${run.direct.swaps.length} row swap${run.direct.swaps.length > 1 ? 's' : ''}` : ''}
      </div>

      {showX && (good || iter) && (
        <>
          {!good && <div className="note warn">Not converged — the values below are the last iterate, not a solution.</div>}
          <div className="solution">
            {x!.slice(0, 24).map((v, i) => (
              <div key={i} className="sol">
                <span>{sys.labels?.[i] ?? `x${i + 1}`}</span>
                <b>{fmt(v, 6)}{sys.unit ? ` ${sys.unit}` : ''}</b>
              </div>
            ))}
            {x!.length > 24 && <div className="sol more">+{x!.length - 24} more (export to see all)</div>}
          </div>
        </>
      )}

      {metrics && (
        <div className="tiles">
          <Tile label="Residual" value={fmt(metrics.residual)} />
          <Tile label="Relative residual" value={fmt(metrics.relResidual)} />
          <Tile label="Backward error" value={fmt(metrics.backwardError)} />
          <Tile label="Forward error" value={metrics.forwardError === null ? 'unknown' : fmt(metrics.forwardError)} hint={metrics.forwardError === null ? 'needs known exact x' : undefined} />
          <Tile label="Time" value={timeMs === 'pending' ? '…' : timeMs === null ? '—' : `${fmt(timeMs, 3)} ms`} hint="compute only" />
          <Tile label="Memory" value={bytes(memoryEstimate(run.method, n))} hint="estimated" />
        </div>
      )}

      <div className="row wrap">
        {x && <button className="btn ghost small" onClick={exportSolution}><IconDownload /> Solution CSV</button>}
        {iter && <button className="btn ghost small" onClick={exportHistory}><IconDownload /> Iterations CSV</button>}
      </div>
    </section>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="tile">
      <span>{label}</span>
      <b>{value}</b>
      {hint && <small>{hint}</small>}
    </div>
  );
}

export function VecText({ v }: { v: Vec }) {
  return <>[{v.map((x) => fmt(x, 4)).join(', ')}]</>;
}
