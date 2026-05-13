import mammoth from 'mammoth';
import html2canvas from 'html2canvas';
import { PDFDocument } from 'pdf-lib';

export type PdfPageSize = 'letter' | 'a4';
export type PdfOrientation = 'portrait' | 'landscape';
export type PdfMarginPreset = 'normal' | 'narrow' | 'wide';

export interface WordConversionOptions {
  pageSize: PdfPageSize;
  orientation: PdfOrientation;
  margin: PdfMarginPreset;
}

export interface ConvertedPdfResult {
  name: string;
  pageCount: number;
  size: number;
  url: string;
  blob: Blob;
}

const PAGE_DIMENSIONS_PT: Record<PdfPageSize, { w: number; h: number }> = {
  letter: { w: 612, h: 792 },
  a4: { w: 595.28, h: 841.89 },
};

const MARGIN_PT: Record<PdfMarginPreset, number> = {
  narrow: 36,
  normal: 54,
  wide: 72,
};

function stripDocExt(fileName: string): string {
  return fileName.replace(/\.(docx|doc)$/i, '') || 'document';
}

function sanitizeHtmlFragment(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  doc.querySelectorAll('script, iframe, object, embed, link, style').forEach((el) => el.remove());
  doc.querySelectorAll('*').forEach((el) => {
    Array.from(el.attributes).forEach((attr) => {
      if (attr.name.toLowerCase().startsWith('on')) {
        el.removeAttribute(attr.name);
      }
      if (
        (attr.name.toLowerCase() === 'href' || attr.name.toLowerCase() === 'src') &&
        /^\s*javascript:/i.test(attr.value)
      ) {
        el.removeAttribute(attr.name);
      }
    });
  });
  return doc.body.innerHTML;
}

export function buildIsolatedDocumentHtml(
  fragmentHtml: string,
  options: WordConversionOptions
): string {
  const dim = PAGE_DIMENSIONS_PT[options.pageSize];
  const pageW = options.orientation === 'landscape' ? dim.h : dim.w;
  const marginPt = MARGIN_PT[options.margin];
  const contentWidthPx = Math.round(((pageW - marginPt * 2) / 72) * 96);

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #1f242d;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    font-size: 13.5px;
    line-height: 1.55;
  }
  .doc-root {
    width: ${contentWidthPx}px;
    margin: 0 auto;
    padding: 8px 2px;
    background: #ffffff;
    color: #1f242d;
    word-wrap: break-word;
  }
  h1 { font-size: 24px; line-height: 1.25; margin: 16px 0 10px; color: #111827; font-weight: 700; }
  h2 { font-size: 19px; line-height: 1.3; margin: 14px 0 8px; color: #111827; font-weight: 700; }
  h3 { font-size: 16px; line-height: 1.35; margin: 12px 0 6px; color: #1f2937; font-weight: 600; }
  h4, h5, h6 { font-size: 14px; line-height: 1.35; margin: 10px 0 6px; color: #1f2937; font-weight: 600; }
  p { margin: 0 0 10px; }
  ul, ol { margin: 0 0 10px; padding-left: 24px; }
  li { margin-bottom: 4px; }
  blockquote {
    margin: 10px 0;
    padding: 6px 12px;
    border-left: 3px solid #cbd5e1;
    color: #4b5563;
    background: #f8fafc;
  }
  table {
    border-collapse: collapse;
    width: 100%;
    margin: 12px 0;
    font-size: 12.5px;
  }
  th, td {
    border: 1px solid #cbd5e1;
    padding: 6px 8px;
    text-align: left;
    vertical-align: top;
  }
  th { background: #f1f5f9; font-weight: 600; }
  img { max-width: 100%; height: auto; display: block; margin: 8px 0; }
  a { color: #2563eb; text-decoration: underline; }
  hr { border: 0; border-top: 1px solid #e5e7eb; margin: 16px 0; }
</style>
</head>
<body>
  <div class="doc-root">${fragmentHtml}</div>
</body>
</html>`;
}

export async function parseWordFileToHtml(file: File): Promise<{
  html: string;
  warnings: string[];
}> {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.doc') && !lowerName.endsWith('.docx')) {
    throw new Error(
      'Legacy binary .doc files are not supported in the browser. Please re-save as .docx in Word and try again.'
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.convertToHtml({ arrayBuffer });
  const sanitized = sanitizeHtmlFragment(result.value || '<p></p>');
  const warnings = result.messages
    .filter((m) => m.type === 'warning')
    .map((m) => m.message)
    .slice(0, 5);

  return { html: sanitized, warnings };
}

async function waitForIframeImages(doc: Document): Promise<void> {
  const images = Array.from(doc.querySelectorAll('img'));
  await Promise.all(
    images.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      });
    })
  );
}

export async function convertWordHtmlToPdf(
  fragmentHtml: string,
  originalFileName: string,
  options: WordConversionOptions
): Promise<ConvertedPdfResult> {
  const dim = PAGE_DIMENSIONS_PT[options.pageSize];
  const pageW = options.orientation === 'landscape' ? dim.h : dim.w;
  const pageH = options.orientation === 'landscape' ? dim.w : dim.h;
  const marginPt = MARGIN_PT[options.margin];
  const contentWpt = pageW - marginPt * 2;
  const contentHpt = pageH - marginPt * 2;
  const contentWidthPx = Math.round((contentWpt / 72) * 96);

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.left = '-10000px';
  iframe.style.top = '0';
  iframe.style.width = `${contentWidthPx + 24}px`;
  iframe.style.height = '800px';
  iframe.style.border = '0';
  iframe.style.background = '#ffffff';
  document.body.appendChild(iframe);

  try {
    const doc = iframe.contentDocument;
    if (!doc) throw new Error('Unable to initialize document renderer.');

    doc.open();
    doc.write(buildIsolatedDocumentHtml(fragmentHtml, options));
    doc.close();

    await waitForIframeImages(doc);
    await new Promise((resolve) => window.setTimeout(resolve, 60));

    const root = doc.querySelector('.doc-root') as HTMLElement | null;
    if (!root) throw new Error('Rendered document root was empty.');

    const fullCanvas = await html2canvas(root, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      windowWidth: contentWidthPx + 24,
    });

    const pdfDoc = await PDFDocument.create();
    const pxPerPt = fullCanvas.width / contentWpt;
    const sliceHeightPx = Math.max(1, Math.floor(contentHpt * pxPerPt));

    let offsetY = 0;
    while (offsetY < fullCanvas.height) {
      const bandHeight = Math.min(sliceHeightPx, fullCanvas.height - offsetY);
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = fullCanvas.width;
      sliceCanvas.height = bandHeight;

      const ctx = sliceCanvas.getContext('2d');
      if (!ctx) break;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      ctx.drawImage(
        fullCanvas,
        0,
        offsetY,
        fullCanvas.width,
        bandHeight,
        0,
        0,
        fullCanvas.width,
        bandHeight
      );

      const dataUrl = sliceCanvas.toDataURL('image/png');
      const pngBytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
      const pngImage = await pdfDoc.embedPng(pngBytes);

      const drawnHeightPt = bandHeight / pxPerPt;
      const page = pdfDoc.addPage([pageW, pageH]);
      page.drawImage(pngImage, {
        x: marginPt,
        y: pageH - marginPt - drawnHeightPt,
        width: contentWpt,
        height: drawnHeightPt,
      });

      offsetY += bandHeight;
    }

    const pdfBytes = await pdfDoc.save();
    const copy = new Uint8Array(pdfBytes.length);
    copy.set(pdfBytes);
    const blob = new Blob([copy], { type: 'application/pdf' });

    return {
      name: `${stripDocExt(originalFileName)}.pdf`,
      pageCount: pdfDoc.getPageCount(),
      size: blob.size,
      url: URL.createObjectURL(blob),
      blob,
    };
  } finally {
    iframe.remove();
  }
}
