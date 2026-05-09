import { PDFDocument } from 'pdf-lib';

export interface PdfUploadItem {
  id: string;
  file: File;
  name: string;
  size: number;
  pageCount: number | null;
  previewUrl: string;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function inspectPdfFile(file: File): Promise<PdfUploadItem> {
  const buffer = await file.arrayBuffer();
  let pageCount: number | null = null;
  try {
    const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
    pageCount = doc.getPageCount();
  } catch {
    pageCount = null;
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    file,
    name: file.name,
    size: file.size,
    pageCount,
    previewUrl: URL.createObjectURL(file),
  };
}

export async function mergePdfFiles(items: PdfUploadItem[]): Promise<Blob> {
  const merged = await PDFDocument.create();

  for (const item of items) {
    const buffer = await item.file.arrayBuffer();
    const source = await PDFDocument.load(buffer, { ignoreEncryption: true });
    const indices = source.getPageIndices();
    const copiedPages = await merged.copyPages(source, indices);
    for (const page of copiedPages) {
      merged.addPage(page);
    }
  }

  const mergedBytes = await merged.save();
  const copy = new Uint8Array(mergedBytes.length);
  copy.set(mergedBytes);
  return new Blob([copy], { type: 'application/pdf' });
}
