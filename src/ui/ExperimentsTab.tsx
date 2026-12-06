// Experiments (section 2.6): effect of system size, sparsity and conditioning,
// observed growth vs theoretical cost, and the effect of the initial guess.
import { useState } from 'react';
import { GEN_LABEL, GenKind, generate, rng } from '../core/generators';
import { fmt } from '../core/matrix';
import { computeMetrics } from '../core/metrics';
import { METHODS, MethodId, isIterative, methodName, runMethod, timeMethod } from '../core/solve';
import { TERMINATION_TEXT } from '../core/iterative';
import { downloadCSV } from '../report/export';
import { Plot } from './Plot';
import { IconDownload } from './Icons';
import { METHOD_COLOR } from './colors';
import { IterSettings, parseIter } from './iterSettings';
import { Sys } from './SystemPanel';

const SIZES = [5, 10, 25, 50, 100, 150, 200, 300];

interface Row { n: number; method: MethodId; timeMs: number | null; residual: number | null; forward: number | null; iterations: number | null; status: string }

const sleep = () => new Promise((r) => setTimeout(r, 0));

export function ExperimentsTab({ sys, valid, iter }: { sys: Sys; valid: boolean; iter: IterSettings }) {
  const [kind, setKind] = useState<GenKind>('tridiagonal');
  const [sizes, setSizes] = useState<number[]>([10, 25, 50, 100, 200]);
  // Cramer's rule is off by default here: it is very slow for large n (limited to n ≤ 60)
  const [methods, setMethods] = useState<MethodId[]>(METHODS.filter((m) => m.id !== 'cramer').map((m) => m.id));
  const [rows, setRows] = useState<Row[] | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [guessRows, setGuessRows] = useState<{ guess: string; method: MethodId; iterations: number; status: string }[] | null>(null);

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const runSizes = async () => {
    const opts = parseIter(iter, 2).opts ?? {};
    const out: Row[] = [];
    const ns = [...sizes].sort((a, b) => a - b);
    for (const n of ns) {
      const t = generate(kind, n, 1);
      for (const m of methods) {
        setProgress(`n = ${n} · ${methodName(m)}`);
        await sleep();
        const r = runMethod(m, t.A, t.b, 'none', { ...opts, x0: undefined, keepVectors: false });
        const usable = r.x && r.x.every(Number.isFinite);
        const met = usable ? computeMetrics(t.A, t.b, r.x!, t.xTrue) : null;
        const timeMs = r.ok || r.iter ? timeMethod(m, t.A, t.b, { ...opts, x0: undefined }) : null;
        out.push({ n, method: m, timeMs, residual: met?.residual ?? null, forward: met?.forwardError ?? null, iterations: r.iter?.iterations ?? null, status: r.status });
        setRows([...out]);
      }
    }
    setProgress(null);
  };

  const runGuesses = () => {
    const n = sys.A.length;
    const base = parseIter(iter, n).opts ?? {};
    const r = rng(42);
    const guesses: [string, number[]][] = [
      ['zero', new Array(n).fill(0)],
      ['ones', new Array(n).fill(1)],
      ['random (−10…10)', Array.from({ length: n }, () => 20 * r() - 10)],
      ['far (1000)', new Array(n).fill(1000)],
    ];
    const res: { guess: string; method: MethodId; iterations: number; status: string }[] = [];
    for (const [g, x0] of guesses) {
      for (const m of ['jacobi', 'gauss-seidel'] as MethodId[]) {
        const o = runMethod(m, sys.A, sys.b, 'none', { ...base, x0, keepVectors: false });
        res.push({ guess: g, method: m, iterations: o.iter!.iterations, status: TERMINATION_TEXT[o.iter!.termination] });
      }
    }
    setGuessRows(res);
  };

  // observed growth: slope of log(time) against log(n) between the smallest and largest size
  const growth = (m: MethodId) => {
    const pts = (rows ?? []).filter((r) => r.method === m && r.timeMs && r.timeMs > 0);
    if (pts.length < 2) return null;
    const a = pts[0], b = pts[pts.length - 1];
    return Math.log(b.timeMs! / a.timeMs!) / Math.log(b.n / a.n);
  };
  const usedMethods = methods.filter((m) => rows?.some((r) => r.method === m));

  const exportRows = () => rows && downloadCSV('experiment-size.csv', [
    ['matrix', 'n', 'method', 'time ms', 'residual', 'forward error', 'iterations', 'status'],
    ...rows.map((r) => [GEN_LABEL[kind], r.n, methodName(r.method), r.timeMs, r.residual, r.forward, r.iterations, r.status]),
  ]);

  return (
    <div className="stack">
      <section className="card">
        <div className="card-title"><h2>Size experiment</h2></div>
        <div className="exp-form">
          <label>Matrix
            <select className="select" value={kind} onChange={(e) => setKind(e.target.value as GenKind)}>
              {(Object.keys(GEN_LABEL) as GenKind[]).map((k) => <option key={k} value={k}>{GEN_LABEL[k]}</option>)}
            </select>
          </label>
          <div>
            <div className="lbl">Sizes</div>
            <div className="chips">
              {SIZES.map((s) => <button key={s} className={`pill small ${sizes.includes(s) ? 'on' : ''}`} onClick={() => setSizes(toggle(sizes, s))}>{s}</button>)}
            </div>
          </div>
          <div>
            <div className="lbl">Methods</div>
            <div className="chips">
              {METHODS.map((m) => (
                <button key={m.id} className={`pill small ${methods.includes(m.id) ? 'on' : ''}`} onClick={() => setMethods(toggle(methods, m.id))}>
                  <i className="dot" style={{ background: METHOD_COLOR[m.id] }} />{m.short}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="row">
          <button className="btn primary big" onClick={runSizes} disabled={!!progress || !sizes.length || !methods.length}>
            {progress ? 'Running…' : 'Run experiment'}
          </button>
          {progress && <span className="muted small">{progress}</span>}
          {rows && !progress && <button className="btn ghost small" onClick={exportRows}><IconDownload /> Results CSV</button>}
        </div>
        <div className="muted tiny-text">Each system uses x* = all ones and b = A x*, so the exact answer is known. Same seed every run.</div>
      </section>

      {rows && rows.length > 0 && (
        <>
          <div className="two">
            <section className="card">
              <Plot title="Time vs size" xLabel="n (log scale)" yLabel="ms (log scale)" logX logY interactive fileName="time-vs-size.png"
                series={usedMethods.map((m) => ({ name: methodName(m), color: METHOD_COLOR[m], points: rows.filter((r) => r.method === m && r.timeMs).map((r) => [r.n, r.timeMs!] as [number, number]) }))} />
            </section>
            <section className="card">
              <Plot title="Forward error vs size" xLabel="n (log scale)" yLabel="error (log scale)" logX logY interactive fileName="error-vs-size.png"
                series={usedMethods.map((m) => ({ name: methodName(m), color: METHOD_COLOR[m], points: rows.filter((r) => r.method === m && r.forward !== null).map((r) => [r.n, r.forward!] as [number, number]) }))} />
            </section>
          </div>
          <section className="card">
            <h3>Growth of time with n</h3>
            <div className="table-wrap">
              <table className="data">
                <thead><tr><th>Method</th><th>Observed</th><th>Expected (dense)</th></tr></thead>
                <tbody>
                  {usedMethods.map((m) => {
                    const g = growth(m);
                    return (
                      <tr key={m}>
                        <td><i className="dot" style={{ background: METHOD_COLOR[m] }} />{methodName(m)}</td>
                        <td>{g === null ? '—' : `n^${g.toFixed(2)}`}</td>
                        <td>{isIterative(m) ? 'n^2 per iteration' : 'n^3'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="table-wrap scroll">
              <table className="data">
                <thead><tr><th>n</th><th>Method</th><th>Status</th><th>Time</th><th>Residual</th><th>Forward error</th><th>Iterations</th></tr></thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td>{r.n}</td>
                      <td><i className="dot" style={{ background: METHOD_COLOR[r.method] }} />{methodName(r.method)}</td>
                      <td>{r.status}</td>
                      <td>{r.timeMs === null ? '—' : `${fmt(r.timeMs, 3)} ms`}</td>
                      <td>{fmt(r.residual)}</td>
                      <td>{fmt(r.forward)}</td>
                      <td>{r.iterations ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <section className="card">
        <div className="card-title"><h2>Initial guess</h2><span className="muted small">{sys.name}</span></div>
        <div className="muted small">Runs Jacobi and Gauss–Seidel on the current system from different starting vectors.</div>
        <div className="row">
          <button className="btn primary" onClick={runGuesses} disabled={!valid || !parseIter(iter, sys.A.length).opts}>Run</button>
          {guessRows && <button className="btn ghost small" onClick={() => downloadCSV('experiment-initial-guess.csv', [['initial guess', 'method', 'iterations', 'status'], ...guessRows.map((g) => [g.guess, methodName(g.method), g.iterations, g.status])])}><IconDownload /> CSV</button>}
        </div>
        {guessRows && (
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Initial guess</th><th>Jacobi</th><th>Gauss–Seidel</th></tr></thead>
              <tbody>
                {['zero', 'ones', 'random (−10…10)', 'far (1000)'].map((g) => {
                  const j = guessRows.find((r) => r.guess === g && r.method === 'jacobi')!;
                  const s = guessRows.find((r) => r.guess === g && r.method === 'gauss-seidel')!;
                  return (
                    <tr key={g}>
                      <td>{g}</td>
                      <td>{j.iterations} it · {j.status}</td>
                      <td>{s.iterations} it · {s.status}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
