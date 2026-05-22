import type { CellOutput, DataFileEntry } from './types';

interface PyodideInstance {
  loadPackagesFromImports: (code: string) => Promise<void>;
  runPythonAsync: (code: string) => Promise<unknown>;
  setStdout: (options: { batched: (text: string) => void }) => void;
  setStderr: (options: { batched: (text: string) => void }) => void;
  FS: {
    writeFile: (path: string, data: string | Uint8Array) => void;
  };
}

declare global {
  interface Window {
    loadPyodide?: (config: { indexURL: string }) => Promise<PyodideInstance>;
  }
}

const PYODIDE_BASE = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
let pyodidePromise: Promise<PyodideInstance> | null = null;

function loadScriptOnce(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Python runtime (Pyodide). Check your internet connection.'));
    document.head.appendChild(script);
  });
}

async function getPyodide(): Promise<PyodideInstance> {
  if (!pyodidePromise) {
    pyodidePromise = (async () => {
      await loadScriptOnce(`${PYODIDE_BASE}pyodide.js`);
      if (!window.loadPyodide) {
        throw new Error('Pyodide loader was unavailable after script load.');
      }
      const instance = await window.loadPyodide({ indexURL: PYODIDE_BASE });
      return instance;
    })();
  }
  return pyodidePromise;
}

export async function runPythonCell(
  code: string,
  dataFiles: DataFileEntry[],
  onStatus?: (loading: boolean) => void
): Promise<CellOutput[]> {
  const outputs: CellOutput[] = [];

  if (!pyodidePromise) {
    onStatus?.(true);
  }

  let pyodide: PyodideInstance;
  try {
    pyodide = await getPyodide();
  } catch (err) {
    pyodidePromise = null;
    onStatus?.(false);
    return [
      {
        kind: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to initialize Python runtime.',
      },
    ];
  }
  onStatus?.(false);

  // Sync uploaded CSV/JSON files into Pyodide's virtual working directory
  for (const file of dataFiles) {
    try {
      pyodide.FS.writeFile(file.name, file.content);
    } catch {
      // ignore FS write failure for individual file
    }
  }

  const stdoutChunks: string[] = [];
  const stderrChunks: string[] = [];
  pyodide.setStdout({ batched: (text) => stdoutChunks.push(text) });
  pyodide.setStderr({ batched: (text) => stderrChunks.push(text) });

  try {
    await pyodide.loadPackagesFromImports(code);

    const usesMatplotlib = /\bmatplotlib\b|\bplt\b/.test(code);
    if (usesMatplotlib) {
      await pyodide.runPythonAsync(`
import io, base64
import matplotlib
matplotlib.use('agg')
import matplotlib.pyplot as _dl_plt
_dl_captured_images = []
def _dl_show(*args, **kwargs):
    buf = io.BytesIO()
    _dl_plt.savefig(buf, format='png', bbox_inches='tight', dpi=120)
    buf.seek(0)
    _dl_captured_images.append(base64.b64encode(buf.read()).decode('utf-8'))
    _dl_plt.close('all')
_dl_plt.show = _dl_show
`);
    }

    const result = await pyodide.runPythonAsync(code);

    if (stdoutChunks.length > 0) {
      outputs.push({
        kind: 'stream',
        name: 'stdout',
        text: stdoutChunks.join('\n'),
      });
    }

    if (stderrChunks.length > 0) {
      outputs.push({
        kind: 'stream',
        name: 'stderr',
        text: stderrChunks.join('\n'),
      });
    }

    if (usesMatplotlib) {
      const imagesJson = (await pyodide.runPythonAsync(`
import json
_dl_res = json.dumps(_dl_captured_images)
_dl_captured_images = []
_dl_res
`)) as string;
      const images = JSON.parse(imagesJson) as string[];
      for (const b64 of images) {
        outputs.push({ kind: 'image', mime: 'image/png', base64: b64 });
      }
    }

    if (result !== undefined && result !== null) {
      const text = String(result);
      if (text.trim() !== '') {
        outputs.push({ kind: 'result', text });
      }
    }
  } catch (err) {
    if (stdoutChunks.length > 0) {
      outputs.push({
        kind: 'stream',
        name: 'stdout',
        text: stdoutChunks.join('\n'),
      });
    }
    outputs.push({
      kind: 'error',
      message: err instanceof Error ? err.message : String(err),
    });
  }

  return outputs;
}
