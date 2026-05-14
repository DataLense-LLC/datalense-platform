import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  FileText,
  Info,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { PdfConvertersHeader } from './PdfConvertersHeader';
import { formatFileSize } from './pdfMerge';
import {
  buildDocxFromExtracted,
  extractPdfContent,
  type ConvertedWordResult,
  type ExtractedPdfDocument,
} from './pdfToWord';

type ConvertStage = 'select' | 'configure' | 'done';

export function PdfToWordPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [stage, setStage] = useState<ConvertStage>('select');
  const [extracted, setExtracted] = useState<ExtractedPdfDocument | null>(null);
  const [isDraggingOverPage, setIsDraggingOverPage] = useState(false);

  const [keepPageBreaks, setKeepPageBreaks] = useState(true);
  const [detectHeadings, setDetectHeadings] = useState(true);
  const [outputName, setOutputName] = useState('');

  const [isReading, setIsReading] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ConvertedWordResult | null>(null);

  const resultUrlRef = useRef<string | null>(null);
  resultUrlRef.current = result?.url ?? null;

  useEffect(() => {
    return () => {
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    };
  }, []);

  const loadPdfFile = async (file: File) => {
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('Please select a valid PDF file.');
      return;
    }

    setErrorMsg(null);
    setIsReading(true);
    try {
      const parsed = await extractPdfContent(file);
      if (result) URL.revokeObjectURL(result.url);
      setResult(null);
      setExtracted(parsed);
      setOutputName(`${file.name.replace(/\.pdf$/i, '') || 'document'}.docx`);
      setStage('configure');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to read this PDF file.';
      setErrorMsg(`Could not extract text: ${message}`);
    } finally {
      setIsReading(false);
    }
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

  const handleConvert = async () => {
    if (!extracted) return;
    setErrorMsg(null);
    setIsConverting(true);
    try {
      if (result) URL.revokeObjectURL(result.url);
      const converted = await buildDocxFromExtracted(extracted, {
        keepPageBreaks,
        detectHeadings,
        outputName,
      });
      setResult(converted);
      setStage('done');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to create Word document.';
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

  const handleStartOver = () => {
    if (result) URL.revokeObjectURL(result.url);
    setResult(null);
    setExtracted(null);
    setErrorMsg(null);
    setOutputName('');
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
        accept="application/pdf,.pdf"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Select PDF file to convert to Word"
      />

      <PdfConvertersHeader active="pdf-to-word" />

      {isDraggingOverPage && (
        <div className="fixed inset-0 z-50 bg-[#3B73C5]/10 border-4 border-dashed border-[#3B73C5] pointer-events-none flex items-center justify-center">
          <div className="bg-white px-8 py-5 rounded-xl shadow-xl text-[#2B579A] font-semibold text-[20px]">
            Drop your PDF file here
          </div>
        </div>
      )}

      {/* Stage 1: Select PDF */}
      {stage === 'select' && (
        <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
          <h1 className="text-[40px] md:text-[46px] font-bold text-[#1F242D] tracking-tight">
            Convert PDF to Word
          </h1>
          <p className="text-[19px] text-[#4B5563] mt-2 mb-8 max-w-[640px]">
            Extract text, headings, and reading order from PDFs into an editable Word (.docx) file directly in your browser.
          </p>

          <button
            type="button"
            disabled={isReading}
            onClick={() => fileInputRef.current?.click()}
            className="px-12 py-5 bg-[#2B579A] hover:bg-[#1E4074] disabled:opacity-60 text-white text-[22px] font-semibold rounded-[12px] shadow-[0_8px_22px_rgba(43,87,154,0.28)] inline-flex items-center gap-2.5 transition-colors cursor-pointer"
          >
            {isReading && <Loader2 className="w-5 h-5 animate-spin" />}
            <span>{isReading ? 'Extracting text...' : 'Select PDF file'}</span>
          </button>

          <p className="text-[14px] text-[#6B7280] mt-3.5">or drop PDF here</p>

          {errorMsg && (
            <div className="mt-6 max-w-[540px] px-4 py-2.5 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[13px] rounded-[6px]">
              {errorMsg}
            </div>
          )}
        </main>
      )}

      {/* Stage 2: Preview & Configure */}
      {stage === 'configure' && extracted && (
        <main className="flex-1 flex flex-col lg:flex-row min-h-[calc(100vh-60px)]">
          {/* Left Extracted Text Preview */}
          <div className="flex-1 px-6 lg:px-10 py-8 overflow-auto flex flex-col items-center">
            <div className="w-full max-w-[820px] mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-5 h-5 text-[#2B579A] flex-shrink-0" />
                <span className="text-[14px] font-semibold text-[#1F242D] truncate">
                  {extracted.fileName}
                </span>
                <span className="text-[12.5px] text-[#6B7280] flex-shrink-0">
                  {extracted.pageCount} {extracted.pageCount === 1 ? 'page' : 'pages'} ·{' '}
                  {extracted.totalWords.toLocaleString()} words ·{' '}
                  {formatFileSize(extracted.fileSize)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-[12.5px] font-medium text-[#2B579A] hover:underline cursor-pointer"
              >
                Replace PDF
              </button>
            </div>

            {extracted.totalWords === 0 && (
              <div className="w-full max-w-[820px] mb-5 px-4 py-3 bg-[#FEFCE8] border border-[#FEF08A] text-[#854D0E] text-[13px] rounded-[6px]">
                No selectable text layer was detected in this PDF (it may be a scanned image). The generated `.docx` file will note blank pages.
              </div>
            )}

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

            <div className="w-full max-w-[820px] space-y-5">
              {extracted.pages.map((page) => (
                <div
                  key={page.pageNumber}
                  className="bg-white rounded-[8px] border border-[#DCE1E7] shadow-[0_4px_16px_rgba(15,23,42,0.06)] p-6 sm:p-8"
                >
                  <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#ECEEF2] text-[11.5px] text-[#6B7280]">
                    <span className="font-semibold uppercase tracking-wide">
                      Page {page.pageNumber}
                    </span>
                    <span>{page.wordCount} words</span>
                  </div>

                  {page.lines.length === 0 ? (
                    <p className="text-[13px] italic text-[#9CA3AF]">
                      No selectable text found on this page.
                    </p>
                  ) : (
                    <div className="space-y-1.5 text-[#1F242D]">
                      {page.lines.map((line, idx) => {
                        if (detectHeadings && line.isHeading === 'h1') {
                          return (
                            <h2
                              key={idx}
                              className="text-[20px] font-bold text-[#111827] pt-2"
                            >
                              {line.text}
                            </h2>
                          );
                        }
                        if (detectHeadings && line.isHeading === 'h2') {
                          return (
                            <h3
                              key={idx}
                              className="text-[16px] font-bold text-[#1F2937] pt-1.5"
                            >
                              {line.text}
                            </h3>
                          );
                        }
                        return (
                          <p
                            key={idx}
                            className={`text-[13.5px] leading-relaxed ${
                              line.isBold ? 'font-semibold' : ''
                            } ${line.isItalic ? 'italic' : ''}`}
                          >
                            {line.text}
                          </p>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Right Options Sidebar */}
          <aside className="w-full lg:w-[340px] bg-white border-t lg:border-t-0 lg:border-l border-[#E5E7EB] p-6 flex flex-col flex-shrink-0">
            <h1 className="text-[24px] font-bold text-[#1F242D] text-center pb-5 border-b border-[#E5E7EB]">
              PDF to Word
            </h1>

            <div className="mt-5 p-3.5 rounded-[8px] bg-[#EBF3FC] border border-[#C6DCF4] flex items-start gap-2.5 text-[12.5px] text-[#1E3A5F] leading-relaxed">
              <Info className="w-4 h-4 text-[#2B579A] flex-shrink-0 mt-0.5" />
              <span>
                Text extraction runs privately in your browser and produces an editable `.docx` file.
              </span>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="docx-filename"
                  className="block text-[12px] font-semibold text-[#374151] mb-1.5"
                >
                  Output filename
                </label>
                <input
                  id="docx-filename"
                  type="text"
                  value={outputName}
                  onChange={(e) => setOutputName(e.target.value)}
                  placeholder="document.docx"
                  className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-[6px] text-[#1F242D] focus:outline-none focus:border-[#2B579A]"
                />
              </div>

              <label className="flex items-center gap-2.5 text-[13px] text-[#374151] cursor-pointer">
                <input
                  type="checkbox"
                  checked={detectHeadings}
                  onChange={(e) => setDetectHeadings(e.target.checked)}
                  className="w-4 h-4 accent-[#2B579A]"
                />
                <span>Detect headings from font size</span>
              </label>

              <label className="flex items-center gap-2.5 text-[13px] text-[#374151] cursor-pointer">
                <input
                  type="checkbox"
                  checked={keepPageBreaks}
                  onChange={(e) => setKeepPageBreaks(e.target.checked)}
                  className="w-4 h-4 accent-[#2B579A]"
                />
                <span>Keep page breaks between pages</span>
              </label>
            </div>

            <div className="mt-auto pt-8">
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
                    <span>Convert to Word</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
            </div>
          </aside>
        </main>
      )}

      {/* Stage 3: Converted & Download */}
      {stage === 'done' && result && (
        <main className="flex-1 flex flex-col items-center px-6 py-16 text-center">
          <h1 className="text-[32px] md:text-[36px] font-bold text-[#1F242D] tracking-tight">
            Your PDF has been converted to Word!
          </h1>
          <p className="text-[13.5px] text-[#6B7280] mt-1.5">
            {result.name} · {result.pageCount}{' '}
            {result.pageCount === 1 ? 'page' : 'pages'} ·{' '}
            {result.wordCount.toLocaleString()} words · {formatFileSize(result.size)}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={() => setStage('configure')}
              title="Back to options"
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
              <span>Download DOCX</span>
            </button>

            <button
              type="button"
              onClick={handleStartOver}
              title="Convert another PDF"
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
