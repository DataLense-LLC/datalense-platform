import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import { PdfConvertersHeader } from './PdfConvertersHeader';
import { formatFileSize } from './pdfMerge';
import {
  buildIsolatedDocumentHtml,
  convertWordHtmlToPdf,
  parseWordFileToHtml,
  type ConvertedPdfResult,
  type PdfMarginPreset,
  type PdfOrientation,
  type PdfPageSize,
} from './pdfWord';

type ConvertStage = 'select' | 'configure' | 'done';

export function WordToPdfPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewFrameRef = useRef<HTMLIFrameElement | null>(null);

  const [stage, setStage] = useState<ConvertStage>('select');
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [docHtml, setDocHtml] = useState<string>('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [isDraggingOverPage, setIsDraggingOverPage] = useState(false);

  const [pageSize, setPageSize] = useState<PdfPageSize>('letter');
  const [orientation, setOrientation] = useState<PdfOrientation>('portrait');
  const [margin, setMargin] = useState<PdfMarginPreset>('normal');

  const [isParsing, setIsParsing] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ConvertedPdfResult | null>(null);

  const resultUrlRef = useRef<string | null>(null);
  resultUrlRef.current = result?.url ?? null;

  useEffect(() => {
    return () => {
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    };
  }, []);

  const isolatedPreviewHtml = useMemo(() => {
    if (!docHtml) return '';
    return buildIsolatedDocumentHtml(docHtml, { pageSize, orientation, margin });
  }, [docHtml, margin, orientation, pageSize]);

  const loadWordFile = async (file: File) => {
    setErrorMsg(null);
    setWarnings([]);
    setIsParsing(true);
    try {
      const parsed = await parseWordFileToHtml(file);
      if (result) URL.revokeObjectURL(result.url);
      setResult(null);
      setSourceFile(file);
      setDocHtml(parsed.html);
      setWarnings(parsed.warnings);
      setStage('configure');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to read this Word document.';
      setErrorMsg(message);
    } finally {
      setIsParsing(false);
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) await loadWordFile(file);
    event.target.value = '';
  };

  const handlePageDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingOverPage(false);
    const file = event.dataTransfer.files?.[0];
    if (file) await loadWordFile(file);
  };

  const handleConvert = async () => {
    if (!sourceFile || !docHtml) return;
    setErrorMsg(null);
    setIsConverting(true);
    try {
      if (result) URL.revokeObjectURL(result.url);
      const converted = await convertWordHtmlToPdf(docHtml, sourceFile.name, {
        pageSize,
        orientation,
        margin,
      });
      setResult(converted);
      setStage('done');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to convert document to PDF.';
      setErrorMsg(`Conversion failed: ${message}`);
    } finally {
      setIsConverting(false);
    }
  };

  const handleDownload = () => {
    if (!result) return;
    const link = document.createElement('a');
    link.href = result.url;
    link.download = result.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handlePrintVectorPdf = () => {
    const frameWindow = previewFrameRef.current?.contentWindow;
    if (!frameWindow) return;
    frameWindow.focus();
    frameWindow.print();
  };

  const handleStartOver = () => {
    if (result) URL.revokeObjectURL(result.url);
    setResult(null);
    setSourceFile(null);
    setDocHtml('');
    setWarnings([]);
    setErrorMsg(null);
    setStage('select');
  };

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
        accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Select Word document"
      />

      <PdfConvertersHeader active="word-to-pdf" />

      {isDraggingOverPage && (
        <div className="fixed inset-0 z-50 bg-[#3B73C5]/10 border-4 border-dashed border-[#3B73C5] pointer-events-none flex items-center justify-center">
          <div className="bg-white px-8 py-5 rounded-xl shadow-xl text-[#2B579A] font-semibold text-[20px]">
            Drop your Word (.docx) file here
          </div>
        </div>
      )}

      {/* Stage 1: Select Word Document */}
      {stage === 'select' && (
        <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
          <h1 className="text-[40px] md:text-[46px] font-bold text-[#1F242D] tracking-tight">
            Convert Word to PDF
          </h1>
          <p className="text-[19px] text-[#4B5563] mt-2 mb-8 max-w-[640px]">
            Make DOCX documents easy to read and share by converting them to PDF right in your browser.
          </p>

          <button
            type="button"
            disabled={isParsing}
            onClick={() => fileInputRef.current?.click()}
            className="px-12 py-5 bg-[#2B579A] hover:bg-[#1E4074] disabled:opacity-60 text-white text-[22px] font-semibold rounded-[12px] shadow-[0_8px_22px_rgba(43,87,154,0.28)] inline-flex items-center gap-2.5 transition-colors cursor-pointer"
          >
            {isParsing && <Loader2 className="w-5 h-5 animate-spin" />}
            <span>{isParsing ? 'Reading Word file...' : 'Select Word file'}</span>
          </button>

          <p className="text-[14px] text-[#6B7280] mt-3.5">
            or drop a .docx file here
          </p>

          {errorMsg && (
            <div className="mt-6 max-w-[540px] px-4 py-2.5 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[13px] rounded-[6px]">
              {errorMsg}
            </div>
          )}
        </main>
      )}

      {/* Stage 2: Preview & Convert */}
      {stage === 'configure' && sourceFile && (
        <main className="flex-1 flex flex-col lg:flex-row min-h-[calc(100vh-60px)]">
          {/* Left Isolated Live Document Preview */}
          <div className="flex-1 px-6 lg:px-10 py-8 overflow-auto flex flex-col items-center">
            <div className="w-full max-w-[820px] mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-5 h-5 text-[#2B579A] flex-shrink-0" />
                <span className="text-[14px] font-semibold text-[#1F242D] truncate">
                  {sourceFile.name}
                </span>
                <span className="text-[12.5px] text-[#6B7280] flex-shrink-0">
                  {formatFileSize(sourceFile.size)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-[12.5px] font-medium text-[#2B579A] hover:underline cursor-pointer"
              >
                Replace file
              </button>
            </div>

            {errorMsg && (
              <div className="w-full max-w-[820px] mb-5 px-4 py-2.5 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[13px] rounded-[6px] flex items-center justify-between gap-3">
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

            <div className="w-full max-w-[820px] bg-white rounded-[8px] border border-[#DCE1E7] shadow-[0_6px_24px_rgba(15,23,42,0.08)] overflow-hidden p-4 sm:p-8">
              <iframe
                ref={previewFrameRef}
                title="Word document preview"
                srcDoc={isolatedPreviewHtml}
                className="w-full min-h-[640px] border-0 bg-white block"
              />
            </div>

            {warnings.length > 0 && (
              <div className="w-full max-w-[820px] mt-4 p-3 rounded-[6px] bg-[#FEFCE8] border border-[#FEF08A] text-[12px] text-[#854D0E]">
                Some complex Word features were simplified during browser preview.
              </div>
            )}
          </div>

          {/* Right Conversion Options Sidebar */}
          <aside className="w-full lg:w-[340px] bg-white border-t lg:border-t-0 lg:border-l border-[#E5E7EB] p-6 flex flex-col flex-shrink-0">
            <h1 className="text-[24px] font-bold text-[#1F242D] text-center pb-5 border-b border-[#E5E7EB]">
              Word to PDF
            </h1>

            <div className="mt-5 p-3.5 rounded-[8px] bg-[#EBF3FC] border border-[#C6DCF4] flex items-start gap-2.5 text-[12.5px] text-[#1E3A5F] leading-relaxed">
              <Info className="w-4 h-4 text-[#2B579A] flex-shrink-0 mt-0.5" />
              <span>
                Conversion runs privately in your browser. Files never leave your device.
              </span>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <span className="block text-[12px] font-semibold text-[#374151] mb-1.5">
                  Page size
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(['letter', 'a4'] as PdfPageSize[]).map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setPageSize(size)}
                      className={`py-2 text-[12.5px] font-medium rounded-[6px] border cursor-pointer uppercase ${
                        pageSize === size
                          ? 'border-[#2B579A] bg-[#EBF3FC] text-[#2B579A]'
                          : 'border-[#D1D5DB] text-[#374151] hover:bg-[#F9FAFB]'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[12px] font-semibold text-[#374151] mb-1.5">
                  Orientation
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(['portrait', 'landscape'] as PdfOrientation[]).map((orient) => (
                    <button
                      key={orient}
                      type="button"
                      onClick={() => setOrientation(orient)}
                      className={`py-2 text-[12.5px] font-medium rounded-[6px] border cursor-pointer capitalize ${
                        orientation === orient
                          ? 'border-[#2B579A] bg-[#EBF3FC] text-[#2B579A]'
                          : 'border-[#D1D5DB] text-[#374151] hover:bg-[#F9FAFB]'
                      }`}
                    >
                      {orient}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[12px] font-semibold text-[#374151] mb-1.5">
                  Margins
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['narrow', 'normal', 'wide'] as PdfMarginPreset[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMargin(m)}
                      className={`py-2 text-[12px] font-medium rounded-[6px] border cursor-pointer capitalize ${
                        margin === m
                          ? 'border-[#2B579A] bg-[#EBF3FC] text-[#2B579A]'
                          : 'border-[#D1D5DB] text-[#374151] hover:bg-[#F9FAFB]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-auto pt-8 space-y-2.5">
              <button
                type="button"
                disabled={isConverting}
                onClick={handleConvert}
                className="w-full py-4 px-6 bg-[#2B579A] hover:bg-[#1E4074] disabled:opacity-60 text-white text-[18px] font-semibold rounded-[10px] shadow-[0_6px_18px_rgba(43,87,154,0.22)] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {isConverting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Converting...</span>
                  </>
                ) : (
                  <>
                    <span>Convert to PDF</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handlePrintVectorPdf}
                className="w-full py-2.5 px-4 border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#374151] text-[13px] font-medium rounded-[8px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print / Save selectable PDF</span>
              </button>
            </div>
          </aside>
        </main>
      )}

      {/* Stage 3: Converted & Download */}
      {stage === 'done' && result && (
        <main className="flex-1 flex flex-col items-center px-6 py-16 text-center">
          <h1 className="text-[32px] md:text-[36px] font-bold text-[#1F242D] tracking-tight">
            Your Word file has been converted to PDF!
          </h1>
          <p className="text-[13.5px] text-[#6B7280] mt-1.5">
            {result.name} · {result.pageCount}{' '}
            {result.pageCount === 1 ? 'page' : 'pages'} · {formatFileSize(result.size)}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={() => setStage('configure')}
              title="Back to conversion settings"
              className="w-10 h-10 rounded-full bg-[#374151] hover:bg-[#1F242D] text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4.5 h-4.5" />
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="px-10 py-4 bg-[#2B579A] hover:bg-[#1E4074] text-white text-[19px] font-semibold rounded-[12px] shadow-[0_8px_22px_rgba(43,87,154,0.28)] inline-flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Download className="w-5 h-5" />
              <span>Download PDF</span>
            </button>

            <button
              type="button"
              onClick={() => window.open(result.url, '_blank', 'noopener,noreferrer')}
              title="Open PDF in new tab"
              className="w-10 h-10 rounded-full bg-[#2B579A] hover:bg-[#1E4074] text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleStartOver}
              title="Convert another document"
              className="w-10 h-10 rounded-full bg-[#E5322D] hover:bg-[#C92520] text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </main>
      )}
    </div>
  );
}
