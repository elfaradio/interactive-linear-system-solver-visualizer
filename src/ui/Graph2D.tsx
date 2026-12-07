// For 2×2 systems: each equation is a line (Lecture 7, Fig 7.1).
// Crossing lines → unique, parallel → no solution, same line → infinitely many.
import { useEffect, useRef, useState } from 'react';
import { Mat, Vec, fmt } from '../core/matrix';
import { SystemKind } from '../core/classify';
import { svgToPng } from '../report/export';
import { IconDownload } from './Icons';

const COLORS = ['#4f46e5', '#db2777'];

export function Graph2D({ A, b, kind, point }: { A: Mat; b: Vec; kind: SystemKind; point: Vec | null }) {
  const ref = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{ px: number; py: number; cx: number; cy: number } | null>(null);
  const didDragRef = useRef(false);
  const [view, setView] = useState({ cx: 0, cy: 0, span: 4 });
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const [selected, setSelected] = useState<{ x: number; y: number } | null>(null);
  const S = 360, pad = 28;
  const cx = view.cx, cy = view.cy;
  const span = view.span;
  const lo = cx - span, hi = cx + span;
  const lowY = cy - span, highY = cy + span;
  const sx = (x: number) => pad + ((x - lo) / (hi - lo)) * (S - 2 * pad);
  const sy = (y: number) => S - pad - ((y - lowY) / (highY - lowY)) * (S - 2 * pad);
  const step = span <= 6 ? 1 : span <= 12 ? 2 : Math.ceil(span / 6);
  const gridX: number[] = [];
  const gridY: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) gridX.push(t);
  for (let t = Math.ceil(lowY / step) * step; t <= highY; t += step) gridY.push(t);

  useEffect(() => {
    setSelected(null);
    let nextSpan = Math.max(4, 1.6 * Math.max(
      Math.abs(point?.[0] ?? 0),
      Math.abs(point?.[1] ?? 0),
    ));
    if (point) nextSpan = Math.max(4, 2 * Math.max(Math.abs(point[0]), Math.abs(point[1])) + 2);
    setView({ cx: point?.[0] ?? 0, cy: point?.[1] ?? 0, span: nextSpan });
  }, [A, b, kind, point?.[0], point?.[1]]);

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

  const svgPoint = (e: { clientX: number; clientY: number }) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return null;
    const px = ((e.clientX - rect.left) / rect.width) * S;
    const py = ((e.clientY - rect.top) / rect.height) * S;
    if (px < pad || px > S - pad || py < pad || py > S - pad) return null;
    return {
      x: lo + ((px - pad) / (S - 2 * pad)) * (hi - lo),
      y: lowY + ((S - pad - py) / (S - 2 * pad)) * (highY - lowY),
      px,
      py,
    };
  };

  const zoom = (factor: number) => setView((v) => ({
    ...v,
    span: Math.max(1, Math.min(1e6, v.span * factor)),
  }));
  const reset = () => {
    let nextSpan = Math.max(4, point ? 2 * Math.max(Math.abs(point[0]), Math.abs(point[1])) + 2 : 4);
    setView({ cx: point?.[0] ?? 0, cy: point?.[1] ?? 0, span: nextSpan });
    setSelected(null);
  };

  return (
    <div className="plot graph2d">
      <div className="plot-head">
        <span className="plot-title">Graph</span>
        <div className="row wrap" style={{ marginTop: 0 }}>
          <button className="btn ghost tiny" onClick={() => zoom(0.7)} title="Zoom in">+</button>
          <button className="btn ghost tiny" onClick={() => zoom(1.4)} title="Zoom out">−</button>
          <button className="btn ghost tiny" onClick={reset}>Reset</button>
          <button className="btn ghost tiny" onClick={() => ref.current && svgToPng(ref.current, 'graph.png')}>
            <IconDownload size={14} /> PNG
          </button>
        </div>
      </div>
      <svg
        ref={ref}
        viewBox={`0 0 ${S} ${S}`}
        className="plot-svg square graph-interactive"
        fontFamily="Inter, system-ui, sans-serif"
        onWheel={(e) => {
          e.preventDefault();
          zoom(e.deltaY < 0 ? 0.85 : 1.18);
        }}
        onPointerDown={(e) => {
          didDragRef.current = false;
          dragRef.current = { px: e.clientX, py: e.clientY, cx: view.cx, cy: view.cy };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const p = svgPoint(e);
          setHover(p ? { x: p.x, y: p.y } : null);
          const rect = ref.current?.getBoundingClientRect();
          const drag = dragRef.current;
          if (drag && rect) {
            const dx = (e.clientX - drag.px) / rect.width * (2 * view.span);
            const dy = (e.clientY - drag.py) / rect.height * (2 * view.span);
            if (Math.abs(e.clientX - drag.px) > 3 || Math.abs(e.clientY - drag.py) > 3) didDragRef.current = true;
            setView((v) => ({ ...v, cx: drag.cx - dx, cy: drag.cy + dy }));
          }
        }}
        onPointerUp={(e) => {
          dragRef.current = null;
          e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        onClick={(e) => {
          if (didDragRef.current) return;
          const p = svgPoint(e);
          if (p) setSelected({ x: p.x, y: p.y });
        }}
        onPointerLeave={() => {
          if (!dragRef.current) setHover(null);
        }}
      >
        <defs>
          <clipPath id="g2clip"><rect x={pad} y={pad} width={S - 2 * pad} height={S - 2 * pad} /></clipPath>
        </defs>
        <rect x={0} y={0} width={S} height={S} fill="var(--svg-bg, #ffffff)" />
        {gridX.map((t) => (
          <g key={t}>
            <line x1={sx(t)} x2={sx(t)} y1={pad} y2={S - pad} stroke="var(--svg-grid-soft, #f0f2f7)" />
            {t !== 0 && <text x={sx(t)} y={sy(0) + 13} fontSize={9} textAnchor="middle" fill="var(--svg-muted, #9ca3af)">{fmt(t, 2)}</text>}
          </g>
        ))}
        {gridY.map((t) => (
          <g key={t}>
            <line x1={pad} x2={S - pad} y1={sy(t)} y2={sy(t)} stroke="var(--svg-grid-soft, #f0f2f7)" />
            {t !== 0 && <text x={sx(0) - 4} y={sy(t) + 3} fontSize={9} textAnchor="end" fill="var(--svg-muted, #9ca3af)">{fmt(t, 2)}</text>}
          </g>
        ))}
        {lowY <= 0 && highY >= 0 && <line x1={pad} x2={S - pad} y1={sy(0)} y2={sy(0)} stroke="var(--svg-muted, #9ca3af)" />}
        {lo <= 0 && hi >= 0 && <line x1={sx(0)} x2={sx(0)} y1={pad} y2={S - pad} stroke="var(--svg-muted, #9ca3af)" />}
        <g clipPath="url(#g2clip)">
          {lines.map((l, i) =>
            l ? (
              <line key={i} x1={sx(l.x1)} y1={sy(l.y1)} x2={sx(l.x2)} y2={sy(l.y2)} stroke={COLORS[i]}
                strokeWidth={kind === 'infinite' && i === 1 ? 2.5 : 3} strokeDasharray={kind === 'infinite' && i === 1 ? '8 6' : undefined} />
            ) : null,
          )}
          {point && kind === 'unique' && (
            <g>
              <circle cx={sx(point[0])} cy={sy(point[1])} r={6} fill="#f59e0b" stroke="var(--svg-bg, #ffffff)" strokeWidth={2} />
              <text x={sx(point[0]) + 9} y={sy(point[1]) - 9} fontSize={12} fontWeight={600} fill="var(--ink, #1e2433)">
                ({fmt(point[0], 3)}, {fmt(point[1], 3)})
              </text>
            </g>
          )}
          {selected && (
            <g>
              <circle cx={sx(selected.x)} cy={sy(selected.y)} r={7} fill="var(--svg-bg, #ffffff)" stroke="#0f766e" strokeWidth={3} />
              <circle cx={sx(selected.x)} cy={sy(selected.y)} r={2} fill="#0f766e" />
              <g transform={`translate(${sx(selected.x) + 10} ${sy(selected.y) - 10})`}>
                <rect x={0} y={-16} width={86} height={22} rx={7} fill="#0f766e" />
                <text x={43} y={-1} fontSize={11} fontWeight={700} textAnchor="middle" fill="#ffffff">
                  ({fmt(selected.x, 3)}, {fmt(selected.y, 3)})
                </text>
              </g>
            </g>
          )}
          {hover && (
            <g>
              <line x1={sx(hover.x)} x2={sx(hover.x)} y1={pad} y2={S - pad} stroke="var(--svg-axis, #a5abbb)" strokeWidth={1} strokeDasharray="3 4" />
              <line x1={pad} x2={S - pad} y1={sy(hover.y)} y2={sy(hover.y)} stroke="var(--svg-axis, #a5abbb)" strokeWidth={1} strokeDasharray="3 4" />
              <circle cx={sx(hover.x)} cy={sy(hover.y)} r={5} fill="var(--svg-bg, #ffffff)" stroke="var(--accent, #5753d9)" strokeWidth={2.5} />
              <g transform={`translate(${Math.max(pad + 3, Math.min(S - pad - 101, sx(hover.x) + 10))} ${Math.max(pad + 19, Math.min(S - pad - 4, sy(hover.y) - 10))})`}>
                <rect x={0} y={-17} width={98} height={23} rx={7} fill="var(--svg-tooltip, #272448)" opacity={0.94} />
                <text x={49} y={-2} fontSize={11} fontWeight={650} textAnchor="middle" fill="#ffffff">
                  ({fmt(hover.x, 3)}, {fmt(hover.y, 3)})
                </text>
              </g>
            </g>
          )}
        </g>
      </svg>
      <div className="legend col">
        {A.map((_, i) => <span key={i}><i style={{ background: COLORS[i] }} />{label(i)}</span>)}
        <span className="muted small">
          {kind === 'unique' ? 'Lines cross at one point' : kind === 'none' ? 'Parallel lines never meet' : 'Both equations are the same line'} · Hover for coordinates; click to pin a point
        </span>
      </div>
    </div>
  );
}
