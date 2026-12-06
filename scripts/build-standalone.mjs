// Builds ONE self-contained HTML file (dist-standalone/LinearSystemSolver.html)
// that opens by double-click, with no server and no internet needed.
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';

const extraPaths = process.env.NODE_PATH ? process.env.NODE_PATH.split(':') : [];
const result = await build({
  entryPoints: ['src/main.tsx'],
  bundle: true,
  minify: true,
  write: false,
  outdir: 'out',
  format: 'iife',
  jsx: 'automatic',
  target: 'es2020',
  nodePaths: extraPaths,
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.css': 'css' },
});
const js = result.outputFiles.find((f) => f.path.endsWith('.js')).text;
const css = result.outputFiles.find((f) => f.path.endsWith('.css'))?.text ?? '';
const html = `<!doctype html>
<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Linear System Solver · CSE 4746</title><style>${css}</style></head>
<body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`;
mkdirSync('dist-standalone', { recursive: true });
writeFileSync('dist-standalone/LinearSystemSolver.html', html);
console.log('Wrote dist-standalone/LinearSystemSolver.html', (html.length / 1024).toFixed(0), 'KB');
