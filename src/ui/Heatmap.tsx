// Heatmap summary for large matrices: colour shows the size of each entry (log scale),
// white = zero. The pivot cell / row is outlined.
import { Mat } from '../core/matrix';

interface Props {
  M: Mat;
  split?: number;
  pivot?: [number, number];
  rows?: number[];
  width?: number;
  /** Optional axis captions. */
  xLabel?: string;
  yLabel?: string;
}

function color(v: number, lo: number, hi: number): string {
  if (v === 0 || !Number.isFinite(v)) return v === 0 ? 'var(--heatmap-zero, #ffffff)' : '#dc2626';
  const t = hi > lo ? (Math.log10(Math.abs(v)) - lo) / (hi - lo) : 1;
  const s = Math.max(0, Math.min(1, t));
  // light indigo → deep indigo
  const r = Math.round(232 - s * (232 - 49));
  const g = Math.round(234 - s * (234 - 46));
  const b = Math.round(255 - s * (255 - 129));
  return `rgb(${r},${g},${b})`;
}

export function Heatmap({ M, split, pivot, rows, width = 520, xLabel, yLabel }: Props) {
  const R = M.length, C = M[0]?.length ?? 0;
  let lo = Infinity, hi = -Infinity;
  for (const row of M) for (const v of row) {
    if (v !== 0 && Number.isFinite(v)) {
      const l = Math.log10(Math.abs(v));
      if (l < lo) lo = l;
      if (l > hi) hi = l;
    }
  }
  lo = Math.max(lo, hi - 16);
  const cell = Math.max(2, Math.min(18, Math.floor(width / C)));
  const W = cell * C, H = cell * R;
  return (
    <div className="heatmap">
      <svg viewBox={`0 0 ${W + 2} ${H + 2}`} width={W + 2} height={H + 2} style={{ maxWidth: '100%', height: 'auto' }}>
        <g transform="translate(1,1)">
          {M.map((row, i) =>
            row.map((v, j) => (
              <rect key={`${i}-${j}`} x={j * cell} y={i * cell} width={cell} height={cell} fill={color(v, lo, hi)} />
            )),
          )}
          {rows?.map((r) => (
            <rect key={`r${r}`} x={0} y={r * cell} width={W} height={cell} fill="none" stroke="#2563eb" strokeWidth={1.5} />
          ))}
          {split !== undefined && split < C && <line x1={split * cell} x2={split * cell} y1={0} y2={H} stroke="var(--ink, #1e2433)" strokeWidth={1.5} />}
          {pivot && <rect x={pivot[1] * cell} y={pivot[0] * cell} width={cell} height={cell} fill="none" stroke="#f59e0b" strokeWidth={2.5} />}
          <rect x={0} y={0} width={W} height={H} fill="none" stroke="var(--heatmap-border, #d6dae6)" />
        </g>
      </svg>
      <div className="heat-legend">
        {yLabel && <span>{yLabel} ↓</span>}
        {xLabel && <span>{xLabel} →</span>}
        <span className="swatch" style={{ background: 'var(--heatmap-zero, #ffffff)' }} /> zero
        <span className="swatch" style={{ background: color(10, 0, 1) }} /> large
        {pivot && <><span className="swatch outline-amber" /> pivot</>}
      </div>
    </div>
  );
}
