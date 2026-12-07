// Simple horizontal bar chart (SVG, exportable to PNG).
import { useRef } from 'react';
import { svgToPng } from '../report/export';
import { IconDownload } from './Icons';

export interface Bar { label: string; value: number | null; color: string; text?: string }

export function BarChart({ bars, title, log, fileName }: { bars: Bar[]; title: string; log?: boolean; fileName?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const W = 460, rowH = 30, m = { l: 150, r: 80, t: 6, b: 6 };
  const H = m.t + m.b + bars.length * rowH;
  const vals = bars.map((b) => b.value).filter((v): v is number => v !== null && Number.isFinite(v) && (!log || v > 0));
  const f = (v: number) => (log ? Math.log10(v) : v);
  let lo = log ? Math.floor(Math.min(...vals.map(f), 0)) - 1 : 0;
  const hi = vals.length ? Math.max(...vals.map(f)) : 1;
  if (log && !vals.length) lo = 0;
  const sx = (v: number) => m.l + ((f(v) - lo) / (hi - lo || 1)) * (W - m.l - m.r);
  return (
    <div className="plot">
      <div className="plot-head">
        <span className="plot-title">{title}</span>
        {fileName && (
          <button className="btn ghost tiny" onClick={() => ref.current && svgToPng(ref.current, fileName)}>
            <IconDownload size={14} /> PNG
          </button>
        )}
      </div>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="plot-svg" fontFamily="Inter, system-ui, sans-serif">
        <rect x={0} y={0} width={W} height={H} fill="var(--svg-bg, #ffffff)" />
        {bars.map((b, i) => {
          const y = m.t + i * rowH;
          const ok = b.value !== null && Number.isFinite(b.value) && (!log || b.value > 0);
          const x2 = ok ? Math.max(m.l + 2, sx(b.value!)) : m.l;
          return (
            <g key={b.label}>
              <text x={m.l - 8} y={y + rowH / 2 + 4} fontSize={12} textAnchor="end" fill="var(--svg-ink, #374151)">{b.label}</text>
              <rect x={m.l} y={y + 6} width={x2 - m.l} height={rowH - 12} rx={4} fill={ok ? b.color : 'var(--svg-grid, #e5e7eb)'} />
              <text x={x2 + 6} y={y + rowH / 2 + 4} fontSize={11} fill="var(--muted, #6b7280)">{b.text ?? (ok ? String(b.value) : '—')}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
