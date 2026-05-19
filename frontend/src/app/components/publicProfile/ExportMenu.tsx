import { useEffect, useRef, useState } from 'react';
import { BarChart3, ChevronDown, Code2, Download, FileBarChart } from 'lucide-react';
import type { SavedDashboardPayload } from '../workspace/dashboard/types';
import { exportDashboard, type ExportFormat } from './dashboardExporters';
import { useAuth } from '../auth';

interface ExportMenuProps {
  dashboard: SavedDashboardPayload;
  variant?: 'card' | 'bar';
  onExported?: (label: string, fileName: string) => void;
}

const EXPORT_OPTIONS: Array<{
  format: ExportFormat;
  label: string;
  ext: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  iconClass: string;
}> = [
  {
    format: 'tableau',
    label: 'Tableau',
    ext: '.twb',
    hint: 'Workbook XML',
    icon: BarChart3,
    iconClass: 'text-[#1D6FA5]',
  },
  {
    format: 'powerbi',
    label: 'Power BI',
    ext: '.pbit',
    hint: 'Desktop Template',
    icon: FileBarChart,
    iconClass: 'text-[#D97706]',
  },
  {
    format: 'jupyter',
    label: 'Jupyter Notebook',
    ext: '.ipynb',
    hint: 'Runnable Python',
    icon: Code2,
    iconClass: 'text-[#EA580C]',
  },
];

export function ExportMenu({
  dashboard,
  variant = 'card',
  onExported,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const { requireAuth } = useAuth();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSelect = (format: ExportFormat, label: string) => {
    setOpen(false);
    requireAuth(`Sign in or create an account to download ${label} exports.`, async () => {
      const fileName = await exportDashboard(dashboard, format);
      onExported?.(label, fileName);
    });
  };

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title="Export to Tableau, Power BI, or Jupyter"
        className={
          variant === 'bar'
            ? 'px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white text-[12px] font-medium rounded-[2px] inline-flex items-center gap-1.5 transition-colors cursor-pointer'
            : 'p-1.5 border border-[#D1D5DB] hover:bg-[#F3F4F6] text-[#374151] rounded-[3px] inline-flex items-center gap-0.5 transition-colors cursor-pointer'
        }
      >
        <Download className="w-3.5 h-3.5" />
        {variant === 'bar' && <span>Export</span>}
        <ChevronDown className="w-3 h-3" />
      </button>

      {open && (
        <div
          role="menu"
          className={`absolute z-40 w-[212px] bg-white rounded-[6px] border border-[#D8DCE3] shadow-[0_10px_28px_rgba(15,23,42,0.16)] p-1.5 text-left ${
            variant === 'bar' ? 'right-0 bottom-full mb-2' : 'right-0 bottom-full mb-1.5'
          }`}
        >
          <div className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wide text-[#6B7280]">
            Export Project
          </div>
          {EXPORT_OPTIONS.map(({ format, label, ext, hint, icon: Icon, iconClass }) => (
            <button
              key={format}
              type="button"
              role="menuitem"
              onClick={() => void handleSelect(format, label)}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] hover:bg-[#F3F4F6] transition-colors cursor-pointer text-left"
            >
              <Icon className={`w-4 h-4 flex-shrink-0 ${iconClass}`} />
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-medium text-[#111827] flex items-center justify-between gap-2">
                  <span className="truncate">{label}</span>
                  <span className="text-[10.5px] text-[#6B7280] font-normal">{ext}</span>
                </div>
                <div className="text-[10.5px] text-[#6B7280]">{hint}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
