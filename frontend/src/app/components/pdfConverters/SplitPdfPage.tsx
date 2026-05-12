import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { PdfConvertersHeader } from './PdfConvertersHeader';
import { formatFileSize, inspectPdfFile, type PdfUploadItem } from './pdfMerge';
import {
  buildFixedRanges,
  formatPagesCompact,
  parsePageSelection,
  splitPdfByGroups,
  type SplitOutputFile,
  type SplitRange,
} from './pdfSplit';

type SplitStage = 'select' | 'configure' | 'done';
type SplitTab = 'range' | 'extract';
type RangeSubMode = 'custom' | 'fixed';
type ExtractSubMode = 'all' | 'select';

export function SplitPdfPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [stage, setStage] = useState<SplitStage>('select');
  const [sourceItem, setSourceItem] = useState<PdfUploadItem | null>(null);
  const [isDraggingOverPage, setIsDraggingOverPage] = useState(false);

  // Split settings
  const [activeTab, setActiveTab] = useState<SplitTab>('range');
  const [rangeMode, setRangeMode] = useState<RangeSubMode>('custom');
  const [ranges, setRanges] = useState<SplitRange[]>([]);
  const [fixedSize, setFixedSize] = useState<number>(1);
  const [mergeRanges, setMergeRanges] = useState(false);

  const [extractMode, setExtractMode] = useState<ExtractSubMode>('all');
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [pagesInput, setPagesInput] = useState('');
  const [mergeExtracted, setMergeExtracted] = useState(false);

  const [isSplitting, setIsSplitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [outputs, setOutputs] = useState<SplitOutputFile[]>([]);

  const sourceRef = useRef(sourceItem);
  sourceRef.current = sourceItem;
  const outputsRef = useRef(outputs);
  outputsRef.current = outputs;

  useEffect(() => {
    return () => {
      if (sourceRef.current) URL.revokeObjectURL(sourceRef.current.previewUrl);
      outputsRef.current.forEach((out) => URL.revokeObjectURL(out.url));
    };
  }, []);

  const totalPages = sourceItem?.pageCount ?? 0;

  const loadPdfFile = async (file: File) => {
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('Please select a valid PDF file.');
      return;
    }

    setErrorMsg(null);
    if (sourceItem) URL.revokeObjectURL(sourceItem.previewUrl);
    outputs.forEach((out) => URL.revokeObjectURL(out.url));
    setOutputs([]);

    const inspected = await inspectPdfFile(file);
    if (!inspected.pageCount || inspected.pageCount < 1) {
      URL.revokeObjectURL(inspected.previewUrl);
      setErrorMsg('Could not read pages from this PDF file.');
      return;
    }

    setSourceItem(inspected);
    setRanges([
      {
        id: `range-${Date.now()}`,
        from: 1,
        to: inspected.pageCount,
      },
    ]);
    setFixedSize(1);
    setSelectedPages([]);
    setPagesInput('');
    setStage('configure');
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) await loadPdfFile(file);
    event.target.value = '';
  };

  const handlePageDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingOverPage(false);
    const file = event.dataTransfer.files?.[0];
    if (file) await loadPdfFile(file);
  };

  const handleAddRange = () => {
    const lastTo = ranges[ranges.length - 1]?.to ?? 0;
    const nextFrom = Math.min(totalPages, lastTo + 1);
    setRanges((prev) => [
      ...prev,
      {
        id: `range-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        from: nextFrom,
        to: totalPages,
      },
    ]);
  };

  const handleUpdateRange = (id: string, field: 'from' | 'to', value: number) => {
    const clamped = Math.max(1, Math.min(totalPages || 1, value || 1));
    setRanges((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: clamped } : r))
    );
  };

  const handleRemoveRange = (id: string) => {
    setRanges((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const togglePageSelection = (page: number) => {
    setSelectedPages((prev) => {
      const next = prev.includes(page)
        ? prev.filter((p) => p !== page)
        : [...prev, page].sort((a, b) => a - b);
      setPagesInput(formatPagesCompact(next));
      return next;
    });
  };

  const handlePagesInputChange = (value: string) => {
    setPagesInput(value);
    if (totalPages > 0) {
      setSelectedPages(parsePageSelection(value, totalPages));
    }
  };

  const effectiveGroups = useMemo<number[][]>(() => {
    if (totalPages < 1) return [];
    if (activeTab === 'range') {
      const activeRanges =
        rangeMode === 'fixed' ? buildFixedRanges(totalPages, fixedSize) : ranges;
      return activeRanges.map((r) => {
        const start = Math.min(r.from, r.to);
        const end = Math.max(r.from, r.to);
        const pages: number[] = [];
        for (let p = start; p <= end; p += 1) pages.push(p);
        return pages;
      });
    }

    if (extractMode === 'all') {
      return Array.from({ length: totalPages }, (_, idx) => [idx + 1]);
    }
    return selectedPages.map((p) => [p]);
  }, [activeTab, extractMode, fixedSize, rangeMode, ranges, selectedPages, totalPages]);

  const mergeOutput = activeTab === 'range' ? mergeRanges : mergeExtracted;
  const outputFileCount =
    effectiveGroups.length === 0 ? 0 : mergeOutput ? 1 : effectiveGroups.length;

  const handleSplit = async () => {
    if (!sourceItem) return;
    if (effectiveGroups.length === 0) {
      setErrorMsg('Select at least one page or range to split.');
      return;
    }

    setErrorMsg(null);
    setIsSplitting(true);
    try {
      outputs.forEach((out) => URL.revokeObjectURL(out.url));
      const generated = await splitPdfByGroups(
        sourceItem.file,
        effectiveGroups,
        mergeOutput
      );
      setOutputs(generated);
      setStage('done');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to split this PDF file.';
      setErrorMsg(`Split failed: ${message}`);
    } finally {
      setIsSplitting(false);
    }
  };

  const downloadOutput = (out: SplitOutputFile) => {
    const link = document.createElement('a');
    link.href = out.url;
    link.download = out.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleDownloadAll = () => {
    outputs.forEach((out, idx) => {
      window.setTimeout(() => downloadOutput(out), idx * 180);
    });
  };

  const handleStartOver = () => {
    if (sourceItem) URL.revokeObjectURL(sourceItem.previewUrl);
    outputs.forEach((out) => URL.revokeObjectURL(out.url));
    setSourceItem(null);
    setOutputs([]);
    setErrorMsg(null);
    setStage('select');
  };

  const totalOutputSize = outputs.reduce((acc, out) => acc + out.size, 0);

  return (
    <div
      className="min-h-screen bg-[#F5F5FA] flex flex-col"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingOverPage(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingOverPage(false);
      }}
      onDrop={handlePageDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Select PDF file to split"
      />

      <PdfConvertersHeader active="split" />

      {isDraggingOverPage && (
        <div className="fixed inset-0 z-50 bg-[#E5322D]/10 border-4 border-dashed border-[#E5322D] pointer-events-none flex items-center justify-center">
          <div className="bg-white px-8 py-5 rounded-xl shadow-xl text-[#E5322D] font-semibold text-[20px]">
            Drop your PDF file here
          </div>
        </div>
      )}

      {/* Stage 1: Select PDF */}
      {stage === 'select' && (
        <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
          <h1 className="text-[40px] md:text-[46px] font-bold text-[#1F242D] tracking-tight">
            Split PDF file
          </h1>
          <p className="text-[19px] text-[#4B5563] mt-2 mb-8 max-w-[640px]">
            Separate one page or a whole set for easy conversion into independent PDF files.
          </p>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-12 py-5 bg-[#E5322D] hover:bg-[#C92520] text-white text-[22px] font-semibold rounded-[12px] shadow-[0_8px_22px_rgba(229,50,45,0.28)] transition-colors cursor-pointer"
          >
            Select PDF file
          </button>

          <p className="text-[14px] text-[#6B7280] mt-3.5">or drop PDF here</p>

          {errorMsg && (
            <div className="mt-6 px-4 py-2.5 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[13px] rounded-[6px]">
              {errorMsg}
            </div>
          )}
        </main>
      )}

      {/* Stage 2: Configure Split */}
      {stage === 'configure' && sourceItem && (
        <main className="flex-1 flex flex-col lg:flex-row min-h-[calc(100vh-60px)]">
          {/* Left Preview Canvas */}
          <div className="flex-1 px-8 py-8 overflow-auto">
            <div className="max-w-[920px] mx-auto mb-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-5 h-5 text-[#E5322D] flex-shrink-0" />
                <span className="text-[14px] font-semibold text-[#1F242D] truncate">
                  {sourceItem.name}
                </span>
                <span className="text-[12.5px] text-[#6B7280] flex-shrink-0">
                  {totalPages} pages · {formatFileSize(sourceItem.size)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-[12.5px] font-medium text-[#E5322D] hover:underline cursor-pointer"
              >
                Replace PDF
              </button>
            </div>

            {errorMsg && (
              <div className="max-w-[920px] mx-auto mb-6 px-4 py-2.5 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[13px] rounded-[6px] flex items-center justify-between gap-3">
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={() => setErrorMsg(null)}
                  className="text-[#991B1B]/70 hover:text-[#991B1B] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Range Preview Mode */}
            {activeTab === 'range' && (
              <div className="max-w-[920px] mx-auto flex flex-wrap items-start justify-center gap-5">
                {effectiveGroups.map((pages, idx) => {
                  const firstPage = pages[0];
                  const lastPage = pages[pages.length - 1];
                  return (
                    <div
                      key={`${idx}-${firstPage}-${lastPage}`}
                      className="bg-white rounded-[8px] border border-dashed border-[#CBD5E1] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.06)] flex flex-col items-center gap-2.5"
                    >
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">
                        Range {idx + 1}
                      </span>

                      <div className="flex items-center gap-3">
                        <div className="w-[122px] h-[160px] rounded-[4px] border border-[#E5E7EB] bg-[#F8FAFC] overflow-hidden relative">
                          <object
                            data={`${sourceItem.previewUrl}#page=${firstPage}&toolbar=0&navpanes=0&scrollbar=0`}
                            type="application/pdf"
                            className="w-full h-full pointer-events-none"
                          >
                            <div className="w-full h-full flex flex-col items-center justify-center text-[#9CA3AF] gap-1">
                              <FileText className="w-7 h-7 text-[#E5322D]/70" />
                              <span className="text-[10.5px]">Page {firstPage}</span>
                            </div>
                          </object>
                        </div>

                        {lastPage !== firstPage && (
                          <>
                            <span className="text-[#9CA3AF] text-[12px]">…</span>
                            <div className="w-[122px] h-[160px] rounded-[4px] border border-[#E5E7EB] bg-[#F8FAFC] overflow-hidden relative">
                              <object
                                data={`${sourceItem.previewUrl}#page=${lastPage}&toolbar=0&navpanes=0&scrollbar=0`}
                                type="application/pdf"
                                className="w-full h-full pointer-events-none"
                              >
                                <div className="w-full h-full flex flex-col items-center justify-center text-[#9CA3AF] gap-1">
                                  <FileText className="w-7 h-7 text-[#E5322D]/70" />
                                  <span className="text-[10.5px]">Page {lastPage}</span>
                                </div>
                              </object>
                            </div>
                          </>
                        )}
                      </div>

                      <span className="text-[12px] font-medium text-[#374151]">
                        {firstPage === lastPage
                          ? `Page ${firstPage}`
                          : `Pages ${firstPage}–${lastPage}`}{' '}
                        <span className="text-[#9CA3AF]">
                          ({pages.length} {pages.length === 1 ? 'page' : 'pages'})
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Extract Pages Grid */}
            {activeTab === 'extract' && (
              <div className="max-w-[920px] mx-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {Array.from({ length: totalPages }, (_, idx) => {
                  const page = idx + 1;
                  const isChecked =
                    extractMode === 'all' || selectedPages.includes(page);
                  const interactive = extractMode === 'select';
                  return (
                    <button
                      key={page}
                      type="button"
                      disabled={!interactive}
                      onClick={() => interactive && togglePageSelection(page)}
                      className={`bg-white rounded-[8px] border p-2.5 flex flex-col items-center relative transition-all ${
                        isChecked
                          ? 'border-[#16A34A] ring-2 ring-[#16A34A]/20'
                          : 'border-[#E5E7EB] opacity-75 hover:opacity-100'
                      } ${interactive ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      {isChecked && (
                        <span className="absolute top-2 right-2 z-10 w-5 h-5 rounded-full bg-[#16A34A] text-white flex items-center justify-center shadow">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                      <div className="w-full h-[155px] rounded-[4px] border border-[#E5E7EB] bg-[#F8FAFC] overflow-hidden pointer-events-none">
                        <object
                          data={`${sourceItem.previewUrl}#page=${page}&toolbar=0&navpanes=0&scrollbar=0`}
                          type="application/pdf"
                          className="w-full h-full pointer-events-none"
                        >
                          <div className="w-full h-full flex flex-col items-center justify-center text-[#9CA3AF] gap-1">
                            <FileText className="w-7 h-7 text-[#E5322D]/60" />
                            <span className="text-[11px]">Page {page}</span>
                          </div>
                        </object>
                      </div>
                      <span className="text-[12px] font-medium text-[#374151] mt-2">
                        Page {page}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Split Options Sidebar */}
          <aside className="w-full lg:w-[340px] bg-white border-t lg:border-t-0 lg:border-l border-[#E5E7EB] p-6 flex flex-col flex-shrink-0">
            <h1 className="text-[24px] font-bold text-[#1F242D] text-center pb-5 border-b border-[#E5E7EB]">
              Split PDF
            </h1>

            {/* Main Mode Tabs */}
            <div className="grid grid-cols-2 gap-1 bg-[#F3F4F6] p-1 rounded-[8px] mt-5">
              <button
                type="button"
                onClick={() => setActiveTab('range')}
                className={`py-2 text-[12.5px] font-semibold rounded-[6px] transition-colors cursor-pointer ${
                  activeTab === 'range'
                    ? 'bg-white text-[#E5322D] shadow-sm'
                    : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                Split by range
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('extract')}
                className={`py-2 text-[12.5px] font-semibold rounded-[6px] transition-colors cursor-pointer ${
                  activeTab === 'extract'
                    ? 'bg-white text-[#E5322D] shadow-sm'
                    : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                Extract pages
              </button>
            </div>

            {activeTab === 'range' ? (
              <div className="mt-5 space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRangeMode('custom')}
                    className={`py-1.5 text-[12px] font-medium rounded-[6px] border cursor-pointer ${
                      rangeMode === 'custom'
                        ? 'border-[#E5322D] bg-[#FDECEC] text-[#E5322D]'
                        : 'border-[#D1D5DB] text-[#374151] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    Custom ranges
                  </button>
                  <button
                    type="button"
                    onClick={() => setRangeMode('fixed')}
                    className={`py-1.5 text-[12px] font-medium rounded-[6px] border cursor-pointer ${
                      rangeMode === 'fixed'
                        ? 'border-[#E5322D] bg-[#FDECEC] text-[#E5322D]'
                        : 'border-[#D1D5DB] text-[#374151] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    Fixed ranges
                  </button>
                </div>

                {rangeMode === 'custom' ? (
                  <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                    {ranges.map((r, idx) => (
                      <div
                        key={r.id}
                        className="p-2.5 rounded-[6px] border border-[#E5E7EB] bg-[#FAFAFC] space-y-2"
                      >
                        <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#374151]">
                          <span>Range {idx + 1}</span>
                          {ranges.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveRange(r.id)}
                              className="text-[#9CA3AF] hover:text-[#E5322D] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="text-[11px] text-[#6B7280]">from</label>
                          <input
                            type="number"
                            min={1}
                            max={totalPages}
                            value={r.from}
                            onChange={(e) =>
                              handleUpdateRange(r.id, 'from', Number(e.target.value))
                            }
                            className="w-full px-2 py-1 text-[12.5px] border border-[#CBD5E1] rounded-[4px] bg-white"
                          />
                          <label className="text-[11px] text-[#6B7280]">to</label>
                          <input
                            type="number"
                            min={1}
                            max={totalPages}
                            value={r.to}
                            onChange={(e) =>
                              handleUpdateRange(r.id, 'to', Number(e.target.value))
                            }
                            className="w-full px-2 py-1 text-[12.5px] border border-[#CBD5E1] rounded-[4px] bg-white"
                          />
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={handleAddRange}
                      className="w-full py-2 border border-dashed border-[#E5322D]/60 text-[#E5322D] hover:bg-[#FDECEC]/60 rounded-[6px] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Range</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <label className="block text-[12.5px] font-medium text-[#374151]">
                      Split into page ranges of:
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={totalPages}
                      value={fixedSize}
                      onChange={(e) =>
                        setFixedSize(
                          Math.max(1, Math.min(totalPages, Number(e.target.value) || 1))
                        )
                      }
                      className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-[6px] text-[#1F242D]"
                    />
                    <div className="p-3 rounded-[6px] bg-[#E8F4FD] border border-[#BCE0F8] flex items-start gap-2 text-[12px] text-[#1E3A5F]">
                      <Info className="w-4 h-4 text-[#0284C7] flex-shrink-0 mt-0.5" />
                      <span>
                        This PDF will be split into files of {fixedSize}{' '}
                        {fixedSize === 1 ? 'page' : 'pages'}.
                      </span>
                    </div>
                  </div>
                )}

                <label className="flex items-center gap-2 text-[12.5px] text-[#374151] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={mergeRanges}
                    onChange={(e) => setMergeRanges(e.target.checked)}
                    className="w-4 h-4 accent-[#E5322D]"
                  />
                  <span>Merge all ranges in one PDF file</span>
                </label>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setExtractMode('all')}
                    className={`py-1.5 text-[12px] font-medium rounded-[6px] border cursor-pointer ${
                      extractMode === 'all'
                        ? 'border-[#E5322D] bg-[#FDECEC] text-[#E5322D]'
                        : 'border-[#D1D5DB] text-[#374151] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    Extract all pages
                  </button>
                  <button
                    type="button"
                    onClick={() => setExtractMode('select')}
                    className={`py-1.5 text-[12px] font-medium rounded-[6px] border cursor-pointer ${
                      extractMode === 'select'
                        ? 'border-[#E5322D] bg-[#FDECEC] text-[#E5322D]'
                        : 'border-[#D1D5DB] text-[#374151] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    Select pages
                  </button>
                </div>

                {extractMode === 'select' ? (
                  <div>
                    <label
                      htmlFor="pages-to-extract"
                      className="block text-[12px] font-medium text-[#374151] mb-1.5"
                    >
                      Pages to extract
                    </label>
                    <input
                      id="pages-to-extract"
                      type="text"
                      value={pagesInput}
                      onChange={(e) => handlePagesInputChange(e.target.value)}
                      placeholder="e.g. 1-3, 5, 7"
                      className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-[6px] text-[#1F242D]"
                    />
                    <p className="text-[11.5px] text-[#6B7280] mt-1.5">
                      Click pages on the left or type page numbers/ranges.
                    </p>
                  </div>
                ) : (
                  <div className="p-3 rounded-[6px] bg-[#E8F4FD] border border-[#BCE0F8] flex items-start gap-2 text-[12px] text-[#1E3A5F]">
                    <Info className="w-4 h-4 text-[#0284C7] flex-shrink-0 mt-0.5" />
                    <span>
                      Every page will be extracted into its own independent PDF file.
                    </span>
                  </div>
                )}

                <label className="flex items-center gap-2 text-[12.5px] text-[#374151] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={mergeExtracted}
                    onChange={(e) => setMergeExtracted(e.target.checked)}
                    className="w-4 h-4 accent-[#E5322D]"
                  />
                  <span>Merge extracted pages into one PDF</span>
                </label>
              </div>
            )}

            <div className="mt-auto pt-8">
              <div className="text-[12px] text-[#6B7280] text-center mb-3">
                Output: <span className="font-semibold text-[#1F242D]">{outputFileCount}</span>{' '}
                {outputFileCount === 1 ? 'PDF file' : 'PDF files'}
              </div>
              <button
                type="button"
                disabled={isSplitting || outputFileCount === 0}
                onClick={handleSplit}
                className="w-full py-4 px-6 bg-[#E5322D] hover:bg-[#C92520] disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] text-white text-[18px] font-semibold rounded-[10px] shadow-[0_6px_18px_rgba(229,50,45,0.22)] disabled:shadow-none flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-default"
              >
                {isSplitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Splitting...</span>
                  </>
                ) : (
                  <>
                    <span>Split PDF</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
            </div>
          </aside>
        </main>
      )}

      {/* Stage 3: Split Complete & Download */}
      {stage === 'done' && (
        <main className="flex-1 flex flex-col items-center px-6 py-14 text-center">
          <h1 className="text-[32px] md:text-[36px] font-bold text-[#1F242D] tracking-tight">
            PDF has been split!
          </h1>
          <p className="text-[13.5px] text-[#6B7280] mt-1.5">
            {outputs.length} {outputs.length === 1 ? 'file created' : 'files created'} ·{' '}
            {formatFileSize(totalOutputSize)}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={() => setStage('configure')}
              title="Back to split options"
              className="w-10 h-10 rounded-full bg-[#374151] hover:bg-[#1F242D] text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4.5 h-4.5" />
            </button>

            <button
              type="button"
              onClick={handleDownloadAll}
              className="px-10 py-4 bg-[#E5322D] hover:bg-[#C92520] text-white text-[19px] font-semibold rounded-[12px] shadow-[0_8px_22px_rgba(229,50,45,0.28)] inline-flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Download className="w-5 h-5" />
              <span>
                {outputs.length === 1
                  ? 'Download split PDF'
                  : `Download all (${outputs.length} PDFs)`}
              </span>
            </button>

            <button
              type="button"
              onClick={handleStartOver}
              title="Delete and start over"
              className="w-10 h-10 rounded-full bg-[#E5322D] hover:bg-[#C92520] text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          {/* Individual output files list */}
          <div className="mt-10 w-full max-w-[680px] bg-white border border-[#E5E7EB] rounded-[10px] divide-y divide-[#ECEEF2] text-left shadow-[0_2px_10px_rgba(15,23,42,0.05)]">
            {outputs.map((out) => (
              <div
                key={out.id}
                className="px-4 py-3 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="w-4 h-4 text-[#E5322D] flex-shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-medium text-[#1F242D] truncate">
                      {out.name}
                    </div>
                    <div className="text-[11.5px] text-[#6B7280]">
                      {out.pageCount} {out.pageCount === 1 ? 'page' : 'pages'} ·{' '}
                      {formatFileSize(out.size)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => window.open(out.url, '_blank', 'noopener,noreferrer')}
                    title="Open PDF"
                    className="p-1.5 text-[#4B5563] hover:text-[#E5322D] hover:bg-[#F3F4F6] rounded-[4px] cursor-pointer"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadOutput(out)}
                    className="px-3 py-1 bg-[#FDECEC] hover:bg-[#FAD4D4] text-[#E5322D] text-[12px] font-semibold rounded-[4px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </main>
      )}
    </div>
  );
}
