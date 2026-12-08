import { useEffect, useMemo, useState } from 'react';
import { classify } from './core/classify';
import { convergenceInfo } from './core/convergence';
import { presets } from './core/generators';
import { MAX_EDIT_N, validateGrid } from './core/validate';
import { SystemPanel } from './ui/SystemPanel';
import { SolveTab } from './ui/SolveTab';
import { CompareTab } from './ui/CompareTab';
import { ExperimentsTab } from './ui/ExperimentsTab';
import { CircuitTab } from './ui/CircuitTab';
import { RaceTab } from './ui/RaceTab';
import { DEFAULT_ITER } from './ui/iterSettings';
import { IconMoon, IconSun, LogoAxb } from './ui/Icons';
function readInitialTheme() {
    try {
        return localStorage.getItem('theme') === 'dark' ? 'dark' : 'light';
    }
    catch {
        return 'light';
    }
}
const TABS = [
    { id: 'solve', label: 'Solve', desc: 'Step-by-step elimination & iterative trace' },
    { id: 'compare', label: 'Compare', desc: 'Accuracy, speed & convergence side-by-side' },
    { id: 'race', label: 'Playground', desc: 'Live method race & interactive exploration' },
    { id: 'experiments', label: 'Experiments', desc: 'Conditioning, pivoting & convergence labs' },
    { id: 'circuit', label: 'Circuit', desc: 'Mesh analysis (loop currents) mapped to Ax = b' },
];
const toCells = (s) => s.A.map((row, i) => [...row.map(String), String(s.b[i])]);
function recommendMethod(A, cls, conv) {
    if (!cls)
        return null;
    if (cls.kind === 'none') {
        return {
            method: null,
            title: 'No solver applies',
            reason: '',
            tone: 'red',
        };
    }
    if (cls.kind === 'infinite') {
        return {
            method: null,
            title: 'No solver applies',
            reason: 'Infinitely many solutions ',
            tone: 'amber',
        };
    }
    const hasZeroDiag = A.some((row, i) => Math.abs(row[i]) < 1e-12);
    if (hasZeroDiag) {
        return {
            method: 'gauss',
            title: 'Gaussian Elimination',
            reason: 'Zero on diagonal-needs pivoting; unpivoted iterative methods fail.',
            tone: 'amber',
        };
    }
    if (cls.illConditioned) {
        return {
            method: 'gauss',
            title: 'Gaussian Elimination',
            reason: 'Ill-conditioned matrix -direct pivoting minimizes rounding error.',
            tone: 'amber',
        };
    }
    if (A.length >= 30 && conv?.dominance === 'strict') {
        const rhoText = conv.rhoGaussSeidel !== null ? ` (ρ ≈ ${conv.rhoGaussSeidel.toFixed(2)})` : '';
        return {
            method: 'gauss-seidel',
            title: 'Gauss–Seidel',
            reason: `Strictly diagonally dominant${rhoText} — guaranteed to converge.`,
            tone: 'green',
        };
    }
    if (A.length >= 30 && conv?.rhoGaussSeidel !== null && conv?.rhoGaussSeidel !== undefined && conv.rhoGaussSeidel < 1) {
        return {
            method: 'gauss-seidel',
            title: 'Gauss–Seidel',
            reason: `Spectral radius ρ(T) ≈ ${conv.rhoGaussSeidel.toFixed(2)} < 1 — converges without strict dominance.`,
            tone: 'blue',
        };
    }
    if (A.length < 30) {
        return {
            method: 'gauss',
            title: 'Gaussian Elimination',
            reason: 'Small system — elimination is fastest and exact.',
            tone: 'green',
        };
    }
    return {
        method: 'gauss',
        title: 'Gaussian Elimination',
        reason: 'Not diagonally dominant (ρ ≥ 1) — iterative methods may diverge; direct pivoting is safest.',
        tone: 'blue',
    };
}
export default function App() {
    const first = presets().find((preset) => preset.id === 'l1') ?? presets()[0];
    const [sys, setSys] = useState(first);
    const [presetId, setPresetId] = useState(first.id);
    const [cells, setCells] = useState(toCells(first));
    const [valid, setValid] = useState(true);
    const [message, setMessage] = useState(null);
    const [errCells, setErrCells] = useState([]);
    const [version, setVersion] = useState(0);
    const [tab, setTab] = useState('solve');
    const [method, setMethod] = useState('gauss');
    const [iter, setIter] = useState(DEFAULT_ITER);
    const [theme, setTheme] = useState(readInitialTheme);
    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        try {
            localStorage.setItem('theme', theme);
        }
        catch {
            // Ignore storage failures in restricted contexts.
        }
    }, [theme]);
    const load = (s, id = '') => {
        setSys(s);
        setPresetId(id);
        setCells(s.A.length <= MAX_EDIT_N ? toCells(s) : null);
        setValid(true);
        setMessage(null);
        setErrCells([]);
        setVersion((v) => v + 1);
    };
    const onCells = (next, name) => {
        setCells(next);
        const r = validateGrid(next);
        if (!r.ok) {
            setValid(false);
            setMessage(r.message ?? 'Invalid input');
            setErrCells(r.errors);
            if (next.length > MAX_EDIT_N)
                setCells(null);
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
        if (next.length > MAX_EDIT_N)
            setCells(null);
        setVersion((v) => v + 1);
    };
    const analysis = useMemo(() => {
        if (!valid)
            return { cls: null, conv: null, sug: null };
        const cls = classify(sys.A, sys.b);
        const conv = sys.A.length <= 150 ? convergenceInfo(sys.A) : null;
        const sug = recommendMethod(sys.A, cls, conv);
        return { cls, conv, sug };
    }, [sys, valid]);
    const activeTab = TABS.find((t) => t.id === tab) ?? TABS[0];
    return (<div className="app shell">
        <aside className="rail">
            <div className="brand">
                <div className="logo" title="Ax = b · Linear System Solver">
                    <LogoAxb />
                    <span className="logo-tag">Ax=b</span>
                </div>
                <div>
                    <h1>Linear System</h1>
                    <span>CSE 4746 · Project 03</span>
                </div>
            </div>

            <nav className="tabs" aria-label="Workspace sections">
                {TABS.map((t) => (
                    <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
                        <span className="tab-dot" aria-hidden="true" />
                        <span>{t.label}</span>
                    </button>
                ))}
            </nav>

            <div className="rail-foot">
                <div className="rail-meta">
                    <span className="muted small">Active System</span>
                    <strong>{sys.A.length} × {sys.A.length} · {sys.name}</strong>
                </div>
                <button type="button" className="btn theme-toggle" onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))} aria-pressed={theme === 'dark'} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to black mode'} title={theme === 'dark' ? 'Switch to light mode' : 'Switch to black mode'}>
                    {theme === 'dark' ? <IconSun size={16} /> : <IconMoon size={16} />}
                    <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
                </button>
            </div>
        </aside>

        <div className="workspace">
            <header className="topbar">
                <div>
                    <h2 className="topbar-title">{activeTab.label}</h2>
                    <p className="topbar-desc">{activeTab.desc}</p>
                </div>
                <div className="topbar-badges">
                    <span className="pill">{sys.A.length} × {sys.A.length} Matrix</span>
                </div>
            </header>

            <main className={tab === 'circuit' ? 'single' : 'layout'}>
                <div className="content">
                    {tab === 'solve' && (<SolveTab sys={sys} version={version} valid={valid} cls={analysis.cls} conv={analysis.conv} method={method} setMethod={setMethod} suggested={analysis.sug} iter={iter} setIter={setIter} onEdit={(A, b) => onCells(A.map((row, i) => [String(row[0]), String(row[1]), String(b[i])]), 'Dragged')} />)}
                    {tab === 'compare' && <CompareTab sys={sys} version={version} valid={valid} iter={iter} />}
                    {tab === 'race' && <RaceTab sys={sys} valid={valid} iter={iter} />}
                    {tab === 'experiments' && <ExperimentsTab sys={sys} valid={valid} iter={iter} />}
                    {tab === 'circuit' && <CircuitTab onOpen={(s) => { load(s, 'circuit'); setTab('solve'); }} />}
                </div>
                {tab !== 'circuit' && (<SystemPanel sys={sys} cells={cells} valid={valid} message={message} errCells={errCells} cls={analysis.cls} conv={analysis.conv} suggestion={analysis.sug} presetId={presetId} onPreset={(id) => {
                    const p = presets().find((x) => x.id === id); if (p)
                        load(p, id);
                }} onLoad={(s) => load(s)} onCells={onCells} onImportError={(m) => setMessage(m)} />)}
            </main>
        </div>
    </div>);
}
