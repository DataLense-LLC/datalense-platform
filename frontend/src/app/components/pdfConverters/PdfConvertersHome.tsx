import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  FileSpreadsheet,
  FileText,
  Layers,
  Minimize2,
  PenTool,
  Presentation,
  Scissors,
} from 'lucide-react';
import { PdfConvertersHeader } from './PdfConvertersHeader';

type ToolCategory =
  | 'All'
  | 'Organize PDF'
  | 'Optimize PDF'
  | 'Convert PDF'
  | 'Edit PDF';

interface PdfToolCard {
  id: string;
  title: string;
  description: string;
  category: Exclude<ToolCategory, 'All'>;
  route?: string;
  iconBg: string;
  iconColor: string;
  icon: React.ComponentType<{ className?: string }>;
  available: boolean;
}

const CATEGORIES: ToolCategory[] = [
  'All',
  'Organize PDF',
  'Optimize PDF',
  'Convert PDF',
  'Edit PDF',
];

const PDF_TOOLS: PdfToolCard[] = [
  {
    id: 'merge-pdf',
    title: 'Merge PDF',
    description:
      'Combine PDFs in the order you want with the easiest PDF merger available.',
    category: 'Organize PDF',
    route: '/pdf-converters/merge',
    iconBg: 'bg-[#FDECEC]',
    iconColor: 'text-[#E5322D]',
    icon: Layers,
    available: true,
  },
  {
    id: 'split-pdf',
    title: 'Split PDF',
    description:
      'Separate one page or a whole set for easy conversion into independent PDF files.',
    category: 'Organize PDF',
    route: '/pdf-converters/split',
    iconBg: 'bg-[#FDECEC]',
    iconColor: 'text-[#E5322D]',
    icon: Scissors,
    available: true,
  },
  {
    id: 'compress-pdf',
    title: 'Compress PDF',
    description: 'Reduce file size while optimizing for maximal PDF quality.',
    category: 'Optimize PDF',
    iconBg: 'bg-[#EEF7E6]',
    iconColor: 'text-[#6FA83C]',
    icon: Minimize2,
    available: false,
  },
  {
    id: 'pdf-to-word',
    title: 'PDF to Word',
    description:
      'Easily convert your PDF files into easy to edit DOC and DOCX documents.',
    category: 'Convert PDF',
    route: '/pdf-converters/pdf-to-word',
    iconBg: 'bg-[#EAF1FB]',
    iconColor: 'text-[#3B73C5]',
    icon: FileText,
    available: true,
  },
  {
    id: 'pdf-to-ppt',
    title: 'PDF to PowerPoint',
    description:
      'Turn your PDF files into easy to edit PPT and PPTX slideshows.',
    category: 'Convert PDF',
    iconBg: 'bg-[#FDEEE9]',
    iconColor: 'text-[#DF6747]',
    icon: Presentation,
    available: false,
  },
  {
    id: 'pdf-to-excel',
    title: 'PDF to Excel',
    description:
      'Pull data straight from PDFs into Excel spreadsheets in seconds.',
    category: 'Convert PDF',
    iconBg: 'bg-[#E9F5EC]',
    iconColor: 'text-[#2D8B4E]',
    icon: FileSpreadsheet,
    available: false,
  },
  {
    id: 'word-to-pdf',
    title: 'Word to PDF',
    description:
      'Make DOC and DOCX files easy to read by converting them to PDF.',
    category: 'Convert PDF',
    route: '/pdf-converters/word-to-pdf',
    iconBg: 'bg-[#EAF1FB]',
    iconColor: 'text-[#3B73C5]',
    icon: FileText,
    available: true,
  },
  {
    id: 'ppt-to-pdf',
    title: 'PowerPoint to PDF',
    description:
      'Make PPT and PPTX slideshows easy to view by converting them to PDF.',
    category: 'Convert PDF',
    iconBg: 'bg-[#FDEEE9]',
    iconColor: 'text-[#DF6747]',
    icon: Presentation,
    available: false,
  },
  {
    id: 'excel-to-pdf',
    title: 'Excel to PDF',
    description:
      'Make Excel spreadsheets easy to read by converting them to PDF.',
    category: 'Convert PDF',
    iconBg: 'bg-[#E9F5EC]',
    iconColor: 'text-[#2D8B4E]',
    icon: FileSpreadsheet,
    available: false,
  },
  {
    id: 'edit-pdf',
    title: 'Edit PDF',
    description:
      'Add text, images, shapes, or freehand annotations to a PDF document.',
    category: 'Edit PDF',
    iconBg: 'bg-[#F5ECF7]',
    iconColor: 'text-[#9B4DA3]',
    icon: PenTool,
    available: false,
  },
];

export function PdfConvertersHome() {
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState<ToolCategory>('All');

  const visibleTools = PDF_TOOLS.filter((tool) => tool.available);

  return (
    <div className="min-h-screen bg-[#F5F5FA] flex flex-col">
      <PdfConvertersHeader active="home" />

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-6 py-12">
        {/* Heading matching Template 1 */}
        <div className="text-center max-w-[780px] mx-auto mb-10">
          <h1 className="text-[36px] md:text-[42px] font-bold text-[#1F242D] tracking-tight leading-tight">
            Organize your PDFs in one place
          </h1>
          <p className="text-[17px] text-[#4B5563] mt-3 leading-relaxed">
            Merge and split PDFs directly in your browser with complete privacy and zero uploads.
          </p>
        </div>

        {/* Tool Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 max-w-[1140px] mx-auto">
          {visibleTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => tool.route && navigate(tool.route)}
                className="w-full text-left bg-white rounded-[8px] border border-[#E5E7EB] hover:border-[#E5322D]/60 hover:shadow-[0_8px_24px_rgba(229,50,45,0.09)] p-6 flex flex-col transition-all cursor-pointer"
              >
                <div
                  className={`w-10 h-10 rounded-[6px] ${tool.iconBg} ${tool.iconColor} flex items-center justify-center mb-4`}
                >
                  <Icon className="w-5 h-5" />
                </div>

                <h2 className="text-[17px] font-semibold text-[#1F242D] mb-1.5">
                  {tool.title}
                </h2>
                <p className="text-[13px] text-[#6B7280] leading-relaxed">
                  {tool.description}
                </p>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}
