export type CellType = 'code' | 'markdown';

export type CellOutput =
  | { kind: 'stream'; name: 'stdout' | 'stderr'; text: string }
  | { kind: 'result'; text: string }
  | { kind: 'image'; mime: 'image/png'; base64: string }
  | { kind: 'error'; message: string };

export interface NotebookCell {
  id: string;
  type: CellType;
  source: string;
  executionCount: number | null;
  outputs: CellOutput[];
}

export interface NotebookFile {
  id: string;
  name: string;
  cells: NotebookCell[];
  updatedAt: string;
}

export interface DataFileEntry {
  id: string;
  name: string;
  content: string;
  size: number;
}

export type KernelStatus = 'idle' | 'loading' | 'busy' | 'ready' | 'error';
