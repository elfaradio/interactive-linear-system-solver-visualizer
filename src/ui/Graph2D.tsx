// For 2×2 systems: each equation is a line (Lecture 7, Fig 7.1).
// Crossing lines → unique, parallel → no solution, same line → infinitely many.
import { useRef } from 'react';
import { Mat, Vec, fmt } from '../core/matrix';
import { SystemKind } from '../core/classify';
import { svgToPng } from '../report/export';
import { IconDownload } from './Icons';

const COLORS = ['#4f46e5', '#db2777'];

export function Graph2D({ A, b, kind, point }: { A: Mat; b: Vec; kind: SystemKind; point: Vec | null }) {
  const ref = useRef<SVGSVGElement>(null);
  const S = 360, pad = 28;
  const cx = point ? point[0] : 0, cy = point ? point[1] : 0;
  let span = Math.max(4, 1.6 * Math.max(Math.abs(cx), Math.abs(cy)));
  if (point) span = Math.max(4, 2 * Math.max(Math.abs(point[0]), Math.abs(point[1])) + 2);
  span = Math.ceil(span);
  const lo = -span, hi = span;
  const sx = (x: number) => pad + ((x - lo) / (hi - lo)) * (S - 2 * pad);
  const sy = (y: number) => S - pad - ((y - lo) / (hi - lo)) * (S - 2 * pad);
  const step = span <= 6 ? 1 : span <= 12 ? 2 : Math.ceil(span / 6);
  const grid: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) grid.push(t);

  const lines = A.map(([a1, a2], i) => {
    const c = b[i];
    if (Math.abs(a2) > 1e-12) {
      return { x1: lo, y1: (c - a1 * lo) / a2, x2: hi, y2: (c - a1 * hi) / a2 };
    }
    if (Math.abs(a1) > 1e-12) return { x1: c / a1, y1: lo, x2: c / a1, y2: hi };
    return null;
  });

  const label = (i: number) => {
    const [a1, a2] = A[i];
    const t = (v: number, s: string, first: boolean) =>
      v === 0 ? '' : `${v < 0 ? ' − ' : first ? '' : ' + '}${Math.abs(v) === 1 ? '' : fmt(Math.abs(v), 3)}${s}`;
    return `${t(a1, 'x', true)}${t(a2, 'y', a1 === 0)} = ${fmt(b[i], 3)}`;
  };

  return (
    <div className="plot graph2d">
      <div className="plot-head">
        <span className="plot-title">Graph</span>
        <button className="btn ghost tiny" onClick={() => ref.current && svgToPng(ref.current, 'graph.png')}>
          <IconDownload size={14} /> PNG
        </button>
      </div>
      <svg ref={ref} viewBox={`0 0 ${S} ${S}`} className="plot-svg square" fontFamily="Inter, system-ui, sans-serif">
        <defs>
          <clipPath id="g2clip"><rect x={pad} y={pad} width={S - 2 * pad} height={S - 2 * pad} /></clipPath>
        </defs>
        <rect x={0} y={0} width={S} height={S} fill="#ffffff" />
        {grid.map((t) => (
          <g key={t}>
            <line x1={sx(t)} x2={sx(t)} y1={pad} y2={S - pad} stroke="#f0f2f7" />
            <line x1={pad} x2={S - pad} y1={sy(t)} y2={sy(t)} stroke="#f0f2f7" />
            {t !== 0 && <text x={sx(t)} y={sy(0) + 13} fontSize={9} textAnchor="middle" fill="#9ca3af">{t}</text>}
            {t !== 0 && <text x={sx(0) - 4} y={sy(t) + 3} fontSize={9} textAnchor="end" fill="#9ca3af">{t}</text>}
          </g>
        ))}
        <line x1={pad} x2={S - pad} y1={sy(0)} y2={sy(0)} stroke="#9ca3af" />
        <line x1={sx(0)} x2={sx(0)} y1={pad} y2={S - pad} stroke="#9ca3af" />
        <g clipPath="url(#g2clip)">
          {lines.map((l, i) =>
            l ? (
              <line key={i} x1={sx(l.x1)} y1={sy(l.y1)} x2={sx(l.x2)} y2={sy(l.y2)} stroke={COLORS[i]}
                strokeWidth={kind === 'infinite' && i === 1 ? 2.5 : 3} strokeDasharray={kind === 'infinite' && i === 1 ? '8 6' : undefined} />
            ) : null,
          )}
          {point && kind === 'unique' && (
            <g>
              <circle cx={sx(point[0])} cy={sy(point[1])} r={6} fill="#f59e0b" stroke="#fff" strokeWidth={2} />
              <text x={sx(point[0]) + 9} y={sy(point[1]) - 9} fontSize={12} fontWeight={600} fill="#1e2433">
                ({fmt(point[0], 3)}, {fmt(point[1], 3)})
              </text>
            </g>
          )}
        </g>
      </svg>
      <div className="legend col">
        {A.map((_, i) => <span key={i}><i style={{ background: COLORS[i] }} />{label(i)}</span>)}
        <span className="muted small">
          {kind === 'unique' ? 'Lines cross at one point' : kind === 'none' ? 'Parallel lines never meet' : 'Both equations are the same line'}
        </span>
      </div>
    </div>
  );
}
