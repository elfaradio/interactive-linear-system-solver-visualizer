import { Player, SPEEDS } from './usePlayer';
import { IconEnd, IconNext, IconPause, IconPlay, IconPrev, IconReset } from './Icons';

export function PlayerControls({ p, label = 'Step' }: { p: Player; label?: string }) {
  const playText = p.playing ? 'Pause' : p.started && !p.atEnd ? 'Resume' : p.atEnd && p.started ? 'Replay' : 'Start';
  return (
    <div className="player">
      <button className="btn primary" onClick={p.toggle} disabled={p.total <= 1}>
        {p.playing ? <IconPause /> : <IconPlay />} {playText}
      </button>
      <button className="btn icon" title="Previous step" onClick={p.back} disabled={p.idx === 0}><IconPrev /></button>
      <button className="btn icon" title="Next step" onClick={p.step} disabled={p.atEnd}><IconNext /></button>
      <button className="btn icon" title="Jump to end" onClick={p.end} disabled={p.atEnd}><IconEnd /></button>
      <button className="btn icon" title="Reset" onClick={p.reset}><IconReset /></button>
      <label className="speed">
        Speed
        <input type="range" min={0} max={SPEEDS.length - 1} value={p.speedIdx} onChange={(e) => p.setSpeedIdx(Number(e.target.value))} />
        <span>{SPEEDS[p.speedIdx]}×</span>
      </label>
      <span className="counter">{label} {p.idx + 1} / {p.total}</span>
      <input
        className="scrub"
        type="range"
        min={0}
        max={Math.max(0, p.total - 1)}
        value={p.idx}
        onChange={(e) => p.seek(Number(e.target.value))}
      />
    </div>
  );
}
