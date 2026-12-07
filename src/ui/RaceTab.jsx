import { useEffect, useMemo, useState } from 'react';
import { convergenceInfo } from '../core/convergence';
import { TERMINATION_TEXT, gaussSeidel, jacobi } from '../core/iterative';
import { fmt, normInfVec } from '../core/matrix';
import { METHOD_COLOR } from './colors';
import { parseIter } from './iterSettings';
import { PlayerControls } from './PlayerControls';
import { usePlayer } from './usePlayer';
const SVG_WIDTH = 680;
const SVG_HEIGHT = 180;
const START_X = 142;
const FINISH_X = 628;
const LANE_Y = { jacobi: 48, 'gauss-seidel': 112 };
function laneProgress(result, k, target) {
    const first = result.history[0]?.residual ?? 0;
    const residual = result.history[k]?.residual ?? first;
    if (first <= target || residual <= 0)
        return 1;
    if (!Number.isFinite(first) || !Number.isFinite(residual))
        return 0;
    const denominator = Math.log10(Math.max(first, Number.MIN_VALUE)) -
        Math.log10(Math.max(target, Number.MIN_VALUE));
    if (denominator <= 0 || !Number.isFinite(denominator))
        return 0;
    const progress = (Math.log10(first) - Math.log10(residual)) / denominator;
    return Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
}
function checkedFinishLine(y) {
    return Array.from({ length: 8 }, (_, i) => (<rect key={i} x={FINISH_X - 4 + (i % 2) * 4} y={y - 14 + Math.floor(i / 2) * 4} width={4} height={4} fill={Math.floor(i / 2) % 2 === i % 2 ? 'var(--svg-checker-dark, #202334)' : 'var(--svg-checker-light, #fff)'}/>));
}
function WinnerBanner({ results }) {
    const j = results.jacobi;
    const g = results.gaussSeidel;
    const jWon = j.termination === 'converged';
    const gWon = g.termination === 'converged';
    if (jWon && gWon) {
        if (j.iterations === g.iterations) {
            return <div className="race-winner-banner">🏆 It&apos;s a tie! Both finished in {j.iterations} iterations.</div>;
        }
        const winner = j.iterations < g.iterations ? ['Jacobi', j, g] : ['Gauss–Seidel', g, j];
        return (<div className="race-winner-banner">
        🏆 {winner[0]} wins! {winner[1].iterations} vs {winner[2].iterations} iterations
      </div>);
    }
    if (jWon || gWon) {
        const winner = jWon ? ['Jacobi', j] : ['Gauss–Seidel', g];
        return <div className="race-winner-banner">🏆 {winner[0]} wins in {winner[1].iterations} iterations!</div>;
    }
    return (<div className="race-winner-banner crash">
      <b>💥 Both crashed — this system does not suit iterative methods</b>
      <span>Try Gaussian Elimination instead.</span>
    </div>);
}
export function RaceTab({ sys, valid, iter }) {
    const [results, setResults] = useState(null);
    const [raceSeed, setRaceSeed] = useState(0);
    const n = sys.A.length;
    const parsed = useMemo(() => parseIter(iter, n), [iter, n]);
    const total = results
        ? Math.max(results.jacobi.history.length, results.gaussSeidel.history.length)
        : 1;
    const player = usePlayer(total, sys);
    const convergence = useMemo(() => valid ? convergenceInfo(sys.A) : null, [sys, valid]);
    const target = parsed.opts ? parsed.opts.atol + parsed.opts.rtol * normInfVec(sys.b) : 0;
    const atEnd = !!results && player.atEnd;
    useEffect(() => {
        setResults(null);
        player.reset();
    }, [sys, valid]);
    useEffect(() => {
        if (raceSeed > 0 && results && !player.playing) {
            player.toggle();
        }
    }, [raceSeed]);
    const startRace = () => {
        if (!valid || !parsed.opts)
            return;
        const opts = { ...parsed.opts, keepVectors: false };
        const next = {
            jacobi: jacobi(sys.A, sys.b, opts),
            gaussSeidel: gaussSeidel(sys.A, sys.b, opts),
        };
        player.reset();
        setResults(next);
        setRaceSeed((s) => s + 1);
    };
    const renderLane = (id, result, name) => {
        const laneIndex = Math.min(player.idx, result.history.length - 1);
        const record = result.history[laneIndex];
        const finished = result.termination === 'converged' && laneIndex === result.history.length - 1;
        const failed = result.termination !== 'converged' &&
            result.termination !== 'invalid-diagonal' &&
            laneIndex === result.history.length - 1;
        const cannotStart = result.termination === 'invalid-diagonal';
        const progress = cannotStart ? 0 : laneProgress(result, laneIndex, target);
        const runnerX = START_X + progress * (FINISH_X - START_X);
        const y = LANE_Y[id];
        const wobble = result.termination === 'diverging' && !failed &&
            !!record && record.residual > (result.history[0]?.residual ?? 0);
        const active = player.playing && !finished && !failed && !cannotStart;
        const trailW = Math.max(0, runnerX - START_X);
        return (<g key={id}>
        <text x="8" y={y + 5} fill={METHOD_COLOR[id]} fontSize="15" fontWeight="700">{name}</text>
        <line x1={START_X} y1={y} x2={FINISH_X} y2={y} stroke="var(--svg-track, #e5e8f0)" strokeWidth="7" strokeLinecap="round"/>
        <rect className="race-trail-bar" x={START_X} y={y - 2.5} width={trailW} height={5} rx={2.5} fill={METHOD_COLOR[id]} opacity={0.55}/>
        {active && trailW > 8 && (
          <line className="race-trail-flow" x1={START_X} y1={y} x2={runnerX} y2={y} stroke="#ffffff" strokeWidth="2" strokeDasharray="5 7" strokeOpacity="0.65"/>
        )}
        {checkedFinishLine(y)}
        <g className="race-runner-position" transform={`translate(${runnerX} ${y})`}>
          {active && <circle className="race-pulse-ring" cx="0" cy="0" r="19" fill="none" stroke={METHOD_COLOR[id]} strokeWidth="2"/>}
          {finished && <circle className="race-finish-ring" cx="0" cy="0" r="20" fill="none" stroke="#15803d" strokeWidth="2.5"/>}
          <circle className={`race-runner${failed ? ' crashed' : ''}${wobble ? ' wobble' : ''}`} cx="0" cy="0" r="15" fill={failed ? '#dc2626' : METHOD_COLOR[id]} stroke="var(--card, #fff)" strokeWidth="3"/>
          <text x="0" y="3.5" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800" fontFamily="ui-monospace, Menlo, monospace">
            {record?.k ?? 0}
          </text>
        </g>
        <text x={FINISH_X + 14} y={y + 4} fill="var(--muted, #7b8191)" fontSize="11" fontWeight="700" fontFamily="ui-monospace, Menlo, monospace">
          {Math.round(progress * 100)}%
        </text>
        <text x={START_X} y={y + 29} textAnchor="middle" fill="var(--muted, #7b8191)" fontSize="10">START</text>
        <text x={FINISH_X} y={y + 29} textAnchor="middle" fill="var(--muted, #7b8191)" fontSize="10">FINISH</text>
        <text x={START_X} y={y + 45} fill="var(--muted, #747b8b)" fontSize="11">
          Iteration {record?.k ?? 0} · residual {fmt(record?.residual)}
        </text>
        {cannotStart && <foreignObject x="440" y={y + 31} width="220" height="28"><div className="race-status-chip amber">Can&apos;t start: zero diagonal</div></foreignObject>}
        {finished && <foreignObject x="440" y={y + 31} width="220" height="28"><div className="race-status-chip green">🏁 Finished in {result.iterations} iterations</div></foreignObject>}
        {failed && <foreignObject x="440" y={y + 31} width="220" height="28"><div className="race-status-chip red">💥 {TERMINATION_TEXT[result.termination]}</div></foreignObject>}
      </g>);
    };
    return (<div className="stack">
      <section className="card race-tab">
        <div className="card-title">
          <div>
            <h2>Jacobi vs Gauss–Seidel</h2>
            <div className="muted small">{sys.name} · {n} × {n}</div>
          </div>
          {results && (<button className="btn primary" onClick={startRace} disabled={!valid || !parsed.opts}>Race again</button>)}
        </div>
        <div className="muted small">Both methods use the same starting guess and tolerances.</div>
        {convergence && (<div className="facts race-facts">
            <span>Diagonal dominance <b>{convergence.dominance}</b></span>
            {convergence.rhoJacobi !== null && (<span>
                Spectral radius: Jacobi <b className={convergence.rhoJacobi < 1 ? 'ok' : 'warn'}>{fmt(convergence.rhoJacobi, 3)}</b>
                {' · '}Gauss–Seidel <b className={convergence.rhoGaussSeidel !== null && convergence.rhoGaussSeidel < 1 ? 'ok' : 'warn'}>{fmt(convergence.rhoGaussSeidel, 3)}</b>
              </span>)}
          </div>)}
        <div className="row">
          {!results && <button className="btn primary big" onClick={startRace} disabled={!valid || !parsed.opts}>Start race</button>}
          {parsed.error && <div className="note bad">{parsed.error}</div>}
          {!valid && <div className="note bad">Fix the system input before starting the race.</div>}
        </div>
        {results && (<>
            <PlayerControls p={player} label="Iteration"/>
            <div className="race-svg-wrap">
              <svg className="race-svg" viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`} role="img" aria-label="Jacobi and Gauss–Seidel iteration race">
                {renderLane('jacobi', results.jacobi, 'Jacobi')}
                {renderLane('gauss-seidel', results.gaussSeidel, 'Gauss–Seidel')}
              </svg>
            </div>
            {atEnd && <WinnerBanner results={results}/>}
          </>)}
      </section>
    </div>);
}
