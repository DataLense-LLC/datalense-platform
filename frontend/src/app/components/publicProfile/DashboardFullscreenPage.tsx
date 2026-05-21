import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Loader2,
  Minimize2,
  Save,
  Share2,
  SortAsc,
  SortDesc,
} from 'lucide-react';
import { DashboardBuilder, SuperstoreDashboard } from '../workspace/dashboard';
import {
  WorksheetView,
  type WorksheetViewHandle,
} from '../workspace/WorksheetView';
import type { SavedDashboardPayload } from '../workspace/dashboard/types';
import { ExportMenu } from './ExportMenu';
import { useAuth } from '../auth';
import {
  getDashboard,
  incrementViews,
  parseComposedDashboardState,
  parseWorksheetState,
  reconstructDataSource,
  serializeDatasetSnapshot,
  updateDashboard,
} from './dashboardApi';

export function DashboardFullscreenPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { requireAuth } = useAuth();
  const worksheetRef = useRef<WorksheetViewHandle | null>(null);
  const stateDashboard = (
    location.state as { dashboard?: SavedDashboardPayload } | null
  )?.dashboard;

  const [dashboard, setDashboard] = useState<SavedDashboardPayload | null>(
    stateDashboard && stateDashboard.id === id ? stateDashboard : null
  );
  const [loading, setLoading] = useState<boolean>(!dashboard);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [sortMode, setSortMode] = useState<'none' | 'asc' | 'desc'>('none');
  const [swapCounter, setSwapCounter] = useState(0);
  const [showMeOpen, setShowMeOpen] = useState(false);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }

    let active = true;
    const load = async () => {
      if (!stateDashboard || stateDashboard.id !== id) {
        const result = await getDashboard(id);
        if (!active) return;
        setDashboard(result.dashboard);
        const ws = parseWorksheetState(result.dashboard);
        if (ws) setSortMode(ws.sortMode);
      } else {
        const ws = parseWorksheetState(stateDashboard);
        if (ws) setSortMode(ws.sortMode);
      }
      setLoading(false);
      await incrementViews(id);
    };

    load();
    return () => {
      active = false;
    };
  }, [id, stateDashboard]);

  const dataSource = useMemo(
    () => reconstructDataSource(dashboard?.datasetJson, dashboard?.dataSourceName),
    [dashboard]
  );

  const worksheetState = useMemo(() => parseWorksheetState(dashboard), [dashboard]);
  const composedState = useMemo(
    () => parseComposedDashboardState(dashboard),
    [dashboard]
  );

  const restoredTables = useMemo(() => {
    const ids =
      worksheetState?.droppedTableIds ?? composedState?.droppedTableIds ?? [];
    if (ids.length === 0) return dataSource.sheets;
    const matched = dataSource.sheets.filter((s) => ids.includes(s.id));
    return matched.length > 0 ? matched : dataSource.sheets;
  }, [composedState, dataSource.sheets, worksheetState]);

  const handleEdit = () => {
    if (!dashboard) return;
    navigate('/workspace/home', {
      state: {
        dataSource,
        editDashboard: dashboard,
        openDashboardTab: !worksheetState,
      },
    });
  };

  const handleSave = (payload: SavedDashboardPayload) => {
    if (!dashboard?.id) return;
    requireAuth('Sign in or create an account to save changes.', async () => {
      setIsSaving(true);
      setSaveStatus(null);
      try {
        const result = await updateDashboard(dashboard.id!, payload);
        setDashboard(result.dashboard);
        setSaveStatus(
          result.source === 'backend'
            ? 'Saved to PostgreSQL'
            : 'Saved locally (backend offline)'
        );
        if (result.dashboard.id && result.dashboard.id !== id) {
          navigate(`/public-profile/${encodeURIComponent(result.dashboard.id)}`, {
            replace: true,
            state: { dashboard: result.dashboard },
          });
        }
      } finally {
        setIsSaving(false);
      }
    });
  };

  const handleSaveWorksheet = () => {
    if (!dashboard || !worksheetRef.current) return;
    const nextState = worksheetRef.current.getProjectState();
    const configJson = JSON.stringify(nextState);
    const datasetJson = serializeDatasetSnapshot(dataSource, restoredTables);
    void handleSave({
      ...dashboard,
      visualConfigJson: configJson,
      datasetJson,
      visuals: [
        {
          visualKey: 'worksheet-main',
          title: nextState.sheetLabel,
          visualType: nextState.chartKind,
          tabName: 'DESCRIPTIVE',
          configJson,
          sortOrder: 0,
        },
      ],
    });
  };

  const handleCopyShareLink = async () => {
    if (!dashboard?.id) return;
    const url = `${window.location.origin}/public-profile/${encodeURIComponent(dashboard.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // clipboard permission unavailable
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#F8FAFC] gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[#2D5E7D]" />
        <p className="text-[13.5px] text-[#4B5563]">Loading saved project...</p>
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#F8FAFC] px-6 text-center">
        <h1 className="text-[20px] font-semibold text-[#111827]">
          Dashboard not found
        </h1>
        <p className="text-[13.5px] text-[#6B7280] mt-2 max-w-[400px]">
          This project may have been deleted or the backend database is not running.
        </p>
        <button
          type="button"
          onClick={() => navigate('/public-profile')}
          className="mt-5 px-4 py-2 bg-[#2D5E7D] hover:bg-[#234C66] text-white text-[13px] font-semibold rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Saved Dashboards</span>
        </button>
      </div>
    );
  }

  // Render saved Composed Multi-Sheet Dashboard directly
  if (composedState) {
    const sheetTabs = Object.keys(composedState.sheets).map((sheetId) => ({
      id: sheetId,
      label: composedState.sheets[sheetId]?.sheetLabel || sheetId,
      kind: 'sheet' as const,
    }));

    return (
      <DashboardBuilder
        dashboardLabel={composedState.dashboardLabel}
        dataSource={dataSource}
        droppedTables={restoredTables}
        availableSheetTabs={sheetTabs}
        sheetStates={composedState.sheets}
        placedSheetIds={composedState.placedSheetIds}
        title={composedState.title || dashboard.title}
        showTitle={composedState.showTitle}
        sizePreset={composedState.sizePreset}
        isFullScreen
        isSaving={isSaving}
        saveStatus={saveStatus}
        onEditDashboard={handleEdit}
        onExitFullScreen={() => navigate('/public-profile')}
        onSave={() => {
          const datasetJson = serializeDatasetSnapshot(dataSource, restoredTables);
          void handleSave({
            ...dashboard,
            datasetJson,
          });
        }}
        footerActions={
          <ExportMenu
            dashboard={dashboard}
            variant="bar"
            onExported={(label) => {
              setSaveStatus(`Exported ${label}`);
              window.setTimeout(() => setSaveStatus(null), 3000);
            }}
          />
        }
      />
    );
  }

  // Render saved Worksheet project directly (NOT the Superstore template!)
  if (worksheetState) {
    return (
      <div className="fixed inset-0 z-50 h-screen w-screen flex flex-col bg-white overflow-hidden">
        <header className="h-[46px] bg-[#2D5E7D] text-white px-5 flex items-center justify-between gap-4 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-[17px] font-normal truncate">{dashboard.title}</h1>
            <span className="text-[10.5px] px-2 py-0.5 rounded-full bg-white/15 uppercase tracking-wide flex-shrink-0">
              Worksheet
            </span>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => setSwapCounter((c) => c + 1)}
              title="Swap Rows & Columns"
              className="p-1.5 bg-white/10 hover:bg-white/20 rounded-[2px] cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSortMode((m) => (m === 'asc' ? 'none' : 'asc'))}
              title="Sort Ascending"
              className={`p-1.5 rounded-[2px] cursor-pointer ${
                sortMode === 'asc' ? 'bg-white text-[#2D5E7D]' : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              <SortAsc className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSortMode((m) => (m === 'desc' ? 'none' : 'desc'))}
              title="Sort Descending"
              className={`p-1.5 rounded-[2px] cursor-pointer ${
                sortMode === 'desc' ? 'bg-white text-[#2D5E7D]' : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              <SortDesc className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowMeOpen((prev) => !prev)}
              className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-[11.5px] font-medium rounded-[2px] cursor-pointer"
            >
              Chart Type
            </button>
          </div>
        </header>

        <WorksheetView
          ref={worksheetRef}
          key={dashboard.id}
          sheetLabel={worksheetState.sheetLabel}
          activeSource={dataSource}
          droppedTables={restoredTables}
          showMeOpen={showMeOpen}
          sortMode={sortMode}
          swapCounter={swapCounter}
          clearCounter={0}
          initialState={worksheetState}
        />

        <footer className="h-[44px] bg-[#2D5E7D] text-white px-5 flex items-center justify-between gap-4 flex-shrink-0 text-[12.5px]">
          <div className="truncate text-white/95">
            Data source: <span className="font-semibold">{dataSource.name}</span>
            {saveStatus && (
              <span className="ml-3 text-[11.5px] bg-white/15 px-2 py-0.5 rounded-[2px]">
                {saveStatus}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <ExportMenu
              dashboard={dashboard}
              variant="bar"
              onExported={(label) => {
                setSaveStatus(`Exported ${label}`);
                window.setTimeout(() => setSaveStatus(null), 3000);
              }}
            />
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white text-[12px] font-medium rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Link Copied' : 'Share'}</span>
            </button>
            <button
              type="button"
              onClick={handleEdit}
              className="px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white text-[12px] font-medium rounded-[2px] cursor-pointer"
            >
              Edit
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveWorksheet}
              className="px-3 py-1.5 bg-[#1B96FF] hover:bg-[#0D7CE0] disabled:opacity-60 text-white text-[12px] font-medium rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/public-profile')}
              className="px-3.5 py-1.5 bg-white hover:bg-[#F3F4F6] text-[#1F2937] text-[12px] font-semibold rounded-[2px] inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Exit full screen</span>
            </button>
          </div>
        </footer>
      </div>
    );
  }

  return (
    <SuperstoreDashboard
      dataSource={dataSource}
      initialDashboard={dashboard}
      isFullScreen
      onExitFullScreen={() => navigate('/public-profile')}
      onEditDashboard={handleEdit}
      onSaveToProfile={handleSave}
      isSaving={isSaving}
      saveStatus={saveStatus}
      footerActions={
        <ExportMenu
          dashboard={dashboard}
          variant="bar"
          onExported={(label) => {
            setSaveStatus(`Exported ${label}`);
            window.setTimeout(() => setSaveStatus(null), 3000);
          }}
        />
      }
    />
  );
}
