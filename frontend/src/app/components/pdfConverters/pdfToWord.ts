import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  Document,
  HeadingLevel,
  Packer,
  PageBreak,
  Paragraph,
  TextRun,
} from 'docx';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export interface ExtractedLine {
  text: string;
  fontSize: number;
  isBold: boolean;
  isItalic: boolean;
  isHeading: 'h1' | 'h2' | null;
  gapBefore: number;
}

export interface ExtractedPdfPage {
  pageNumber: number;
  lines: ExtractedLine[];
  wordCount: number;
}

export interface ExtractedPdfDocument {
  fileName: string;
  fileSize: number;
  pageCount: number;
  totalWords: number;
  bodyFontSize: number;
  pages: ExtractedPdfPage[];
}

export interface PdfToWordOptions {
  keepPageBreaks: boolean;
  detectHeadings: boolean;
  outputName?: string;
}

export interface ConvertedWordResult {
  name: string;
  size: number;
  pageCount: number;
  wordCount: number;
  url: string;
  blob: Blob;
}

function stripPdfExt(fileName: string): string {
  return fileName.replace(/\.pdf$/i, '') || 'document';
}

interface PositionedTextRun {
  str: string;
  x: number;
  y: number;
  fontSize: number;
  isBold: boolean;
  isItalic: boolean;
}

function median(values: number[]): number {
  if (values.length === 0) return 11;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export async function extractPdfContent(file: File): Promise<ExtractedPdfDocument> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const rawPages: Array<{ pageNumber: number; lines: Omit<ExtractedLine, 'isHeading'>[] }> = [];
  const allFontSizes: number[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const styles = content.styles as Record<string, { fontFamily?: string } | undefined>;

    const runs: PositionedTextRun[] = [];
    for (const item of content.items) {
      if (!('str' in item)) continue;
      const text = item.str;
      if (!text || text.trim() === '') continue;
      const tx = item.transform as number[];
      const fontSize = Math.max(6, Math.hypot(tx[0] ?? 0, tx[1] ?? 0) || item.height || 11);
      const styleInfo = item.fontName ? styles[item.fontName] : undefined;
      const fontHint = `${item.fontName ?? ''} ${styleInfo?.fontFamily ?? ''}`.toLowerCase();
      runs.push({
        str: text,
        x: tx[4] ?? 0,
        y: tx[5] ?? 0,
        fontSize,
        isBold: fontHint.includes('bold') || fontHint.includes('black') || fontHint.includes('heavy'),
        isItalic: fontHint.includes('italic') || fontHint.includes('oblique'),
      });
      allFontSizes.push(Math.round(fontSize * 2) / 2);
    }

    // Group text runs into visual lines by Y position
    runs.sort((a, b) => {
      if (Math.abs(a.y - b.y) > 3) return b.y - a.y;
      return a.x - b.x;
    });

    const lineBuckets: Array<{ y: number; runs: PositionedTextRun[] }> = [];
    for (const run of runs) {
      const last = lineBuckets[lineBuckets.length - 1];
      if (last && Math.abs(last.y - run.y) <= Math.max(3, run.fontSize * 0.35)) {
        last.runs.push(run);
      } else {
        lineBuckets.push({ y: run.y, runs: [run] });
      }
    }

    const lines: Omit<ExtractedLine, 'isHeading'>[] = [];
    let prevY: number | null = null;
    for (const bucket of lineBuckets) {
      bucket.runs.sort((a, b) => a.x - b.x);
      let joined = '';
      for (let i = 0; i < bucket.runs.length; i += 1) {
        const cur = bucket.runs[i];
        const prev = bucket.runs[i - 1];
        if (prev) {
          const prevTextEnd = prev.x + prev.str.length * prev.fontSize * 0.42;
          const gap = cur.x - prevTextEnd;
          if (gap > cur.fontSize * 0.12 && !prev.str.endsWith(' ') && !cur.str.startsWith(' ')) {
            joined += ' ';
          }
        }
        joined += cur.str;
      }

      const cleaned = joined.replace(/\s+/g, ' ').trim();
      if (!cleaned) continue;

      const avgFontSize =
        bucket.runs.reduce((sum, r) => sum + r.fontSize, 0) / bucket.runs.length;
      const boldCount = bucket.runs.filter((r) => r.isBold).length;
      const italicCount = bucket.runs.filter((r) => r.isItalic).length;
      const gapBefore = prevY === null ? 0 : Math.max(0, prevY - bucket.y);
      prevY = bucket.y;

      lines.push({
        text: cleaned,
        fontSize: Math.round(avgFontSize * 10) / 10,
        isBold: boldCount >= Math.ceil(bucket.runs.length / 2),
        isItalic: italicCount >= Math.ceil(bucket.runs.length / 2),
        gapBefore,
      });
    }

    rawPages.push({ pageNumber: pageNum, lines });
  }

  const bodyFontSize = Math.round(median(allFontSizes) * 10) / 10;
  let totalWords = 0;

  const pages: ExtractedPdfPage[] = rawPages.map((p) => {
    const lines: ExtractedLine[] = p.lines.map((line) => {
      let isHeading: 'h1' | 'h2' | null = null;
      if (line.fontSize >= bodyFontSize * 1.45 && line.text.length <= 140) {
        isHeading = 'h1';
      } else if (line.fontSize >= bodyFontSize * 1.2 && line.text.length <= 140) {
        isHeading = 'h2';
      }
      return { ...line, isHeading };
    });

    const wordCount = lines.reduce(
      (sum, l) => sum + l.text.split(/\s+/).filter(Boolean).length,
      0
    );
    totalWords += wordCount;

    return { pageNumber: p.pageNumber, lines, wordCount };
  });

  await pdf.destroy();

  return {
    fileName: file.name,
    fileSize: file.size,
    pageCount: pages.length,
    totalWords,
    bodyFontSize,
    pages,
  };
}

export async function buildDocxFromExtracted(
  extracted: ExtractedPdfDocument,
  options: PdfToWordOptions
): Promise<ConvertedWordResult> {
  const children: Paragraph[] = [];

  extracted.pages.forEach((page, pageIdx) => {
    if (pageIdx > 0 && options.keepPageBreaks) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }

    if (page.lines.length === 0) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `[Page ${page.pageNumber}: No selectable text found]`,
              italics: true,
              color: '6B7280',
            }),
          ],
          spacing: { after: 160 },
        })
      );
      return;
    }

    for (const line of page.lines) {
      const heading =
        options.detectHeadings && line.isHeading === 'h1'
          ? HeadingLevel.HEADING_1
          : options.detectHeadings && line.isHeading === 'h2'
            ? HeadingLevel.HEADING_2
            : undefined;

      children.push(
        new Paragraph({
          heading,
          spacing: {
            before: heading ? 200 : line.gapBefore > line.fontSize * 1.7 ? 140 : 0,
            after: heading ? 100 : 100,
          },
          children: [
            new TextRun({
              text: line.text,
              bold: line.isBold || Boolean(heading),
              italics: line.isItalic,
              size: heading
                ? undefined
                : Math.round(Math.min(28, Math.max(16, line.fontSize * 1.8))),
            }),
          ],
        })
      );
    }
  });

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  const blob = await Packer.toBlob(doc);
  const rawName = (options.outputName ?? '').trim() || stripPdfExt(extracted.fileName);
  const name = rawName.toLowerCase().endsWith('.docx') ? rawName : `${rawName}.docx`;

  return {
    name,
    size: blob.size,
    pageCount: extracted.pageCount,
    wordCount: extracted.totalWords,
    url: URL.createObjectURL(blob),
    blob,
  };
}
