import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  ArrowRight,
  ChevronRight,
  Database,
  FileText,
  LayoutGrid,
  Loader2,
  Mountain,
  Play,
  X,
} from 'lucide-react';
import { WorkspaceMenuBar } from './WorkspaceMenuBar';
import { VizThumbnail } from './VizThumbnail';
import { parseExcelFile, SAMPLE_SUPERSTORE_SOURCE } from './excelParser';
import type { ConnectorOption, DataSourceConfig } from './types';

const MENU_ITEMS = ['File', 'Data', 'Extensions', 'Help'];

const SEARCH_CONNECTORS: ConnectorOption[] = [
  {
    id: 'datalense-server',
    label: 'DataLense Server',
    category: 'search',
    defaultSourceName: 'sample_-_superstore',
    sourceType: 'DataLense Server',
  },
];

const FILE_CONNECTORS: ConnectorOption[] = [
  {
    id: 'excel',
    label: 'Microsoft Excel',
    category: 'file',
    defaultSourceName: 'sample_-_superstore',
    sourceType: 'Microsoft Excel',
    acceptsUpload: true,
  },
  {
    id: 'text',
    label: 'Text file',
    category: 'file',
    defaultSourceName: 'sales_extract.csv',
    sourceType: 'Text file',
    acceptsUpload: true,
  },
  {
    id: 'json',
    label: 'JSON file',
    category: 'file',
    defaultSourceName: 'events_payload.json',
    sourceType: 'JSON file',
  },
  {
    id: 'access',
    label: 'Microsoft Access',
    category: 'file',
    defaultSourceName: 'regional_sales.accdb',
    sourceType: 'Microsoft Access',
  },
  {
    id: 'pdf',
    label: 'PDF file',
    category: 'file',
    defaultSourceName: 'annual_report.pdf',
    sourceType: 'PDF file',
  },
  {
    id: 'spatial',
    label: 'Spatial file',
    category: 'file',
    defaultSourceName: 'london_districts.geojson',
    sourceType: 'Spatial file',
  },
  {
    id: 'statistical',
    label: 'Statistical file',
    category: 'file',
    defaultSourceName: 'survey_results.sav',
    sourceType: 'Statistical file',
  },
];

const SERVER_CONNECTORS: ConnectorOption[] = [
  {
    id: 'odata',
    label: 'OData',
    category: 'server',
    defaultSourceName: 'odata_feed',
    sourceType: 'OData',
  },
  {
    id: 'more',
    label: 'More...',
    category: 'server',
    defaultSourceName: 'sample_-_superstore',
    sourceType: 'Microsoft Excel',
    hasMore: true,
  },
];

interface IntroPageProps {
  onSelectConnector?: (source: DataSourceConfig) => void;
}

export function IntroPage({ onSelectConnector }: IntroPageProps) {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const navigateWithSource = (source: DataSourceConfig) => {
    if (onSelectConnector) {
      onSelectConnector(source);
    }
    navigate('/workspace/home', { state: { dataSource: source } });
  };

  const handleOpenSource = (connector?: ConnectorOption) => {
    setUploadError(null);

    if (connector?.acceptsUpload) {
      const input = fileInputRef.current;
      if (input) {
        input.accept =
          connector.id === 'text' ? '.csv,.txt,.tsv' : '.xlsx,.xls,.xlsm,.xlsb,.csv';
        input.click();
      }
      return;
    }

    const source: DataSourceConfig = connector
      ? {
          ...SAMPLE_SUPERSTORE_SOURCE,
          name: connector.defaultSourceName ?? SAMPLE_SUPERSTORE_SOURCE.name,
          connectorLabel:
            connector.sourceType ?? SAMPLE_SUPERSTORE_SOURCE.connectorLabel,
        }
      : SAMPLE_SUPERSTORE_SOURCE;

    navigateWithSource(source);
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
    <div className="h-screen w-full flex flex-col bg-white overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.xlsm,.xlsb,.csv"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Upload Excel or data file"
      />

      <WorkspaceMenuBar items={MENU_ITEMS} />

      <div className="flex-1 flex min-h-0">
        {/* Left Connect Sidebar */}
        <aside className="w-[228px] flex-shrink-0 bg-[#30597C] text-white flex flex-col overflow-y-auto select-none">
          {/* Top icon strip */}
          <div className="h-[46px] bg-[#254969] flex items-center px-3.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              title="Back to DataLense landing page"
              className="w-6 h-6 rounded-[3px] flex items-center justify-center hover:bg-white/10 transition-colors cursor-pointer"
            >
              <img
                src="/logo-512.png"
                alt="DataLense"
                className="w-5 h-5 object-contain brightness-125"
              />
            </button>
          </div>

          <div className="px-5 pt-5 pb-8 flex-1">
            <h1 className="text-[26px] font-light leading-tight text-white tracking-[-0.01em] mb-4">
              Connect
            </h1>

            {/* Search for Data */}
            <div className="mb-6">
              <div className="text-[13px] font-normal text-[#96B0C6] mb-1.5">
                Search for Data
              </div>
              <div className="space-y-0.5">
                {SEARCH_CONNECTORS.map((connector) => (
                  <button
                    key={connector.id}
                    type="button"
                    onClick={() => handleOpenSource(connector)}
                    className="w-full text-left text-[13px] font-normal text-white/95 py-1.5 px-2 -mx-2 rounded-[2px] hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    {connector.label}
                  </button>
                ))}
              </div>
            </div>

            {/* To a File */}
            <div className="mb-6">
              <div className="text-[13px] font-normal text-[#96B0C6] mb-1.5">
                To a File
              </div>
              <div className="space-y-0.5">
                {FILE_CONNECTORS.map((connector) => (
                  <button
                    key={connector.id}
                    type="button"
                    onClick={() => handleOpenSource(connector)}
                    className="w-full text-left text-[13px] font-normal text-white/95 py-1.5 px-2 -mx-2 rounded-[2px] hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    {connector.label}
                  </button>
                ))}
              </div>
            </div>

            {/* To a Server */}
            <div>
              <div className="text-[13px] font-normal text-[#96B0C6] mb-1.5">
                To a Server
              </div>
              <div className="space-y-0.5">
                {SERVER_CONNECTORS.map((connector) => (
                  <button
                    key={connector.id}
                    type="button"
                    onClick={() => handleOpenSource(connector)}
                    className="w-full flex items-center justify-between text-left text-[13px] font-normal text-white/95 py-1.5 px-2 -mx-2 rounded-[2px] hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <span>{connector.label}</span>
                    {connector.hasMore && (
                      <ChevronRight className="w-4 h-4 text-white/80" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* Center Open Canvas */}
        <main className="flex-1 bg-white px-8 py-7 overflow-y-auto min-w-0 relative">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-[26px] font-light text-[#4A4A4A] leading-tight tracking-[-0.01em]">
              Open
            </h2>
            <button
              type="button"
              onClick={() => navigate('/public-profile')}
              className="text-[13px] font-normal text-[#28689E] hover:underline cursor-pointer"
            >
              Open from DataLense Public
            </button>
          </div>

          {uploadError && (
            <div className="mt-6 flex items-start justify-between gap-3 px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[13px] rounded-[3px]">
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

          {isParsing && (
            <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-20">
              <div className="flex items-center gap-2.5 text-[14px] text-[#30597C]">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Reading workbook sheets and tables...</span>
              </div>
            </div>
          )}
        </main>

        {/* Right Discover Sidebar */}
        <aside className="w-[258px] flex-shrink-0 bg-[#F5F6F7] border-l border-[#E2E4E7] flex flex-col overflow-y-auto">
          {/* What's New Promo Card */}
          <div className="bg-[#01326D] text-white px-5 pt-4 pb-8 relative overflow-hidden flex-shrink-0">
            <h3 className="text-[16px] font-semibold leading-snug mb-3 relative z-10">
              What&apos;s New
            </h3>
            <p className="text-[12.5px] leading-[1.45] text-white/95 mb-5 relative z-10">
              You can now <span className="font-semibold">save your work locally</span> or
              publish to your DataLense profile. Local save is available on DataLense Desktop
              Edition 2026.3.3
            </p>
            <button
              type="button"
              onClick={() => handleOpenSource()}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-white hover:underline relative z-10 cursor-pointer"
            >
              <span>UPDATE NOW</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            {/* Decorative rounded pill shapes matching promo banner */}
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[58px] pointer-events-none">
              <div className="absolute right-[72px] bottom-[30px] w-[56px] h-[16px] rounded-full bg-[#0B5CAB]" />
              <div className="absolute right-[44px] bottom-[12px] w-[62px] h-[16px] rounded-full bg-[#1B96FF]" />
              <div className="absolute right-[2px] bottom-[12px] w-[42px] h-[16px] rounded-full bg-[#63B3ED]" />
              <div className="absolute right-[-14px] bottom-[30px] w-[72px] h-[16px] rounded-full bg-[#0A62B8]" />
              <div className="absolute right-[20px] bottom-[-6px] w-[80px] h-[16px] rounded-full bg-[#0B4F9E]" />
              <div className="absolute right-[-10px] bottom-[-6px] w-[44px] h-[16px] rounded-full bg-[#147CE5]" />
              <div className="absolute right-[92px] bottom-[-6px] w-[36px] h-[16px] rounded-full bg-[#094285]" />
              <div className="absolute right-[52px] bottom-[24px] w-[44px] h-[12px] rounded-full bg-[#A7D8FF]/90" />
            </div>
          </div>

          {/* Learn Section */}
          <div className="px-5 pt-6 pb-5">
            <h3 className="text-[16px] font-semibold text-[#1A1A1A] leading-snug mb-4">
              Learn DataLense
            </h3>
            <ul className="space-y-3.5">
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenSource()}
                  className="flex items-start gap-3 text-left text-[13px] font-normal text-[#333333] hover:text-[#1D6FA5] transition-colors cursor-pointer group"
                >
                  <LayoutGrid className="w-4 h-4 mt-0.5 text-[#7B828A] flex-shrink-0" />
                  <span className="underline decoration-[#8A929A] underline-offset-2 group-hover:decoration-[#1D6FA5]">
                    Get started with DataLense
                  </span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenSource()}
                  className="flex items-start gap-3 text-left text-[13px] font-normal text-[#333333] hover:text-[#1D6FA5] transition-colors cursor-pointer group"
                >
                  <Play className="w-4 h-4 mt-0.5 text-[#7B828A] fill-[#7B828A] flex-shrink-0" />
                  <span className="underline decoration-[#8A929A] underline-offset-2 group-hover:decoration-[#1D6FA5]">
                    Watch how-to videos
                  </span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenSource()}
                  className="flex items-start gap-3 text-left text-[13px] font-normal text-[#333333] hover:text-[#1D6FA5] transition-colors cursor-pointer group"
                >
                  <Database className="w-4 h-4 mt-0.5 text-[#7B828A] flex-shrink-0" />
                  <span className="underline decoration-[#8A929A] underline-offset-2 group-hover:decoration-[#1D6FA5]">
                    Explore sample data sets
                  </span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenSource()}
                  className="flex items-start gap-3 text-left text-[13px] font-normal text-[#333333] hover:text-[#1D6FA5] transition-colors cursor-pointer group"
                >
                  <Mountain className="w-4 h-4 mt-0.5 text-[#7B828A] flex-shrink-0" />
                  <span className="underline decoration-[#8A929A] underline-offset-2 group-hover:decoration-[#1D6FA5]">
                    Learn on Trailhead: Hands-On Challenges
                  </span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenSource()}
                  className="flex items-start gap-3 text-left text-[13px] font-normal text-[#333333] hover:text-[#1D6FA5] transition-colors cursor-pointer group"
                >
                  <FileText className="w-4 h-4 mt-0.5 text-[#7B828A] flex-shrink-0" />
                  <span className="underline decoration-[#8A929A] underline-offset-2 group-hover:decoration-[#1D6FA5]">
                    Read the blog
                  </span>
                </button>
              </li>
            </ul>
          </div>

          {/* Viz Of The Day Section */}
          <div className="px-5 pt-2 pb-6 mt-auto">
            <h3 className="text-[16px] font-semibold text-[#1A1A1A] leading-snug mb-3">
              Viz Of The Day
            </h3>
            <VizThumbnail />
            <div className="text-[13px] font-semibold text-[#333333] mt-2.5 leading-snug">
              Lodging And Attractions In London
            </div>
            <button
              type="button"
              onClick={() => handleOpenSource()}
              className="inline-flex items-center gap-1 text-[11px] font-medium tracking-[0.02em] text-[#28689E] hover:underline mt-1 cursor-pointer"
            >
              <span>EXPLORE TODAY&apos;S VIZ</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
