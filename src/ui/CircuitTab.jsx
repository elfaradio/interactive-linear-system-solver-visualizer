// Practical application (section 2.8): mesh analysis of a 3-loop resistor circuit.
// Kirchhoff's voltage law around each loop gives a 3×3 system for the loop currents.
import { useMemo, useState } from 'react';
import { DEFAULT_CIRCUIT, circuitSystem } from '../core/generators';
import { gaussElimination } from '../core/gauss';
import { fmt } from '../core/matrix';
const FIELDS = [
    { key: 'R1', unit: 'Ω' }, { key: 'R2', unit: 'Ω' }, { key: 'R3', unit: 'Ω' }, { key: 'R4', unit: 'Ω' }, { key: 'R5', unit: 'Ω' },
    { key: 'V1', unit: 'V' }, { key: 'V2', unit: 'V' },
];
function zigH(x, y, w = 44) {
    const s = w / 8;
    let d = `M${x},${y}`;
    for (let i = 0; i < 8; i++)
        d += ` L${x + s * (i + 0.5)},${y + (i % 2 ? 7 : -7)}`;
    return d + ` L${x + w},${y}`;
}
function zigV(x, y, h = 44) {
    const s = h / 8;
    let d = `M${x},${y}`;
    for (let i = 0; i < 8; i++)
        d += ` L${x + (i % 2 ? 7 : -7)},${y + s * (i + 0.5)}`;
    return d + ` L${x},${y + h}`;
}
export function CircuitTab({ onOpen }) {
    const [vals, setVals] = useState(Object.fromEntries(Object.entries(DEFAULT_CIRCUIT).map(([k, v]) => [k, String(v)])));
    const parsed = useMemo(() => {
        const out = {};
        for (const f of FIELDS) {
            const v = Number(vals[f.key]);
            if (!Number.isFinite(v) || vals[f.key].trim() === '')
                return null;
            if (f.unit === 'Ω' && v <= 0)
                return null;
            out[f.key] = v;
        }
        return out;
    }, [vals]);
    const sys = parsed ? circuitSystem(parsed) : null;
    const sol = sys ? gaussElimination(sys.A, sys.b, 'none') : null;
    const I = sol?.x ?? null;
    const W = 640, Ht = 250, top = 40, bot = 210;
    const xs = [60, 240, 420, 600];
    const stroke = 'var(--ink, #1e2433)';
    return (<div className="stack">
      <section className="card">
        <div className="card-title"><h2>Circuit: loop currents</h2><span className="muted small">Mesh analysis</span></div>
        <svg viewBox={`0 0 ${W} ${Ht}`} className="circuit" fontFamily="Inter, system-ui, sans-serif">
          <rect width={W} height={Ht} fill="var(--svg-bg, #ffffff)"/>
          {/* wires */}
          <g stroke={stroke} strokeWidth={2} fill="none">
            {/* top wire with R1 R2 R3 */}
            {[0, 1, 2].map((k) => {
            const a = xs[k], b = xs[k + 1], mid = (a + b) / 2;
            return (<g key={k}>
                  <path d={`M${a},${top} L${mid - 22},${top}`}/>
                  <path d={zigH(mid - 22, top)}/>
                  <path d={`M${mid + 22},${top} L${b},${top}`}/>
                  <path d={`M${a},${bot} L${b},${bot}`}/>
                </g>);
        })}
            {/* shared resistors R4, R5 */}
            {[1, 2].map((k) => {
            const x = xs[k], mid = (top + bot) / 2;
            return (<g key={k}>
                  <path d={`M${x},${top} L${x},${mid - 22}`}/>
                  <path d={zigV(x, mid - 22)}/>
                  <path d={`M${x},${mid + 22} L${x},${bot}`}/>
                </g>);
        })}
            {/* sources V1 (left) and V2 (right) */}
            {[0, 3].map((k) => {
            const x = xs[k], mid = (top + bot) / 2;
            return (<g key={k}>
                  <path d={`M${x},${top} L${x},${mid - 6}`}/>
                  <path d={`M${x},${mid + 6} L${x},${bot}`}/>
                  <path d={`M${x - 16},${mid - 6} L${x + 16},${mid - 6}`} strokeWidth={3}/>
                  <path d={`M${x - 9},${mid + 6} L${x + 9},${mid + 6}`} strokeWidth={3}/>
                </g>);
        })}
          </g>
          {/* labels */}
          <g fontSize={13} fill="var(--svg-ink, #374151)" fontWeight={600}>
            {['R1', 'R2', 'R3'].map((r, k) => <text key={r} x={(xs[k] + xs[k + 1]) / 2} y={top - 14} textAnchor="middle">{r} = {vals[r]} Ω</text>)}
            <text x={xs[1] + 14} y={(top + bot) / 2 + 4}>R4</text>
            <text x={xs[2] + 14} y={(top + bot) / 2 + 4}>R5</text>
            <text x={xs[0] - 22} y={(top + bot) / 2 - 12} textAnchor="end">+</text>
            <text x={xs[0] - 22} y={(top + bot) / 2 + 4} textAnchor="end">V1</text>
            <text x={xs[3] + 22} y={(top + bot) / 2 - 12}>+</text>
            <text x={xs[3] + 22} y={(top + bot) / 2 + 4}>V2</text>
          </g>
          {/* loop currents */}
          {[0, 1, 2].map((k) => {
            const cx = (xs[k] + xs[k + 1]) / 2, cy = (top + bot) / 2 + 8, r = 30;
            const v = I ? I[k] : null;
            const active = v !== null && Math.abs(v) > 1e-6;
            const cw = v === null || v >= 0;
            const dur = active ? `${Math.max(1.4, Math.min(6, 3.6 / Math.max(0.25, Math.abs(v)))).toFixed(2)}s` : undefined;
            const color = ['#0d9488', '#0284c7', '#db2777'][k];
            return (<g key={k}>
                {active && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r + 7}
                    fill="none"
                    stroke={color}
                    strokeOpacity={0.28}
                    strokeWidth={1.6}
                    strokeDasharray="4 6"
                    className={cw ? 'circuit-flow-cw' : 'circuit-flow-ccw'}
                    style={{ animationDuration: dur }}
                  />
                )}
                <g
                  className={active ? (cw ? 'circuit-spin-cw' : 'circuit-spin-ccw') : undefined}
                  style={{ transformOrigin: `${cx}px ${cy}px`, animationDuration: dur }}
                >
                  <path d={`M${cx - r},${cy} A${r},${r} 0 1 1 ${cx},${cy + r}`} fill="none" stroke={color} strokeWidth={2.2}/>
                  <path d={cw ? `M${cx},${cy + r} l9,-6 l0,12 z` : `M${cx},${cy + r} l-9,-6 l0,12 z`} fill={color}/>
                </g>
                <text x={cx} y={cy - 2} textAnchor="middle" fontSize={13} fontWeight={700} fill={color}>I{k + 1}</text>
                <text x={cx} y={cy + 14} textAnchor="middle" fontSize={11} fill={color}>{v === null ? '?' : `${fmt(v, 4)} A`}</text>
              </g>);
        })}
        </svg>

        <div className="circuit-form">
          {FIELDS.map((f) => (<label key={f.key}>
              {f.key}
              <span className="unit-input">
                <input value={vals[f.key]} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })}/>
                <em>{f.unit}</em>
              </span>
            </label>))}
        </div>
        {!parsed && <div className="note bad">Enter numbers. Resistances must be above 0.</div>}
      </section>

      {sys && I && (<div className="two">
          <section className="card">
            <h3>Loop currents</h3>
            <div className="solution">
              {I.map((v, i) => (<div key={i} className="sol"><span>I{i + 1}</span><b>{fmt(v, 5)} A</b></div>))}
            </div>
            <div className="muted small">Positive = clockwise, negative = counter-clockwise. Current through R4 is I1 − I2 = {fmt(I[0] - I[1], 4)} A, through R5 is I2 − I3 = {fmt(I[1] - I[2], 4)} A.</div>
          </section>
          <section className="card">
            <h3>The system</h3>
            <table className="matrix small-m">
              <tbody>
                {sys.A.map((row, i) => (<tr key={i}>
                    {row.map((v, j) => <td key={j}>{fmt(v)}</td>)}
                    <td className="split">{fmt(sys.b[i])}</td>
                  </tr>))}
              </tbody>
            </table>
            <div className="muted small">Rows: loops 1–3 · columns: I1, I2, I3 (A) · last column: volts</div>
            <button className="btn primary" onClick={() => onOpen({ ...sys })}>Open in Solve</button>
          </section>
        </div>)}
    </div>);
}
