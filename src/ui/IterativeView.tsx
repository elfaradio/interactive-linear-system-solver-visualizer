// Jacobi / Gauss–Seidel replay: iteration table (or heatmap for big systems)
// and residual / change plots on a log scale.
import { useEffect, useRef } from 'react';
import { RunOutput } from '../core/solve';
import { fmt } from '../core/matrix';
import { usePlayer } from './usePlayer';
import { PlayerControls } from './PlayerControls';
import { Plot } from './Plot';
import { Heatmap } from './Heatmap';

export function IterativeView({ run, n, runKey, target, onEnd }: { run: RunOutput; n: number; runKey: number; target: number; onEnd: (atEnd: boolean) => void }) {
  const it = run.iter!;
  const H = it.history;
  const p = usePlayer(H.length, runKey);
  const shown = H.slice(0, p.idx + 1);
  useEffect(() => onEnd(p.atEnd), [p.atEnd]);
  const tableRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = tableRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [p.idx]);

  const allRes = H.map((h) => h.residual).filter((v) => v > 0 && Number.isFinite(v));
  const allChg = H.map((h) => h.change).filter((v) => v > 0 && Number.isFinite(v));
  const yMin = Math.min(...allRes, ...allChg, target);
  const yMax = Math.max(...allRes, ...allChg, target);
  const yDomain: [number, number] | undefined = Number.isFinite(yMin) && Number.isFinite(yMax) ? [yMin, yMax] : undefined;

  const showTable = n <= 6 && H[0].x !== null;
  const cur = H[p.idx];

  return (
    <section className="card">
      <div className="card-title">
        <h2>Iterations</h2>
        {it.rowOrder && <span className="chip blue soft">Rows reordered: {it.rowOrder.map((r) => `R${r + 1}`).join(', ')}</span>}
      </div>
      <PlayerControls p={p} label="Iteration" />
      <div className="two">
        <Plot
          title="Residual and change per iteration"
          xLabel="Iteration"
          yLabel="Size (log scale)"
          logY
          xDomain={[0, Math.max(1, H.length - 1)]}
          yDomain={yDomain}
          series={[
            { name: 'Residual', color: '#4f46e5', points: shown.map((h) => [h.k, h.residual]) },
            { name: 'Change', color: '#d97706', dashed: true, points: shown.filter((h) => h.k > 0).map((h) => [h.k, h.change]) },
          ]}
          hline={{ y: target, label: 'stop level' }}
          fileName={`convergence-${run.method}.png`}
        />
        {showTable ? (
          <div className="iter-table" ref={tableRef}>
            <table>
              <thead>
                <tr>
                  <th>k</th>
                  {Array.from({ length: n }, (_, i) => <th key={i}>x{i + 1}</th>)}
                  <th>Change</th>
                  <th>Residual</th>
                </tr>
              </thead>
              <tbody>
                {shown.slice(-300).map((h) => (
                  <tr key={h.k} className={h.k === p.idx ? 'current' : ''}>
                    <td>{h.k}</td>
                    {h.x!.map((v, i) => {
                      const prev = h.k > 0 ? H[h.k - 1].x![i] : v;
                      const moved = Math.abs(v - prev) > 0;
                      return <td key={i} className={moved && h.k === p.idx ? 'moved' : ''}>{fmt(v, 5)}</td>;
                    })}
                    <td>{h.k === 0 ? '—' : fmt(h.change)}</td>
                    <td>{fmt(h.residual)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : H[0].x ? (
          <div className="iter-heat">
            <div className="plot-title">Solution components over iterations</div>
            <Heatmap M={shown.map((h) => h.x!)} width={320} xLabel="component" yLabel="iteration" />
            <div className="facts">
              <span>iteration <b>{cur.k}</b></span>
              <span>residual <b>{fmt(cur.residual)}</b></span>
              <span>change <b>{cur.k === 0 ? '—' : fmt(cur.change)}</b></span>
            </div>
          </div>
        ) : (
          <div className="facts">
            <span>iteration <b>{cur.k}</b></span>
            <span>residual <b>{fmt(cur.residual)}</b></span>
          </div>
        )}
      </div>
    </section>
  );
}
