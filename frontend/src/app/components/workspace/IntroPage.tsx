import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router';
import {
  Database,
  FileSpreadsheet,
  FileText,
  Globe,
  Loader2,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '../auth';
import { parseExcelFile, SAMPLE_SUPERSTORE_SOURCE } from './excelParser';
import type { DataSourceConfig } from './types';

interface IntroPageProps {
  onSelectConnector?: (source: DataSourceConfig) => void;
}

export function IntroPage({ onSelectConnector }: IntroPageProps) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const navigateWithSource = (source: DataSourceConfig) => {
    if (onSelectConnector) {
      onSelectConnector(source);
    }
    navigate('/workspace/home', { state: { dataSource: source } });
  };

  const handleUploadClick = (accept: string) => {
    setUploadError(null);
    const input = fileInputRef.current;
    if (input) {
      input.accept = accept;
      input.click();
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploadError(null);
    setIsParsing(true);
    try {
      const parsedSource = await parseExcelFile(file);
      navigateWithSource(parsedSource);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to read the selected file.';
      setUploadError(`Could not open "${file.name}": ${message}`);
    } finally {
      setIsParsing(false);
    }
  };

  return (
    <div className="h-screen w-full flex bg-white overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.xlsm,.xlsb,.csv"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Upload spreadsheet or CSV file"
      />

      {/* Minimal Connect Sidebar */}
      <aside className="w-[236px] flex-shrink-0 bg-[#30597C] text-white flex flex-col select-none">
        <div className="h-[52px] bg-[#254969] flex items-center gap-2.5 px-4 flex-shrink-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            title="Back to DataLense"
            className="flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
          >
            <img
              src={`${import.meta.env.BASE_URL}logo-512.png`}
              alt="DataLense"
              className="w-5 h-5 object-contain brightness-125"
            />
            <span className="text-[14px] font-semibold tracking-tight">DataLense</span>
          </button>
        </div>

        <div className="px-5 pt-6 pb-8 flex-1">
          <h1 className="text-[24px] font-light leading-tight text-white mb-6">
            Connect
          </h1>

          <div className="mb-6">
            <div className="text-[12px] font-medium uppercase tracking-wide text-[#96B0C6] mb-2">
              To a File
            </div>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => handleUploadClick('.xlsx,.xls,.xlsm,.xlsb,.csv')}
                className="w-full flex items-center gap-2.5 text-left text-[13px] text-white/95 py-2 px-2.5 -mx-2.5 rounded-[3px] hover:bg-white/10 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#C5D8E8] flex-shrink-0" />
                <span>Microsoft Excel</span>
              </button>
              <button
                type="button"
                onClick={() => handleUploadClick('.csv,.txt,.tsv')}
                className="w-full flex items-center gap-2.5 text-left text-[13px] text-white/95 py-2 px-2.5 -mx-2.5 rounded-[3px] hover:bg-white/10 transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4 text-[#C5D8E8] flex-shrink-0" />
                <span>CSV / Text file</span>
              </button>
            </div>
          </div>

          <div>
            <div className="text-[12px] font-medium uppercase tracking-wide text-[#96B0C6] mb-2">
              Sample Table
            </div>
            <button
              type="button"
              onClick={() => navigateWithSource(SAMPLE_SUPERSTORE_SOURCE)}
              className="w-full flex items-center gap-2.5 text-left text-[13px] text-white/95 py-2 px-2.5 -mx-2.5 rounded-[3px] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Database className="w-4 h-4 text-[#C5D8E8] flex-shrink-0" />
              <span>Sample Superstore</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Open Area */}
      <main className="flex-1 bg-white px-10 py-8 overflow-y-auto min-w-0 relative flex flex-col">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="flex items-center justify-between gap-4"
        >
          <h2 className="text-[24px] font-light text-[#374151]">Start a Dashboard</h2>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate('/public-profile')}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#28689E] hover:underline cursor-pointer"
            >
              <Globe className="w-4 h-4" />
              <span>Saved Dashboards</span>
            </button>
            {user ? (
              <div className="flex items-center gap-2 pl-4 border-l border-gray-200">
                <span className="text-[12.5px] font-medium text-gray-700 hidden sm:inline">
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    navigate('/');
                  }}
                  title="Sign out"
                  className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/auth?mode=login', { state: { from: { pathname: '/workspace' } } })}
                className="px-3 py-1 text-[12.5px] font-medium text-[#28689E] border border-[#28689E]/40 hover:bg-[#EFF6FF] rounded-[4px] transition-colors cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </motion.div>

        {uploadError && (
          <div className="mt-6 flex items-start justify-between gap-3 px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[13px] rounded-[4px] max-w-[680px]">
            <span>{uploadError}</span>
            <button
              type="button"
              onClick={() => setUploadError(null)}
              aria-label="Dismiss error"
              className="text-[#991B1B]/70 hover:text-[#991B1B] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5 max-w-[820px]">
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08 }}
            onClick={() => handleUploadClick('.xlsx,.xls,.xlsm,.xlsb,.csv')}
            className="text-left p-6 border border-[#D8E0E8] rounded-[6px] hover:border-[#2D5E7D] hover:bg-[#F7FAFC] transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-6 h-6 text-[#2D5E7D] mb-3" />
            <div className="text-[14.5px] font-semibold text-[#111827]">
              Upload Spreadsheet
            </div>
            <p className="text-[12.5px] text-[#6B7280] mt-1">
              Open an `.xlsx` or `.xls` workbook and load its tables directly.
            </p>
          </motion.button>

          <motion.button
            type="button"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.16 }}
            onClick={() => handleUploadClick('.csv,.txt,.tsv')}
            className="text-left p-6 border border-[#D8E0E8] rounded-[6px] hover:border-[#2D5E7D] hover:bg-[#F7FAFC] transition-colors cursor-pointer"
          >
            <FileText className="w-6 h-6 text-[#2D5E7D] mb-3" />
            <div className="text-[14.5px] font-semibold text-[#111827]">
              Upload CSV
            </div>
            <p className="text-[12.5px] text-[#6B7280] mt-1">
              Connect a CSV file to explore and cross-filter instantly.
            </p>
          </motion.button>

          <motion.button
            type="button"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.24 }}
            onClick={() => navigateWithSource(SAMPLE_SUPERSTORE_SOURCE)}
            className="text-left p-6 border border-[#D8E0E8] rounded-[6px] hover:border-[#2D5E7D] hover:bg-[#F7FAFC] transition-colors cursor-pointer"
          >
            <Database className="w-6 h-6 text-[#2D5E7D] mb-3" />
            <div className="text-[14.5px] font-semibold text-[#111827]">
              Use Sample Table
            </div>
            <p className="text-[12.5px] text-[#6B7280] mt-1">
              Jump straight in with Sample Superstore data.
            </p>
          </motion.button>
        </div>

        {isParsing && (
          <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-20">
            <div className="flex items-center gap-2.5 text-[14px] text-[#30597C]">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Reading file...</span>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
