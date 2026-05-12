import { PDFDocument } from 'pdf-lib';

export interface SplitRange {
  id: string;
  from: number;
  to: number;
}

export interface SplitOutputFile {
  id: string;
  name: string;
  pageCount: number;
  size: number;
  url: string;
  blob: Blob;
}

function stripPdfExt(fileName: string): string {
  return fileName.replace(/\.pdf$/i, '') || 'document';
}

function bytesToPdfBlob(bytes: Uint8Array): Blob {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return new Blob([copy], { type: 'application/pdf' });
}

export function parsePageSelection(input: string, maxPages: number): number[] {
  const selected = new Set<number>();
  const parts = input.split(',');

  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;

    const rangeMatch = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const a = Math.max(1, Math.min(maxPages, Number(rangeMatch[1])));
      const b = Math.max(1, Math.min(maxPages, Number(rangeMatch[2])));
      const start = Math.min(a, b);
      const end = Math.max(a, b);
      for (let p = start; p <= end; p += 1) {
        selected.add(p);
      }
      continue;
    }

    const single = Number(part);
    if (Number.isInteger(single) && single >= 1 && single <= maxPages) {
      selected.add(single);
    }
  }

  return Array.from(selected).sort((a, b) => a - b);
}

export function formatPagesCompact(pages: number[]): string {
  if (pages.length === 0) return '';
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  const segments: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];

  for (let i = 1; i < sorted.length; i += 1) {
    const cur = sorted[i];
    if (cur === prev + 1) {
      prev = cur;
    } else {
      segments.push(start === prev ? `${start}` : `${start}-${prev}`);
      start = cur;
      prev = cur;
    }
  }
  segments.push(start === prev ? `${start}` : `${start}-${prev}`);
  return segments.join(', ');
}

export function buildFixedRanges(totalPages: number, chunkSize: number): SplitRange[] {
  const safeSize = Math.max(1, Math.floor(chunkSize));
  const ranges: SplitRange[] = [];
  let index = 0;

  for (let start = 1; start <= totalPages; start += safeSize) {
    const end = Math.min(totalPages, start + safeSize - 1);
    ranges.push({ id: `fixed-${index}`, from: start, to: end });
    index += 1;
  }

  return ranges;
}

async function createOutputFromPages(
  sourceDoc: PDFDocument,
  pages1Based: number[],
  outputName: string
): Promise<SplitOutputFile> {
  const outDoc = await PDFDocument.create();
  const indices = pages1Based.map((p) => p - 1);
  const copied = await outDoc.copyPages(sourceDoc, indices);
  for (const page of copied) {
    outDoc.addPage(page);
  }
  const bytes = await outDoc.save();
  const blob = bytesToPdfBlob(bytes);
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: outputName,
    pageCount: pages1Based.length,
    size: blob.size,
    url: URL.createObjectURL(blob),
    blob,
  };
}

export async function splitPdfByGroups(
  file: File,
  groups: number[][],
  mergeIntoSingle: boolean
): Promise<SplitOutputFile[]> {
  const buffer = await file.arrayBuffer();
  const sourceDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const totalPages = sourceDoc.getPageCount();
  const baseName = stripPdfExt(file.name);

  const sanitizedGroups = groups
    .map((group) =>
      Array.from(new Set(group.filter((p) => p >= 1 && p <= totalPages))).sort(
        (a, b) => a - b
      )
    )
    .filter((group) => group.length > 0);

  if (sanitizedGroups.length === 0) {
    throw new Error('Select at least one valid page to split.');
  }

  if (mergeIntoSingle) {
    const combinedPages = Array.from(new Set(sanitizedGroups.flat())).sort(
      (a, b) => a - b
    );
    const out = await createOutputFromPages(
      sourceDoc,
      combinedPages,
      `${baseName}_split.pdf`
    );
    return [out];
  }

  const outputs: SplitOutputFile[] = [];
  for (const group of sanitizedGroups) {
    const suffix =
      group.length === 1
        ? `page_${group[0]}`
        : `pages_${group[0]}-${group[group.length - 1]}`;
    const out = await createOutputFromPages(
      sourceDoc,
      group,
      `${baseName}_${suffix}.pdf`
    );
    outputs.push(out);
  }

  return outputs;
}
