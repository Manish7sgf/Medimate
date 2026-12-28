import type { FlowMapData, ImageItem } from '../types/api';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length <= maxChars) {
      current = (current + ' ' + word).trim();
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

/** Generate a clean, standalone vector SVG string for any FlowMap. */
export function buildFlowMapSvg(flowMap: FlowMapData, dark = true): string {
  const width = 760;
  const padX = 36;
  const cardW = width - padX * 2;
  const bg = dark ? '#0b1120' : '#f8fafc';
  const cardBg = dark ? '#121b2e' : '#ffffff';
  const border = dark ? '#243450' : '#e2e8f0';
  const textMain = dark ? '#f1f5f9' : '#0f172a';
  const textSub = dark ? '#cbd5e1' : '#475569';
  const accent = dark ? '#38bdf8' : '#0284c7';

  let y = 84;
  const blocks: string[] = [];

  flowMap.steps.forEach((step, idx) => {
    const lines = wrapText(step.detail, 76);
    const cardH = Math.max(76, 50 + lines.length * 19);
    const isLast = idx === flowMap.steps.length - 1;
    const badgeColor = isLast ? '#059669' : '#0284c7';

    blocks.push(`
      <rect x="${padX}" y="${y}" width="${cardW}" height="${cardH}" rx="14" fill="${cardBg}" stroke="${border}" stroke-width="1.2"/>
      <circle cx="${padX + 28}" cy="${y + 30}" r="14" fill="${badgeColor}"/>
      <text x="${padX + 28}" y="${y + 35}" text-anchor="middle" fill="#ffffff" font-family="Figtree, Arial, sans-serif" font-size="13" font-weight="700">${idx + 1}</text>
      <text x="${padX + 56}" y="${y + 34}" fill="${textMain}" font-family="Figtree, Arial, sans-serif" font-size="15" font-weight="700">${escapeXml(step.title)}</text>
      ${
        step.badge
          ? `<rect x="${width - padX - 18 - Math.max(60, step.badge.length * 7.5)}" y="${y + 18}" width="${Math.max(60, step.badge.length * 7.5)}" height="22" rx="11" fill="${accent}" fill-opacity="0.14"/>
             <text x="${width - padX - 18 - Math.max(60, step.badge.length * 7.5) / 2}" y="${y + 33}" text-anchor="middle" fill="${accent}" font-family="Figtree, Arial, sans-serif" font-size="11" font-weight="600">${escapeXml(step.badge)}</text>`
          : ''
      }
      ${lines
        .map(
          (line, li) =>
            `<text x="${padX + 56}" y="${y + 56 + li * 19}" fill="${textSub}" font-family="Figtree, Arial, sans-serif" font-size="13">${escapeXml(line)}</text>`
        )
        .join('')}
    `);

    y += cardH;
    if (!isLast) {
      blocks.push(`
        <line x1="${width / 2}" y1="${y + 4}" x2="${width / 2}" y2="${y + 24}" stroke="${accent}" stroke-width="2" stroke-opacity="0.7"/>
        <path d="M${width / 2 - 5} ${y + 19} L${width / 2} ${y + 26} L${width / 2 + 5} ${y + 19}" fill="none" stroke="${accent}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      `);
      y += 30;
    }
  });

  const totalH = y + 40;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${totalH}" viewBox="0 0 ${width} ${totalH}">
  <rect width="${width}" height="${totalH}" rx="18" fill="${bg}"/>
  <text x="${padX}" y="44" fill="${textMain}" font-family="Figtree, Arial, sans-serif" font-size="20" font-weight="700">${escapeXml(flowMap.title)}</text>
  <text x="${width - padX}" y="43" text-anchor="end" fill="${textSub}" font-family="Figtree, Arial, sans-serif" font-size="12">Medimate</text>
  <line x1="${padX}" y1="60" x2="${width - padX}" y2="60" stroke="${border}" stroke-width="1"/>
  ${blocks.join('\n')}
</svg>`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function sanitizeSlug(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'medimate';
}

export function downloadFlowMapSvg(flowMap: FlowMapData): void {
  const isDark = document.documentElement.classList.contains('dark');
  const svg = buildFlowMapSvg(flowMap, isDark);
  downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${sanitizeSlug(flowMap.title)}.svg`);
}

export function downloadFlowMapPng(flowMap: FlowMapData): void {
  const isDark = document.documentElement.classList.contains('dark');
  const svg = buildFlowMapSvg(flowMap, isDark);
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.onload = () => {
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = img.width * scale;
    canvas.height = img.height * scale;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      canvas.toBlob((pngBlob) => {
        if (pngBlob) downloadBlob(pngBlob, `${sanitizeSlug(flowMap.title)}.png`);
        URL.revokeObjectURL(url);
      }, 'image/png');
    } else {
      URL.revokeObjectURL(url);
    }
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
}

export function printHtmlAsPdf(title: string, bodyHtml: string): void {
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) return;
  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeXml(title)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; padding: 28px; color: #0f172a; margin: 0; }
    img, svg { max-width: 100%; height: auto; display: block; margin: 0 auto; border-radius: 12px; }
    h1 { font-size: 18px; margin: 0 0 16px; }
    .meta { font-size: 11px; color: #64748b; margin-top: 16px; text-align: center; }
    @media print { body { padding: 12px; } }
  </style>
</head>
<body>
  ${bodyHtml}
  <div class="meta">Exported from Medimate · Informational guidance only</div>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body>
</html>`);
  win.document.close();
}

export function downloadFlowMapPdf(flowMap: FlowMapData): void {
  const svg = buildFlowMapSvg(flowMap, false);
  printHtmlAsPdf(flowMap.title, svg);
}

export async function downloadImageFile(img: ImageItem): Promise<void> {
  try {
    const resp = await fetch(img.url);
    const blob = await resp.blob();
    const ext = blob.type.includes('png') ? 'png' : blob.type.includes('webp') ? 'webp' : 'jpg';
    downloadBlob(blob, `${sanitizeSlug(img.title)}.${ext}`);
  } catch {
    window.open(img.url, '_blank', 'noopener,noreferrer');
  }
}

export function downloadImageAsPdf(img: ImageItem): void {
  printHtmlAsPdf(
    img.title,
    `<h1>${escapeXml(img.title)}</h1><img src="${escapeXml(img.url)}" alt="${escapeXml(img.title)}" />`
  );
}
