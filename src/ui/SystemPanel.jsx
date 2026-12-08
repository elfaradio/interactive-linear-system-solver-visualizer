// Input area: examples, size, cell editor, CSV import/export, generated test systems,
// and the system status (unique / no solution / infinitely many, conditioning).
import { useRef, useState } from 'react';
import { GEN_LABEL, generate, presets } from '../core/generators';
import { fmt } from '../core/matrix';
import { MAX_EDIT_N, MAX_N, systemToCSV, parseCSV } from '../core/validate';
import { downloadText } from '../report/export';
import { Heatmap } from './Heatmap';
import { IconDice, IconDownload, IconUpload } from './Icons';
export function SystemPanel(p) {
    const fileRef = useRef(null);
    const [genKind, setGenKind] = useState('tridiagonal');
    const [genN, setGenN] = useState('3');
    const examples = presets().filter((preset) => !preset.name.startsWith('Lecture ·'));
    const n = p.sys.A.length;
    const editN = p.cells ? p.cells.length : n;
    const resize = (m) => {
        if (!p.cells || m < 1 || m > MAX_EDIT_N)
            return;
        const old = p.cells.length;
        const next = [];
        for (let i = 0; i < m; i++) {
            const row = [];
            for (let j = 0; j < m; j++)
                row.push(i < old && j < old ? p.cells[i][j] : i === j ? '1' : '0');
            row.push(i < old ? p.cells[i][old] : '0'); // b column stays last
            next.push(row);
        }
        p.onCells(next, 'Custom');
    };
    const randomize = () => {
        const m = editN;
        const next = Array.from({ length: m }, () => Array.from({ length: m + 1 }, () => String(Math.round(Math.random() * 18 - 9))));
        for (let i = 0; i < m; i++) {
            let s = 0;
            for (let j = 0; j < m; j++)
                if (j !== i)
                    s += Math.abs(Number(next[i][j]));
            next[i][i] = String(s + 1 + Math.round(Math.random() * 3)); // diagonally dominant
        }
        p.onCells(next, 'Random');
    };
    const onFile = (f) => {
        if (!f)
            return;
        f.text().then((t) => {
            const r = parseCSV(t);
            if (!r.cells)
                return p.onImportError(r.message ?? 'Could not read file');
            p.onCells(r.cells, f.name.replace(/\.[^.]+$/, ''));
        });
    };
    const doGenerate = () => {
        const m = Math.round(Number(genN));
        if (!Number.isFinite(m) || m < 2 || m > MAX_N)
            return p.onImportError(`Size must be between 2 and ${MAX_N}`);
        p.onLoad(generate(genKind, m, 1));
    };
    const errAt = (r, c) => p.errCells.find((e) => e.r === r && e.c === c);
    const cls = p.cls;
    return (<section className="card system">
      <div className="card-title">
        <h2>System</h2>
        <span className="muted small">{p.sys.name}</span>
      </div>

      <div className="row">
        <select className="select grow" value={p.presetId} onChange={(e) => p.onPreset(e.target.value)}>
          <option value="" disabled>Examples…</option>
          {examples.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>

      {p.cells ? (<>
          <div className="row between">
            <div className="stepper">
              <span className="muted small">Size</span>
              <button className="btn icon" onClick={() => resize(editN - 1)} disabled={editN <= 1}>−</button>
              <b>{editN} × {editN}</b>
              <button className="btn icon" onClick={() => resize(editN + 1)} disabled={editN >= MAX_EDIT_N}>+</button>
            </div>
            <button className="btn ghost small" onClick={randomize} title="Random diagonally dominant system"><IconDice /> Random</button>
          </div>
          <div className="editor-wrap">
            <table className="editor">
              <thead>
                <tr>
                  {p.cells[0].map((_, j) => (<th key={j} className={j === editN ? 'bcol' : ''}>{j === editN ? (p.sys.unit === 'A' ? 'V' : 'b') : p.sys.labels?.[j] ?? `x${j + 1}`}</th>))}
                </tr>
              </thead>
              <tbody>
                {p.cells.map((row, i) => (<tr key={i}>
                    {row.map((v, j) => {
                    const e = errAt(i, j);
                    return (<td key={j} className={j === editN ? 'bcol' : ''}>
                          <input className={e ? 'bad' : ''} title={e?.msg} value={v} inputMode="decimal" onChange={(ev) => {
                            const next = p.cells.map((r) => r.slice());
                            next[i][j] = ev.target.value;
                            p.onCells(next);
                        }}/>
                        </td>);
                })}
                  </tr>))}
              </tbody>
            </table>
          </div>
        </>) : (<div className="large-preview">
          <Heatmap M={p.sys.A} width={300}/>
          <div className="muted small">{n} × {n} system — too large to edit cell by cell, shown as a heatmap.</div>
        </div>)}

      <div className="row wrap">
        <button className="btn ghost small" onClick={() => fileRef.current?.click()}><IconUpload /> Import CSV</button>
        <button className="btn ghost small" onClick={() => downloadText('system.csv', systemToCSV(p.sys.A, p.sys.b))} disabled={!p.valid}>
          <IconDownload /> Export CSV
        </button>
        <input ref={fileRef} type="file" accept=".csv,.txt" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }}/>
      </div>

      <div className="gen">
        <span className="muted small">Generate</span>
        <select className="select" value={genKind} onChange={(e) => setGenKind(e.target.value)}>
          {Object.keys(GEN_LABEL).map((k) => <option key={k} value={k}>{GEN_LABEL[k]}</option>)}
        </select>
        <input className="num" value={genN} onChange={(e) => setGenN(e.target.value)} title="Size n"/>
        <button className="btn small" onClick={doGenerate}>Go</button>
      </div>

      <div className="status">
        {p.valid && p.message && <div className="chip red soft">{p.message}</div>}
        {!p.valid ? (<div className="chip red">{p.message ?? 'Invalid input'}</div>) : cls ? (<>
            <div className={`chip ${cls.kind === 'unique' ? 'green' : cls.kind === 'none' ? 'red' : 'amber'}`}>
              {cls.kind === 'unique' ? 'Unique solution' : cls.kind === 'none' ? 'No solution' : 'Infinitely many solutions'}
            </div>
            <div className="facts">
              <span>rank A <b>{cls.rankA}</b></span>
              <span>rank [A|b] <b>{cls.rankAb}</b></span>
              {cls.cond !== null && <span>condition <b>{fmt(cls.cond, 2)}</b></span>}
            </div>
            {cls.illConditioned && <div className="chip amber soft">Ill-conditioned — answers may lose accuracy</div>}
            {cls.uncertain && <div className="chip amber soft">Nearly singular — classification is uncertain</div>}
            {p.conv && (<div className="facts">
                <span>diagonally dominant <b>{p.conv.dominance === 'strict' ? 'yes' : p.conv.dominance === 'weak' ? 'weakly' : 'no'}</b></span>
              </div>)}
            {p.suggestion && (<div className={`recommend-box ${p.suggestion.tone}`}>
                <div className="recommend-head">
                  <span className="recommend-label">{p.suggestion.method === null ? 'Recommendation' : 'Recommended Method'}</span>
                  <strong>{p.suggestion.title}</strong>
                </div>
                <p className="recommend-reason">{p.suggestion.reason}</p>
              </div>)}
          </>) : null}
      </div>
    </section>);
}
