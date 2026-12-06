// Step-by-step replay of Gaussian elimination, Gauss–Jordan or matrix inversion.
import { useEffect } from 'react';
import { RunOutput } from '../core/solve';
import { fmt } from '../core/matrix';
import { usePlayer } from './usePlayer';
import { PlayerControls } from './PlayerControls';
import { MatrixGrid } from './MatrixGrid';
import { Heatmap } from './Heatmap';

const KIND_LABEL: Record<string, string> = {
  start: 'Start', pivot: 'Pivot', swap: 'Row swap', eliminate: 'Eliminate', normalize: 'Normalize',
  back: 'Back substitution', replace: 'Replace column', det: 'Determinant', done: 'Done', error: 'Stopped',
};

export function DirectView({ run, n, runKey, onEnd }: { run: RunOutput; n: number; runKey: number; onEnd: (atEnd: boolean) => void }) {
  const steps = run.direct!.steps;
  const p = usePlayer(steps.length, runKey);
  const step = steps[p.idx];
  const done = steps.length === 0 || p.atEnd;
  useEffect(() => onEnd(done), [done]);

  if (!steps.length) {
    return (
      <section className="card">
        <div className="card-title"><h2>Steps</h2></div>
        <div className="muted small">Large system ({n} × {n}) — the steps are not animated. Final matrix:</div>
        <Heatmap M={run.direct!.final} split={n} />
      </section>
    );
  }

  const right = run.method === 'inverse' ? (step.kind === 'done' ? 'A⁻¹' : 'I') : 'b';
  return (
    <section className="card">
      <div className="card-title">
        <h2>Steps</h2>
        {steps.length > 0 && n > 8 && <span className="muted small">Summary view: one step per column</span>}
      </div>
      <PlayerControls p={p} />
      <div className={`step-note kind-${step.kind}`}>
        <span className="tag">{KIND_LABEL[step.kind]}</span>
        <span>{step.note}</span>
        {step.multiplier !== undefined && <span className="mult">multiplier {fmt(step.multiplier)}</span>}
      </div>
      <MatrixGrid M={step.M} split={n} step={step} rightLabel={right} />
      {step.x && (
        <div className="xknown">
          {step.x.map((v, i) => (
            <span key={i} className={v === null ? 'pending' : 'known'}>x{i + 1} = {v === null ? '?' : fmt(v, 5)}</span>
          ))}
        </div>
      )}
      {n <= 10 && run.method !== 'inverse' || n <= 6 ? (
      <div className="hl-legend">
        <span><i className="sw pivot" /> pivot</span>
        <span><i className="sw changed" /> changed</span>
        <span><i className="sw swap" /> swapped</span>
        <span><i className="sw source" /> pivot row</span>
      </div>
      ) : null}
    </section>
  );
}
