import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Code2,
  Columns2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Monitor,
  Palette,
  Plus,
  Redo2,
  Smartphone,
  Tablet,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { compileSiteHtml } from './compiler';
import { cloneSections, SECTION_LIBRARY, WEB_TEMPLATES } from './templates';
import { BuilderProject, BuilderSection, BuilderTemplate, BuilderTheme } from './types';

const STORAGE_KEY = 'datalense_web_builder';

type ViewMode = 'visual' | 'split' | 'code';
type Viewport = 'desktop' | 'tablet' | 'mobile';
type LeftTab = 'blocks' | 'layers' | 'theme';

const ACCENT_SWATCHES = ['#2563eb', '#10b981', '#e11d48', '#c2410c', '#0f766e', '#7c3aed', '#0284c7'];
const FONT_OPTIONS = [
  { label: 'Inter / Sans', value: 'Inter, system-ui, -apple-system, sans-serif' },
  { label: 'Editorial Serif', value: "Georgia, 'Times New Roman', serif" },
  { label: 'Geometric Mono', value: "'JetBrains Mono', ui-monospace, monospace" },
];

function createInitialProject(): BuilderProject {
  const first = WEB_TEMPLATES[0];
  const sections = cloneSections(first.sections);
  return {
    title: first.name,
    templateId: first.id,
    theme: { ...first.theme },
    sections,
    useCustomCode: false,
    customHtml: compileSiteHtml(first.name, sections, first.theme),
  };
}

function loadProject(): BuilderProject {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProject();
    const parsed = JSON.parse(raw) as Partial<BuilderProject>;
    if (!parsed.sections || !Array.isArray(parsed.sections) || !parsed.theme) {
      return createInitialProject();
    }
    return {
      title: parsed.title ?? 'Untitled Site',
      templateId: parsed.templateId ?? WEB_TEMPLATES[0].id,
      theme: parsed.theme,
      sections: parsed.sections,
      useCustomCode: Boolean(parsed.useCustomCode),
      customHtml:
        parsed.customHtml ??
        compileSiteHtml(parsed.title ?? 'Untitled Site', parsed.sections, parsed.theme),
    };
  } catch {
    return createInitialProject();
  }
}

export function WebBuilderPage() {
  const navigate = useNavigate();
  const [project, setProject] = useState<BuilderProject>(loadProject);
  const [history, setHistory] = useState<BuilderProject[]>([]);
  const [future, setFuture] = useState<BuilderProject[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('visual');
  const [viewport, setViewport] = useState<Viewport>('desktop');
  const [leftTab, setLeftTab] = useState<LeftTab>('blocks');
  const [selectedId, setSelectedId] = useState<string | null>(
    () => loadProject().sections[1]?.id ?? null
  );
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // Ignore storage quota errors
    }
  }, [project]);

  useEffect(() => {
    const handleMsg = (event: MessageEvent) => {
      if (event.data?.type === 'wb-select' && typeof event.data.id === 'string') {
        setSelectedId(event.data.id);
      }
    };
    window.addEventListener('message', handleMsg);
    return () => window.removeEventListener('message', handleMsg);
  }, []);

  const commit = (updater: (prev: BuilderProject) => BuilderProject) => {
    setProject((prev) => {
      const next = updater(prev);
      setHistory((h) => [...h.slice(-24), prev]);
      setFuture([]);
      return next;
    });
  };

  const handleUndo = () => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      setFuture((f) => [project, ...f.slice(0, 24)]);
      setProject(previous);
      return h.slice(0, -1);
    });
  };

  const handleRedo = () => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setHistory((h) => [...h.slice(-24), project]);
      setProject(next);
      return f.slice(1);
    });
  };

  const exportedHtml = useMemo(() => {
    if (project.useCustomCode) return project.customHtml;
    return compileSiteHtml(project.title, project.sections, project.theme);
  }, [project]);

  const previewHtml = useMemo(() => {
    if (project.useCustomCode) return project.customHtml;
    return compileSiteHtml(project.title, project.sections, project.theme, {
      interactive: viewMode !== 'code',
      selectedId,
    });
  }, [project, viewMode, selectedId]);

  const selectedSection = project.sections.find((s) => s.id === selectedId) ?? null;

  const applyTemplate = (tpl: BuilderTemplate) => {
    const cloned = cloneSections(tpl.sections);
    commit(() => ({
      title: tpl.name,
      templateId: tpl.id,
      theme: { ...tpl.theme },
      sections: cloned,
      useCustomCode: false,
      customHtml: compileSiteHtml(tpl.name, cloned, tpl.theme),
    }));
    setSelectedId(cloned[1]?.id ?? cloned[0]?.id ?? null);
    setTemplatesOpen(false);
  };

  const updateSection = (id: string, patch: Partial<BuilderSection>) => {
    commit((prev) => {
      const sections = prev.sections.map((s) => (s.id === id ? { ...s, ...patch } : s));
      return {
        ...prev,
        sections,
        useCustomCode: false,
        customHtml: compileSiteHtml(prev.title, sections, prev.theme),
      };
    });
  };

  const updateTheme = (patch: Partial<BuilderTheme>) => {
    commit((prev) => {
      const theme = { ...prev.theme, ...patch };
      return {
        ...prev,
        theme,
        useCustomCode: false,
        customHtml: compileSiteHtml(prev.title, prev.sections, theme),
      };
    });
  };

  const addSection = (create: (dark: boolean) => BuilderSection) => {
    const sec = create(project.theme.dark);
    commit((prev) => {
      const insertIdx = Math.max(0, prev.sections.length - 1);
      const sections = [
        ...prev.sections.slice(0, insertIdx),
        sec,
        ...prev.sections.slice(insertIdx),
      ];
      return {
        ...prev,
        sections,
        useCustomCode: false,
        customHtml: compileSiteHtml(prev.title, sections, prev.theme),
      };
    });
    setSelectedId(sec.id);
  };

  const moveSection = (id: string, delta: -1 | 1) => {
    commit((prev) => {
      const idx = prev.sections.findIndex((s) => s.id === id);
      const target = idx + delta;
      if (idx < 0 || target < 0 || target >= prev.sections.length) return prev;
      const sections = [...prev.sections];
      const [item] = sections.splice(idx, 1);
      sections.splice(target, 0, item);
      return {
        ...prev,
        sections,
        useCustomCode: false,
        customHtml: compileSiteHtml(prev.title, sections, prev.theme),
      };
    });
  };

  const duplicateSection = (id: string) => {
    commit((prev) => {
      const idx = prev.sections.findIndex((s) => s.id === id);
      if (idx < 0) return prev;
      const orig = prev.sections[idx];
      const copy: BuilderSection = {
        ...orig,
        id: `${orig.type}-${Date.now().toString(36)}`,
        items: orig.items ? orig.items.map((it) => ({ ...it })) : undefined,
      };
      const sections = [...prev.sections];
      sections.splice(idx + 1, 0, copy);
      setSelectedId(copy.id);
      return {
        ...prev,
        sections,
        useCustomCode: false,
        customHtml: compileSiteHtml(prev.title, sections, prev.theme),
      };
    });
  };

  const deleteSection = (id: string) => {
    commit((prev) => {
      const sections = prev.sections.filter((s) => s.id !== id);
      if (selectedId === id) setSelectedId(sections[0]?.id ?? null);
      return {
        ...prev,
        sections,
        useCustomCode: false,
        customHtml: compileSiteHtml(prev.title, sections, prev.theme),
      };
    });
  };

  const handleDownload = () => {
    const blob = new Blob([exportedHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'site'}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenPreview = () => {
    const blob = new Blob([exportedHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportedHtml);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const viewportWidth =
    viewport === 'desktop' ? '100%' : viewport === 'tablet' ? '768px' : '375px';

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden"
    >
      {/* Top Studio Header */}
      <header className="h-14 shrink-0 px-4 border-b border-slate-800 bg-slate-900 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 hover:opacity-85 transition-opacity cursor-pointer shrink-0"
          >
            <img src={`${import.meta.env.BASE_URL}logo-512.png`} alt="DataLense" className="w-7 h-7 rounded" />
            <span className="text-sm font-semibold text-white hidden sm:inline">
              Web Builder
            </span>
          </button>

          <div className="h-5 w-px bg-slate-700 hidden sm:block" />

          <input
            type="text"
            value={project.title}
            onChange={(e) => setProject((p) => ({ ...p, title: e.target.value }))}
            aria-label="Project title"
            className="bg-slate-800/80 border border-slate-700 rounded px-2.5 py-1 text-xs font-medium text-white w-36 sm:w-44 focus:outline-none focus:border-sky-500"
          />

          <button
            type="button"
            onClick={() => setTemplatesOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 cursor-pointer shrink-0"
          >
            <LayoutTemplate className="w-3.5 h-3.5 text-sky-400" />
            <span>Templates (5)</span>
          </button>
        </div>

        {/* Center Mode + Viewport Switcher */}
        <div className="hidden lg:flex items-center gap-3">
          <div className="flex items-center bg-slate-800 rounded p-0.5 border border-slate-700">
            {(
              [
                { id: 'visual', label: 'Visual', icon: Eye },
                { id: 'split', label: 'Split', icon: Columns2 },
                { id: 'code', label: 'Code', icon: Code2 },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setViewMode(id)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                  viewMode === id
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center bg-slate-800 rounded p-0.5 border border-slate-700">
            {(
              [
                { id: 'desktop', icon: Monitor, title: 'Desktop' },
                { id: 'tablet', icon: Tablet, title: 'Tablet (768px)' },
                { id: 'mobile', icon: Smartphone, title: 'Mobile (375px)' },
              ] as const
            ).map(({ id, icon: Icon, title }) => (
              <button
                key={id}
                type="button"
                title={title}
                onClick={() => setViewport(id)}
                className={`p-1.5 rounded cursor-pointer transition-colors ${
                  viewport === id
                    ? 'bg-slate-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            title="Undo"
            disabled={history.length === 0}
            onClick={handleUndo}
            className="p-1.5 rounded hover:bg-slate-800 disabled:opacity-35 text-slate-300 cursor-pointer disabled:cursor-not-allowed"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Redo"
            disabled={future.length === 0}
            onClick={handleRedo}
            className="p-1.5 rounded hover:bg-slate-800 disabled:opacity-35 text-slate-300 cursor-pointer disabled:cursor-not-allowed"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenPreview}
            title="Open live preview in new tab"
            className="p-1.5 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
        </div>
      </header>

      {/* Main Builder Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Sidebar (Blocks / Layers / Theme) */}
        {viewMode !== 'code' && (
          <aside className="w-64 shrink-0 border-r border-slate-800 bg-slate-900/95 flex flex-col min-h-0">
            <div className="grid grid-cols-3 border-b border-slate-800 text-[11px] font-semibold">
              {(
                [
                  { id: 'blocks', label: 'Blocks', icon: LayoutGrid },
                  { id: 'layers', label: 'Layers', icon: Layers },
                  { id: 'theme', label: 'Theme', icon: Palette },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLeftTab(id)}
                  className={`flex items-center justify-center gap-1 py-2.5 border-b-2 cursor-pointer transition-colors ${
                    leftTab === id
                      ? 'border-sky-500 text-white'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {leftTab === 'blocks' && (
                <>
                  <p className="text-[11px] text-slate-400 px-1 pb-1">
                    Click a section to append it above the footer.
                  </p>
                  {SECTION_LIBRARY.map((item) => (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => addSection(item.create)}
                      className="w-full text-left p-2.5 rounded-lg border border-slate-800 bg-slate-800/50 hover:bg-slate-800 hover:border-sky-500/60 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div>
                        <div className="text-xs font-semibold text-white">{item.label}</div>
                        <div className="text-[11px] text-slate-400">{item.description}</div>
                      </div>
                      <Plus className="w-4 h-4 text-sky-400 shrink-0" />
                    </button>
                  ))}
                </>
              )}

              {leftTab === 'layers' && (
                <>
                  {project.sections.map((sec, idx) => (
                    <div
                      key={sec.id}
                      onClick={() => setSelectedId(sec.id)}
                      className={`group rounded-lg border px-2.5 py-2 flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                        selectedId === sec.id
                          ? 'border-sky-500 bg-sky-950/40 text-white'
                          : 'border-slate-800 bg-slate-800/40 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{sec.label}</div>
                        <div className="text-[10px] text-slate-500 truncate">{sec.heading}</div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          title="Move up"
                          disabled={idx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSection(sec.id, -1);
                          }}
                          className="p-1 hover:text-white disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          title="Move down"
                          disabled={idx === project.sections.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSection(sec.id, 1);
                          }}
                          className="p-1 hover:text-white disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          title="Delete"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteSection(sec.id);
                          }}
                          className="p-1 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </>
              )}

              {leftTab === 'theme' && (
                <div className="space-y-4 p-1">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-2">
                      Accent Color
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {ACCENT_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateTheme({ accent: hex })}
                          style={{ backgroundColor: hex }}
                          className={`w-7 h-7 rounded-full cursor-pointer border-2 transition-transform ${
                            project.theme.accent === hex
                              ? 'border-white scale-110'
                              : 'border-transparent hover:scale-105'
                          }`}
                        />
                      ))}
                      <input
                        type="color"
                        value={project.theme.accent}
                        onChange={(e) => updateTheme({ accent: e.target.value })}
                        className="w-7 h-7 rounded cursor-pointer bg-transparent border border-slate-600"
                        title="Custom accent"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-2">
                      Typography
                    </label>
                    <select
                      value={project.theme.fontFamily}
                      onChange={(e) => updateTheme({ fontFamily: e.target.value })}
                      className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-2 text-xs text-white"
                    >
                      {FONT_OPTIONS.map((f) => (
                        <option key={f.label} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex justify-between mb-1.5">
                      <span>Corner Radius</span>
                      <span>{project.theme.borderRadius}px</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={20}
                      value={project.theme.borderRadius}
                      onChange={(e) =>
                        updateTheme({ borderRadius: Number(e.target.value) })
                      }
                      className="w-full accent-sky-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-2">
                      Surface Mode
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateTheme({ dark: false })}
                        className={`py-1.5 rounded text-xs font-medium border cursor-pointer ${
                          !project.theme.dark
                            ? 'bg-white text-slate-900 border-white'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        Light
                      </button>
                      <button
                        type="button"
                        onClick={() => updateTheme({ dark: true })}
                        className={`py-1.5 rounded text-xs font-medium border cursor-pointer ${
                          project.theme.dark
                            ? 'bg-slate-700 text-white border-sky-400'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        Dark
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Code Editor Pane (Split / Code mode) */}
        {(viewMode === 'split' || viewMode === 'code') && (
          <div
            className={`flex flex-col min-h-0 border-r border-slate-800 bg-[#0d1117] ${
              viewMode === 'code' ? 'flex-1' : 'w-[42%]'
            }`}
          >
            <div className="h-9 px-3 border-b border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
              <span>index.html {project.useCustomCode ? '(custom edits)' : '(synced)'}</span>
              {project.useCustomCode && (
                <button
                  type="button"
                  onClick={() =>
                    commit((prev) => ({
                      ...prev,
                      useCustomCode: false,
                      customHtml: compileSiteHtml(prev.title, prev.sections, prev.theme),
                    }))
                  }
                  className="text-sky-400 hover:underline cursor-pointer"
                >
                  Sync from blocks
                </button>
              )}
            </div>
            <textarea
              value={project.useCustomCode ? project.customHtml : exportedHtml}
              onChange={(e) => {
                const val = e.target.value;
                setProject((prev) => ({
                  ...prev,
                  useCustomCode: true,
                  customHtml: val,
                }));
              }}
              spellCheck={false}
              className="flex-1 w-full bg-transparent text-slate-200 font-mono text-xs leading-relaxed p-4 resize-none focus:outline-none"
            />
          </div>
        )}

        {/* Live Responsive Preview Canvas */}
        <main className="flex-1 min-w-0 bg-slate-950 flex flex-col items-center overflow-auto p-4">
          {project.useCustomCode && viewMode !== 'code' && (
            <div className="mb-2 px-3 py-1 rounded-full bg-amber-950/70 border border-amber-500/40 text-amber-200 text-[11px]">
              Editing custom HTML — click any block control to switch back to visual sync
            </div>
          )}
          <div
            className="flex-1 w-full bg-white rounded-lg overflow-hidden shadow-2xl border border-slate-800 transition-[max-width] duration-300"
            style={{ maxWidth: viewportWidth }}
          >
            <iframe
              ref={iframeRef}
              title="Live website preview"
              sandbox="allow-scripts"
              srcDoc={previewHtml}
              className="w-full h-full border-0 bg-white"
            />
          </div>
        </main>

        {/* Right Section Inspector (Visual mode) */}
        {viewMode === 'visual' && selectedSection && (
          <aside className="w-72 shrink-0 border-l border-slate-800 bg-slate-900/95 flex flex-col min-h-0">
            <div className="h-10 px-3 border-b border-slate-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-white truncate">
                {selectedSection.label}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Duplicate section"
                  onClick={() => duplicateSection(selectedSection.id)}
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Delete section"
                  onClick={() => deleteSection(selectedSection.id)}
                  className="p-1 text-slate-400 hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Heading</label>
                <input
                  type="text"
                  value={selectedSection.heading}
                  onChange={(e) =>
                    updateSection(selectedSection.id, { heading: e.target.value })
                  }
                  className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              {selectedSection.type !== 'navbar' && selectedSection.type !== 'stats' && (
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    Subheading / Body
                  </label>
                  <textarea
                    rows={3}
                    value={selectedSection.subheading}
                    onChange={(e) =>
                      updateSection(selectedSection.id, { subheading: e.target.value })
                    }
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-white resize-none focus:outline-none focus:border-sky-500"
                  />
                </div>
              )}

              {selectedSection.primaryCta !== undefined && (
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    Primary Button
                  </label>
                  <input
                    type="text"
                    value={selectedSection.primaryCta}
                    onChange={(e) =>
                      updateSection(selectedSection.id, { primaryCta: e.target.value })
                    }
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-sky-500"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Background</label>
                  <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded px-1.5 py-1">
                    <input
                      type="color"
                      value={selectedSection.bgColor}
                      onChange={(e) =>
                        updateSection(selectedSection.id, { bgColor: e.target.value })
                      }
                      className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                    />
                    <span className="text-[10px] font-mono text-slate-300 truncate">
                      {selectedSection.bgColor}
                    </span>
                  </div>
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Text Color</label>
                  <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded px-1.5 py-1">
                    <input
                      type="color"
                      value={selectedSection.textColor}
                      onChange={(e) =>
                        updateSection(selectedSection.id, { textColor: e.target.value })
                      }
                      className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                    />
                    <span className="text-[10px] font-mono text-slate-300 truncate">
                      {selectedSection.textColor}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="text-[11px] text-slate-400 flex justify-between mb-1">
                  <span>Vertical Padding</span>
                  <span>{selectedSection.paddingY}px</span>
                </label>
                <input
                  type="range"
                  min={20}
                  max={130}
                  value={selectedSection.paddingY}
                  onChange={(e) =>
                    updateSection(selectedSection.id, {
                      paddingY: Number(e.target.value),
                    })
                  }
                  className="w-full accent-sky-500"
                />
              </div>

              {selectedSection.items && selectedSection.items.length > 0 && (
                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Items
                  </div>
                  {selectedSection.items.map((it, idx) => (
                    <div
                      key={idx}
                      className="rounded border border-slate-800 bg-slate-800/45 p-2 space-y-1.5"
                    >
                      <input
                        type="text"
                        value={it.title}
                        placeholder="Title"
                        onChange={(e) => {
                          const nextItems = selectedSection.items!.map((item, i) =>
                            i === idx ? { ...item, title: e.target.value } : item
                          );
                          updateSection(selectedSection.id, { items: nextItems });
                        }}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-white"
                      />
                      {selectedSection.type !== 'navbar' && (
                        <input
                          type="text"
                          value={it.body}
                          placeholder="Description"
                          onChange={(e) => {
                            const nextItems = selectedSection.items!.map((item, i) =>
                              i === idx ? { ...item, body: e.target.value } : item
                            );
                            updateSection(selectedSection.id, { items: nextItems });
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-300"
                        />
                      )}
                      {it.meta !== undefined && (
                        <input
                          type="text"
                          value={it.meta}
                          placeholder="Badge / Price"
                          onChange={(e) => {
                            const nextItems = selectedSection.items!.map((item, i) =>
                              i === idx ? { ...item, meta: e.target.value } : item
                            );
                            updateSection(selectedSection.id, { items: nextItems });
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-sky-300"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* 5-Template Picker Modal */}
      {templatesOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose a website template"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-6"
        >
          <div className="w-full max-w-4xl rounded-xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[86vh]">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-white">Choose a Template</h2>
                <p className="text-xs text-slate-400">
                  5 responsive starter sites — fully editable visually or in HTML/CSS.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTemplatesOpen(false)}
                className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {WEB_TEMPLATES.map((tpl) => {
                const active = tpl.id === project.templateId;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className={`text-left rounded-lg border overflow-hidden transition-all cursor-pointer group ${
                      active
                        ? 'border-sky-500 ring-2 ring-sky-500/40 bg-slate-800'
                        : 'border-slate-700 bg-slate-800/60 hover:border-sky-400'
                    }`}
                  >
                    {/* Crisp miniature wireframe preview */}
                    <div
                      className="h-32 p-3 flex flex-col justify-between border-b border-slate-700/60"
                      style={{ backgroundColor: tpl.previewBg }}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: tpl.previewAccent }}
                        />
                        <div className="flex gap-1.5">
                          <span className="w-6 h-1 rounded bg-slate-400/50" />
                          <span className="w-6 h-1 rounded bg-slate-400/50" />
                          <span className="w-6 h-1 rounded bg-slate-400/50" />
                        </div>
                      </div>
                      <div className="space-y-1.5 my-auto text-center">
                        <div
                          className="h-2.5 w-3/4 mx-auto rounded"
                          style={{
                            backgroundColor: tpl.theme.dark ? '#f8fafc' : '#0f172a',
                            opacity: 0.85,
                          }}
                        />
                        <div className="h-1.5 w-1/2 mx-auto rounded bg-slate-400/55" />
                        <div
                          className="h-4 w-16 mx-auto rounded mt-2"
                          style={{ backgroundColor: tpl.previewAccent }}
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <div className="h-5 rounded bg-slate-500/25" />
                        <div className="h-5 rounded bg-slate-500/25" />
                        <div className="h-5 rounded bg-slate-500/25" />
                      </div>
                    </div>

                    <div className="p-3">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-sm font-semibold text-white group-hover:text-sky-300 transition-colors">
                          {tpl.name}
                        </span>
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-700 text-slate-300">
                          {tpl.category}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-slate-400 leading-snug">
                        {tpl.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
