import type { CellOutput, NotebookCell, NotebookFile } from './types';

function toSourceString(source: unknown): string {
  if (Array.isArray(source)) return source.map(String).join('');
  if (typeof source === 'string') return source;
  return '';
}

function toSourceLines(source: string): string[] {
  if (!source) return [];
  const lines = source.split('\n');
  return lines.map((line, i) => (i < lines.length - 1 ? `${line}\n` : line));
}

export function parseIpynbFile(name: string, rawJson: string): NotebookFile {
  const parsed = JSON.parse(rawJson) as {
    cells?: Array<{
      cell_type?: string;
      source?: unknown;
      execution_count?: number | null;
      outputs?: Array<Record<string, unknown>>;
    }>;
  };

  if (!Array.isArray(parsed.cells)) {
    throw new Error('Invalid .ipynb notebook: missing cells array.');
  }

  const cells: NotebookCell[] = parsed.cells.map((rawCell, idx) => {
    const type = rawCell.cell_type === 'markdown' ? 'markdown' : 'code';
    const outputs: CellOutput[] = [];

    if (Array.isArray(rawCell.outputs)) {
      for (const out of rawCell.outputs) {
        const outType = out.output_type;
        if (outType === 'stream') {
          outputs.push({
            kind: 'stream',
            name: out.name === 'stderr' ? 'stderr' : 'stdout',
            text: toSourceString(out.text),
          });
        } else if (outType === 'error') {
          outputs.push({
            kind: 'error',
            message: `${String(out.ename ?? 'Error')}: ${String(out.evalue ?? '')}`,
          });
        } else if (outType === 'execute_result' || outType === 'display_data') {
          const data = out.data as Record<string, unknown> | undefined;
          if (data && typeof data['image/png'] === 'string') {
            outputs.push({
              kind: 'image',
              mime: 'image/png',
              base64: data['image/png'].replace(/\s+/g, ''),
            });
          } else if (data && data['text/plain'] !== undefined) {
            outputs.push({
              kind: 'result',
              text: toSourceString(data['text/plain']),
            });
          }
        }
      }
    }

    return {
      id: `cell-${Date.now()}-${idx}`,
      type,
      source: toSourceString(rawCell.source),
      executionCount:
        typeof rawCell.execution_count === 'number' ? rawCell.execution_count : null,
      outputs,
    };
  });

  if (cells.length === 0) {
    cells.push({
      id: `cell-${Date.now()}-0`,
      type: 'code',
      source: '',
      executionCount: null,
      outputs: [],
    });
  }

  return {
    id: `nb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.toLowerCase().endsWith('.ipynb') ? name : `${name}.ipynb`,
    cells,
    updatedAt: new Date().toISOString(),
  };
}

export function exportNotebookToIpynb(notebook: NotebookFile): void {
  const payload = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      kernelspec: {
        display_name: 'Python 3 (Pyodide)',
        language: 'python',
        name: 'python3',
      },
      language_info: {
        name: 'python',
        version: '3.12',
      },
    },
    cells: notebook.cells.map((cell) => {
      if (cell.type === 'markdown') {
        return {
          cell_type: 'markdown',
          metadata: {},
          source: toSourceLines(cell.source),
        };
      }

      const outputs = cell.outputs.map((out) => {
        if (out.kind === 'stream') {
          return {
            output_type: 'stream',
            name: out.name,
            text: toSourceLines(out.text),
          };
        }
        if (out.kind === 'image') {
          return {
            output_type: 'display_data',
            data: { 'image/png': out.base64 },
            metadata: {},
          };
        }
        if (out.kind === 'error') {
          return {
            output_type: 'error',
            ename: 'Error',
            evalue: out.message,
            traceback: [out.message],
          };
        }
        return {
          output_type: 'execute_result',
          execution_count: cell.executionCount ?? 1,
          data: { 'text/plain': toSourceLines(out.text) },
          metadata: {},
        };
      });

      return {
        cell_type: 'code',
        execution_count: cell.executionCount,
        metadata: {},
        outputs,
        source: toSourceLines(cell.source),
      };
    }),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/x-ipynb+json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = notebook.name.toLowerCase().endsWith('.ipynb')
    ? notebook.name
    : `${notebook.name}.ipynb`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
