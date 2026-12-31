import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Code2,
  Download,
  Eraser,
  FileCode2,
  FileSpreadsheet,
  FolderOpen,
  Loader2,
  Play,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { exportNotebookToIpynb, parseIpynbFile } from './ipynbIo';
import { MarkdownCellView } from './MarkdownCellView';
import { runPythonCell } from './pythonRunner';
import { createBlankNotebook, INITIAL_NOTEBOOKS } from './sampleNotebooks';
import type {
  CellType,
  DataFileEntry,
  KernelStatus,
  NotebookCell,
  NotebookFile,
} from './types';

const NOTEBOOKS_STORAGE_KEY = 'datalense_jupyter_notebooks';

function loadInitialNotebooks(): NotebookFile[] {
  try {
    const raw = window.localStorage.getItem(NOTEBOOKS_STORAGE_KEY);
    if (!raw) return INITIAL_NOTEBOOKS;
    const parsed = JSON.parse(raw) as NotebookFile[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_NOTEBOOKS;
  } catch {
    return INITIAL_NOTEBOOKS;
  }
}

export function JupyterLabPage() {
  const navigate = useNavigate();
  const ipynbInputRef = useRef<HTMLInputElement | null>(null);
  const dataInputRef = useRef<HTMLInputElement | null>(null);

  const [notebooks, setNotebooks] = useState<NotebookFile[]>(loadInitialNotebooks);
  const [openTabIds, setOpenTabIds] = useState<string[]>(() => [
    loadInitialNotebooks()[0]?.id ?? 'nb-getting-started',
  ]);
  const [activeTabId, setActiveTabId] = useState<string>(() => {
    const list = loadInitialNotebooks();
    return list[0]?.id ?? 'launcher';
  });
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeCellId, setActiveCellId] = useState<string | null>(null);
  const [editingMarkdownIds, setEditingMarkdownIds] = useState<Record<string, boolean>>({});
  const [executionSeq, setExecutionSeq] = useState(1);
  const [kernelStatus, setKernelStatus] = useState<KernelStatus>('idle');
  const [dataFiles, setDataFiles] = useState<DataFileEntry[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(NOTEBOOKS_STORAGE_KEY, JSON.stringify(notebooks));
    } catch {
      // ignore storage quota errors
    }
  }, [notebooks]);

  const activeNotebook = useMemo(
    () => notebooks.find((nb) => nb.id === activeTabId) ?? null,
    [notebooks, activeTabId]
  );

  useEffect(() => {
    if (activeNotebook && !activeNotebook.cells.some((c) => c.id === activeCellId)) {
      setActiveCellId(activeNotebook.cells[0]?.id ?? null);
    }
  }, [activeNotebook, activeCellId]);

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const openNotebook = (nbId: string) => {
    setOpenTabIds((prev) => (prev.includes(nbId) ? prev : [...prev, nbId]));
    setActiveTabId(nbId);
  };

  const closeTab = (tabId: string) => {
    setOpenTabIds((prev) => {
      const next = prev.filter((id) => id !== tabId);
      if (activeTabId === tabId) {
        setActiveTabId(next[next.length - 1] ?? 'launcher');
      }
      return next;
    });
  };

  const handleCreateNotebook = () => {
    const nb = createBlankNotebook(notebooks.map((n) => n.name));
    setNotebooks((prev) => [nb, ...prev]);
    openNotebook(nb.id);
    setActiveCellId(nb.cells[0].id);
    flashStatus(`Created ${nb.name}`);
  };

  const handleDeleteNotebook = (nbId: string) => {
    setNotebooks((prev) => prev.filter((n) => n.id !== nbId));
    closeTab(nbId);
  };

  const handleRenameNotebook = (nbId: string, nextName: string) => {
    const cleaned = nextName.trim();
    if (!cleaned) return;
    setNotebooks((prev) =>
      prev.map((n) =>
        n.id === nbId
          ? {
              ...n,
              name: cleaned.toLowerCase().endsWith('.ipynb')
                ? cleaned
                : `${cleaned}.ipynb`,
              updatedAt: new Date().toISOString(),
            }
          : n
      )
    );
  };

  const updateNotebookCells = (
    nbId: string,
    updater: (cells: NotebookCell[]) => NotebookCell[]
  ) => {
    setNotebooks((prev) =>
      prev.map((nb) =>
        nb.id === nbId
          ? { ...nb, cells: updater(nb.cells), updatedAt: new Date().toISOString() }
          : nb
      )
    );
  };

  const handleAddCell = (type: CellType = 'code') => {
    if (!activeNotebook) return;
    const newCell: NotebookCell = {
      id: `cell-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      source: '',
      executionCount: null,
      outputs: [],
    };
    updateNotebookCells(activeNotebook.id, (cells) => {
      const idx = cells.findIndex((c) => c.id === activeCellId);
      if (idx === -1) return [...cells, newCell];
      const next = [...cells];
      next.splice(idx + 1, 0, newCell);
      return next;
    });
    setActiveCellId(newCell.id);
    if (type === 'markdown') {
      setEditingMarkdownIds((prev) => ({ ...prev, [newCell.id]: true }));
    }
  };

  const handleDeleteCell = (cellId: string) => {
    if (!activeNotebook) return;
    updateNotebookCells(activeNotebook.id, (cells) => {
      if (cells.length <= 1) return cells;
      const next = cells.filter((c) => c.id !== cellId);
      if (activeCellId === cellId) setActiveCellId(next[0]?.id ?? null);
      return next;
    });
  };

  const handleMoveCell = (cellId: string, direction: -1 | 1) => {
    if (!activeNotebook) return;
    updateNotebookCells(activeNotebook.id, (cells) => {
      const idx = cells.findIndex((c) => c.id === cellId);
      const target = idx + direction;
      if (idx === -1 || target < 0 || target >= cells.length) return cells;
      const next = [...cells];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleChangeCellType = (cellId: string, nextType: CellType) => {
    if (!activeNotebook) return;
    updateNotebookCells(activeNotebook.id, (cells) =>
      cells.map((c) => (c.id === cellId ? { ...c, type: nextType, outputs: [] } : c))
    );
    if (nextType === 'markdown') {
      setEditingMarkdownIds((prev) => ({ ...prev, [cellId]: true }));
    }
  };

  const handleRunCell = async (cellId: string, advance = true) => {
    if (!activeNotebook) return;
    const cell = activeNotebook.cells.find((c) => c.id === cellId);
    if (!cell) return;

    if (cell.type === 'markdown') {
      setEditingMarkdownIds((prev) => ({ ...prev, [cellId]: false }));
      if (advance) {
        const idx = activeNotebook.cells.findIndex((c) => c.id === cellId);
        const nextCell = activeNotebook.cells[idx + 1];
        if (nextCell) setActiveCellId(nextCell.id);
      }
      return;
    }

    const currentExec = executionSeq;
    setExecutionSeq((n) => n + 1);
    setKernelStatus('busy');

    const outputs = await runPythonCell(cell.source, dataFiles, (isLoading) => {
      setKernelStatus(isLoading ? 'loading' : 'busy');
    });

    const hasError = outputs.some((o) => o.kind === 'error');
    setKernelStatus(hasError ? 'error' : 'ready');

    updateNotebookCells(activeNotebook.id, (cells) =>
      cells.map((c) =>
        c.id === cellId ? { ...c, executionCount: currentExec, outputs } : c
      )
    );

    if (advance) {
      const idx = activeNotebook.cells.findIndex((c) => c.id === cellId);
      const nextCell = activeNotebook.cells[idx + 1];
      if (nextCell) setActiveCellId(nextCell.id);
    }
  };

  const handleRunAll = async () => {
    if (!activeNotebook) return;
    for (const cell of activeNotebook.cells) {
      await handleRunCell(cell.id, false);
    }
  };

  const handleClearOutputs = () => {
    if (!activeNotebook) return;
    updateNotebookCells(activeNotebook.id, (cells) =>
      cells.map((c) => ({ ...c, executionCount: null, outputs: [] }))
    );
    flashStatus('Cleared all outputs');
  };

  const handleImportIpynb = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseIpynbFile(file.name, text);
      setNotebooks((prev) => [parsed, ...prev]);
      openNotebook(parsed.id);
      setActiveCellId(parsed.cells[0]?.id ?? null);
      flashStatus(`Imported ${parsed.name}`);
    } catch (err) {
      flashStatus(err instanceof Error ? err.message : 'Failed to import notebook');
    }
  };

  const handleUploadDataFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const content = await file.text();
    setDataFiles((prev) => [
      ...prev.filter((f) => f.name !== file.name),
      { id: `${Date.now()}`, name: file.name, content, size: file.size },
    ]);
    flashStatus(`Mounted ${file.name} in kernel`);
  };

  const kernelLabel =
    kernelStatus === 'loading'
      ? 'Loading Pyodide...'
      : kernelStatus === 'busy'
        ? 'Busy'
        : kernelStatus === 'ready'
          ? 'Ready'
          : kernelStatus === 'error'
            ? 'Error'
            : 'Idle';

  const kernelDotColor =
    kernelStatus === 'loading' || kernelStatus === 'busy'
      ? 'bg-[#F59E0B] animate-pulse'
      : kernelStatus === 'ready'
        ? 'bg-[#22C55E]'
        : kernelStatus === 'error'
          ? 'bg-[#EF4444]'
          : 'bg-[#9CA3AF]';

  return (
    <div className="h-screen w-full flex flex-col bg-[#FFFFFF] overflow-hidden text-[#1F2937]">
      <input
        ref={ipynbInputRef}
        type="file"
        accept=".ipynb,application/json"
        onChange={handleImportIpynb}
        className="hidden"
        aria-label="Import Jupyter notebook"
      />
      <input
        ref={dataInputRef}
        type="file"
        accept=".csv,.json,.txt"
        onChange={handleUploadDataFile}
        className="hidden"
        aria-label="Upload data file for Python"
      />

      {/* Top JupyterLab Header */}
      <header className="h-[44px] bg-white border-b border-[#E0E0E0] px-4 flex items-center justify-between gap-4 flex-shrink-0 select-none">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 hover:opacity-85 transition-opacity cursor-pointer"
          >
            <div className="w-6 h-6 bg-[#1E3A8A] rounded flex items-center justify-center">
              <img src={`${import.meta.env.BASE_URL}logo-512.png`} alt="DataLense" className="h-6 w-6" />
            </div>
            <span className="text-[15px] font-semibold text-[#1E3A8A]">DataLense</span>
          </button>
          <span className="text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded bg-[#FFF3EB] text-[#F37626] border border-[#FDD5B8]">
            JupyterLab
          </span>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => ipynbInputRef.current?.click()}
            className="px-2.5 py-1 text-[12px] font-medium text-[#374151] hover:bg-[#F3F4F6] border border-[#D1D5DB] rounded-[3px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Import .ipynb</span>
          </button>
          {activeNotebook && (
            <button
              type="button"
              onClick={() => exportNotebookToIpynb(activeNotebook)}
              className="px-2.5 py-1 text-[12px] font-medium text-[#374151] hover:bg-[#F3F4F6] border border-[#D1D5DB] rounded-[3px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download .ipynb</span>
            </button>
          )}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[11.5px] font-medium text-[#475569]">
            <span className={`w-2 h-2 rounded-full ${kernelDotColor}`} />
            <span>Python 3 ({kernelLabel})</span>
          </div>
        </div>
      </header>

      {/* Main Split Area */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left File Browser Sidebar */}
        {sidebarOpen ? (
          <aside className="w-[244px] flex-shrink-0 bg-[#F7F7F7] border-r border-[#DCDCDC] flex flex-col min-h-0 select-none">
            <div className="h-[34px] px-3 border-b border-[#E2E2E2] flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[#333333] inline-flex items-center gap-1.5">
                <FolderOpen className="w-3.5 h-3.5 text-[#F37626]" />
                Files
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleCreateNotebook}
                  title="New Notebook"
                  className="p-1 text-[#4B5563] hover:bg-[#E5E7EB] rounded cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => dataInputRef.current?.click()}
                  title="Upload CSV / JSON data file"
                  className="p-1 text-[#4B5563] hover:bg-[#E5E7EB] rounded cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  title="Collapse sidebar"
                  className="p-1 text-[#4B5563] hover:bg-[#E5E7EB] rounded cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-4">
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[#6B7280] px-2 mb-1">
                  Notebooks
                </div>
                <div className="space-y-0.5">
                  {notebooks.map((nb) => {
                    const isActive = nb.id === activeTabId;
                    return (
                      <div
                        key={nb.id}
                        className={`group flex items-center justify-between gap-1 px-2 py-1.5 rounded-[3px] text-[12.5px] cursor-pointer ${
                          isActive
                            ? 'bg-[#E3EEF7] text-[#111827] font-medium'
                            : 'text-[#374151] hover:bg-[#EAEAEA]'
                        }`}
                        onClick={() => openNotebook(nb.id)}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <FileCode2 className="w-3.5 h-3.5 text-[#F37626] flex-shrink-0" />
                          <span className="truncate">{nb.name}</span>
                        </span>
                        {notebooks.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteNotebook(nb.id);
                            }}
                            title="Delete notebook"
                            className="opacity-0 group-hover:opacity-100 text-[#9CA3AF] hover:text-[#DC2626] p-0.5 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between px-2 mb-1">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#6B7280]">
                    Data Files
                  </span>
                  <button
                    type="button"
                    onClick={() => dataInputRef.current?.click()}
                    className="text-[10.5px] text-[#2563EB] hover:underline cursor-pointer"
                  >
                    + Upload
                  </button>
                </div>
                {dataFiles.length === 0 ? (
                  <p className="px-2 text-[11px] text-[#9CA3AF] leading-snug">
                    Upload CSV or JSON files to read with <code className="font-mono">pd.read_csv()</code>.
                  </p>
                ) : (
                  <div className="space-y-0.5">
                    {dataFiles.map((file) => (
                      <div
                        key={file.id}
                        className="flex items-center gap-2 px-2 py-1 text-[12px] text-[#374151]"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-[#16A34A] flex-shrink-0" />
                        <span className="truncate">{file.name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </aside>
        ) : (
          <div className="w-[28px] bg-[#F7F7F7] border-r border-[#DCDCDC] flex flex-col items-center pt-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              title="Expand sidebar"
              className="p-1 text-[#6B7280] hover:text-[#111827] cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Right Tabbed Notebook Workspace */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#FFFFFF]">
          {/* Open Tabs Strip */}
          <div className="h-[34px] bg-[#EDEDED] border-b border-[#D4D4D4] flex items-stretch overflow-x-auto flex-shrink-0 select-none">
            {openTabIds.map((tabId) => {
              const nb = notebooks.find((n) => n.id === tabId);
              if (!nb) return null;
              const isActive = activeTabId === tabId;
              return (
                <div
                  key={tabId}
                  onClick={() => setActiveTabId(tabId)}
                  className={`px-3 flex items-center gap-2 border-r border-[#D4D4D4] text-[12px] cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-white text-[#111827] font-medium border-t-2 border-t-[#F37626]'
                      : 'bg-[#EDEDED] text-[#4B5563] hover:bg-[#E4E4E4]'
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5 text-[#F37626]" />
                  <span>{nb.name}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(tabId);
                    }}
                    className="text-[#9CA3AF] hover:text-[#111827] p-0.5 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => setActiveTabId('launcher')}
              title="Open Launcher"
              className={`px-2.5 flex items-center justify-center text-[#4B5563] hover:bg-[#E4E4E4] border-r border-[#D4D4D4] cursor-pointer ${
                activeTabId === 'launcher' ? 'bg-white text-[#111827]' : ''
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Launcher View */}
          {!activeNotebook ? (
            <motion.div
              key="launcher"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="flex-1 overflow-auto p-10 bg-[#FFFFFF]"
            >
              <h1 className="text-[22px] font-light text-[#334155] mb-6">
                Launcher
              </h1>
              <div className="text-[12px] font-semibold uppercase tracking-wide text-[#6B7280] mb-3">
                Notebook
              </div>
              <div className="flex flex-wrap gap-4">
                <button
                  type="button"
                  onClick={handleCreateNotebook}
                  className="w-[156px] h-[146px] bg-white border border-[#DCDCDC] hover:border-[#F37626] hover:shadow-md rounded-[4px] flex flex-col items-center justify-center gap-3 transition-all cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-full bg-[#FFF3EB] text-[#F37626] flex items-center justify-center">
                    <Code2 className="w-6 h-6" />
                  </div>
                  <div className="text-center">
                    <div className="text-[13px] font-semibold text-[#111827]">
                      Python 3
                    </div>
                    <div className="text-[11px] text-[#6B7280]">Pyodide Kernel</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => ipynbInputRef.current?.click()}
                  className="w-[156px] h-[146px] bg-white border border-[#DCDCDC] hover:border-[#2563EB] hover:shadow-md rounded-[4px] flex flex-col items-center justify-center gap-3 transition-all cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-full bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div className="text-center">
                    <div className="text-[13px] font-semibold text-[#111827]">
                      Import .ipynb
                    </div>
                    <div className="text-[11px] text-[#6B7280]">Open local file</div>
                  </div>
                </button>
              </div>
            </motion.div>
          ) : (
            <>
              {/* Notebook Cell Toolbar */}
              <div className="h-[36px] bg-[#FAFAFA] border-b border-[#E5E7EB] px-3 flex items-center justify-between gap-2 flex-shrink-0 select-none overflow-x-auto">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAddCell('code')}
                    className="px-2 py-1 text-[11.5px] font-medium text-[#374151] hover:bg-[#EAECEF] rounded-[3px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Code</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddCell('markdown')}
                    className="px-2 py-1 text-[11.5px] font-medium text-[#374151] hover:bg-[#EAECEF] rounded-[3px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Markdown</span>
                  </button>
                  <span className="h-4 w-px bg-[#D1D5DB] mx-1" />
                  <button
                    type="button"
                    disabled={!activeCellId || kernelStatus === 'busy' || kernelStatus === 'loading'}
                    onClick={() => activeCellId && void handleRunCell(activeCellId)}
                    title="Run active cell (Shift+Enter)"
                    className="px-2.5 py-1 text-[11.5px] font-semibold text-white bg-[#F37626] hover:bg-[#D9631B] disabled:opacity-50 rounded-[3px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {kernelStatus === 'busy' || kernelStatus === 'loading' ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Play className="w-3 h-3 fill-white" />
                    )}
                    <span>Run</span>
                  </button>
                  <button
                    type="button"
                    disabled={kernelStatus === 'busy' || kernelStatus === 'loading'}
                    onClick={() => void handleRunAll()}
                    className="px-2 py-1 text-[11.5px] font-medium text-[#374151] hover:bg-[#EAECEF] disabled:opacity-50 rounded-[3px] cursor-pointer"
                  >
                    Run All
                  </button>
                  <button
                    type="button"
                    onClick={handleClearOutputs}
                    className="px-2 py-1 text-[11.5px] font-medium text-[#374151] hover:bg-[#EAECEF] rounded-[3px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eraser className="w-3 h-3" />
                    <span>Clear</span>
                  </button>
                </div>

                <input
                  type="text"
                  defaultValue={activeNotebook.name}
                  key={activeNotebook.id}
                  onBlur={(e) => handleRenameNotebook(activeNotebook.id, e.target.value)}
                  aria-label="Notebook filename"
                  className="text-[12px] text-[#4B5563] bg-transparent hover:bg-white focus:bg-white border border-transparent focus:border-[#CBD5E1] rounded px-2 py-0.5 text-right w-[210px] focus:outline-none"
                />
              </div>

              {/* Notebook Cells Stream */}
              <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 bg-[#FFFFFF]">
                <motion.div
                  key={activeNotebook.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6 }}
                  className="max-w-[960px] mx-auto space-y-4 pb-20"
                >
                  {activeNotebook.cells.map((cell) => {
                    const isActive = cell.id === activeCellId;
                    const isMdEditing =
                      cell.type === 'markdown' &&
                      (editingMarkdownIds[cell.id] ?? !cell.source.trim());

                    return (
                      <div
                        key={cell.id}
                        onClick={() => setActiveCellId(cell.id)}
                        className={`group relative flex gap-2.5 pl-2 border-l-[4px] transition-colors ${
                          isActive ? 'border-l-[#2196F3]' : 'border-l-transparent'
                        }`}
                      >
                        {/* Execution prompt gutter */}
                        <div className="w-[48px] flex-shrink-0 pt-2 text-right font-mono text-[11.5px] text-[#64748B] select-none">
                          {cell.type === 'code'
                            ? `[${cell.executionCount ?? ' '}]:`
                            : ''}
                        </div>

                        <div className="flex-1 min-w-0">
                          {/* Floating Cell Actions */}
                          <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity absolute right-1 top-1 z-10 flex items-center gap-0.5 bg-white/95 border border-[#E2E8F0] rounded-[3px] px-1 py-0.5 shadow-sm">
                            <select
                              value={cell.type}
                              onChange={(e) =>
                                handleChangeCellType(cell.id, e.target.value as CellType)
                              }
                              aria-label="Cell type"
                              className="text-[10.5px] text-[#475569] bg-transparent cursor-pointer focus:outline-none pr-1"
                            >
                              <option value="code">Code</option>
                              <option value="markdown">Markdown</option>
                            </select>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleRunCell(cell.id, false);
                              }}
                              title="Run cell"
                              className="p-1 text-[#F37626] hover:bg-[#FFF3EB] rounded cursor-pointer"
                            >
                              <Play className="w-3 h-3 fill-[#F37626]" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveCell(cell.id, -1);
                              }}
                              title="Move up"
                              className="p-1 text-[#64748B] hover:bg-[#F1F5F9] rounded cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveCell(cell.id, 1);
                              }}
                              title="Move down"
                              className="p-1 text-[#64748B] hover:bg-[#F1F5F9] rounded cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteCell(cell.id);
                              }}
                              title="Delete cell"
                              className="p-1 text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] rounded cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>

                          {/* Cell Input Editor / Markdown Preview */}
                          {cell.type === 'code' ? (
                            <textarea
                              value={cell.source}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateNotebookCells(activeNotebook.id, (cells) =>
                                  cells.map((c) =>
                                    c.id === cell.id ? { ...c, source: val } : c
                                  )
                                );
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && e.shiftKey) {
                                  e.preventDefault();
                                  void handleRunCell(cell.id, true);
                                } else if (e.key === 'Tab') {
                                  e.preventDefault();
                                  const el = e.currentTarget;
                                  const start = el.selectionStart;
                                  const end = el.selectionEnd;
                                  const nextVal =
                                    cell.source.slice(0, start) +
                                    '    ' +
                                    cell.source.slice(end);
                                  updateNotebookCells(activeNotebook.id, (cells) =>
                                    cells.map((c) =>
                                      c.id === cell.id ? { ...c, source: nextVal } : c
                                    )
                                  );
                                  window.requestAnimationFrame(() => {
                                    el.selectionStart = el.selectionEnd = start + 4;
                                  });
                                }
                              }}
                              rows={Math.max(2, cell.source.split('\n').length)}
                              spellCheck={false}
                              placeholder="# Write Python code and press Shift+Enter to run..."
                              className={`w-full font-mono text-[13px] leading-[1.55] bg-[#F5F5F5] border rounded-[2px] px-3 py-2 text-[#1E293B] resize-y focus:outline-none ${
                                isActive ? 'border-[#2196F3]' : 'border-[#CFCFCF]'
                              }`}
                            />
                          ) : isMdEditing ? (
                            <textarea
                              value={cell.source}
                              autoFocus
                              onChange={(e) => {
                                const val = e.target.value;
                                updateNotebookCells(activeNotebook.id, (cells) =>
                                  cells.map((c) =>
                                    c.id === cell.id ? { ...c, source: val } : c
                                  )
                                );
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && e.shiftKey) {
                                  e.preventDefault();
                                  void handleRunCell(cell.id, true);
                                }
                              }}
                              onBlur={() =>
                                setEditingMarkdownIds((prev) => ({
                                  ...prev,
                                  [cell.id]: false,
                                }))
                              }
                              rows={Math.max(3, cell.source.split('\n').length)}
                              placeholder="# Markdown heading..."
                              className="w-full font-mono text-[13px] leading-[1.55] bg-[#F8FAFC] border border-[#2196F3] rounded-[2px] px-3 py-2 text-[#1E293B] resize-y focus:outline-none"
                            />
                          ) : (
                            <div
                              onDoubleClick={() =>
                                setEditingMarkdownIds((prev) => ({
                                  ...prev,
                                  [cell.id]: true,
                                }))
                              }
                              title="Double-click to edit markdown"
                              className="px-2 py-1.5 cursor-text rounded-[2px] hover:bg-[#FAFAFA]"
                            >
                              <MarkdownCellView source={cell.source} />
                            </div>
                          )}

                          {/* Cell Outputs */}
                          {cell.type === 'code' && cell.outputs.length > 0 && (
                            <div className="mt-2 space-y-2">
                              {cell.outputs.map((out, oIdx) => {
                                if (out.kind === 'image') {
                                  return (
                                    <div key={oIdx} className="bg-white p-2 border border-[#E5E7EB] rounded inline-block max-w-full">
                                      <img
                                        src={`data:${out.mime};base64,${out.base64}`}
                                        alt="Notebook plot output"
                                        className="max-w-full h-auto block"
                                      />
                                    </div>
                                  );
                                }
                                if (out.kind === 'error') {
                                  return (
                                    <pre
                                      key={oIdx}
                                      className="text-[12px] font-mono bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] rounded-[2px] px-3 py-2 overflow-x-auto whitespace-pre-wrap"
                                    >
                                      {out.message}
                                    </pre>
                                  );
                                }
                                return (
                                  <pre
                                    key={oIdx}
                                    className={`text-[12.5px] font-mono rounded-[2px] px-3 py-1.5 overflow-x-auto whitespace-pre-wrap ${
                                      out.kind === 'stream' && out.name === 'stderr'
                                        ? 'bg-[#FFFBEB] text-[#92400E]'
                                        : 'bg-white text-[#1E293B]'
                                    }`}
                                  >
                                    {out.text}
                                  </pre>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </motion.div>
              </div>
            </>
          )}
        </main>
      </div>

      {/* Bottom Status Bar */}
      <footer className="h-[24px] bg-[#F2F2F2] border-t border-[#DCDCDC] px-3 flex items-center justify-between text-[11px] text-[#4B5563] flex-shrink-0 select-none">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${kernelDotColor}`} />
            <span>{kernelLabel}</span>
          </span>
          {activeNotebook && (
            <span>{activeNotebook.cells.length} cells</span>
          )}
          <span>Saved in browser</span>
        </div>
        {statusMessage && (
          <span className="font-medium text-[#1D4ED8]">{statusMessage}</span>
        )}
      </footer>
    </div>
  );
}
