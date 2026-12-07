// Hand-drawn SVG line chart with optional log axes. Colours are written as attributes
// (not CSS) so the chart can be exported to PNG as-is.
import { useEffect, useRef, useState } from 'react';
import { fmt } from '../core/matrix';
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
  interactive?: boolean;
}

interface CursorPoint {
  x: number;
  y: number;
  px: number;
  py: number;
  seriesName?: string;
  color?: string;
}

interface DragState {
  px: number;
  py: number;
  panX: number;
  panY: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  baseXSpan: number;
  baseYSpan: number;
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

export function Plot({ series, title, xLabel, yLabel, logX, logY, xDomain, yDomain, height = 280, fileName, hline, interactive = false }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const didDragRef = useRef(false);
  const [view, setView] = useState({ scale: 1, panX: 0, panY: 0 });
  const [hover, setHover] = useState<CursorPoint | null>(null);
  const [pinned, setPinned] = useState<CursorPoint | null>(null);
  const dataSignature = JSON.stringify(series.map((s) => [s.name, s.points]));
  useEffect(() => {
    setView({ scale: 1, panX: 0, panY: 0 });
    setHover(null);
    setPinned(null);
  }, [dataSignature]);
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

  const baseX0 = x0, baseX1 = x1, baseY0 = y0, baseY1 = y1;
  const baseXSpan = baseX1 - baseX0, baseYSpan = baseY1 - baseY0;
  const scale = interactive ? view.scale : 1;
  const centerX = (baseX0 + baseX1) / 2 + view.panX * baseXSpan;
  const centerY = (baseY0 + baseY1) / 2 + view.panY * baseYSpan;
  const rangeX = baseXSpan / scale, rangeY = baseYSpan / scale;
  x0 = centerX - rangeX / 2;
  x1 = centerX + rangeX / 2;
  y0 = centerY - rangeY / 2;
  y1 = centerY + rangeY / 2;

  const sx = (v: number) => m.l + ((v - x0) / (x1 - x0)) * (W - m.l - m.r);
  const sy = (v: number) => H - m.b - ((v - y0) / (y1 - y0)) * (H - m.t - m.b);

  const xt = logX ? niceTicks(Math.floor(x0), Math.ceil(x1)).filter((t) => Number.isInteger(t)) : niceTicks(x0, x1, 6);
  let yt = logY ? [] as number[] : niceTicks(y0, y1, 5);
  if (logY) {
    const span = y1 - y0;
    const stride = Math.max(1, Math.ceil(span / 6));
    for (let e = y0; e <= y1; e += stride) yt.push(e);
  }

  const cursorFromEvent = (clientX: number, clientY: number): CursorPoint | null => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return null;
    const px = ((clientX - rect.left) / rect.width) * W;
    const py = ((clientY - rect.top) / rect.height) * H;
    if (px < m.l || px > W - m.r || py < m.t || py > H - m.b) return null;

    let nearest: CursorPoint | null = null;
    let nearestDistance = Infinity;
    pts.forEach((points, seriesIndex) => {
      points.forEach(([x, y]) => {
        const pointX = sx(tx(x));
        const pointY = sy(ty(y));
        const distance = (pointX - px) ** 2 + (pointY - py) ** 2;
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearest = { x, y, px: pointX, py: pointY, seriesName: series[seriesIndex].name, color: series[seriesIndex].color };
        }
      });
    });
    if (nearest && nearestDistance <= 18 ** 2) return nearest;

    const transformedX = x0 + ((px - m.l) / (W - m.l - m.r)) * (x1 - x0);
    const transformedY = y0 + ((H - m.b - py) / (H - m.t - m.b)) * (y1 - y0);
    return {
      x: logX ? 10 ** transformedX : transformedX,
      y: logY ? 10 ** transformedY : transformedY,
      px,
      py,
    };
  };

  const zoom = (factor: number) => setView((current) => ({
    ...current,
    scale: Math.max(1, Math.min(16, current.scale * factor)),
  }));
  const resetView = () => {
    setView({ scale: 1, panX: 0, panY: 0 });
    setPinned(null);
    setHover(null);
  };
  const active = hover ?? pinned;
  const xName = xLabel.replace(/\s*\(log scale\)$/, '');
  const yName = yLabel.replace(/\s*\(log scale\)$/, '');
  const tooltipX = active ? Math.max(m.l, Math.min(W - m.r - 188, active.px + 10)) : 0;
  const tooltipY = active ? (active.py - 44 < m.t ? active.py + 10 : active.py - 44) : 0;

  return (
    <div className="plot">
      <div className="plot-head">
        <span className="plot-title">{title}</span>
        <div className="legend">
          {series.map((s) => (
            <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>
          ))}
          {interactive && (
            <>
              <button className="btn ghost tiny" title="Zoom in" onClick={() => zoom(1.25)}>+</button>
              <button className="btn ghost tiny" title="Zoom out" onClick={() => zoom(0.8)}>−</button>
              <button className="btn ghost tiny" title="Reset graph view" onClick={resetView}>Reset</button>
            </>
          )}
          {fileName && (
            <button className="btn ghost tiny" title="Save as PNG" onClick={() => ref.current && svgToPng(ref.current, fileName)}>
              <IconDownload size={14} /> PNG
            </button>
          )}
        </div>
      </div>
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        className={`plot-svg${interactive ? ' plot-interactive' : ''}`}
        fontFamily={FONT}
        aria-label={`${title}. Horizontal axis: ${xLabel}. Vertical axis: ${yLabel}.`}
        onPointerDown={interactive ? (e) => {
          if (e.button !== 0) return;
          didDragRef.current = false;
          dragRef.current = {
            px: e.clientX,
            py: e.clientY,
            panX: view.panX,
            panY: view.panY,
            x0,
            x1,
            y0,
            y1,
            baseXSpan,
            baseYSpan,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        } : undefined}
        onPointerMove={interactive ? (e) => {
          setHover(cursorFromEvent(e.clientX, e.clientY));
          const drag = dragRef.current;
          const rect = ref.current?.getBoundingClientRect();
          if (!drag || !rect) return;
          const dx = (e.clientX - drag.px) / rect.width * W;
          const dy = (e.clientY - drag.py) / rect.height * H;
          if (Math.abs(dx) > 3 || Math.abs(dy) > 3) didDragRef.current = true;
          setView((current) => ({
            ...current,
            panX: drag.panX - (dx / (W - m.l - m.r)) * ((drag.x1 - drag.x0) / drag.baseXSpan),
            panY: drag.panY + (dy / (H - m.t - m.b)) * ((drag.y1 - drag.y0) / drag.baseYSpan),
          }));
        } : undefined}
        onPointerUp={interactive ? (e) => {
          dragRef.current = null;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
        } : undefined}
        onPointerCancel={interactive ? () => { dragRef.current = null; } : undefined}
        onClick={interactive ? (e) => {
          if (didDragRef.current) return;
          const point = cursorFromEvent(e.clientX, e.clientY);
          if (point) setPinned(point);
        } : undefined}
        onPointerLeave={interactive ? () => {
          if (!dragRef.current) setHover(null);
        } : undefined}
      >
        <rect x={0} y={0} width={W} height={H} fill="var(--svg-bg, #ffffff)" />
        {yt.map((t) => (
          <g key={`y${t}`}>
            <line x1={m.l} x2={W - m.r} y1={sy(t)} y2={sy(t)} stroke="var(--svg-grid, #e5e7eb)" />
            <text x={m.l - 8} y={sy(t) + 4} fontSize={12} textAnchor="end" fill="var(--svg-label, #475569)">{tickLabel(t, !!logY)}</text>
          </g>
        ))}
        {xt.filter((t) => t >= x0 - 1e-9 && t <= x1 + 1e-9).map((t) => (
          <g key={`x${t}`}>
            <line x1={sx(t)} x2={sx(t)} y1={m.t} y2={H - m.b} stroke="var(--svg-grid, #e5e7eb)" />
            <text x={sx(t)} y={H - m.b + 16} fontSize={12} textAnchor="middle" fill="var(--svg-label, #475569)">{tickLabel(t, !!logX)}</text>
          </g>
        ))}
        <line x1={m.l} x2={W - m.r} y1={H - m.b} y2={H - m.b} stroke="var(--svg-axis, #64748b)" strokeWidth={1.5} />
        <line x1={m.l} x2={m.l} y1={m.t} y2={H - m.b} stroke="var(--svg-axis, #64748b)" strokeWidth={1.5} />
        <text x={(m.l + W - m.r) / 2} y={H - 6} fontSize={14} fontWeight={650} textAnchor="middle" fill="var(--svg-ink, #1f2937)">{xLabel}</text>
        <text transform={`translate(14 ${(m.t + H - m.b) / 2}) rotate(-90)`} fontSize={14} fontWeight={650} textAnchor="middle" fill="var(--svg-ink, #1f2937)">{yLabel}</text>
        {hline && okY(hline.y) && (
          <g>
            <line x1={m.l} x2={W - m.r} y1={sy(ty(hline.y))} y2={sy(ty(hline.y))} stroke="var(--svg-muted, #9ca3af)" strokeDasharray="5 4" />
            <text x={W - m.r - 4} y={sy(ty(hline.y)) - 5} fontSize={11} textAnchor="end" fill="var(--muted, #6b7280)">{hline.label}</text>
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
        {interactive && active && (
          <g pointerEvents="none">
            <line x1={active.px} x2={active.px} y1={m.t} y2={H - m.b} stroke="var(--svg-axis, #64748b)" strokeDasharray="4 4" />
            <line x1={m.l} x2={W - m.r} y1={active.py} y2={active.py} stroke="var(--svg-axis, #64748b)" strokeDasharray="4 4" />
            <circle cx={active.px} cy={active.py} r={5} fill="var(--svg-bg, #ffffff)" stroke={active.color ?? '#4f46e5'} strokeWidth={2.5} />
            <g transform={`translate(${tooltipX} ${tooltipY})`}>
              <rect x={0} y={0} width={188} height={38} rx={7} fill="var(--svg-tooltip, #272448)" opacity={0.96} />
              <text x={8} y={15} fontSize={10} fontWeight={650} fill="#ffffff">{active.seriesName ?? 'Coordinates'}</text>
              <text x={8} y={30} fontSize={10} fill="#ffffff">{xName}: {fmt(active.x, 3)} · {yName}: {fmt(active.y, 3)}</text>
            </g>
          </g>
        )}
        {empty && <text x={W / 2} y={H / 2} textAnchor="middle" fontSize={13} fill="var(--svg-muted, #9ca3af)">No data yet</text>}
      </svg>
      {interactive && <div className="muted small plot-interaction-hint">Hover for values · click to pin · drag to pan · use +/− to zoom</div>}
      {zeroSkipped && <div className="note">Exact zero values cannot be drawn on a log scale and are left out.</div>}
    </div>
  );
}
