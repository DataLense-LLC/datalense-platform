import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router';
import {
  AlertTriangle,
  Bold,
  ChevronLeft,
  ChevronRight,
  Download,
  FileCode,
  FilePlus2,
  FileText,
  Italic,
  List,
  Loader2,
  Play,
  Printer,
  Sigma,
  Table2,
  Trash2,
  Upload,
} from 'lucide-react';
import { compileLatexProject, downloadLatexPdf } from './latexCompiler';
import { ARTICLE_TEMPLATE, LATEX_TEMPLATES } from './templates';
import type { CompileResult, LatexProject } from './types';

const STORAGE_KEY = 'datalense_latex_project';

function loadInitialProject(): LatexProject {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return ARTICLE_TEMPLATE;
    const parsed = JSON.parse(raw) as LatexProject;
    if (parsed && Array.isArray(parsed.files) && parsed.files.length > 0) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return ARTICLE_TEMPLATE;
}

export function LatexEditorPage() {
  const navigate = useNavigate();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const previewFrameRef = useRef<HTMLIFrameElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const [project, setProject] = useState<LatexProject>(loadInitialProject);
  const [activeFileId, setActiveFileId] = useState<string>(
    () => loadInitialProject().files[0].id
  );
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [autoCompile, setAutoCompile] = useState(true);
  const [logsOpen, setLogsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [compileResult, setCompileResult] = useState<CompileResult>(() =>
    compileLatexProject(loadInitialProject())
  );
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // ignore storage quota errors
    }
  }, [project]);

  useEffect(() => {
    if (!autoCompile) return;
    const timer = window.setTimeout(() => {
      setCompileResult(compileLatexProject(project));
    }, 280);
    return () => window.clearTimeout(timer);
  }, [autoCompile, project]);

  const activeFile = useMemo(
    () => project.files.find((f) => f.id === activeFileId) ?? project.files[0],
    [project.files, activeFileId]
  );

  const lineCount = useMemo(
    () => activeFile.content.split('\n').length,
    [activeFile.content]
  );

  const flashNote = (msg: string) => {
    setStatusNote(msg);
    window.setTimeout(() => setStatusNote((p) => (p === msg ? null : p)), 2800);
  };

  const handleRecompile = () => {
    const result = compileLatexProject(project);
    setCompileResult(result);
    flashNote(`Compiled in ${result.compileMs} ms`);
  };

  const updateActiveContent = (content: string) => {
    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      files: prev.files.map((f) => (f.id === activeFile.id ? { ...f, content } : f)),
    }));
  };

  const insertSnippet = (before: string, after = '') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = activeFile.content.slice(start, end);
    const next =
      activeFile.content.slice(0, start) +
      before +
      selected +
      after +
      activeFile.content.slice(end);
    updateActiveContent(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const cursor = start + before.length + selected.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleAddFile = () => {
    const rawName = window.prompt('New file name (e.g. sections/results.tex or refs.bib):');
    if (!rawName || !rawName.trim()) return;
    const name = rawName.trim();
    const newFile = {
      id: `file-${Date.now()}`,
      name,
      content: name.endsWith('.bib')
        ? '@article{key2026,\n  title = {Paper Title},\n  author = {Author Name},\n  year = {2026}\n}\n'
        : '\\section{New Section}\nStart writing here.\n',
    };
    setProject((prev) => ({
      ...prev,
      files: [...prev.files, newFile],
      updatedAt: new Date().toISOString(),
    }));
    setActiveFileId(newFile.id);
  };

  const handleDeleteFile = (fileId: string) => {
    if (project.files.length <= 1) return;
    setProject((prev) => {
      const next = prev.files.filter((f) => f.id !== fileId);
      if (activeFileId === fileId) setActiveFileId(next[0].id);
      return { ...prev, files: next, updatedAt: new Date().toISOString() };
    });
  };

  const handleUploadFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const content = await file.text();
    const newFile = { id: `file-${Date.now()}`, name: file.name, content };
    setProject((prev) => ({
      ...prev,
      files: [...prev.files.filter((f) => f.name !== file.name), newFile],
      updatedAt: new Date().toISOString(),
    }));
    setActiveFileId(newFile.id);
    flashNote(`Uploaded ${file.name}`);
  };

  const handleDownloadTex = () => {
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeFile.name.split('/').pop() || 'main.tex';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadPdf = async () => {
    setIsExporting(true);
    try {
      await downloadLatexPdf(compileResult.html, project.title);
      flashNote('Downloaded PDF');
    } catch {
      flashNote('PDF export failed');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrintPdf = () => {
    const win = previewFrameRef.current?.contentWindow;
    if (!win) return;
    win.focus();
    win.print();
  };

  const errorCount = compileResult.diagnostics.filter((d) => d.level === 'error').length;
  const warnCount = compileResult.diagnostics.filter((d) => d.level === 'warning').length;

  return (
    <div className="h-screen w-full flex flex-col bg-[#1E2530] overflow-hidden">
      <input
        ref={uploadInputRef}
        type="file"
        accept=".tex,.bib,.txt,.sty"
        onChange={handleUploadFile}
        className="hidden"
        aria-label="Upload LaTeX file"
      />

      {/* Overleaf-style Forest Green Header */}
      <header className="h-[46px] bg-[#138A07] text-white px-4 flex items-center justify-between gap-4 flex-shrink-0 select-none">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer flex-shrink-0"
          >
            <img
              src={`${import.meta.env.BASE_URL}logo-512.png`}
              alt="DataLense"
              className="w-6 h-6 object-contain brightness-125"
            />
            <span className="text-[15px] font-semibold">DataLense</span>
          </button>
          <span className="text-[10.5px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-white/15 flex-shrink-0">
            LaTeX
          </span>
          <input
            type="text"
            value={project.title}
            onChange={(e) => setProject((p) => ({ ...p, title: e.target.value }))}
            aria-label="Project title"
            className="bg-white/10 hover:bg-white/15 focus:bg-white focus:text-[#111827] text-white text-[13px] px-2 py-0.5 rounded-[3px] focus:outline-none w-[160px] sm:w-[220px] truncate"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <select
            aria-label="Load LaTeX template"
            defaultValue=""
            onChange={(e) => {
              const tpl = LATEX_TEMPLATES.find((t) => t.id === e.target.value);
              if (!tpl) return;
              const cloned: LatexProject = {
                ...tpl.project,
                id: `proj-${Date.now()}`,
                updatedAt: new Date().toISOString(),
                files: tpl.project.files.map((f) => ({ ...f })),
              };
              setProject(cloned);
              setActiveFileId(cloned.files[0].id);
              setCompileResult(compileLatexProject(cloned));
              e.target.value = '';
              flashNote(`Loaded ${tpl.label} template`);
            }}
            className="bg-white/15 hover:bg-white/25 text-white text-[12px] px-2 py-1 rounded-[3px] cursor-pointer focus:outline-none hidden md:block"
          >
            <option value="" className="text-gray-900">
              Templates...
            </option>
            {LATEX_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id} className="text-gray-900">
                {tpl.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleDownloadTex}
            className="px-2.5 py-1 bg-white/15 hover:bg-white/25 text-[12px] font-medium rounded-[3px] inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">.tex</span>
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            title="Print or Save selectable vector PDF"
            className="px-2.5 py-1 bg-white/15 hover:bg-white/25 text-[12px] font-medium rounded-[3px] inline-flex items-center gap-1 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Print PDF</span>
          </button>

          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleDownloadPdf()}
            className="px-2.5 py-1 bg-white text-[#138A07] hover:bg-[#F3F4F6] disabled:opacity-60 text-[12px] font-semibold rounded-[3px] inline-flex items-center gap-1 cursor-pointer"
          >
            {isExporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>PDF</span>
          </button>
        </div>
      </header>

      {/* 3-Pane IDE Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left File Tree Sidebar */}
        {sidebarOpen ? (
          <aside className="w-[216px] flex-shrink-0 bg-[#252C38] text-[#E2E8F0] border-r border-[#334155] flex flex-col select-none">
            <div className="h-[34px] px-3 border-b border-[#334155] flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8]">
                Project Files
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleAddFile}
                  title="New file"
                  className="p-1 text-[#CBD5E1] hover:text-white hover:bg-white/10 rounded cursor-pointer"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => uploadInputRef.current?.click()}
                  title="Upload .tex or .bib"
                  className="p-1 text-[#CBD5E1] hover:text-white hover:bg-white/10 rounded cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  title="Collapse file tree"
                  className="p-1 text-[#CBD5E1] hover:text-white hover:bg-white/10 rounded cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
              {project.files.map((file) => {
                const isActive = file.id === activeFile.id;
                const isBib = file.name.endsWith('.bib');
                return (
                  <div
                    key={file.id}
                    onClick={() => setActiveFileId(file.id)}
                    className={`group flex items-center justify-between gap-1 px-2 py-1.5 rounded-[4px] text-[12.5px] cursor-pointer ${
                      isActive
                        ? 'bg-[#138A07]/30 text-white font-medium'
                        : 'text-[#CBD5E1] hover:bg-white/5'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {isBib ? (
                        <FileText className="w-3.5 h-3.5 text-[#FBBF24] flex-shrink-0" />
                      ) : (
                        <FileCode className="w-3.5 h-3.5 text-[#4ADE80] flex-shrink-0" />
                      )}
                      <span className="truncate">{file.name}</span>
                    </span>
                    {project.files.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteFile(file.id);
                        }}
                        title={`Delete ${file.name}`}
                        className="opacity-0 group-hover:opacity-100 text-[#94A3B8] hover:text-[#F87171] p-0.5 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>
        ) : (
          <div className="w-[28px] bg-[#252C38] border-r border-[#334155] flex flex-col items-center pt-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              title="Expand file tree"
              className="p-1 text-[#CBD5E1] hover:text-white cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Center Code Editor Pane */}
        <section className="flex-1 flex flex-col min-w-0 bg-[#FFFFFF] border-r border-[#CBD5E1]">
          {/* Snippet Toolbar */}
          <div className="h-[36px] bg-[#F8FAFC] border-b border-[#E2E8F0] px-2.5 flex items-center justify-between gap-2 flex-shrink-0 select-none overflow-x-auto">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => insertSnippet('\\textbf{', '}')}
                title="Bold"
                className="p-1.5 text-[#334155] hover:bg-[#E2E8F0] rounded cursor-pointer"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertSnippet('\\textit{', '}')}
                title="Italic"
                className="p-1.5 text-[#334155] hover:bg-[#E2E8F0] rounded cursor-pointer"
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <span className="h-4 w-px bg-[#CBD5E1] mx-0.5" />
              <button
                type="button"
                onClick={() => insertSnippet('\n\\section{', '}\n')}
                className="px-2 py-1 text-[11px] font-medium text-[#334155] hover:bg-[#E2E8F0] rounded cursor-pointer whitespace-nowrap"
              >
                Section
              </button>
              <button
                type="button"
                onClick={() => insertSnippet('\n\\begin{equation}\n', '\n\\end{equation}\n')}
                title="Equation"
                className="p-1.5 text-[#334155] hover:bg-[#E2E8F0] rounded cursor-pointer"
              >
                <Sigma className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippet('\n\\begin{itemize}\n  \\item ', '\n\\end{itemize}\n')
                }
                title="Bullet list"
                className="p-1.5 text-[#334155] hover:bg-[#E2E8F0] rounded cursor-pointer"
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippet(
                    '\n\\begin{tabular}{l r}\n\\hline\nCol A & Col B \\\\\n\\hline\nVal 1 & Val 2 \\\\\n\\hline\n\\end{tabular}\n'
                  )
                }
                title="Table"
                className="p-1.5 text-[#334155] hover:bg-[#E2E8F0] rounded cursor-pointer"
              >
                <Table2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <span className="text-[11px] text-[#64748B] truncate font-mono">
              {activeFile.name}
            </span>
          </div>

          {/* Line-Numbered Editor */}
          <div className="flex-1 flex min-h-0 overflow-auto bg-[#FFFFFF]">
            <div
              aria-hidden="true"
              className="w-[44px] py-3 pr-2.5 text-right font-mono text-[12px] leading-[1.6] text-[#94A3B8] bg-[#F8FAFC] border-r border-[#E2E8F0] select-none flex-shrink-0"
            >
              {Array.from({ length: lineCount }, (_, idx) => (
                <div key={idx}>{idx + 1}</div>
              ))}
            </div>
            <textarea
              ref={textareaRef}
              value={activeFile.content}
              onChange={(e) => updateActiveContent(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'Enter')) {
                  e.preventDefault();
                  handleRecompile();
                } else if (e.key === 'Tab') {
                  e.preventDefault();
                  insertSnippet('  ');
                }
              }}
              spellCheck={false}
              aria-label="LaTeX source editor"
              className="flex-1 min-w-0 py-3 px-4 font-mono text-[13px] leading-[1.6] text-[#0F172A] bg-white resize-none focus:outline-none whitespace-pre overflow-x-auto"
            />
          </div>
        </section>

        {/* Right Live Preview Pane */}
        <section className="flex-1 flex flex-col min-w-0 bg-[#DDE2E8]">
          {/* Compile Bar */}
          <div className="h-[36px] bg-[#F1F5F9] border-b border-[#CBD5E1] px-3 flex items-center justify-between gap-2 flex-shrink-0 select-none">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRecompile}
                className="px-3 py-1 bg-[#138A07] hover:bg-[#0F6E05] text-white text-[12px] font-semibold rounded-[3px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3 h-3 fill-white" />
                <span>Recompile</span>
              </button>
              <label className="inline-flex items-center gap-1.5 text-[11.5px] text-[#475569] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoCompile}
                  onChange={(e) => setAutoCompile(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[#138A07]"
                />
                <span>Auto</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              {statusNote && (
                <span className="text-[11px] text-[#15803D] font-medium hidden sm:inline">
                  {statusNote}
                </span>
              )}
              <button
                type="button"
                onClick={() => setLogsOpen((p) => !p)}
                className={`px-2 py-0.5 rounded text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                  errorCount > 0
                    ? 'bg-[#FEE2E2] text-[#991B1B]'
                    : warnCount > 0
                      ? 'bg-[#FEF3C7] text-[#92400E]'
                      : 'bg-[#DCFCE7] text-[#166534]'
                }`}
              >
                <AlertTriangle className="w-3 h-3" />
                <span>
                  {errorCount > 0
                    ? `${errorCount} err`
                    : warnCount > 0
                      ? `${warnCount} warn`
                      : 'Logs'}
                </span>
              </button>
            </div>
          </div>

          {/* Paper Preview */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="flex-1 overflow-auto p-5 flex justify-center items-start min-h-0"
          >
            <div className="bg-white shadow-[0_10px_32px_rgba(15,23,42,0.16)] border border-[#CBD5E1] w-[816px] min-h-[1056px] flex-shrink-0">
              <iframe
                ref={previewFrameRef}
                title="Compiled LaTeX PDF Preview"
                srcDoc={compileResult.html}
                className="w-[816px] h-[1056px] border-0 bg-white block"
              />
            </div>
          </motion.div>

          {/* Collapsible Diagnostics Drawer */}
          {logsOpen && (
            <div className="h-[130px] bg-white border-t border-[#CBD5E1] overflow-y-auto px-4 py-2.5 text-[12px] flex-shrink-0">
              <div className="font-semibold text-[#334155] mb-1.5">
                Compiler Logs ({compileResult.compileMs} ms)
              </div>
              {compileResult.diagnostics.length === 0 ? (
                <p className="text-[#16A34A]">No errors or warnings.</p>
              ) : (
                <ul className="space-y-1">
                  {compileResult.diagnostics.map((diag, idx) => (
                    <li
                      key={idx}
                      className={
                        diag.level === 'error' ? 'text-[#B91C1C]' : 'text-[#92400E]'
                      }
                    >
                      <strong className="uppercase">{diag.level}</strong> [{diag.file}]:{' '}
                      {diag.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
