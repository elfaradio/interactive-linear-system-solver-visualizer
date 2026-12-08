// Solve tab: pick a method, set iteration options, run, watch the steps, read the result.
import { useEffect, useMemo, useRef, useState } from 'react';
import { fmt, normInfVec } from '../core/matrix';
import { computeMetrics } from '../core/metrics';
import { METHODS, isIterative, runMethod, timeMethod } from '../core/solve';
import { autoRecordMode } from '../core/steps';
import { leastSquares, parametricSolution } from '../core/special';
import { DirectView } from './DirectView';
import { IterativeView } from './IterativeView';
import { ResultCard } from './ResultCard';
import { Graph2D } from './Graph2D';
import { parseIter } from './iterSettings';

const METHOD_INFO = {
    gauss: [
        'Removes variables row by row, then solves from the bottom up.',
        'Best for: small to medium dense systems.',
        'Limit: slow for very large systems.',
    ],
    'gauss-jordan': [
        'Clears each column above and below, so x is read directly.',
        'Best for: finding the inverse or the reduced form.',
        'Limit: about 50% more work than Gauss.',
    ],
    inverse: [
        'Finds A⁻¹ first, then multiplies it by b.',
        'Best for: many b\'s with the same A.',
        'Limit: the most work and the least accurate.',
    ],
    cramer: [
        'Each unknown is a ratio of two determinants.',
        'Best for: 2×2 and 3×3 systems.',
        'Limit: very slow for big systems; fails if det = 0.',
    ],
    jacobi: [
        'Guesses x, then improves every value from the previous guess.',
        'Best for: large, diagonally dominant systems.',
        'Limit: may not converge.',
    ],
    'gauss-seidel': [
        'Like Jacobi, but uses each new value immediately.',
        'Best for: same as Jacobi, usually faster.',
        'Limit: may not converge.',
    ],
};

export function SolveTab(p) {
    const n = p.sys.A.length;
    const [run, setRun] = useState(null);
    const [graphVisible, setGraphVisible] = useState(false);
    const [atEnd, setAtEnd] = useState(false);
    const [busy, setBusy] = useState(false);
    const [openInfo, setOpenInfo] = useState(null);
    const openItemRef = useRef(null);
    const graphEditRef = useRef(false);
    const iterParse = useMemo(() => parseIter(p.iter, n), [p.iter, n]);
    const iterative = isIterative(p.method);
    // a new system or method clears the old result
    useEffect(() => {
        setRun(null);
        if (graphEditRef.current)
            graphEditRef.current = false;
        else
            setGraphVisible(false);
    }, [p.version, p.method]);
    useEffect(() => {
        if (!openInfo)
            return;
        const onPointerDown = (e) => {
            if (openItemRef.current && !openItemRef.current.contains(e.target))
                setOpenInfo(null);
        };
        const onKeyDown = (e) => {
            if (e.key === 'Escape')
                setOpenInfo(null);
        };
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [openInfo]);
    const solve = () => {
        if (!p.valid)
            return;
        if (iterative && !iterParse.opts)
            return;
        setGraphVisible(true);
        setBusy(true);
        setTimeout(() => {
            const out = runMethod(p.method, p.sys.A, p.sys.b, autoRecordMode(n), { ...(iterParse.opts ?? {}), keepVectors: n <= 50 });
            const usable = out.x && out.x.every(Number.isFinite);
            const metrics = usable ? computeMetrics(p.sys.A, p.sys.b, out.x, p.sys.xTrue) : null;
            const key = Date.now();
            setRun({ key, out, metrics, timeMs: out.ok || out.iter ? 'pending' : null });
            setAtEnd(false);
            setBusy(false);
            // measure computation time separately (no recording, no drawing)
            if (out.ok || out.iter) {
                setTimeout(() => {
                    const t = timeMethod(p.method, p.sys.A, p.sys.b, iterParse.opts ?? {});
                    setRun((r) => (r && r.key === key ? { ...r, timeMs: t } : r));
                }, 30);
            }
        }, 10);
    };
    const special = useMemo(() => {
        if (!p.valid || !p.cls || p.cls.kind === 'unique' || n > 60)
            return null;
        if (p.cls.kind === 'infinite')
            return { kind: 'infinite', par: parametricSolution(p.sys.A, p.sys.b) };
        return { kind: 'none', ls: leastSquares(p.sys.A, p.sys.b) };
    }, [p.version, p.valid, p.cls]);
    const target = iterParse.opts ? (iterParse.opts.atol ?? 0) + (iterParse.opts.rtol ?? 0) * normInfVec(p.sys.b) : 0;
    const rho = p.method === 'jacobi' ? p.conv?.rhoJacobi : p.conv?.rhoGaussSeidel;
    return (<div className="stack">
      <section className="card">
        <div className="methods">
          {METHODS.map((m) => {
                const isOpen = openInfo === m.id;
                const lines = METHOD_INFO[m.id];
                return (<div key={m.id} className="method-item" ref={isOpen ? openItemRef : null}>
                <button className={`pill ${p.suggested?.method !== null && p.method === m.id ? 'on' : ''}`} onClick={() => p.setMethod(m.id)}>
                  {m.name}
                </button>
                <button type="button" className={`method-help ${isOpen ? 'on' : ''}`} aria-label={`About ${m.name}`} aria-expanded={isOpen} onClick={() => setOpenInfo(isOpen ? null : m.id)}>
                  ?
                </button>
                {isOpen && lines && (<div className="card method-popover" role="dialog" aria-label={`${m.name} info`}>
                    <div className="method-popover-head">
                      <strong>{m.name}</strong>
                      <button type="button" className="method-popover-close" aria-label="Close" onClick={() => setOpenInfo(null)}>
                        ✕
                      </button>
                    </div>
                    <div className="method-popover-body">
                      {lines.map((line, i) => <p key={i}>{line}</p>)}
                    </div>
                  </div>)}
              </div>);
            })}
        </div>

        {p.suggested && (<div className={`recommend-bar ${p.suggested.tone}`}>
            <div className="recommend-bar-text">
              <span className="chip soft">{p.suggested.method === null ? p.suggested.title : `Best fit: ${p.suggested.title}`}</span>
              <span className="muted small">{p.suggested.reason}</span>
            </div>
            {p.suggested.method !== null && p.method !== p.suggested.method && (
              <button type="button" className="btn ghost small" onClick={() => p.setMethod(p.suggested.method)}>
                Use {p.suggested.title}
              </button>
            )}
          </div>)}

        {iterative && (<div className="iter-settings">
            <label>Initial guess<input value={p.iter.x0} placeholder="0" onChange={(e) => p.setIter({ ...p.iter, x0: e.target.value })}/></label>
            <label>Abs. tolerance<input value={p.iter.atol} onChange={(e) => p.setIter({ ...p.iter, atol: e.target.value })}/></label>
            <label>Rel. tolerance<input value={p.iter.rtol} onChange={(e) => p.setIter({ ...p.iter, rtol: e.target.value })}/></label>
            <label>Max iterations<input value={p.iter.maxIter} onChange={(e) => p.setIter({ ...p.iter, maxIter: e.target.value })}/></label>
            <label className="check"><input type="checkbox" checked={p.iter.reorder} onChange={(e) => p.setIter({ ...p.iter, reorder: e.target.checked })}/> Fix zero diagonal by reordering rows</label>
          </div>)}
        {iterative && iterParse.error && <div className="note bad">{iterParse.error}</div>}
        {iterative && p.conv && (<div className="facts conv">
            <span>Diagonally dominant <b className={p.conv.dominance === 'strict' ? 'ok' : 'warn'}>{p.conv.dominance === 'strict' ? 'yes' : p.conv.dominance === 'weak' ? 'weakly' : 'no'}</b></span>
            {rho !== null && rho !== undefined && (<span>Spectral radius <b className={rho < 1 ? 'ok' : 'warn'}>{fmt(rho, 3)}</b> → {rho < 1 ? 'will converge' : 'will not converge'}</span>)}
            {(rho === null || rho === undefined) && <span className="muted">Spectral radius not estimated</span>}
          </div>)}

        <div className="row">
          <button className="btn primary big" onClick={solve} disabled={!p.valid || busy || (iterative && !iterParse.opts)}>
            {busy ? 'Solving…' : 'Solve'}
          </button>
          {!p.valid && <span className="muted small">Fix the input first</span>}
        </div>
      </section>

      {run && special?.kind === 'infinite' && (<section className="card special amber">
          <h3>Infinitely many solutions</h3>
          <div className="muted small">Every solution has the form below, for any value of {special.par.dirs.map((_, i) => `t${special.par.dirs.length > 1 ? i + 1 : ''}`).join(', ')}:</div>
          <div className="param">
            x = [{special.par.x0.map((v) => fmt(v, 4)).join(', ')}]
            {special.par.dirs.map((d, i) => (<span key={i}> + t{special.par.dirs.length > 1 ? i + 1 : ''} · [{d.map((v) => fmt(v, 4)).join(', ')}]</span>))}
          </div>
        </section>)}
      {run && special?.kind === 'none' && (<section className="card special red">
          <h3>No solution</h3>
          <div className="muted small">The equations contradict each other. Closest fit (least squares — not an exact solution):</div>
          <div className="param">x ≈ [{special.ls.x.map((v) => fmt(v, 4)).join(', ')}] <span className="muted small">residual {fmt(special.ls.residual)}</span></div>
        </section>)}

      {run && run.out.direct && <DirectView run={run.out} n={n} runKey={run.key} onEnd={setAtEnd}/>}
      {run && run.out.iter && <IterativeView run={run.out} n={n} runKey={run.key} target={target} onEnd={setAtEnd}/>}

      {run && atEnd && <ResultCard sys={p.sys} run={run.out} metrics={run.metrics} timeMs={run.timeMs}/>}
      {run && !atEnd && <section className="card hint-card"><span className="muted">Press <b>Start</b> or <b>Next</b> to walk through the steps. The result appears at the end.</span></section>}
      {(run || graphVisible) && n === 2 && p.valid && p.cls && (
        <section className="card graph-card">
          <Graph2D
            A={p.sys.A}
            b={p.sys.b}
            kind={p.cls.kind}
            point={p.cls.kind === 'unique' && run?.out?.ok ? run.out.x : null}
            trace={run?.out?.iter?.history?.map((h) => h.x).filter((x) => Array.isArray(x) && x.length === 2 && Number.isFinite(x[0]) && Number.isFinite(x[1]))}
            traceKey={run?.key}
            onEdit={(A, b) => {
                graphEditRef.current = true;
                p.onEdit(A, b);
            }}
          />
        </section>
      )}
    </div>);
}
