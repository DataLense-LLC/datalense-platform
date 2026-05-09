import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  ArrowDownAZ,
  ArrowLeft,
  ArrowRight,
  ArrowUpZA,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Hash,
  Info,
  Loader2,
  Lock,
  Minimize2,
  Plus,
  RotateCw,
  Scissors,
  Stamp,
  Trash2,
  X,
} from 'lucide-react';
import { PdfConvertersHeader } from './PdfConvertersHeader';
import {
  formatFileSize,
  inspectPdfFile,
  mergePdfFiles,
  type PdfUploadItem,
} from './pdfMerge';

type MergeStage = 'select' | 'arrange' | 'done';

const CONTINUE_TOOLS = [
  { label: 'Compress PDF', icon: Minimize2, color: 'text-[#6FA83C]', bg: 'bg-[#EEF7E6]' },
  { label: 'Split PDF', icon: Scissors, color: 'text-[#E5322D]', bg: 'bg-[#FDECEC]' },
  { label: 'Add page numbers', icon: Hash, color: 'text-[#9B4DA3]', bg: 'bg-[#F5ECF7]' },
  { label: 'Add watermark', icon: Stamp, color: 'text-[#9B4DA3]', bg: 'bg-[#F5ECF7]' },
  { label: 'Rotate PDF', icon: RotateCw, color: 'text-[#9B4DA3]', bg: 'bg-[#F5ECF7]' },
  { label: 'Protect PDF', icon: Lock, color: 'text-[#3B73C5]', bg: 'bg-[#EAF1FB]' },
];

export function MergePdfPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [items, setItems] = useState<PdfUploadItem[]>([]);
  const [stage, setStage] = useState<MergeStage>('select');
  const [isDraggingOverPage, setIsDraggingOverPage] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [outputName, setOutputName] = useState('merged.pdf');
  const [isMerging, setIsMerging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mergedUrl, setMergedUrl] = useState<string | null>(null);
  const [mergedSize, setMergedSize] = useState<number>(0);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const mergedUrlRef = useRef(mergedUrl);
  mergedUrlRef.current = mergedUrl;

  useEffect(() => {
    return () => {
      itemsRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      if (mergedUrlRef.current) URL.revokeObjectURL(mergedUrlRef.current);
    };
  }, []);

  const addFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter(
      (file) =>
        file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    );
    if (files.length === 0) {
      setErrorMsg('Please select one or more valid PDF files.');
      return;
    }

    setErrorMsg(null);
    const inspected = await Promise.all(files.map((file) => inspectPdfFile(file)));
    setItems((prev) => [...prev, ...inspected]);
    setStage('arrange');
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      await addFiles(files);
    }
    event.target.value = '';
  };

  const handlePageDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingOverPage(false);
    if (draggedId) return; // internal reorder
    if (event.dataTransfer.files?.length > 0) {
      await addFiles(event.dataTransfer.files);
    }
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      const next = prev.filter((item) => item.id !== id);
      if (next.length === 0) setStage('select');
      return next;
    });
  };

  const handleSortToggle = () => {
    const nextAsc = !sortAsc;
    setSortAsc(nextAsc);
    setItems((prev) =>
      [...prev].sort((a, b) =>
        nextAsc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)
      )
    );
  };

  const handleReorderDrop = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDropTargetId(null);
      return;
    }
    setItems((prev) => {
      const fromIndex = prev.findIndex((i) => i.id === draggedId);
      const toIndex = prev.findIndex((i) => i.id === targetId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
    setDraggedId(null);
    setDropTargetId(null);
  };

  const handleMerge = async () => {
    if (items.length < 2) {
      setErrorMsg('Add at least 2 PDF files to merge them together.');
      return;
    }

    setErrorMsg(null);
    setIsMerging(true);
    try {
      const blob = await mergePdfFiles(items);
      if (mergedUrl) URL.revokeObjectURL(mergedUrl);
      const url = URL.createObjectURL(blob);
      setMergedUrl(url);
      setMergedSize(blob.size);
      setStage('done');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not merge the selected PDFs.';
      setErrorMsg(`Merge failed: ${message}`);
    } finally {
      setIsMerging(false);
    }
  };

  const handleDownload = () => {
    if (!mergedUrl) return;
    const fileName = outputName.trim().toLowerCase().endsWith('.pdf')
      ? outputName.trim()
      : `${outputName.trim() || 'merged'}.pdf`;
    const link = document.createElement('a');
    link.href = mergedUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleStartOver = () => {
    items.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    if (mergedUrl) URL.revokeObjectURL(mergedUrl);
    setItems([]);
    setMergedUrl(null);
    setMergedSize(0);
    setErrorMsg(null);
    setStage('select');
  };

  return (
    <div
      className="min-h-screen bg-[#F5F5FA] flex flex-col"
      onDragOver={(e) => {
        if (!draggedId) {
          e.preventDefault();
          setIsDraggingOverPage(true);
        }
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
        multiple
        onChange={handleFileChange}
        className="hidden"
        aria-label="Select PDF files"
      />

      <PdfConvertersHeader active="merge" />

      {/* Drag Overlay */}
      {isDraggingOverPage && !draggedId && (
        <div className="fixed inset-0 z-50 bg-[#E5322D]/10 border-4 border-dashed border-[#E5322D] pointer-events-none flex items-center justify-center">
          <div className="bg-white px-8 py-5 rounded-xl shadow-xl text-[#E5322D] font-semibold text-[20px]">
            Drop PDF files here to add them
          </div>
        </div>
      )}

      {/* Stage 1: Empty Select PDFs (Template 3) */}
      {stage === 'select' && (
        <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
          <h1 className="text-[40px] md:text-[46px] font-bold text-[#1F242D] tracking-tight">
            Merge PDF files
          </h1>
          <p className="text-[19px] text-[#4B5563] mt-2 mb-8 max-w-[620px]">
            Combine PDFs in the order you want with the easiest PDF merger available.
          </p>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-12 py-5 bg-[#E5322D] hover:bg-[#C92520] text-white text-[22px] font-semibold rounded-[12px] shadow-[0_8px_22px_rgba(229,50,45,0.28)] transition-colors cursor-pointer"
          >
            Select PDF files
          </button>

          <p className="text-[14px] text-[#6B7280] mt-3.5">or drop PDFs here</p>

          {errorMsg && (
            <div className="mt-6 px-4 py-2.5 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[13px] rounded-[6px]">
              {errorMsg}
            </div>
          )}
        </main>
      )}

      {/* Stage 2: Arrange & Merge (Template 4) */}
      {stage === 'arrange' && (
        <main className="flex-1 flex flex-col lg:flex-row min-h-[calc(100vh-60px)]">
          {/* Left PDF Cards Canvas */}
          <div className="flex-1 relative px-8 py-10 overflow-auto">
            {errorMsg && (
              <div className="mb-6 max-w-[640px] mx-auto px-4 py-2.5 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[13px] rounded-[6px] flex items-center justify-between gap-3">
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

            <div className="flex flex-wrap items-start justify-center gap-5 max-w-[960px] mx-auto pr-0 lg:pr-14">
              {items.map((item, idx) => {
                const isTarget = dropTargetId === item.id && draggedId !== item.id;
                return (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={() => setDraggedId(item.id)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDropTargetId(item.id);
                    }}
                    onDragLeave={() => setDropTargetId(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleReorderDrop(item.id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDropTargetId(null);
                    }}
                    className={`group w-[196px] bg-white rounded-[8px] border shadow-[0_2px_10px_rgba(15,23,42,0.08)] p-3 flex flex-col items-center cursor-grab active:cursor-grabbing transition-all relative ${
                      isTarget
                        ? 'border-[#E5322D] ring-2 ring-[#E5322D]/25 scale-[1.02]'
                        : draggedId === item.id
                          ? 'opacity-50 border-[#CBD5E1]'
                          : 'border-[#E5E7EB] hover:border-[#9CA3AF]'
                    }`}
                  >
                    {/* Order badge */}
                    <span className="absolute top-2 left-2 z-10 w-5 h-5 rounded-full bg-[#1F242D]/80 text-white text-[10.5px] font-semibold flex items-center justify-center">
                      {idx + 1}
                    </span>

                    {/* Remove button */}
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.id)}
                      title={`Remove ${item.name}`}
                      className="absolute top-2 right-2 z-10 w-6 h-6 rounded-full bg-white/95 border border-[#D1D5DB] text-[#6B7280] hover:text-[#E5322D] hover:border-[#E5322D] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>

                    {/* PDF First-Page Preview */}
                    <div className="w-full h-[210px] rounded-[4px] border border-[#E5E7EB] bg-[#F8FAFC] overflow-hidden relative flex items-center justify-center pointer-events-none">
                      <object
                        data={`${item.previewUrl}#page=1&toolbar=0&navpanes=0&scrollbar=0`}
                        type="application/pdf"
                        className="w-full h-full pointer-events-none"
                      >
                        <div className="flex flex-col items-center justify-center text-[#9CA3AF] gap-2 p-4 text-center">
                          <FileText className="w-10 h-10 text-[#E5322D]/70" />
                          <span className="text-[11px]">PDF Preview</span>
                        </div>
                      </object>
                    </div>

                    {/* File metadata */}
                    <div className="w-full mt-2.5 text-center">
                      <p
                        title={item.name}
                        className="text-[12.5px] font-medium text-[#1F242D] truncate"
                      >
                        {item.name}
                      </p>
                      <p className="text-[11px] text-[#6B7280] mt-0.5">
                        {item.pageCount !== null ? `${item.pageCount} pg · ` : ''}
                        {formatFileSize(item.size)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Floating Add + Sort Controls matching Template 4 */}
            <div className="fixed lg:absolute right-6 top-24 lg:top-10 flex flex-col items-center gap-3 z-20">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Add more PDF files"
                className="relative w-12 h-12 rounded-full bg-[#E5322D] hover:bg-[#C92520] text-white shadow-lg flex items-center justify-center transition-colors cursor-pointer"
              >
                <Plus className="w-6 h-6" />
                <span className="absolute -top-1 -left-1 w-5 h-5 rounded-full bg-[#1F242D] text-white text-[11px] font-bold flex items-center justify-center border-2 border-[#F5F5FA]">
                  {items.length}
                </span>
              </button>

              <button
                type="button"
                onClick={handleSortToggle}
                title={sortAsc ? 'Sort Z–A' : 'Sort A–Z'}
                className="w-10 h-10 rounded-full bg-white hover:bg-[#F3F4F6] text-[#1F242D] border border-[#D1D5DB] shadow flex items-center justify-center transition-colors cursor-pointer"
              >
                {sortAsc ? (
                  <ArrowDownAZ className="w-4.5 h-4.5" />
                ) : (
                  <ArrowUpZA className="w-4.5 h-4.5" />
                )}
              </button>
            </div>
          </div>

          {/* Right Action Sidebar */}
          <aside className="w-full lg:w-[330px] bg-white border-t lg:border-t-0 lg:border-l border-[#E5E7EB] p-6 flex flex-col flex-shrink-0">
            <h1 className="text-[24px] font-bold text-[#1F242D] text-center pb-5 border-b border-[#E5E7EB]">
              Merge PDF
            </h1>

            <div className="mt-5 p-4 rounded-[8px] bg-[#E8F4FD] border border-[#BCE0F8] flex items-start gap-2.5 text-[13px] text-[#1E3A5F] leading-relaxed">
              <Info className="w-4 h-4 text-[#0284C7] flex-shrink-0 mt-0.5" />
              <span>
                To change the order of your PDFs, drag and drop the files as you want.
              </span>
            </div>

            <div className="mt-5">
              <label
                htmlFor="merged-filename"
                className="block text-[12px] font-semibold text-[#374151] mb-1.5"
              >
                Output filename
              </label>
              <input
                id="merged-filename"
                type="text"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                placeholder="merged.pdf"
                className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-[6px] text-[#1F242D] focus:outline-none focus:border-[#E5322D]"
              />
            </div>

            <div className="mt-4 text-[12.5px] text-[#6B7280] flex items-center justify-between">
              <span>Files selected</span>
              <span className="font-semibold text-[#1F242D] tabular-nums">
                {items.length}
              </span>
            </div>

            <div className="mt-auto pt-8">
              <button
                type="button"
                disabled={isMerging || items.length < 2}
                onClick={handleMerge}
                className="w-full py-4 px-6 bg-[#E5322D] hover:bg-[#C92520] disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] text-white text-[18px] font-semibold rounded-[10px] shadow-[0_6px_18px_rgba(229,50,45,0.22)] disabled:shadow-none flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-default"
              >
                {isMerging ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Merging...</span>
                  </>
                ) : (
                  <>
                    <span>Merge PDF</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
              {items.length < 2 && (
                <p className="text-[11.5px] text-[#9CA3AF] text-center mt-2">
                  Add at least one more PDF to merge.
                </p>
              )}
            </div>
          </aside>
        </main>
      )}

      {/* Stage 3: Merged & Download (Template 2) */}
      {stage === 'done' && (
        <main className="flex-1 flex flex-col items-center px-6 py-14 text-center">
          <h1 className="text-[32px] md:text-[36px] font-bold text-[#1F242D] tracking-tight">
            PDFs have been merged!
          </h1>
          <p className="text-[13.5px] text-[#6B7280] mt-1.5">
            {items.length} files combined · {formatFileSize(mergedSize)}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={() => setStage('arrange')}
              title="Back to file order"
              className="w-10 h-10 rounded-full bg-[#374151] hover:bg-[#1F242D] text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4.5 h-4.5" />
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="px-10 py-4.5 bg-[#E5322D] hover:bg-[#C92520] text-white text-[20px] font-semibold rounded-[12px] shadow-[0_8px_22px_rgba(229,50,45,0.28)] inline-flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Download className="w-5.5 h-5.5" />
              <span>Download merged PDF</span>
            </button>

            <div className="flex items-center gap-2">
              {mergedUrl && (
                <button
                  type="button"
                  onClick={() => window.open(mergedUrl, '_blank', 'noopener,noreferrer')}
                  title="Open merged PDF in new tab"
                  className="w-10 h-10 rounded-full bg-[#E5322D] hover:bg-[#C92520] text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ExternalLink className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={handleStartOver}
                title="Delete and start over"
                className="w-10 h-10 rounded-full bg-[#E5322D] hover:bg-[#C92520] text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </main>
      )}
    </div>
  );
}
