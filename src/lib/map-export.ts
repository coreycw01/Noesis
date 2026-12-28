/**
 * Export a map (Atlas or Artifacts) as a PNG or a one-page PDF, from an SVG
 * string the map builds out of its own data. Everything happens in the
 * browser: the SVG is drawn onto a canvas at twice its size, saved as PNG, or
 * as a JPEG wrapped in a minimal PDF page of the same proportions.
 */
export type MapExportFormat = 'png' | 'pdf';

export const escapeXml = (text: string) => text.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!);

export function safeFileName(text: string) {
  return (text.trim() || 'map').replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-').slice(0, 60).toLowerCase() || 'map';
}

/** Draws an SVG on a canvas. Some browsers finish an image before the fonts inside it are ready, so `ready` can look at the result and have it drawn again. */
export async function svgToCanvas(svg: string, width: number, height: number, scale: number, ready?: (canvas: HTMLCanvasElement) => boolean) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const image = new Image();
    image.decoding = 'async';
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('The map could not be drawn for export.')); image.src = url; });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This browser cannot draw the map for export.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const until = performance.now() + 4000;
    while (ready && !ready(canvas)) {
      if (performance.now() > until) {
        canvas.width = 0;
        throw new Error('The image was never ready.');
      }
      await new Promise((resolve) => window.setTimeout(resolve, 100));
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
    }
    return canvas;
  } finally { URL.revokeObjectURL(url); }
}

export const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('The export could not be saved.')), type, quality));

/** A single-page PDF holding one JPEG, sized in points to the image's proportions. */
export function jpegToPdf(jpeg: Uint8Array, pixelWidth: number, pixelHeight: number, title: string) {
  const pageWidth = 842; // A4 landscape width in points; height follows the image.
  const pageHeight = Math.round(pageWidth * pixelHeight / pixelWidth);
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (chunk: Uint8Array | string) => { const bytes = typeof chunk === 'string' ? encoder.encode(chunk) : chunk; parts.push(bytes); length += bytes.length; };
  const object = (n: number, body: () => void) => { offsets[n] = length; push(`${n} 0 obj\n`); body(); push('\nendobj\n'); };
  const pdfText = (text: string) => text.replace(/[\\()]/g, (c) => `\\${c}`).replace(/[^\x20-\x7e]/g, '');
  const content = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Im0 Do Q`;
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  object(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
  object(2, () => push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
  object(3, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`));
  object(4, () => { push(`<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`); push(jpeg); push('\nendstream'); });
  object(5, () => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
  object(6, () => push(`<< /Title (${pdfText(title)}) /Producer (Noesis) >>`));
  const xref = length;
  push(`xref\n0 7\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
  push(`trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF`);
  const out = new Uint8Array(length);
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function exportMap({ svg, width, height, title, format }: { svg: string; width: number; height: number; title: string; format: MapExportFormat }) {
  const canvas = await svgToCanvas(svg, width, height, 2);
  const name = safeFileName(title);
  if (format === 'png') { download(await toBlob(canvas, 'image/png'), `${name}.png`); return; }
  const jpeg = new Uint8Array(await (await toBlob(canvas, 'image/jpeg', 0.92)).arrayBuffer());
  download(new Blob([jpegToPdf(jpeg, canvas.width, canvas.height, title) as BlobPart], { type: 'application/pdf' }), `${name}.pdf`);
}

/** The shared look of an exported map: the night sky both maps live in, a title and a date. */
export function mapSheet({ width, height, title, subtitle, body }: { width: number; height: number; title: string; subtitle: string; body: string }) {
  const stars = Array.from({ length: 140 }, (_, i) => {
    const x = (i * 7919) % width, y = (i * 104729) % height, r = ((i * 31) % 10) / 10 * 1.2 + .3, o = ((i * 17) % 10) / 20 + .1;
    return `<circle cx="${x}" cy="${y}" r="${r.toFixed(2)}" fill="#dfe3f2" opacity="${o.toFixed(2)}"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<defs><radialGradient id="sky" cx="30%" cy="10%" r="120%"><stop offset="0" stop-color="#17182c"/><stop offset=".55" stop-color="#0d0e1a"/><stop offset="1" stop-color="#08080f"/></radialGradient>
<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter></defs>
<rect width="${width}" height="${height}" fill="url(#sky)"/>${stars}
<text x="48" y="64" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-weight="700" font-size="34" fill="#f1ece2">${escapeXml(title)}</text>
<text x="48" y="94" font-family="Georgia, 'Times New Roman', serif" font-size="15" fill="#a6a2b3">${escapeXml(subtitle)}</text>
${body}
<text x="${width - 48}" y="${height - 28}" text-anchor="end" font-family="Georgia, serif" font-size="13" fill="#6f6c7d">Noesis · ${escapeXml(new Date().toLocaleDateString())}</text>
</svg>`;
}

/** Export a drawn canvas (the Atlas islands) with a title strip above it. */
export async function exportCanvas({ canvas, title, subtitle, format }: { canvas: HTMLCanvasElement; title: string; subtitle: string; format: MapExportFormat }) {
  const band = Math.round(canvas.height * 0.09);
  const sheet = document.createElement('canvas');
  sheet.width = canvas.width; sheet.height = canvas.height + band;
  const ctx = sheet.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw the map for export.');
  ctx.fillStyle = '#0d0e1a'; ctx.fillRect(0, 0, sheet.width, band);
  ctx.drawImage(canvas, 0, band);
  ctx.fillStyle = '#f1ece2'; ctx.font = `italic 700 ${Math.round(band * .38)}px Georgia, serif`; ctx.fillText(title, band * .5, band * .52);
  ctx.fillStyle = '#a6a2b3'; ctx.font = `${Math.round(band * .18)}px Georgia, serif`; ctx.fillText(`${subtitle} · Noesis · ${new Date().toLocaleDateString()}`, band * .5, band * .82);
  const name = safeFileName(title);
  if (format === 'png') { download(await toBlob(sheet, 'image/png'), `${name}.png`); return; }
  const jpeg = new Uint8Array(await (await toBlob(sheet, 'image/jpeg', 0.92)).arrayBuffer());
  download(new Blob([jpegToPdf(jpeg, sheet.width, sheet.height, title) as BlobPart], { type: 'application/pdf' }), `${name}.pdf`);
}
