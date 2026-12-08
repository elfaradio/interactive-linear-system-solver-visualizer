import { useEffect, useMemo, useState } from 'react';
import { METHODS } from '../core/solve';
import { fmt, formatTime } from '../core/matrix';
import { METHOD_COLOR } from './colors';
const RACE_MS = 6000;
const TRACK_START = 20;
const TRACK_FINISH = 740;
function placeLabel(place) {
    if (place === 1)
        return '🥇';
    if (place === 2)
        return '🥈';
    if (place === 3)
        return '🥉';
    const suffix = place % 100 >= 11 && place % 100 <= 13 ? 'th' :
        place % 10 === 1 ? 'st' : place % 10 === 2 ? 'nd' : place % 10 === 3 ? 'rd' : 'th';
    return `${place}${suffix}`;
}
export function SpeedRace({ rows, kind = 'unique', autoStart = false, onComplete, onProgress }) {
    const [speed, setSpeed] = useState(1);
    const [logScale, setLogScale] = useState(false);
    const [elapsed, setElapsed] = useState(0);
    const [running, setRunning] = useState(false);
    const [hasRaced, setHasRaced] = useState(false);
    const lanes = useMemo(() => {
        const base = METHODS.map((method) => {
            const row = rows.find((item) => item.method === method.id) ?? null;
            const successful = !!row && row.ok && row.timeMs !== null && Number.isFinite(row.timeMs);
            return { method: method.id, name: method.name, short: method.short, row, successful };
        });
        const successfulTimes = base
            .filter((lane) => lane.successful)
            .map((lane) => lane.row.timeMs);
        const fastest = successfulTimes.length ? Math.min(...successfulTimes) : 0;
        const slowest = successfulTimes.length ? Math.max(...successfulTimes) : 0;
        const raceDuration = RACE_MS / speed;
        return base.map((lane) => {
            if (!lane.successful)
                return { ...lane, arrivalMs: raceDuration * 0.4 };
            const time = lane.row.timeMs;
            let fraction;
            if (logScale) {
                const logFastest = Math.log10(Math.max(fastest, Number.MIN_VALUE));
                const logSlowest = Math.log10(Math.max(slowest, Number.MIN_VALUE));
                fraction = (Math.log10(Math.max(time, Number.MIN_VALUE)) - logFastest + 0.15) /
                    (logSlowest - logFastest + 0.15);
            }
            else {
                fraction = slowest > 0 ? time / slowest : 1;
            }
            return { ...lane, arrivalMs: Math.max(0, Math.min(1, fraction)) * raceDuration };
        });
    }, [rows, speed, logScale]);
    const raceDuration = lanes.reduce((duration, lane) => Math.max(duration, lane.arrivalMs), 0);
    const successfulLanes = lanes.filter((lane) => lane.successful)
        .sort((a, b) => a.row.timeMs - b.row.timeMs);
    const places = new Map();
    let lastTime = -1;
    let currentPlace = 0;
    for (let i = 0; kind === 'unique' && i < successfulLanes.length; i++) {
        const lane = successfulLanes[i];
        const time = lane.row.timeMs;
        if (i === 0 || time !== lastTime)
            currentPlace = i + 1;
        places.set(lane.method, currentPlace);
        lastTime = time;
    }
    const complete = hasRaced && lanes.every((lane) => elapsed >= lane.arrivalMs);
    const finishedKey = hasRaced
        ? lanes
            .filter((lane) => elapsed >= lane.arrivalMs)
            .sort((a, b) => a.arrivalMs - b.arrivalMs)
            .map((lane) => lane.method)
            .join(',')
        : '';
    useEffect(() => {
        setElapsed(0);
        setHasRaced(autoStart);
        setRunning(autoStart);
    }, [rows, autoStart]);
    useEffect(() => {
        onComplete?.(complete);
        onProgress?.(finishedKey ? finishedKey.split(',') : [], complete);
    }, [complete, finishedKey, onComplete, onProgress]);
    useEffect(() => {
        if (!running)
            return;
        let startTime = null;
        let frame = 0;
        const tick = (now) => {
            if (startTime === null)
                startTime = now;
            const nextElapsed = Math.min(now - startTime, raceDuration);
            setElapsed(nextElapsed);
            if (nextElapsed >= raceDuration) {
                setRunning(false);
                return;
            }
            frame = window.requestAnimationFrame(tick);
        };
        frame = window.requestAnimationFrame(tick);
        return () => window.cancelAnimationFrame(frame);
    }, [running, raceDuration]);
    const startRace = () => {
        setElapsed(0);
        setHasRaced(true);
        setRunning(true);
    };
    const resetRace = () => {
        setRunning(false);
        setElapsed(0);
        setHasRaced(false);
    };
    const winners = successfulLanes.filter((lane) => places.get(lane.method) === 1);
    const fastestTime = successfulLanes[0]?.row?.timeMs;
    const noSuccess = successfulLanes.length === 0;
    const noUniqueSolution = kind !== 'unique';
    const noWinnerMessage = kind === 'infinite'
        ? 'Infinitely many solutions — the race has no winner.'
        : 'No exact solution — the race has no winner.';
    return (<section className="card speed-race-card">
      <div className="card-title">
        <h2>Speed race</h2>
        <div className="speed-race-controls">
          <button className="btn primary" onClick={startRace} disabled={running}>▶ Race</button>
          <button className="btn ghost small" onClick={resetRace}>↺ Reset</button>
          <label className="speed-race-select">Speed
            <select className="select" value={speed} disabled={running} onChange={(e) => {
            setSpeed(Number(e.target.value));
            resetRace();
        }}>
              <option value={0.5}>0.5×</option>
              <option value={1}>1×</option>
              <option value={2}>2×</option>
            </select>
          </label>
          <label className="speed-race-toggle">
            <input type="checkbox" checked={logScale} disabled={running} onChange={(e) => {
            setLogScale(e.target.checked);
            resetRace();
        }}/>
            Log scale
          </label>
        </div>
      </div>

      <div className="speed-race-lanes">
        {lanes.map((lane) => {
            const crashed = hasRaced && !lane.successful && elapsed >= lane.arrivalMs;
            const finished = hasRaced && lane.successful && elapsed >= lane.arrivalMs;
            const fraction = hasRaced
                ? lane.arrivalMs > 0 ? Math.min(1, elapsed / lane.arrivalMs) : 1
                : 0;
            const progress = lane.successful ? fraction : fraction * 0.4;
            const active = hasRaced && !finished && !crashed && running;
            const position = TRACK_START + progress * (TRACK_FINISH - TRACK_START);
            return (<div className="speed-race-lane" key={lane.method}>
              <div className="speed-race-method" style={{ color: METHOD_COLOR[lane.method] }}>
                <span className="speed-race-full">{lane.name}</span>
                <span className="speed-race-short">{lane.short}</span>
              </div>
              <div className="speed-race-track-area">
                <svg className="speed-race-track-svg" viewBox="0 0 1000 42" preserveAspectRatio="none" aria-hidden="true">
                  <line x1={TRACK_START} y1="17" x2={TRACK_FINISH} y2="17" stroke="var(--svg-track, #e4e8f2)" strokeWidth="6" strokeLinecap="round"/>
                  <line x1={TRACK_START} y1="17" x2={position} y2="17" stroke={METHOD_COLOR[lane.method]} strokeWidth="5" strokeLinecap="round"/>
                  {active && position > TRACK_START + 12 && (
                    <line className="race-trail-flow" x1={TRACK_START} y1="17" x2={position} y2="17" stroke="#ffffff" strokeWidth="2" strokeDasharray="6 8" strokeOpacity="0.7"/>
                  )}
                  {Array.from({ length: 16 }, (_, i) => {
                    const col = i % 2, row = Math.floor(i / 2);
                    return (<rect key={i} x={TRACK_FINISH - 4 + col * 4} y={4 + row * 4} width="4" height="4" fill={(col + row) % 2 === 0 ? 'var(--svg-checker-dark, #25283a)' : 'var(--svg-checker-light, #fff)'}/>);
                })}
                </svg>
                <span className="speed-race-marker start">START</span>
                <span className="speed-race-marker finish">FINISH</span>
                <span className={`speed-race-ball${crashed ? ' crashed' : ''}${active ? ' active' : ''}${finished ? ' finished' : ''}`} style={{ left: `${(position / 1000) * 100}%`, backgroundColor: crashed ? '#dc2626' : METHOD_COLOR[lane.method], color: METHOD_COLOR[lane.method] }} aria-label={lane.name}/>
                {active && (<span className="speed-race-place muted">
                    <span>{Math.round(progress * 100)}%</span>
                  </span>)}
                {finished && (<span className="speed-race-place">
                    {!noUniqueSolution && <b>{placeLabel(places.get(lane.method) ?? 0)}</b>}
                    <span>{formatTime(lane.row.timeMs)}</span>
                  </span>)}
              </div>
              {finished && noUniqueSolution && lane.successful && (
                <div className="speed-race-note">
                  {kind === 'infinite'
                    ? `Found one solution (${lane.row.x.map((value) => fmt(value))}) — one of infinitely many`
                    : 'Not an exact solution'}
                </div>
              )}
              {crashed && <div className="speed-race-failure">💥 {lane.row?.status ?? 'No result'}</div>}
            </div>);
        })}
      </div>

      {complete && noUniqueSolution && (<div className="speed-race-banner no-winner">
          <b>{noWinnerMessage}</b>
          <span>Times are computation only, median of repeated runs.</span>
        </div>)}

      {complete && !noUniqueSolution && (<div className={`speed-race-banner${noSuccess ? ' failed' : ''}`}>
          {noSuccess ? (<b>💥 Every method failed on this system.</b>) : (<b>
              🏆 Fastest:{' '}
              {winners.map((lane, index) => (<span key={lane.method}>
                  {index > 0 && ' & '}
                  <strong style={{ color: METHOD_COLOR[lane.method] }}>{lane.name}</strong>
                </span>))}
              {' — '}{formatTime(fastestTime)}
            </b>)}
          <span>Times are computation only, median of repeated runs.</span>
        </div>)}
    </section>);
}
