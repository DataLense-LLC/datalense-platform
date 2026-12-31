import { useNavigate } from 'react-router';
import { FileStack } from 'lucide-react';

interface PdfConvertersHeaderProps {
  active?: 'home' | 'merge' | 'split' | 'pdf-to-word' | 'word-to-pdf';
}

export function PdfConvertersHeader({ active = 'home' }: PdfConvertersHeaderProps) {
  const navigate = useNavigate();

  return (
    <header className="h-[60px] bg-white border-b border-gray-200 px-6 lg:px-10 flex items-center justify-between gap-6 sticky top-0 z-30">
      <div className="flex items-center gap-8 min-w-0">
        {/* Brand back to Home */}
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex items-center gap-2 cursor-pointer hover:opacity-85 transition-opacity flex-shrink-0"
        >
          <div className="w-7 h-7 bg-[#1E3A8A] rounded flex items-center justify-center">
            <img src={`${import.meta.env.BASE_URL}logo-512.png`} alt="DataLense logo" className="h-7 w-7" />
          </div>
          <span className="text-[18px] font-semibold text-[#1E3A8A]">DataLense</span>
          <span className="text-[11px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#FEE2E2] text-[#E5322D] inline-flex items-center gap-1">
            <FileStack className="w-3 h-3" />
            PDF
          </span>
        </button>

        <nav className="hidden sm:flex items-center gap-6 text-[12.5px] font-semibold tracking-wide">
          <button
            type="button"
            onClick={() => navigate('/pdf-converters/merge')}
            className={`cursor-pointer transition-colors ${
              active === 'merge'
                ? 'text-[#E5322D]'
                : 'text-[#374151] hover:text-[#E5322D]'
            }`}
          >
            MERGE PDF
          </button>
          <button
            type="button"
            onClick={() => navigate('/pdf-converters/split')}
            className={`cursor-pointer transition-colors ${
              active === 'split'
                ? 'text-[#E5322D]'
                : 'text-[#374151] hover:text-[#E5322D]'
            }`}
          >
            SPLIT PDF
          </button>
          <button
            type="button"
            onClick={() => navigate('/pdf-converters/pdf-to-word')}
            className={`cursor-pointer transition-colors ${
              active === 'pdf-to-word'
                ? 'text-[#2B579A]'
                : 'text-[#374151] hover:text-[#2B579A]'
            }`}
          >
            PDF TO WORD
          </button>
          <button
            type="button"
            onClick={() => navigate('/pdf-converters/word-to-pdf')}
            className={`cursor-pointer transition-colors ${
              active === 'word-to-pdf'
                ? 'text-[#2B579A]'
                : 'text-[#374151] hover:text-[#2B579A]'
            }`}
          >
            WORD TO PDF
          </button>
          <button
            type="button"
            onClick={() => navigate('/pdf-converters')}
            className={`cursor-pointer transition-colors ${
              active === 'home'
                ? 'text-[#E5322D]'
                : 'text-[#374151] hover:text-[#E5322D]'
            }`}
          >
            ALL PDF TOOLS
          </button>
        </nav>
      </div>

      <div className="flex items-center gap-3 flex-shrink-0">
        <button
          type="button"
          onClick={() => navigate('/workspace')}
          className="text-[13px] font-medium text-[#374151] hover:text-[#1E3A8A] transition-colors cursor-pointer"
        >
          Workspace
        </button>
      </div>
    </header>
  );
}
