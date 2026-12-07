import { useEffect, useMemo, useState } from 'react';
import { classify } from './core/classify';
import { convergenceInfo } from './core/convergence';
import { presets } from './core/generators';
import { MAX_EDIT_N, CellError, validateGrid } from './core/validate';
import { MethodId } from './core/solve';
import { SystemPanel, Sys } from './ui/SystemPanel';
import { SolveTab } from './ui/SolveTab';
import { CompareTab } from './ui/CompareTab';
import { ExperimentsTab } from './ui/ExperimentsTab';
import { CircuitTab } from './ui/CircuitTab';
import { RaceTab } from './ui/RaceTab';
import { DEFAULT_ITER, IterSettings } from './ui/iterSettings';
import { IconMoon, IconSun } from './ui/Icons';

type Theme = 'light' | 'dark';

function readInitialTheme(): Theme {
  try {
    return localStorage.getItem('theme') === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

type Tab = 'solve' | 'compare' | 'race' | 'experiments' | 'circuit';
const TABS: { id: Tab; label: string }[] = [
  { id: 'solve', label: 'Solve' },
  { id: 'compare', label: 'Compare' },
  { id: 'race', label: 'Playground' },
  { id: 'experiments', label: 'Experiments' },
  { id: 'circuit', label: 'Circuit' },
];

const toCells = (s: Sys) => s.A.map((row, i) => [...row.map(String), String(s.b[i])]);

export default function App() {
  const first = presets()[0];
  const [sys, setSys] = useState<Sys>(first);
  const [presetId, setPresetId] = useState(first.id);
  const [cells, setCells] = useState<string[][] | null>(toCells(first));
  const [valid, setValid] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [errCells, setErrCells] = useState<CellError[]>([]);
  const [version, setVersion] = useState(0);
  const [tab, setTab] = useState<Tab>('solve');
  const [method, setMethod] = useState<MethodId>('gauss');
  const [iter, setIter] = useState<IterSettings>(DEFAULT_ITER);
  const [theme, setTheme] = useState<Theme>(readInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // Ignore storage failures in restricted contexts.
    }
  }, [theme]);

  const load = (s: Sys, id = '') => {
    setSys(s);
    setPresetId(id);
    setCells(s.A.length <= MAX_EDIT_N ? toCells(s) : null);
    setValid(true);
    setMessage(null);
    setErrCells([]);
    setVersion((v) => v + 1);
  };

  const onCells = (next: string[][], name?: string) => {
    setCells(next);
    const r = validateGrid(next);
    if (!r.ok) {
      setValid(false);
      setMessage(r.message ?? 'Invalid input');
      setErrCells(r.errors);
      if (next.length > MAX_EDIT_N) setCells(null);
      return;
    }
    setValid(true);
    setMessage(null);
    setErrCells([]);
    setPresetId('');
    // keep labels only if the size is unchanged
    setSys((old) => ({
      id: 'custom',
      name: name ?? (old.id === 'custom' ? old.name : 'Custom'),
      A: r.A,
      b: r.b,
      xTrue: null,
      labels: old.A.length === r.A.length ? old.labels : undefined,
      unit: old.A.length === r.A.length ? old.unit : undefined,
    }));
    if (next.length > MAX_EDIT_N) setCells(null);
    setVersion((v) => v + 1);
  };

  const analysis = useMemo(() => {
    if (!valid) return { cls: null, conv: null, sug: null };
    const cls = classify(sys.A, sys.b);
    const conv = sys.A.length <= 150 ? convergenceInfo(sys.A) : null;
    return { cls, conv, sug: null };
  }, [sys, valid]);

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <div className="logo">Ax=b</div>
          <div>
            <h1>Linear System Solver</h1>
            <span>CSE 4746 · Numerical Methods Lab · Project 03</span>
          </div>
        </div>
        <div className="top-actions">
          <nav className="tabs">
            {TABS.map((t) => (
              <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>{t.label}</button>
            ))}
          </nav>
          <button
            type="button"
            className="btn theme-toggle"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-pressed={theme === 'dark'}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to black mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to black mode'}
          >
            {theme === 'dark' ? <IconSun size={16} /> : <IconMoon size={16} />}
            <span>{theme === 'dark' ? 'Light' : 'Black'}</span>
          </button>
        </div>
      </header>

      <main className={tab === 'circuit' ? 'single' : 'layout'}>
        {tab !== 'circuit' && (
          <SystemPanel
            sys={sys}
            cells={cells}
            valid={valid}
            message={message}
            errCells={errCells}
            cls={analysis.cls}
            conv={analysis.conv}
            suggestion={analysis.sug}
            presetId={presetId}
            onPreset={(id) => { const p = presets().find((x) => x.id === id); if (p) load(p, id); }}
            onLoad={(s) => load(s)}
            onCells={onCells}
            onImportError={(m) => setMessage(m)}
          />
        )}
        <div className="content">
          {tab === 'solve' && (
            <SolveTab sys={sys} version={version} valid={valid} cls={analysis.cls} conv={analysis.conv}
              method={method} setMethod={setMethod} suggested={null} iter={iter} setIter={setIter} />
          )}
          {tab === 'compare' && <CompareTab sys={sys} version={version} valid={valid} iter={iter} />}
          {tab === 'race' && <RaceTab sys={sys} valid={valid} iter={iter} />}
          {tab === 'experiments' && <ExperimentsTab sys={sys} valid={valid} iter={iter} />}
          {tab === 'circuit' && <CircuitTab onOpen={(s) => { load(s, 'circuit'); setTab('solve'); }} />}
        </div>
      </main>
    </div>
  );
}
