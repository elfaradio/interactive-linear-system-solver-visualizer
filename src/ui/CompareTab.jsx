// Compare all five methods on the same A, b, precision, initial guess and stopping rule.
import { useCallback, useEffect, useState } from 'react';
import { fmt, formatTime } from '../core/matrix';
import { compareAll, methodName } from '../core/solve';
import { downloadCSV } from '../report/export';
import { BarChart } from './BarChart';
import { IconDownload } from './Icons';
import { METHOD_COLOR } from './colors';
import { parseIter } from './iterSettings';
import { SpeedRace } from './SpeedRace';
function kb(b) { return b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`; }
export function CompareTab({ sys, version, valid, iter }) {
    const [rows, setRows] = useState(null);
    const [busy, setBusy] = useState(false);
    const [raceComplete, setRaceComplete] = useState(false);
    const [finishedOrder, setFinishedOrder] = useState([]);
    const n = sys.A.length;
    const parsed = parseIter(iter, n);
    useEffect(() => {
        setRows(null);
        setRaceComplete(false);
        setFinishedOrder([]);
    }, [version]);
    const onRaceProgress = useCallback((ids, done) => {
        setFinishedOrder(ids);
        setRaceComplete(done);
    }, []);
    const run = () => {
        if (!parsed.opts)
            return;
        setBusy(true);
        setRaceComplete(false);
        setFinishedOrder([]);
        setTimeout(() => {
            setRows(compareAll(sys.A, sys.b, sys.xTrue, parsed.opts));
            setBusy(false);
        }, 20);
    };
    const visibleRows = rows
        ? finishedOrder.map((id) => rows.find((r) => r.method === id)).filter(Boolean)
        : [];
    const exportCSV = () => rows && downloadCSV('comparison.csv', [
        ['method', 'status', 'residual', 'relative residual', 'backward error', 'forward error', 'time ms', 'iterations', 'memory bytes (estimated)', 'flops counted', 'row swaps', 'row order'],
        ...rows.map((r) => [methodName(r.method), r.status, r.metrics?.residual, r.metrics?.relResidual, r.metrics?.backwardError, r.metrics?.forwardError,
            r.timeMs, r.iterations, r.memoryBytes, r.flops, r.swaps, r.rowOrder ? r.rowOrder.map((x) => x + 1).join(' ') : '']),
    ]);
    return (<div className="stack">
      <section className="card">
        <div className="card-title">
          <h2>Compare methods</h2>
          <span className="muted small">{sys.name} · {n} × {n}</span>
        </div>
        <div className="muted small">Same system, double precision. Iterative methods share the initial guess and tolerances from the Solve tab.</div>
        <div className="row">
          <button className="btn primary big" onClick={run} disabled={!valid || busy || !parsed.opts}>{busy ? 'Running…' : 'Run comparison'}</button>
          {rows && raceComplete && <button className="btn ghost small" onClick={exportCSV}><IconDownload /> Table CSV</button>}
          {parsed.error && <span className="note bad">{parsed.error}</span>}
        </div>
      </section>

      {rows && <SpeedRace rows={rows} autoStart onProgress={onRaceProgress}/>}

      {rows && visibleRows.length === 0 && !raceComplete && (
        <section className="card hint-card">
          <span className="muted">🏁 Race in progress — methods will appear in the table as they finish…</span>
        </section>
      )}

      {rows && visibleRows.length > 0 && (
          <section className="card">
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Method</th><th>Status</th><th>Residual</th><th>Backward error</th><th>Forward error</th><th>Time</th><th>Iterations</th><th>Memory*</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((r) => (<tr key={r.method} className="table-row-enter">
                      <td><i className="dot" style={{ background: METHOD_COLOR[r.method] }}/>{methodName(r.method)}</td>
                      <td><span className={`chip ${r.ok ? 'green' : 'red'} soft`}>{r.status}</span></td>
                      <td>{fmt(r.metrics?.residual)}</td>
                      <td>{fmt(r.metrics?.backwardError)}</td>
                      <td>{r.metrics?.forwardError === null ? 'unknown' : fmt(r.metrics?.forwardError)}</td>
                      <td>{formatTime(r.timeMs)}</td>
                      <td>{r.iterations ?? '—'}</td>
                      <td>{kb(r.memoryBytes)}</td>
                    </tr>))}
                </tbody>
              </table>
            </div>
            <div className="muted tiny-text">* estimated from array sizes. Time = computation only, median of 5 repeated batches.</div>
          </section>
      )}

      {rows && raceComplete && (
          <div className="two">
            <section className="card">
              <BarChart title="Time" fileName="compare-time.png" bars={rows.map((r) => ({ label: methodName(r.method), value: r.timeMs, color: METHOD_COLOR[r.method], text: formatTime(r.timeMs) }))}/>
            </section>
            <section className="card">
              <BarChart title="Residual (log scale)" log fileName="compare-residual.png" bars={rows.map((r) => ({ label: methodName(r.method), value: r.metrics?.residual ?? null, color: METHOD_COLOR[r.method], text: r.metrics ? fmt(r.metrics.residual) : '—' }))}/>
            </section>
          </div>
      )}
    </div>);
}
