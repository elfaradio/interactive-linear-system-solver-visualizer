// Export helpers: CSV files and PNG images of SVG charts (section 2.7).
// Kept separate from the numerical code and the UI components.

export type Cell = string | number | null | undefined;

export function toCSV(rows: Cell[][]): string {
  return rows
    .map((r) =>
      r
        .map((v) => {
          if (v === null || v === undefined) return '';
          const s = typeof v === 'number' ? (Number.isFinite(v) ? String(v) : String(v)) : v;
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(','),
    )
    .join('\n');
}

export function downloadBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(name: string, text: string, mime = 'text/csv'): void {
  downloadBlob(name, new Blob([text], { type: `${mime};charset=utf-8` }));
}

export function downloadCSV(name: string, rows: Cell[][]): void {
  downloadText(name, toCSV(rows));
}

/** Render an <svg> element to a PNG file (2× resolution, active theme background). */
export function svgToPng(svg: SVGSVGElement, name: string): void {
  const w = svg.viewBox.baseVal?.width || svg.clientWidth;
  const h = svg.viewBox.baseVal?.height || svg.clientHeight;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(w));
  clone.setAttribute('height', String(h));
  const styles = getComputedStyle(document.documentElement);
  const bg = styles.getPropertyValue('--svg-bg').trim() || '#ffffff';
  const raw = new XMLSerializer().serializeToString(clone);
  const data = raw.replace(/var\((--[a-zA-Z0-9-]+)(?:,\s*([^)]+))?\)/g, (_, v, fallback) => {
    const resolved = styles.getPropertyValue(v).trim();
    return resolved || fallback?.trim() || '';
  });
  const img = new Image();
  img.onload = () => {
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, w, h);
    canvas.toBlob((blob) => blob && downloadBlob(name, blob), 'image/png');
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(data);
}
