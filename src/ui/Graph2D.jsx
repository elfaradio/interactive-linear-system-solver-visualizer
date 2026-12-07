// For 2×2 systems: each equation is a line (Lecture 7, Fig 7.1).
// Crossing lines → unique, parallel → no solution, same line → infinitely many.
import { useEffect, useRef, useState } from 'react';
import { fmt } from '../core/matrix';
import { svgToPng } from '../report/export';
import { IconDownload } from './Icons';

const COLORS = ['#4f46e5', '#db2777'];
const EPS = 1e-12;

function gcd(a, b) {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

function equationFromPoints(p, q) {
  let a1 = q.y - p.y;
  let a2 = p.x - q.x;
  let c = a1 * p.x + a2 * p.y;
  const g = gcd(gcd(a1, a2), c);
  if (g > 0) {
    a1 /= g;
    a2 /= g;
    c /= g;
  }
  if (a1 < 0 || (a1 === 0 && a2 < 0)) {
    a1 = -a1;
    a2 = -a2;
    c = -c;
  }
  return [a1 === 0 ? 0 : a1, a2 === 0 ? 0 : a2, c === 0 ? 0 : c];
}

function eqKey(A, b) {
  return `${A[0][0]},${A[0][1]},${b[0]}|${A[1][0]},${A[1][1]},${b[1]}`;
}

function onLine(p, a1, a2, c) {
  const scale = Math.max(1, Math.abs(a1), Math.abs(a2), Math.abs(c));
  return Math.abs(a1 * p.x + a2 * p.y - c) <= 1e-7 * scale;
}

function clipLineToBox(a1, a2, c, xMin, xMax, yMin, yMax) {
  if (Math.abs(a1) <= EPS && Math.abs(a2) <= EPS) return null;
  const p0 = Math.abs(a2) >= Math.abs(a1) ? { x: 0, y: c / a2 } : { x: c / a1, y: 0 };
  const dx = a2;
  const dy = -a1;
  let t0 = -Infinity;
  let t1 = Infinity;
  const clipEdge = (p, q) => {
    if (Math.abs(p) <= EPS) return q >= -EPS;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };
  if (
    !clipEdge(-dx, p0.x - xMin) ||
    !clipEdge(dx, xMax - p0.x) ||
    !clipEdge(-dy, p0.y - yMin) ||
    !clipEdge(dy, yMax - p0.y)
  ) {
    return null;
  }
  return {
    p0,
    dx,
    dy,
    t0,
    t1,
    a: { x: p0.x + t0 * dx, y: p0.y + t0 * dy },
    b: { x: p0.x + t1 * dx, y: p0.y + t1 * dy },
  };
}

function pickHandles(a1, a2, c, lo, hi, lowY, highY, avoidPair) {
  if (Math.abs(a1) <= EPS && Math.abs(a2) <= EPS) return null;
  const mx = (hi - lo) * 0.1;
  const my = (highY - lowY) * 0.1;
  const seg =
    clipLineToBox(a1, a2, c, lo + mx, hi - mx, lowY + my, highY - my) ??
    clipLineToBox(a1, a2, c, lo, hi, lowY, highY);

  const bxMin = seg ? Math.min(seg.a.x, seg.b.x) : lo + mx;
  const bxMax = seg ? Math.max(seg.a.x, seg.b.x) : hi - mx;
  const byMin = seg ? Math.min(seg.a.y, seg.b.y) : lowY + my;
  const byMax = seg ? Math.max(seg.a.y, seg.b.y) : highY - my;

  const seen = new Set();
  const ints = [];
  const pushInt = (x, y) => {
    const k = `${x},${y}`;
    if (!seen.has(k)) {
      seen.add(k);
      ints.push({ x, y });
    }
  };

  if (Math.abs(a2) > EPS) {
    const xStart = Math.ceil(bxMin - 1e-9);
    const xEnd = Math.floor(bxMax + 1e-9);
    const stepX = Math.max(1, Math.ceil((xEnd - xStart) / 200));
    for (let x = xStart; x <= xEnd; x += stepX) {
      const y = (c - a1 * x) / a2;
      const ry = Math.round(y);
      if (Math.abs(y - ry) <= 1e-9 && ry >= byMin - 1e-9 && ry <= byMax + 1e-9) {
        pushInt(x, ry);
      }
    }
  }
  if (Math.abs(a1) > EPS) {
    const yStart = Math.ceil(byMin - 1e-9);
    const yEnd = Math.floor(byMax + 1e-9);
    const stepY = Math.max(1, Math.ceil((yEnd - yStart) / 200));
    for (let y = yStart; y <= yEnd; y += stepY) {
      const x = (c - a2 * y) / a1;
      const rx = Math.round(x);
      if (Math.abs(x - rx) <= 1e-9 && rx >= bxMin - 1e-9 && rx <= bxMax + 1e-9) {
        pushInt(rx, y);
      }
    }
  }

  const dirX = a2;
  const dirY = -a1;
  ints.sort((u, v) => (u.x - v.x) * dirX + (u.y - v.y) * dirY);

  if (ints.length >= 2) {
    let p = ints[0];
    let q = ints[ints.length - 1];
    if (
      avoidPair &&
      ints.length >= 3 &&
      ((p.x === avoidPair[0].x && p.y === avoidPair[0].y && q.x === avoidPair[1].x && q.y === avoidPair[1].y) ||
        (p.x === avoidPair[1].x && p.y === avoidPair[1].y && q.x === avoidPair[0].x && q.y === avoidPair[0].y))
    ) {
      p = ints[1];
      q = ints.length >= 4 ? ints[ints.length - 2] : ints[ints.length - 1];
    }
    return [p, q];
  }

  if (seg && Math.hypot(seg.b.x - seg.a.x, seg.b.y - seg.a.y) > EPS) {
    return [
      { x: seg.a.x + (seg.b.x - seg.a.x) * 0.25, y: seg.a.y + (seg.b.y - seg.a.y) * 0.25 },
      { x: seg.a.x + (seg.b.x - seg.a.x) * 0.75, y: seg.a.y + (seg.b.y - seg.a.y) * 0.75 },
    ];
  }

  const anchor = Math.abs(a2) >= Math.abs(a1) ? { x: 0, y: c / a2 } : { x: c / a1, y: 0 };
  const norm = Math.hypot(dirX, dirY) || 1;
  return [
    { x: anchor.x - (dirX / norm) * 2, y: anchor.y - (dirY / norm) * 2 },
    { x: anchor.x + (dirX / norm) * 2, y: anchor.y + (dirY / norm) * 2 },
  ];
}

function computeAutoView(point) {
  const span = point
    ? Math.max(4, 2 * Math.max(Math.abs(point[0]), Math.abs(point[1])) + 2)
    : Math.max(4, 1.6 * Math.max(Math.abs(point?.[0] ?? 0), Math.abs(point?.[1] ?? 0)));
  return { cx: point?.[0] ?? 0, cy: point?.[1] ?? 0, span };
}

function buildHandles(A, b, v, prev) {
  const lo = v.cx - v.span;
  const hi = v.cx + v.span;
  const lowY = v.cy - v.span;
  const highY = v.cy + v.span;
  const out = [];
  for (let i = 0; i < 2; i++) {
    const [a1, a2] = A[i];
    const c = b[i];
    const cur = prev?.[i];
    if (
      cur &&
      Math.hypot(cur[1].x - cur[0].x, cur[1].y - cur[0].y) > EPS &&
      onLine(cur[0], a1, a2, c) &&
      onLine(cur[1], a1, a2, c)
    ) {
      out.push(cur);
    } else {
      out.push(pickHandles(a1, a2, c, lo, hi, lowY, highY, i === 1 ? out[0] : null));
    }
  }
  return out;
}

export function Graph2D({ A, b, kind, point, trace, traceKey, onEdit }) {
  const ref = useRef(null);
  const dragRef = useRef(null);
  const handleDragRef = useRef(null);
  const didDragRef = useRef(false);
  const editedKeyRef = useRef(null);

  const [view, setView] = useState(() => computeAutoView(point));
  const [handles, setHandles] = useState(() => buildHandles(A, b, computeAutoView(point), null));
  const [activeHandle, setActiveHandle] = useState(null);
  const [selected, setSelected] = useState(null);

  const S = 360;
  const pad = 28;
  const cx = view.cx;
  const cy = view.cy;
  const span = view.span;
  const lo = cx - span;
  const hi = cx + span;
  const lowY = cy - span;
  const highY = cy + span;
  const sx = (x) => pad + ((x - lo) / (hi - lo)) * (S - 2 * pad);
  const sy = (y) => S - pad - ((y - lowY) / (highY - lowY)) * (S - 2 * pad);
  const step = span <= 6 ? 1 : span <= 12 ? 2 : Math.ceil(span / 6);
  const gridX = [];
  const gridY = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) gridX.push(t);
  for (let t = Math.ceil(lowY / step) * step; t <= highY; t += step) gridY.push(t);

  useEffect(() => {
    const key = eqKey(A, b);
    const fromDrag = handleDragRef.current !== null || editedKeyRef.current === key;
    if (fromDrag) {
      setHandles((prev) => buildHandles(A, b, view, prev));
      return;
    }
    editedKeyRef.current = null;
    setSelected(null);
    const nextView = computeAutoView(point);
    setView(nextView);
    setHandles((prev) => buildHandles(A, b, nextView, prev));
  }, [A, b, kind, point?.[0], point?.[1]]);

  const lines = A.map(([a1, a2], i) => {
    const c = b[i];
    if (Math.abs(a2) > EPS) {
      return { x1: lo, y1: (c - a1 * lo) / a2, x2: hi, y2: (c - a1 * hi) / a2 };
    }
    if (Math.abs(a1) > EPS) return { x1: c / a1, y1: lo, x2: c / a1, y2: hi };
    return null;
  });

  const label = (i) => {
    const [a1, a2] = A[i];
    const t = (v, s, first) =>
      v === 0 ? '' : `${v < 0 ? ' − ' : first ? '' : ' + '}${Math.abs(v) === 1 ? '' : fmt(Math.abs(v), 3)}${s}`;
    return `${t(a1, 'x', true)}${t(a2, 'y', a1 === 0)} = ${fmt(b[i], 3)}`;
  };

  const svgPoint = (e, clamp = false) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return null;
    let px = ((e.clientX - rect.left) / rect.width) * S;
    let py = ((e.clientY - rect.top) / rect.height) * S;
    if (clamp) {
      px = Math.max(pad, Math.min(S - pad, px));
      py = Math.max(pad, Math.min(S - pad, py));
    } else if (px < pad || px > S - pad || py < pad || py > S - pad) {
      return null;
    }
    return {
      x: lo + ((px - pad) / (S - 2 * pad)) * (hi - lo),
      y: lowY + ((S - pad - py) / (S - 2 * pad)) * (highY - lowY),
      px,
      py,
    };
  };

  const zoom = (factor) =>
    setView((v) => ({
      ...v,
      span: Math.max(1, Math.min(1e6, v.span * factor)),
    }));

  const reset = () => {
    const nextView = computeAutoView(point);
    setView(nextView);
    setHandles(buildHandles(A, b, nextView, null));
    setSelected(null);
  };

  const [[a11, a12], [a21, a22]] = A;
  const [b1, b2] = b;
  const det = a11 * a22 - a12 * a21;
  let statusTone;
  let statusText;
  if (Math.abs(det) > EPS) {
    const ix = (b1 * a22 - a12 * b2) / det;
    const iy = (a11 * b2 - b1 * a21) / det;
    statusTone = 'green';
    statusText = `Lines cross at (${fmt(ix, 3)}, ${fmt(iy, 3)}) — unique solution`;
  } else {
    const hasCoeffs = Math.abs(a11) > EPS || Math.abs(a12) > EPS || Math.abs(a21) > EPS || Math.abs(a22) > EPS;
    const sameLine =
      hasCoeffs &&
      Math.abs(a11 * b2 - a21 * b1) <= EPS &&
      Math.abs(a12 * b2 - a22 * b1) <= EPS &&
      !(Math.abs(a11) <= EPS && Math.abs(a12) <= EPS && Math.abs(b1) > EPS) &&
      !(Math.abs(a21) <= EPS && Math.abs(a22) <= EPS && Math.abs(b2) > EPS);
    if (sameLine) {
      statusTone = 'amber';
      statusText = 'Same line — infinitely many solutions!';
    } else {
      statusTone = 'red';
      statusText = 'No solution! The lines are parallel';
    }
  }

  const hasTrace = Array.isArray(trace) && trace.length >= 2;
  const tracePts = hasTrace ? trace.map(([x, y]) => [sx(x), sy(y)]) : [];
  let traceLen = 0;
  for (let i = 1; i < tracePts.length; i++) {
    traceLen += Math.hypot(tracePts[i][0] - tracePts[i - 1][0], tracePts[i][1] - tracePts[i - 1][1]);
  }
  const tracePath = hasTrace
    ? tracePts.map(([px, py], i) => `${i === 0 ? 'M' : 'L'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ')
    : '';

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
          if (handleDragRef.current) return;
          didDragRef.current = false;
          dragRef.current = { px: e.clientX, py: e.clientY, cx: view.cx, cy: view.cy };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const hd = handleDragRef.current;
          if (hd) {
            const p = svgPoint(e, true);
            if (!p) return;
            const nx = Math.round(p.x);
            const ny = Math.round(p.y);
            const pair = handles[hd.lineIdx];
            if (!pair) return;
            const otherIdx = hd.dotIdx === 0 ? 1 : 0;
            const other = { x: Math.round(pair[otherIdx].x), y: Math.round(pair[otherIdx].y) };
            if (nx === other.x && ny === other.y) return;
            const cur = pair[hd.dotIdx];
            if (cur.x === nx && cur.y === ny && pair[otherIdx].x === other.x && pair[otherIdx].y === other.y) {
              return;
            }
            const nextPair = hd.dotIdx === 0 ? [{ x: nx, y: ny }, other] : [other, { x: nx, y: ny }];
            const nextHandles = handles.map((h, idx) => (idx === hd.lineIdx ? nextPair : h));
            setHandles(nextHandles);
            const [a1, a2, c] = equationFromPoints(nextPair[0], nextPair[1]);
            const nextA = A.map((row, idx) => (idx === hd.lineIdx ? [a1, a2] : [...row]));
            const nextB = b.map((val, idx) => (idx === hd.lineIdx ? c : val));
            editedKeyRef.current = eqKey(nextA, nextB);
            onEdit?.(nextA, nextB);
            return;
          }

          const rect = ref.current?.getBoundingClientRect();
          const drag = dragRef.current;
          if (drag && rect) {
            const dx = ((e.clientX - drag.px) / rect.width) * (2 * view.span);
            const dy = ((e.clientY - drag.py) / rect.height) * (2 * view.span);
            if (Math.abs(e.clientX - drag.px) > 3 || Math.abs(e.clientY - drag.py) > 3) {
              didDragRef.current = true;
            }
            setView((v) => ({ ...v, cx: drag.cx - dx, cy: drag.cy + dy }));
          }
        }}
        onPointerUp={(e) => {
          if (handleDragRef.current) {
            handleDragRef.current = null;
            setActiveHandle(null);
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {}
            return;
          }
          dragRef.current = null;
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {}
        }}
        onPointerCancel={(e) => {
          handleDragRef.current = null;
          setActiveHandle(null);
          dragRef.current = null;
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {}
        }}
        onClick={(e) => {
          if (didDragRef.current) return;
          const p = svgPoint(e);
          if (p) setSelected({ x: p.x, y: p.y });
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
              <line
                key={i}
                x1={sx(l.x1)}
                y1={sy(l.y1)}
                x2={sx(l.x2)}
                y2={sy(l.y2)}
                stroke={COLORS[i]}
                strokeWidth={kind === 'infinite' && i === 1 ? 2.5 : 3}
                strokeDasharray={kind === 'infinite' && i === 1 ? '8 6' : undefined}
              />
            ) : null,
          )}
          {hasTrace && traceLen > 0 && (
            <g key={`trace-${traceKey ?? trace.length}`}>
              <path
                className="g2-trace-path"
                d={tracePath}
                fill="none"
                stroke="#0d9488"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ '--trace-len': `${Math.ceil(traceLen)}` }}
              />
              {tracePts.slice(0, 40).map(([px, py], idx) => (
                <circle
                  key={idx}
                  className="g2-trace-dot"
                  cx={px}
                  cy={py}
                  r={idx === 0 ? 4.5 : 3}
                  fill={idx === 0 ? '#0284c7' : '#0d9488'}
                  stroke="var(--svg-bg, #ffffff)"
                  strokeWidth={1.5}
                  style={{ animationDelay: `${Math.min(1.1, (idx / Math.max(1, tracePts.length - 1)) * 1.1)}s` }}
                />
              ))}
              <text
                x={tracePts[0][0] + 7}
                y={tracePts[0][1] - 7}
                fontSize={10}
                fontWeight={700}
                fill="#0284c7"
              >
                x⁰
              </text>
            </g>
          )}
          {point && kind === 'unique' && (
            <g>
              <circle className="g2-target-pulse" cx={sx(point[0])} cy={sy(point[1])} r={10} fill="none" stroke="#f59e0b" strokeWidth={2} />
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
          {handles.map((pair, i) =>
            pair
              ? pair.map((pt, j) => {
                  const active = activeHandle?.lineIdx === i && activeHandle?.dotIdx === j;
                  const hasTrace = Array.isArray(trace) && trace.length >= 2;
  const tracePts = hasTrace ? trace.map(([x, y]) => [sx(x), sy(y)]) : [];
  let traceLen = 0;
  for (let i = 1; i < tracePts.length; i++) {
    traceLen += Math.hypot(tracePts[i][0] - tracePts[i - 1][0], tracePts[i][1] - tracePts[i - 1][1]);
  }
  const tracePath = hasTrace
    ? tracePts.map(([px, py], i) => `${i === 0 ? 'M' : 'L'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ')
    : '';

  return (
                    <g
                      key={`h-${i}-${j}`}
                      style={{ cursor: active ? 'grabbing' : 'grab', touchAction: 'none' }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        didDragRef.current = true;
                        dragRef.current = null;
                        handleDragRef.current = { lineIdx: i, dotIdx: j };
                        setActiveHandle({ lineIdx: i, dotIdx: j });
                        try {
                          ref.current?.setPointerCapture(e.pointerId);
                        } catch {}
                      }}
                    >
                      <circle cx={sx(pt.x)} cy={sy(pt.y)} r={14} fill="transparent" />
                      <circle
                        cx={sx(pt.x)}
                        cy={sy(pt.y)}
                        r={active ? 8 : 6.5}
                        fill={COLORS[i]}
                        stroke="var(--svg-bg, #ffffff)"
                        strokeWidth={2.5}
                      />
                      {active && (
                        <g transform={`translate(${Math.max(pad + 3, Math.min(S - pad - 75, sx(pt.x) + 10))} ${Math.max(pad + 19, Math.min(S - pad - 4, sy(pt.y) - 10))})`}>
                          <rect x={0} y={-17} width={72} height={22} rx={7} fill="var(--svg-tooltip, #272448)" opacity={0.94} />
                          <text x={36} y={-2} fontSize={11} fontWeight={650} textAnchor="middle" fill="#ffffff">
                            ({pt.x}, {pt.y})
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })
              : null,
          )}
        </g>
      </svg>
      <div className={`chip ${statusTone}`}>{statusText}</div>
      <div className="legend col">
        {A.map((_, i) => <span key={i}><i style={{ background: COLORS[i] }} />{label(i)}</span>)}
        {hasTrace && <span><i style={{ background: '#0d9488' }} />Iteration path (x⁰ → x*)</span>}
        <span className="muted small">
          Drag the round dots on any line to reshape · Click to pin a point
        </span>
      </div>
    </div>
  );
}
