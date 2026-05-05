import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpDown,
  BarChart2,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Eraser,
  Globe,
  LayoutGrid,
  Maximize2,
  Network,
  PlusCircle,
  RefreshCw,
  Save,
  Search,
  SortAsc,
  SortDesc,
  Table2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { WorkspaceMenuBar } from './WorkspaceMenuBar';
import { DataModelIllustration } from './DataModelIllustration';
import { DataSourceGrid } from './DataSourceGrid';
import { WorksheetView, type WorksheetStatusInfo } from './WorksheetView';
import {
  DEFAULT_INSIGHTS,
  DEFAULT_VISUALS,
  SuperstoreDashboard,
  type SavedDashboardPayload,
  type StoredDatasetSnapshot,
  type SuperstoreDashboardHandle,
} from './dashboard';
import { getPrimarySheet } from './dashboard/superstoreMetrics';
import {
  createDashboard,
  reconstructDataSource,
  updateDashboard,
} from '../publicProfile/dashboardApi';
import {
  inferRelationship,
  inferRelationships,
  parseExcelFile,
  SAMPLE_SUPERSTORE_SOURCE,
} from './excelParser';
import type {
  DataSourceConfig,
  SheetItem,
  TableRelationship,
  WorkspaceTab,
} from './types';

const DATA_SOURCE_MENU_ITEMS = ['File', 'Data', 'Window', 'Extensions', 'Help'];

const WORKSHEET_MENU_ITEMS = [
  'File',
  'Data',
  'Worksheet',
  'Dashboard',
  'Story',
  'Analysis',
  'Map',
  'Format',
  'Server',
  'Window',
  'Extensions',
  'Help',
];

const INITIAL_TABS: WorkspaceTab[] = [
  { id: 'data-source', label: 'Data Source', kind: 'data-source' },
  { id: 'sheet-1', label: 'Sheet 1', kind: 'sheet' },
];

const NODE_HEIGHT = 36;
const NODE_GAP = 34;
const CONNECTOR_WIDTH = 44;

interface HomePageProps {
  dataSource?: DataSourceConfig;
}

export function HomePage({ dataSource: propDataSource }: HomePageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dashboardRef = useRef<SuperstoreDashboardHandle | null>(null);

  const locationState = location.state as {
    dataSource?: DataSourceConfig;
    editDashboard?: SavedDashboardPayload;
    openDashboardTab?: boolean;
  } | null;
  const stateEditDashboard = locationState?.editDashboard ?? null;
  const shouldOpenDashboard = Boolean(
    locationState?.openDashboardTab || stateEditDashboard
  );
  const stateDataSource =
    locationState?.dataSource ??
    (stateEditDashboard
      ? reconstructDataSource(
          stateEditDashboard.datasetJson,
          stateEditDashboard.dataSourceName
        )
      : undefined);
  const initialSource = propDataSource ?? stateDataSource ?? SAMPLE_SUPERSTORE_SOURCE;
  const initialDropped = initialSource.autoLoadModel ? initialSource.sheets : [];
  const initialRels = initialSource.autoLoadModel
    ? initialSource.relationships ?? inferRelationships(initialSource.sheets)
    : [];
  const initialDashboardTab: WorkspaceTab | null = shouldOpenDashboard
    ? {
        id: 'dashboard-1',
        label: 'Dashboard 1',
        kind: 'dashboard',
      }
    : null;
  const initialTabsList = initialDashboardTab
    ? [...INITIAL_TABS, initialDashboardTab]
    : INITIAL_TABS;

  const [activeSource, setActiveSource] = useState<DataSourceConfig>(initialSource);
  const [useDataInterpreter, setUseDataInterpreter] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [sheetQuery, setSheetQuery] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [droppedTables, setDroppedTables] = useState<SheetItem[]>(initialDropped);
  const [relationships, setRelationships] = useState<TableRelationship[]>(initialRels);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(
    initialDropped[0]?.id ?? null
  );
  const [selectedRelationshipId, setSelectedRelationshipId] = useState<string | null>(
    initialRels[initialRels.length - 1]?.id ?? null
  );
  const [tabs, setTabs] = useState<WorkspaceTab[]>(initialTabsList);
  const [activeTabId, setActiveTabId] = useState<string>(
    initialDashboardTab ? initialDashboardTab.id : 'data-source'
  );
  const [showGoToWorksheet, setShowGoToWorksheet] = useState<boolean>(
    !shouldOpenDashboard && initialDropped.length > 0
  );
  const [editingDashboard, setEditingDashboard] = useState<SavedDashboardPayload | null>(
    stateEditDashboard
  );
  const [dashboardFullScreen, setDashboardFullScreen] = useState(false);
  const [isSavingDashboard, setIsSavingDashboard] = useState(false);
  const [dashboardSaveStatus, setDashboardSaveStatus] = useState<string | null>(null);
  const [showMeOpen, setShowMeOpen] = useState<boolean>(true);
  const [sortMode, setSortMode] = useState<'none' | 'asc' | 'desc'>('none');
  const [swapCounter, setSwapCounter] = useState<number>(0);
  const [clearCounter, setClearCounter] = useState<number>(0);
  const [fitMode, setFitMode] = useState<string>('Standard');
  const [worksheetStatus, setWorksheetStatus] = useState<WorksheetStatusInfo>({
    marks: 0,
    rows: 0,
    cols: 0,
    measureLabel: null,
    measureTotal: null,
  });

  const filteredSheets = activeSource.sheets.filter((sheet) =>
    sheet.name.toLowerCase().includes(sheetQuery.trim().toLowerCase())
  );

  const rootTable = droppedTables[0] ?? null;
  const childTables = droppedTables.slice(1);
  const selectedTable =
    droppedTables.find((t) => t.id === selectedTableId) ?? rootTable;

  const activeRelationship =
    relationships.find((r) => r.id === selectedRelationshipId) ??
    relationships[relationships.length - 1] ??
    null;

  const applyNewSource = (source: DataSourceConfig) => {
    const nextDropped = source.sheets;
    const nextRels = source.relationships ?? inferRelationships(source.sheets);
    setActiveSource(source);
    setDroppedTables(nextDropped);
    setRelationships(nextRels);
    setSelectedTableId(nextDropped[0]?.id ?? null);
    setSelectedRelationshipId(nextRels[nextRels.length - 1]?.id ?? null);
    setActiveTabId('data-source');
    setShowGoToWorksheet(nextDropped.length > 0);
  };

  const handleUploadChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const parsed = await parseExcelFile(file);
      applyNewSource(parsed);
    } catch {
      // keep existing source if file cannot be parsed
    }
  };

  const addTableToModel = (sheet: SheetItem) => {
    if (droppedTables.some((item) => item.id === sheet.id)) {
      setSelectedTableId(sheet.id);
      return;
    }

    const nextDropped = [...droppedTables, sheet];
    setDroppedTables(nextDropped);
    setSelectedTableId(sheet.id);
    setShowGoToWorksheet(true);

    if (droppedTables.length >= 1) {
      const root = droppedTables[0];
      const newRel = inferRelationship(root, sheet);
      setRelationships((prev) => [...prev, newRel]);
      setSelectedRelationshipId(newRel.id);
    }
  };

  const removeTableFromModel = (sheetId: string) => {
    const nextDropped = droppedTables.filter((item) => item.id !== sheetId);
    setDroppedTables(nextDropped);

    if (nextDropped.length < 2) {
      setRelationships([]);
      setSelectedRelationshipId(null);
    } else if (sheetId === droppedTables[0]?.id) {
      const rebuilt = inferRelationships(nextDropped);
      setRelationships(rebuilt);
      setSelectedRelationshipId(rebuilt[rebuilt.length - 1]?.id ?? null);
    } else {
      setRelationships((prev) => {
        const remaining = prev.filter(
          (rel) => rel.leftTableId !== sheetId && rel.rightTableId !== sheetId
        );
        if (selectedRelationshipId && !remaining.some((r) => r.id === selectedRelationshipId)) {
          setSelectedRelationshipId(remaining[remaining.length - 1]?.id ?? null);
        }
        return remaining;
      });
    }

    if (selectedTableId === sheetId) {
      setSelectedTableId(nextDropped[0]?.id ?? null);
    }
    if (nextDropped.length === 0) {
      setShowGoToWorksheet(false);
    }
  };

  const handleDragStart = (event: React.DragEvent<HTMLButtonElement>, sheet: SheetItem) => {
    event.dataTransfer.setData('application/json', JSON.stringify({ id: sheet.id }));
    event.dataTransfer.effectAllowed = 'copy';
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
    const raw = event.dataTransfer.getData('application/json');
    if (!raw) return;
    try {
      const payload = JSON.parse(raw) as { id?: string };
      const matchedSheet = activeSource.sheets.find((s) => s.id === payload.id);
      if (matchedSheet) {
        addTableToModel(matchedSheet);
      }
    } catch {
      // ignore invalid drag payload
    }
  };

  const handleUndo = () => {
    if (droppedTables.length === 0) return;
    const lastTable = droppedTables[droppedTables.length - 1];
    removeTableFromModel(lastTable.id);
  };

  const handleClearModel = () => {
    setDroppedTables([]);
    setRelationships([]);
    setSelectedTableId(null);
    setSelectedRelationshipId(null);
    setShowGoToWorksheet(false);
  };

  const handleUpdateRelationship = (updated: TableRelationship) => {
    setRelationships((prev) =>
      prev.map((rel) => (rel.id === updated.id ? updated : rel))
    );
  };

  const handleAddTab = (kind: 'sheet' | 'dashboard' | 'story') => {
    const count = tabs.filter((tab) => tab.kind === kind).length + 1;
    const prefix =
      kind === 'sheet' ? 'Sheet' : kind === 'dashboard' ? 'Dashboard' : 'Story';
    const id = `${kind}-${Date.now()}`;
    const nextTab: WorkspaceTab = { id, label: `${prefix} ${count}`, kind };
    setTabs((prev) => [...prev, nextTab]);
    setActiveTabId(id);
    setShowGoToWorksheet(false);
  };

  const handleSaveDashboard = async (payload: SavedDashboardPayload) => {
    if (isSavingDashboard) return;
    setIsSavingDashboard(true);
    setDashboardSaveStatus(null);
    try {
      const targetId = payload.id ?? editingDashboard?.id;
      const result = targetId
        ? await updateDashboard(targetId, payload)
        : await createDashboard(payload);
      setEditingDashboard(result.dashboard);
      setDashboardSaveStatus(
        result.source === 'backend'
          ? 'Saved to PostgreSQL'
          : 'Saved locally (backend offline)'
      );
    } finally {
      setIsSavingDashboard(false);
    }
  };

  const triggerSaveCurrentDashboard = () => {
    if (isSavingDashboard) return;
    if (activeTab.kind === 'dashboard' && dashboardRef.current) {
      dashboardRef.current.save();
      return;
    }

    const primarySheet = getPrimarySheet(activeSource);
    let datasetJson: string | undefined;
    if (primarySheet) {
      const snapshot: StoredDatasetSnapshot = {
        sourceName: activeSource.name,
        connectorLabel: activeSource.connectorLabel,
        sheet: {
          ...primarySheet,
          rows: (primarySheet.rows ?? []).slice(0, 300),
        },
      };
      datasetJson = JSON.stringify(snapshot);
    }

    const fallbackPayload: SavedDashboardPayload = {
      id: editingDashboard?.id,
      title: editingDashboard?.title ?? `Super Sample Superstore Dashboard`,
      author: editingDashboard?.author ?? 'DataLense User',
      description:
        editingDashboard?.description ??
        `Interactive Superstore dashboard built from ${activeSource.name}.`,
      dataSourceName: activeSource.name,
      category: editingDashboard?.category ?? 'Business Dashboards',
      defaultTab: editingDashboard?.defaultTab ?? 'DESCRIPTIVE',
      visualConfigJson: editingDashboard?.visualConfigJson ?? '{}',
      insightsJson: editingDashboard?.insightsJson ?? JSON.stringify(DEFAULT_INSIGHTS),
      datasetJson: datasetJson ?? editingDashboard?.datasetJson,
      visuals: editingDashboard?.visuals ?? DEFAULT_VISUALS,
    };

    void handleSaveDashboard(fallbackPayload);
  };

  const saveActionRef = useRef(triggerSaveCurrentDashboard);
  saveActionRef.current = triggerSaveCurrentDashboard;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveActionRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!dashboardSaveStatus) return;
    const timer = window.setTimeout(() => setDashboardSaveStatus(null), 4000);
    return () => window.clearTimeout(timer);
  }, [dashboardSaveStatus]);

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];

  const childStackHeight =
    childTables.length > 0
      ? childTables.length * NODE_HEIGHT + (childTables.length - 1) * NODE_GAP
      : NODE_HEIGHT;
  const rootCenterY = childStackHeight / 2;

  const canvasHeading =
    rootTable && droppedTables.length > 1
      ? `${rootTable.name}+ (${activeSource.name})`
      : rootTable
        ? `${rootTable.name} (${activeSource.name})`
        : activeSource.name;

  return (
    <div className="h-screen w-full flex flex-col bg-white overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.xlsm,.xlsb,.csv"
        onChange={handleUploadChange}
        className="hidden"
        aria-label="Add Excel connection"
      />

      <WorkspaceMenuBar
        items={
          activeTab.kind === 'data-source'
            ? DATA_SOURCE_MENU_ITEMS
            : WORKSHEET_MENU_ITEMS
        }
      />

      {/* Workspace Toolbar */}
      <div className="h-[40px] bg-[#FCFCFC] border-b border-[#E5E7EB] flex items-center justify-between px-3 gap-2 flex-shrink-0 select-none">
        <div className="flex items-center gap-3 overflow-x-auto">
          <button
            type="button"
            onClick={() => navigate('/workspace')}
            title="Back to Start Page"
            className="w-6 h-6 rounded-[2px] flex items-center justify-center hover:bg-[#EFEFEF] transition-colors cursor-pointer flex-shrink-0"
          >
            <img
              src="/logo-512.png"
              alt="DataLense Start"
              className="w-4.5 h-4.5 object-contain"
            />
          </button>

          <button
            type="button"
            onClick={() => navigate('/workspace')}
            title="Back"
            className="p-1 text-[#9CA3AF] hover:text-[#4B5563] hover:bg-[#EFEFEF] rounded-[2px] transition-colors cursor-pointer flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled
            title="Forward"
            className="p-1 text-[#C5CBD3] cursor-default flex-shrink-0"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={droppedTables.length === 0 || activeTab.kind !== 'data-source'}
            title="Undo"
            className={`p-1 rounded-[2px] flex items-center gap-0.5 transition-colors flex-shrink-0 ${
              droppedTables.length > 0 && activeTab.kind === 'data-source'
                ? 'text-[#6B7280] hover:text-[#1F2937] hover:bg-[#EFEFEF] cursor-pointer'
                : 'text-[#C5CBD3] cursor-default'
            }`}
          >
            <Undo2 className="w-4 h-4" />
            <ChevronDown className="w-2.5 h-2.5" />
          </button>
          <button
            type="button"
            onClick={triggerSaveCurrentDashboard}
            disabled={isSavingDashboard}
            title="Save dashboard to saved list (Ctrl+S)"
            className="p-1 text-[#9CA3AF] hover:text-[#4B5563] hover:bg-[#EFEFEF] disabled:opacity-50 rounded-[2px] transition-colors cursor-pointer flex-shrink-0"
          >
            <Save className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Reload or replace workbook"
            className="p-1 text-[#9CA3AF] hover:text-[#4B5563] hover:bg-[#EFEFEF] rounded-[2px] transition-colors cursor-pointer flex-shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          {activeTab.kind === 'sheet' && (
            <>
              <span className="h-4 w-px bg-[#D8DCE0] mx-0.5 flex-shrink-0" />
              <button
                type="button"
                onClick={() => handleAddTab('sheet')}
                title="New Worksheet"
                className="p-1 text-[#4B5563] hover:bg-[#EFEFEF] rounded-[2px] cursor-pointer flex-shrink-0"
              >
                <BarChart2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setClearCounter((c) => c + 1)}
                title="Clear Sheet"
                className="p-1 text-[#4B5563] hover:bg-[#EFEFEF] rounded-[2px] cursor-pointer flex-shrink-0"
              >
                <Eraser className="w-3.5 h-3.5" />
              </button>
              <span className="h-4 w-px bg-[#D8DCE0] mx-0.5 flex-shrink-0" />
              <button
                type="button"
                onClick={() => setSwapCounter((c) => c + 1)}
                title="Swap Rows and Columns"
                className="p-1 text-[#4B5563] hover:bg-[#EFEFEF] rounded-[2px] cursor-pointer flex-shrink-0"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSortMode((m) => (m === 'asc' ? 'none' : 'asc'))}
                title="Sort Ascending"
                className={`p-1 rounded-[2px] cursor-pointer flex-shrink-0 ${
                  sortMode === 'asc'
                    ? 'bg-[#E3EEF7] text-[#1D6FA5]'
                    : 'text-[#4B5563] hover:bg-[#EFEFEF]'
                }`}
              >
                <SortAsc className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSortMode((m) => (m === 'desc' ? 'none' : 'desc'))}
                title="Sort Descending"
                className={`p-1 rounded-[2px] cursor-pointer flex-shrink-0 ${
                  sortMode === 'desc'
                    ? 'bg-[#E3EEF7] text-[#1D6FA5]'
                    : 'text-[#4B5563] hover:bg-[#EFEFEF]'
                }`}
              >
                <SortDesc className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Toggle Sort"
                onClick={() =>
                  setSortMode((m) => (m === 'none' ? 'desc' : m === 'desc' ? 'asc' : 'none'))
                }
                className="p-1 text-[#9CA3AF] hover:text-[#4B5563] hover:bg-[#EFEFEF] rounded-[2px] cursor-pointer flex-shrink-0"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Show Mark Labels"
                className="p-1 text-[#9CA3AF] hover:text-[#4B5563] hover:bg-[#EFEFEF] rounded-[2px] cursor-pointer flex-shrink-0"
              >
                <Type className="w-3.5 h-3.5" />
              </button>
              <div className="relative flex-shrink-0">
                <select
                  value={fitMode}
                  onChange={(e) => setFitMode(e.target.value)}
                  aria-label="View fit mode"
                  className="appearance-none bg-white border border-[#D1D5DB] rounded-[2px] pl-2 pr-6 py-0.5 text-[12px] text-[#333333] focus:outline-none cursor-pointer"
                >
                  <option value="Standard">Standard</option>
                  <option value="Fit Width">Fit Width</option>
                  <option value="Fit Height">Fit Height</option>
                  <option value="Entire View">Entire View</option>
                </select>
                <ChevronDown className="w-3 h-3 text-[#4B5563] pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2" />
              </div>
              <button
                type="button"
                title="Presentation mode"
                className="p-1 text-[#6B7280] hover:bg-[#EFEFEF] rounded-[2px] cursor-pointer flex-shrink-0"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {activeTab.kind !== 'dashboard' && (isSavingDashboard || dashboardSaveStatus) && (
            <span className="text-[11.5px] px-2 py-0.5 rounded-[2px] bg-[#EBF3F9] text-[#2D5E7D] border border-[#C6DCEB] whitespace-nowrap">
              {isSavingDashboard ? 'Saving...' : dashboardSaveStatus}
            </span>
          )}

          <button
            type="button"
            onClick={() => navigate('/public-profile')}
            title="Open Public Profile gallery"
            className="px-2.5 py-1 rounded-[2px] flex items-center gap-1.5 text-[12px] font-medium text-[#2D5E7D] hover:bg-[#EBF3F9] border border-[#C6DCEB] transition-colors cursor-pointer flex-shrink-0"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Public Profile</span>
          </button>

          {activeTab.kind === 'sheet' && (
            <button
              type="button"
              onClick={() => setShowMeOpen((prev) => !prev)}
              className={`px-2.5 py-1 rounded-[2px] flex items-center gap-1.5 text-[12px] font-medium transition-colors cursor-pointer flex-shrink-0 ${
                showMeOpen
                  ? 'bg-[#EAECEF] text-[#111827] border border-[#D1D5DB]'
                  : 'text-[#374151] hover:bg-[#EFEFEF] border border-transparent'
              }`}
            >
              <div className="grid grid-cols-3 gap-[1.5px] w-3.5 h-3">
                <span className="bg-[#4E79A7] rounded-[0.5px]" />
                <span className="bg-[#E15759] rounded-[0.5px]" />
                <span className="bg-[#F28E2B] rounded-[0.5px]" />
                <span className="bg-[#76B7B2] rounded-[0.5px]" />
                <span className="bg-[#59A14F] rounded-[0.5px]" />
                <span className="bg-[#4E79A7] rounded-[0.5px]" />
              </div>
              <span>Show Me</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Split Workspace */}
      {activeTab.kind === 'dashboard' ? (
        <SuperstoreDashboard
          ref={dashboardRef}
          key={editingDashboard?.id ?? 'new-dashboard'}
          dataSource={activeSource}
          initialDashboard={editingDashboard}
          isFullScreen={dashboardFullScreen}
          onEnterFullScreen={() => {
            if (editingDashboard?.id) {
              navigate(`/public-profile/${encodeURIComponent(editingDashboard.id)}`, {
                state: { dashboard: editingDashboard },
              });
            } else {
              setDashboardFullScreen(true);
            }
          }}
          onExitFullScreen={() => setDashboardFullScreen(false)}
          onSaveToProfile={handleSaveDashboard}
          isSaving={isSavingDashboard}
          saveStatus={dashboardSaveStatus}
        />
      ) : activeTab.kind !== 'data-source' ? (
        <WorksheetView
          sheetLabel={activeTab.label}
          activeSource={activeSource}
          droppedTables={droppedTables}
          showMeOpen={showMeOpen}
          sortMode={sortMode}
          swapCounter={swapCounter}
          clearCounter={clearCounter}
          onStatusChange={setWorksheetStatus}
        />
      ) : (
      <div className="flex-1 flex min-h-0">
        {/* Left Sidebar */}
        <aside className="w-[248px] flex-shrink-0 bg-[#F7F7F7] border-r border-[#DCDCDC] flex flex-col select-none">
          {/* Connections */}
          <div className="px-3 pt-3 pb-3 border-b border-[#E2E2E2]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[13px] font-semibold text-[#222222]">
                Connections
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Upload Excel file"
                className="text-[#4B5563] hover:text-[#111827] transition-colors cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={`Click to replace "${activeSource.name}" (${activeSource.connectorLabel})`}
              className="w-full text-left bg-[#EAEAEA] hover:bg-[#E2E2E2] border border-[#D4D4D4] px-2.5 py-2 transition-colors cursor-pointer relative"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-normal text-[#222222] truncate">
                  {activeSource.name}
                </span>
                <ChevronDown className="w-3 h-3 text-[#374151] flex-shrink-0" />
              </div>
              <div className="text-[10.5px] text-[#7A8189] leading-tight mt-0.5 truncate">
                {activeSource.connectorLabel}
              </div>
            </button>
          </div>

          {/* Sheets */}
          <div className="px-3 pt-3 pb-4 flex-1 overflow-y-auto">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[13px] font-semibold text-[#222222]">Sheets</span>
              <button
                type="button"
                onClick={() => setSearchOpen((prev) => !prev)}
                title="Search sheets"
                className="text-[#6B7280] hover:text-[#111827] transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            </div>

            {searchOpen && (
              <div className="mb-2.5">
                <input
                  type="text"
                  value={sheetQuery}
                  onChange={(e) => setSheetQuery(e.target.value)}
                  placeholder="Filter sheets..."
                  className="w-full px-2 py-1 text-[12px] bg-white border border-[#D1D5DB] rounded-[2px] text-[#222222] focus:outline-none focus:border-[#4A8FE0]"
                />
              </div>
            )}

            <label className="flex items-start gap-2 cursor-pointer mb-1">
              <input
                type="checkbox"
                checked={useDataInterpreter}
                onChange={(e) => setUseDataInterpreter(e.target.checked)}
                className="mt-0.5 w-3.5 h-3.5 accent-[#1D6FA5] border border-[#B5B9BF] rounded-[2px]"
              />
              <span className="text-[12.5px] font-normal text-[#6B7280] leading-snug">
                Use Data Interpreter
              </span>
            </label>
            <p className="pl-[22px] text-[11.5px] leading-[1.35] text-[#555555] mb-4">
              Data Interpreter might be able to clean your {activeSource.connectorLabel}{' '}
              workbook.
            </p>

            {/* Draggable Sheets List */}
            <div className="space-y-0.5">
              {filteredSheets.map((sheet) => {
                const isAdded = droppedTables.some((t) => t.id === sheet.id);
                return (
                  <button
                    key={sheet.id}
                    type="button"
                    draggable
                    onDragStart={(e) => handleDragStart(e, sheet)}
                    onDoubleClick={() => addTableToModel(sheet)}
                    onClick={() => {
                      if (isAdded) setSelectedTableId(sheet.id);
                    }}
                    title={
                      isAdded
                        ? `${sheet.name} (click to inspect)`
                        : 'Drag onto canvas or double-click to add'
                    }
                    className={`w-full flex items-center gap-2 px-1.5 py-1.5 text-left text-[13px] font-normal rounded-[2px] transition-colors cursor-grab active:cursor-grabbing ${
                      selectedTableId === sheet.id && isAdded
                        ? 'bg-[#E3EEF7] text-[#111827]'
                        : 'text-[#2D2D2D] hover:bg-[#EAEAEA]'
                    }`}
                  >
                    <Table2 className="w-3.5 h-3.5 text-[#5F6670] flex-shrink-0" />
                    <span className="truncate">{sheet.name}</span>
                  </button>
                );
              })}
              {filteredSheets.length === 0 && (
                <div className="px-1.5 py-2 text-[12px] text-[#9CA3AF]">
                  No matching sheets
                </div>
              )}
            </div>

            {/* Extra Actions */}
            <div className="mt-4 space-y-1">
              <button
                type="button"
                className="w-full flex items-center gap-2 px-1.5 py-1.5 text-left text-[13px] font-normal text-[#4B5563] hover:bg-[#EAEAEA] rounded-[2px] transition-colors cursor-pointer"
              >
                <Network className="w-3.5 h-3.5 text-[#6B7280] flex-shrink-0" />
                <span>New Union</span>
              </button>
              <button
                type="button"
                disabled
                className="w-full flex items-center gap-2 px-1.5 py-1.5 text-left text-[13px] font-normal text-[#A3A9B1] cursor-default"
              >
                <Table2 className="w-3.5 h-3.5 text-[#C0C5CC] flex-shrink-0" />
                <span>New Table Extension</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Canvas Area */}
        <main className="flex-1 bg-white flex flex-col min-w-0 min-h-0">
          {activeTab.kind === 'data-source' ? (
            <>
              {/* Source Title & Filters Header */}
              <div className="px-6 pt-4 pb-2 flex items-start justify-between gap-4 flex-shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex items-center gap-0.5 text-[#7A8189] flex-shrink-0">
                    <Database className="w-4 h-4" />
                    <ChevronDown className="w-3 h-3" />
                  </div>
                  <h1 className="text-[26px] font-light text-[#4B5563] tracking-[-0.01em] truncate">
                    {canvasHeading}
                  </h1>
                </div>

                {droppedTables.length > 0 && (
                  <div className="flex flex-col items-end flex-shrink-0 pt-0.5">
                    <span className="text-[12px] font-medium text-[#374151] leading-tight">
                      Filters
                    </span>
                    <div className="flex items-center gap-2 text-[12px] leading-tight mt-0.5">
                      <span className="text-[#4B5563]">0</span>
                      <span className="text-[#D1D5DB]">|</span>
                      <button
                        type="button"
                        className="text-[#1D6FA5] hover:underline cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Upper Data Model Canvas */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`flex-1 flex relative px-8 py-6 overflow-auto min-h-[180px] transition-colors ${
                  isDragOver
                    ? 'bg-[#F0F7FF] ring-2 ring-inset ring-[#60A5FA]/60'
                    : 'bg-white'
                } ${
                  droppedTables.length === 0
                    ? 'flex-col items-center justify-center pb-12'
                    : 'items-start justify-start pt-10'
                }`}
              >
                {droppedTables.length === 0 || !rootTable ? (
                  <div className="flex flex-col items-center text-center">
                    <DataModelIllustration />
                    <p className="text-[18px] font-normal text-[#4B5563] mt-5">
                      Drag tables here to create a data model
                    </p>
                    <button
                      type="button"
                      onClick={() => applyNewSource(activeSource)}
                      className="text-[15px] font-medium text-[#1D6FA5] hover:underline mt-2.5 cursor-pointer"
                    >
                      Learn more
                    </button>
                  </div>
                ) : (
                  <div className="w-full flex items-start justify-between gap-4">
                    <div
                      className="flex items-center flex-shrink-0"
                      style={{ height: `${childStackHeight}px` }}
                    >
                      {/* Root Table Node */}
                      <div
                        className="flex items-center"
                        style={{
                          transform: `translateY(${rootCenterY - childStackHeight / 2}px)`,
                        }}
                      >
                        <div
                          onClick={() => setSelectedTableId(rootTable.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              setSelectedTableId(rootTable.id);
                            }
                          }}
                          className={`group w-[184px] h-[36px] px-3 flex items-center justify-between border rounded-[2px] cursor-pointer transition-colors ${
                            selectedTableId === rootTable.id ||
                            activeRelationship?.leftTableId === rootTable.id
                              ? 'bg-[#C2DCF3] border-[#5D6D7E]'
                              : 'bg-white border-[#8A949E] hover:border-[#4A8FE0]'
                          }`}
                        >
                          <span className="text-[13px] font-semibold text-[#1F2937] truncate">
                            {rootTable.name}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeTableFromModel(rootTable.id);
                            }}
                            title={`Remove ${rootTable.name}`}
                            className="text-[#5F6670] hover:text-[#111827] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Curved SVG Relationship Noodles */}
                      {childTables.length > 0 && (
                        <svg
                          width={CONNECTOR_WIDTH}
                          height={childStackHeight}
                          viewBox={`0 0 ${CONNECTOR_WIDTH} ${childStackHeight}`}
                          fill="none"
                          className="flex-shrink-0 overflow-visible"
                        >
                          {childTables.map((child, idx) => {
                            const rel = relationships.find(
                              (r) =>
                                r.leftTableId === rootTable.id &&
                                r.rightTableId === child.id
                            );
                            const isSelected = rel?.id === activeRelationship?.id;
                            const endY = idx * (NODE_HEIGHT + NODE_GAP) + NODE_HEIGHT / 2;
                            const cpX = CONNECTOR_WIDTH * 0.45;
                            const d = `M 0 ${rootCenterY} C ${cpX} ${rootCenterY}, ${cpX} ${endY}, ${CONNECTOR_WIDTH} ${endY}`;

                            return (
                              <g
                                key={child.id}
                                onClick={() => {
                                  if (rel) setSelectedRelationshipId(rel.id);
                                }}
                                className="cursor-pointer"
                              >
                                <path d={d} stroke="transparent" strokeWidth="12" />
                                <path
                                  d={d}
                                  stroke={isSelected ? '#3B82B6' : '#5F6C7B'}
                                  strokeWidth={isSelected ? 2 : 1.5}
                                  fill="none"
                                />
                              </g>
                            );
                          })}
                        </svg>
                      )}

                      {/* Child Table Nodes */}
                      {childTables.length > 0 && (
                        <div
                          className="flex flex-col"
                          style={{ gap: `${NODE_GAP}px` }}
                        >
                          {childTables.map((child) => {
                            const rel = relationships.find(
                              (r) =>
                                r.leftTableId === rootTable.id &&
                                r.rightTableId === child.id
                            );
                            const isRelActive = rel?.id === activeRelationship?.id;
                            const isNodeSelected =
                              selectedTableId === child.id || isRelActive;

                            return (
                              <div
                                key={child.id}
                                onClick={() => {
                                  setSelectedTableId(child.id);
                                  if (rel) setSelectedRelationshipId(rel.id);
                                }}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    setSelectedTableId(child.id);
                                    if (rel) setSelectedRelationshipId(rel.id);
                                  }
                                }}
                                className={`group w-[184px] h-[36px] px-3 flex items-center justify-between border rounded-[2px] cursor-pointer transition-colors ${
                                  isNodeSelected
                                    ? 'bg-[#C2DCF3] border-[#5D6D7E]'
                                    : 'bg-white border-[#8A949E] hover:border-[#4A8FE0]'
                                }`}
                              >
                                <span className="text-[13px] font-semibold text-[#1F2937] truncate">
                                  {child.name}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    removeTableFromModel(child.id);
                                  }}
                                  title={`Remove ${child.name}`}
                                  className="text-[#5F6670] hover:text-[#111827] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleClearModel}
                      className="text-[11.5px] font-normal text-[#6B7280] hover:text-[#1D6FA5] hover:underline cursor-pointer flex-shrink-0"
                    >
                      Clear model
                    </button>
                  </div>
                )}
              </div>

              {/* Lower Split Relationship Editor + Data Preview Grid */}
              {droppedTables.length > 0 && selectedTable && (
                <DataSourceGrid
                  droppedTables={droppedTables}
                  relationships={relationships}
                  selectedTable={selectedTable}
                  selectedRelationshipId={activeRelationship?.id ?? null}
                  onSelectRelationship={(relId) => setSelectedRelationshipId(relId)}
                  onUpdateRelationship={handleUpdateRelationship}
                />
              )}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-8 bg-white">
              <p className="text-[16px] font-light text-[#6B7280]">
                {activeTab.label} — Ready to build visualizations from{' '}
                <span className="font-medium text-[#374151]">{activeSource.name}</span>
              </p>
              <button
                type="button"
                onClick={() => setActiveTabId('data-source')}
                className="mt-3 text-[13px] font-medium text-[#1D6FA5] hover:underline cursor-pointer"
              >
                Return to Data Source
              </button>
            </div>
          )}
        </main>
      </div>
      )}

      {/* Bottom Tab Bar */}
      <footer className="h-[34px] bg-[#F5F5F5] border-t border-[#D4D4D4] flex items-center justify-between flex-shrink-0 select-none relative">
        {/* Dismissible "Go to Worksheet" callout matching screenshot */}
        {showGoToWorksheet && activeTab.kind === 'data-source' && (
          <div className="absolute left-[112px] bottom-[38px] z-30 flex items-center gap-2.5 bg-[#F4F5F6] border border-[#D4D7DC] shadow-sm px-3 py-2 rounded-[2px] text-[12.5px] text-[#374151]">
            <BarChart2 className="w-4 h-4 text-[#5F6670] flex-shrink-0" />
            <button
              type="button"
              onClick={() => {
                setActiveTabId('sheet-1');
                setShowGoToWorksheet(false);
              }}
              className="hover:text-[#111827] whitespace-nowrap cursor-pointer"
            >
              Go to Worksheet
            </button>
            <button
              type="button"
              onClick={() => setShowGoToWorksheet(false)}
              aria-label="Dismiss worksheet tip"
              className="text-[#9CA3AF] hover:text-[#4B5563] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <div className="w-2.5 h-2.5 bg-[#F4F5F6] border-r border-b border-[#D4D7DC] rotate-45 absolute left-8 -bottom-[6px]" />
          </div>
        )}

        <div className="flex items-stretch h-full overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            const isHighlightedSheet =
              tab.id === 'sheet-1' && !isActive && droppedTables.length > 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTabId(tab.id);
                  if (tab.id !== 'data-source') setShowGoToWorksheet(false);
                }}
                className={`px-3.5 flex items-center gap-1.5 text-[12.5px] leading-none border-r border-[#D4D4D4] transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-[#222222] font-medium -mt-px relative z-10'
                    : isHighlightedSheet
                      ? 'bg-[#EB9B58] text-[#222222] font-normal hover:bg-[#E48E45]'
                      : 'bg-[#F5F5F5] text-[#4B5563] font-normal hover:bg-[#EAEAEA]'
                }`}
              >
                {tab.kind === 'data-source' && (
                  <Database className="w-3 h-3 text-[#6B7280]" />
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}

          <div className="flex items-center px-1.5 gap-0.5">
            <button
              type="button"
              onClick={() => handleAddTab('sheet')}
              title="New Worksheet"
              className="p-1.5 text-[#6B7280] hover:bg-[#E5E7EB] hover:text-[#111827] rounded-[2px] transition-colors cursor-pointer"
            >
              <BarChart2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleAddTab('dashboard')}
              title="New Dashboard"
              className="p-1.5 text-[#6B7280] hover:bg-[#E5E7EB] hover:text-[#111827] rounded-[2px] transition-colors cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleAddTab('story')}
              title="New Story"
              className="p-1.5 text-[#6B7280] hover:bg-[#E5E7EB] hover:text-[#111827] rounded-[2px] transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-0.5 pr-2 text-[#B0B5BC]">
          <button
            type="button"
            disabled
            aria-label="Scroll tabs left"
            className="p-1 cursor-default"
          >
            <ChevronLeft className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled
            aria-label="Scroll tabs right"
            className="p-1 cursor-default"
          >
            <ChevronRight className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled
            aria-label="Sheet sorter"
            className="p-1 cursor-default"
          >
            <LayoutGrid className="w-3 h-3" />
          </button>
        </div>
      </footer>

      {/* Worksheet Status Bar */}
      {activeTab.kind === 'sheet' && (
        <div className="h-[22px] bg-[#F2F2F2] border-t border-[#DFDFDF] px-3 flex items-center gap-4 text-[11px] text-[#4B5563] flex-shrink-0 select-none tabular-nums">
          <span>
            {worksheetStatus.marks} {worksheetStatus.marks === 1 ? 'mark' : 'marks'}
          </span>
          <span>
            {worksheetStatus.rows} {worksheetStatus.rows === 1 ? 'row' : 'rows'} by{' '}
            {worksheetStatus.cols} {worksheetStatus.cols === 1 ? 'column' : 'columns'}
          </span>
          {worksheetStatus.measureLabel && worksheetStatus.measureTotal !== null && (
            <span>
              {worksheetStatus.measureLabel}:{' '}
              {Math.round(worksheetStatus.measureTotal).toLocaleString()}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
