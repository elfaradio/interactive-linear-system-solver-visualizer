// Hand-drawn SVG line chart with optional log axes. Colours are written as attributes
// (not CSS) so the chart can be exported to PNG as-is.
import { useRef } from 'react';
import { svgToPng } from '../report/export';
import { IconDownload } from './Icons';

export interface Series {
  name: string;
  color: string;
  points: [number, number][];
  dashed?: boolean;
}

interface Props {
  series: Series[];
  title: string;
  xLabel: string;
  yLabel: string;
  logX?: boolean;
  logY?: boolean;
  /** Fixed x range (so an animation does not rescale every frame). */
  xDomain?: [number, number];
  yDomain?: [number, number];
  height?: number;
  fileName?: string;
  hline?: { y: number; label: string };
}

const W = 640;
const FONT = 'Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif';

function niceTicks(lo: number, hi: number, count = 5): number[] {
  if (hi === lo) return [lo];
  const span = hi - lo;
  const step0 = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const f = step0 / mag;
  const step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag;
  const ticks: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + step * 1e-9; t += step) ticks.push(Math.abs(t) < step * 1e-9 ? 0 : t);
  return ticks;
}

function tickLabel(v: number, log: boolean): string {
  if (log) {
    const e = Math.round(v);
    if (e === 0) return '1';
    if (e === 1) return '10';
    return `1e${e}`;
  }
  const a = Math.abs(v);
  if (a !== 0 && (a >= 1e5 || a < 1e-3)) return v.toExponential(0);
  return String(Number(v.toPrecision(4)));
}

export function Plot({ series, title, xLabel, yLabel, logX, logY, xDomain, yDomain, height = 280, fileName, hline }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const H = height;
  const m = { l: 58, r: 16, t: 14, b: 42 };
  const tx = (v: number) => (logX ? Math.log10(v) : v);
  const ty = (v: number) => (logY ? Math.log10(v) : v);
  const okX = (v: number) => Number.isFinite(v) && (!logX || v > 0);
  const okY = (v: number) => Number.isFinite(v) && (!logY || v > 0);

  let zeroSkipped = false;
  const pts = series.map((s) =>
    s.points.filter(([x, y]) => {
      const ok = okX(x) && okY(y);
      if (!ok && logY && y === 0) zeroSkipped = true;
      return ok;
    }),
  );

  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  pts.forEach((p) => p.forEach(([x, y]) => {
    x0 = Math.min(x0, tx(x)); x1 = Math.max(x1, tx(x));
    y0 = Math.min(y0, ty(y)); y1 = Math.max(y1, ty(y));
  }));
  if (hline && okY(hline.y)) { y0 = Math.min(y0, ty(hline.y)); y1 = Math.max(y1, ty(hline.y)); }
  if (xDomain) { x0 = tx(xDomain[0]); x1 = tx(xDomain[1]); }
  if (yDomain) { y0 = ty(yDomain[0]); y1 = ty(yDomain[1]); }
  const empty = !Number.isFinite(x0) || !Number.isFinite(y0);
  if (empty) { x0 = 0; x1 = 1; y0 = 0; y1 = 1; }
  if (x1 === x0) { x0 -= 1; x1 += 1; }
  if (y1 === y0) { y0 -= 1; y1 += 1; }
  if (logY) { y0 = Math.floor(y0); y1 = Math.ceil(y1); }
  else { const pad = (y1 - y0) * 0.06; y0 -= pad; y1 += pad; }

  const sx = (v: number) => m.l + ((v - x0) / (x1 - x0)) * (W - m.l - m.r);
  const sy = (v: number) => H - m.b - ((v - y0) / (y1 - y0)) * (H - m.t - m.b);

  const xt = logX ? niceTicks(Math.floor(x0), Math.ceil(x1)).filter((t) => Number.isInteger(t)) : niceTicks(x0, x1, 6);
  let yt = logY ? [] as number[] : niceTicks(y0, y1, 5);
  if (logY) {
    const span = y1 - y0;
    const stride = Math.max(1, Math.ceil(span / 6));
    for (let e = y0; e <= y1; e += stride) yt.push(e);
  }

  return (
    <div className="plot">
      <div className="plot-head">
        <span className="plot-title">{title}</span>
        <div className="legend">
          {series.map((s) => (
            <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>
          ))}
          {fileName && (
            <button className="btn ghost tiny" title="Save as PNG" onClick={() => ref.current && svgToPng(ref.current, fileName)}>
              <IconDownload size={14} /> PNG
            </button>
          )}
        </div>
      </div>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="plot-svg" fontFamily={FONT}>
        <rect x={0} y={0} width={W} height={H} fill="#ffffff" />
        {yt.map((t) => (
          <g key={`y${t}`}>
            <line x1={m.l} x2={W - m.r} y1={sy(t)} y2={sy(t)} stroke="#eef0f5" />
            <text x={m.l - 8} y={sy(t) + 4} fontSize={11} textAnchor="end" fill="#6b7280">{tickLabel(t, !!logY)}</text>
          </g>
        ))}
        {xt.filter((t) => t >= x0 - 1e-9 && t <= x1 + 1e-9).map((t) => (
          <g key={`x${t}`}>
            <line x1={sx(t)} x2={sx(t)} y1={m.t} y2={H - m.b} stroke="#f3f4f8" />
            <text x={sx(t)} y={H - m.b + 16} fontSize={11} textAnchor="middle" fill="#6b7280">{tickLabel(t, !!logX)}</text>
          </g>
        ))}
        <line x1={m.l} x2={W - m.r} y1={H - m.b} y2={H - m.b} stroke="#c9cedb" />
        <line x1={m.l} x2={m.l} y1={m.t} y2={H - m.b} stroke="#c9cedb" />
        <text x={(m.l + W - m.r) / 2} y={H - 6} fontSize={12} textAnchor="middle" fill="#374151">{xLabel}</text>
        <text transform={`translate(14 ${(m.t + H - m.b) / 2}) rotate(-90)`} fontSize={12} textAnchor="middle" fill="#374151">{yLabel}</text>
        {hline && okY(hline.y) && (
          <g>
            <line x1={m.l} x2={W - m.r} y1={sy(ty(hline.y))} y2={sy(ty(hline.y))} stroke="#9ca3af" strokeDasharray="5 4" />
            <text x={W - m.r - 4} y={sy(ty(hline.y)) - 5} fontSize={11} textAnchor="end" fill="#6b7280">{hline.label}</text>
          </g>
        )}
        {pts.map((p, si) => {
          const s = series[si];
          if (!p.length) return null;
          const d = p.map(([x, y], i) => `${i ? 'L' : 'M'}${sx(tx(x)).toFixed(1)},${sy(ty(y)).toFixed(1)}`).join('');
          return (
            <g key={s.name}>
              <path d={d} fill="none" stroke={s.color} strokeWidth={2.2} strokeDasharray={s.dashed ? '6 4' : undefined} strokeLinejoin="round" />
              {p.length <= 40 && p.map(([x, y], i) => <circle key={i} cx={sx(tx(x))} cy={sy(ty(y))} r={3} fill={s.color} />)}
            </g>
          );
        })}
        {empty && <text x={W / 2} y={H / 2} textAnchor="middle" fontSize={13} fill="#9ca3af">No data yet</text>}
      </svg>
      {zeroSkipped && <div className="note">Exact zero values cannot be drawn on a log scale and are left out.</div>}
    </div>
  );
}
