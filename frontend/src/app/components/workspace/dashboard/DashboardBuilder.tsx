import { useState } from 'react';
import { motion } from 'motion/react';
import {
  BarChart2,
  Check,
  ChevronDown,
  Minimize2,
  Pencil,
  Save,
  X,
} from 'lucide-react';
import type { DataSourceConfig, SheetItem, WorkspaceTab } from '../types';
import type { WorksheetProjectState } from '../WorksheetView';
import {
  SheetVisualPreview,
  type CrossFilterSelection,
} from './SheetVisualPreview';

export type DashboardSizePreset = 'auto' | 'desktop' | 'tablet' | 'phone';

export interface ComposedDashboardState {
  kind: 'composed-dashboard';
  dashboardLabel: string;
  title: string;
  showTitle: boolean;
  sizePreset: DashboardSizePreset;
  placedSheetIds: string[];
  sheets: Record<string, WorksheetProjectState>;
  droppedTableIds: string[];
}

interface DashboardBuilderProps {
  dashboardLabel: string;
  dataSource: DataSourceConfig;
  droppedTables: SheetItem[];
  availableSheetTabs: WorkspaceTab[];
  sheetStates: Record<string, WorksheetProjectState>;
  placedSheetIds: string[];
  title: string;
  showTitle: boolean;
  sizePreset: DashboardSizePreset;
  isFullScreen?: boolean;
  isSaving?: boolean;
  saveStatus?: string | null;
  footerActions?: React.ReactNode;
  onChangeTitle?: (title: string) => void;
  onChangeShowTitle?: (show: boolean) => void;
  onChangeSizePreset?: (preset: DashboardSizePreset) => void;
  onChangePlacedSheetIds?: (ids: string[]) => void;
  onOpenSheetTab?: (sheetId: string) => void;
  onSave?: () => void;
  onEditDashboard?: () => void;
  onExitFullScreen?: () => void;
}

const SIZE_CLASSES: Record<DashboardSizePreset, string> = {
  auto: 'w-full',
  desktop: 'w-full max-w-[1200px] mx-auto',
  tablet: 'w-full max-w-[900px] mx-auto',
  phone: 'w-full max-w-[420px] mx-auto',
};

function buildFallbackSheetState(
  tab: WorkspaceTab,
  dataSource: DataSourceConfig,
  droppedTables: SheetItem[]
): WorksheetProjectState {
  const sheet = droppedTables[0] ?? dataSource.sheets[0];
  const cols = sheet?.columns ?? [];
  const dimCol =
    cols.find((c) => c.name.toLowerCase() === 'category') ??
    cols.find((c) => c.type === 'string');
  const measureCol =
    cols.find((c) => c.name.toLowerCase() === 'sales') ??
    cols.find((c) => c.type === 'number' && !c.name.toLowerCase().includes('row id'));

  return {
    kind: 'worksheet',
    sheetLabel: tab.label,
    columnPills:
      sheet && measureCol
        ? [
            {
              id: `${sheet.id}::${measureCol.name}`,
              tableName: sheet.name,
              name: measureCol.name,
              dataType: measureCol.type,
              role: 'measure',
              aggregation: 'SUM',
            },
          ]
        : [],
    rowPills:
      sheet && dimCol
        ? [
            {
              id: `${sheet.id}::${dimCol.name}`,
              tableName: sheet.name,
              name: dimCol.name,
              dataType: dimCol.type,
              role: 'dimension',
            },
          ]
        : [],
    filterPills: [],
    filterValues: {},
    colorField: null,
    sizeField: null,
    labelField: null,
    showLabels: false,
    chartKind: 'horizontal-bars',
    sortMode: 'none',
    selectedSlice: null,
    droppedTableIds: droppedTables.map((t) => t.id),
  };
}

export function DashboardBuilder({
  dashboardLabel,
  dataSource,
  droppedTables,
  availableSheetTabs,
  sheetStates,
  placedSheetIds,
  title,
  showTitle,
  sizePreset,
  isFullScreen = false,
  isSaving = false,
  saveStatus,
  footerActions,
  onChangeTitle,
  onChangeShowTitle,
  onChangeSizePreset,
  onChangePlacedSheetIds,
  onOpenSheetTab,
  onSave,
  onEditDashboard,
  onExitFullScreen,
}: DashboardBuilderProps) {
  const [isDragOverCanvas, setIsDragOverCanvas] = useState(false);
  const [draggedTileId, setDraggedTileId] = useState<string | null>(null);
  const [crossFilter, setCrossFilter] = useState<CrossFilterSelection | null>(null);

  const getSheetState = (sheetId: string): WorksheetProjectState | null => {
    if (sheetStates[sheetId]) return sheetStates[sheetId];
    const tab = availableSheetTabs.find((t) => t.id === sheetId);
    if (!tab) return null;
    return buildFallbackSheetState(tab, dataSource, droppedTables);
  };

  const addSheetToDashboard = (sheetId: string) => {
    if (!onChangePlacedSheetIds) return;
    if (placedSheetIds.includes(sheetId)) return;
    onChangePlacedSheetIds([...placedSheetIds, sheetId]);
  };

  const removeSheetFromDashboard = (sheetId: string) => {
    if (!onChangePlacedSheetIds) return;
    onChangePlacedSheetIds(placedSheetIds.filter((id) => id !== sheetId));
  };

  const reorderPlacedSheets = (sourceId: string, targetId: string) => {
    if (!onChangePlacedSheetIds || sourceId === targetId) return;
    const fromIdx = placedSheetIds.indexOf(sourceId);
    const toIdx = placedSheetIds.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...placedSheetIds];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onChangePlacedSheetIds(next);
  };

  const handleCanvasDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOverCanvas(false);
    const sheetId = event.dataTransfer.getData('application/x-datalense-sheet');
    if (sheetId) addSheetToDashboard(sheetId);
  };

  const handleSliceClick = (field: string, value: string) => {
    setCrossFilter((prev) =>
      prev && prev.field === field && prev.value === value ? null : { field, value }
    );
  };

  const gridColsClass =
    placedSheetIds.length <= 1 || sizePreset === 'phone'
      ? 'grid-cols-1'
      : 'grid-cols-1 md:grid-cols-2';

  return (
    <div
      className={`flex-1 flex flex-col bg-white overflow-hidden min-h-0 ${
        isFullScreen ? 'fixed inset-0 z-50 h-screen w-screen' : ''
      }`}
    >
      {/* Full-screen header bar */}
      {isFullScreen && (
        <header className="h-[46px] bg-[#2D5E7D] text-white px-5 flex items-center justify-between gap-4 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-[17px] font-normal truncate">{title || dashboardLabel}</h1>
            <span className="text-[10.5px] px-2 py-0.5 rounded-full bg-white/15 uppercase tracking-wide flex-shrink-0">
              {placedSheetIds.length}{' '}
              {placedSheetIds.length === 1 ? 'Sheet' : 'Sheets'}
            </span>
          </div>
          {crossFilter && (
            <button
              type="button"
              onClick={() => setCrossFilter(null)}
              className="text-[11.5px] bg-white/15 hover:bg-white/25 px-2.5 py-1 rounded-[3px] cursor-pointer"
            >
              Filtered: {crossFilter.field} = {crossFilter.value} ×
            </button>
          )}
        </header>
      )}

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Dashboard Sidebar matching Tableau template */}
        {!isFullScreen && (
          <aside className="w-[232px] flex-shrink-0 bg-[#F7F7F7] border-r border-[#DCDCDC] flex flex-col select-none overflow-y-auto">
            <div className="h-[34px] px-3 border-b border-[#E2E2E2] bg-[#FAFAFA] flex items-center flex-shrink-0">
              <span className="text-[13px] font-semibold text-[#222222]">Dashboard</span>
            </div>

            {/* Size Selector */}
            <div className="px-3 py-3 border-b border-[#E2E2E2]">
              <div className="text-[12px] font-semibold text-[#333333] mb-1.5">Size</div>
              <div className="relative">
                <select
                  value={sizePreset}
                  onChange={(e) =>
                    onChangeSizePreset?.(e.target.value as DashboardSizePreset)
                  }
                  aria-label="Dashboard size"
                  className="w-full appearance-none bg-white border border-[#C9CED6] rounded-[2px] pl-2.5 pr-6 py-1 text-[12px] text-[#333333] focus:outline-none focus:border-[#2D5E7D] cursor-pointer"
                >
                  <option value="auto">Automatic</option>
                  <option value="desktop">Desktop (1200×800)</option>
                  <option value="tablet">Tablet (900×700)</option>
                  <option value="phone">Phone (420px)</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#4B5563] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            {/* Draggable Sheets List */}
            <div className="px-3 py-3 flex-1 overflow-y-auto">
              <div className="text-[12px] font-semibold text-[#333333] mb-2">Sheets</div>
              <div className="space-y-1">
                {availableSheetTabs.map((tab) => {
                  const isPlaced = placedSheetIds.includes(tab.id);
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/x-datalense-sheet', tab.id);
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onDoubleClick={() => addSheetToDashboard(tab.id)}
                      onClick={() => addSheetToDashboard(tab.id)}
                      title={
                        isPlaced
                          ? `${tab.label} is on this dashboard`
                          : 'Drag onto dashboard or click to add'
                      }
                      className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[3px] text-[12.5px] transition-colors cursor-grab active:cursor-grabbing ${
                        isPlaced
                          ? 'bg-[#E3EEF7] text-[#1E3A5F] font-medium'
                          : 'text-[#333333] hover:bg-[#EAEAEA]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <BarChart2 className="w-3.5 h-3.5 text-[#5F6670] flex-shrink-0" />
                        <span className="truncate">{tab.label}</span>
                      </span>
                      {isPlaced && <Check className="w-3.5 h-3.5 text-[#2D5E7D] flex-shrink-0" />}
                    </button>
                  );
                })}
                {availableSheetTabs.length === 0 && (
                  <p className="text-[11.5px] text-[#9CA3AF] px-1">
                    Click <strong>+ Sheet</strong> below to create a visual.
                  </p>
                )}
              </div>
            </div>

            {/* Bottom Show Title Toggle */}
            <div className="px-3 py-3 border-t border-[#E2E2E2] bg-[#FAFAFA] flex-shrink-0">
              <label className="flex items-center gap-2 text-[12px] text-[#333333] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showTitle}
                  onChange={(e) => onChangeShowTitle?.(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[#2D5E7D]"
                />
                <span>Show dashboard title</span>
              </label>
            </div>
          </aside>
        )}

        {/* Main Dashboard Drop Canvas */}
        <main
          onDragOver={(e) => {
            if (!isFullScreen) {
              e.preventDefault();
              setIsDragOverCanvas(true);
            }
          }}
          onDragLeave={() => setIsDragOverCanvas(false)}
          onDrop={handleCanvasDrop}
          className={`flex-1 overflow-auto p-5 transition-colors min-w-0 ${
            isDragOverCanvas
              ? 'bg-[#F0F7FF] ring-2 ring-inset ring-[#60A5FA]/60'
              : 'bg-[#F2F4F7]'
          }`}
        >
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className={`${SIZE_CLASSES[sizePreset]} min-h-full bg-white border border-[#DCE1E7] shadow-sm flex flex-col`}
          >
            {/* Optional Editable Title + Cross-Filter Indicator */}
            {(showTitle || (!isFullScreen && crossFilter)) && (
              <div className="px-5 py-3 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
                {showTitle ? (
                  isFullScreen ? (
                    <h2 className="text-[20px] font-semibold text-[#1F2937]">{title}</h2>
                  ) : (
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => onChangeTitle?.(e.target.value)}
                      placeholder="Dashboard Title"
                      aria-label="Dashboard title"
                      className="text-[20px] font-semibold text-[#1F2937] bg-transparent focus:outline-none focus:bg-[#F3F4F6] px-1.5 -ml-1.5 rounded-[3px] flex-1 min-w-[200px]"
                    />
                  )
                ) : (
                  <span />
                )}

                {crossFilter && (
                  <div className="flex items-center gap-2">
                    <span className="text-[11.5px] px-2.5 py-0.5 rounded-full bg-[#EBF3F9] border border-[#BFD7EA] text-[#2D5E7D] font-medium">
                      Filtered: {crossFilter.field} = {crossFilter.value}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCrossFilter(null)}
                      className="text-[11.5px] text-[#6B7280] hover:text-[#111827] hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Empty State matching screenshot ("Drop sheets here") */}
            {placedSheetIds.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-20 min-h-[380px]">
                <p className="text-[15px] italic text-[#4B5563]">Drop sheets here</p>
                {!isFullScreen && availableSheetTabs.length > 0 && (
                  <p className="text-[12px] text-[#9CA3AF] mt-2">
                    Drag or click any sheet in the left panel to add its visual to this dashboard.
                  </p>
                )}
              </div>
            ) : (
              <div className={`p-4 grid ${gridColsClass} gap-4 flex-1 content-start`}>
                {placedSheetIds.map((sheetId) => {
                  const sheetState = getSheetState(sheetId);
                  if (!sheetState) return null;
                  return (
                    <section
                      key={sheetId}
                      draggable={!isFullScreen}
                      onDragStart={() => setDraggedTileId(sheetId)}
                      onDragOver={(e) => {
                        if (draggedTileId) e.preventDefault();
                      }}
                      onDrop={(e) => {
                        if (draggedTileId) {
                          e.preventDefault();
                          e.stopPropagation();
                          reorderPlacedSheets(draggedTileId, sheetId);
                          setDraggedTileId(null);
                        }
                      }}
                      onDragEnd={() => setDraggedTileId(null)}
                      className={`border border-[#DCE1E7] rounded-[4px] bg-white flex flex-col min-h-[250px] overflow-hidden transition-shadow ${
                        draggedTileId === sheetId ? 'opacity-50' : 'hover:shadow-sm'
                      }`}
                    >
                      <div className="px-3.5 py-2 border-b border-[#ECEEF1] bg-[#FAFAFA] flex items-center justify-between gap-2">
                        <h3 className="text-[13px] font-semibold text-[#374151] truncate">
                          {sheetState.sheetLabel}
                        </h3>
                        {!isFullScreen && (
                          <div className="flex items-center gap-1 flex-shrink-0">
                            {onOpenSheetTab && (
                              <button
                                type="button"
                                onClick={() => onOpenSheetTab(sheetId)}
                                title={`Edit ${sheetState.sheetLabel}`}
                                className="p-1 text-[#6B7280] hover:text-[#1D6FA5] rounded cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => removeSheetFromDashboard(sheetId)}
                              title={`Remove ${sheetState.sheetLabel} from dashboard`}
                              className="p-1 text-[#6B7280] hover:text-[#DC2626] rounded cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <SheetVisualPreview
                        sheetState={sheetState}
                        dataSource={dataSource}
                        droppedTables={droppedTables}
                        crossFilter={crossFilter}
                        onSliceClick={handleSliceClick}
                      />
                    </section>
                  );
                })}
              </div>
            )}
          </motion.div>
        </main>
      </div>

      {/* Full-screen Footer Bar */}
      {isFullScreen && (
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
            {footerActions}
            {onEditDashboard && (
              <button
                type="button"
                onClick={onEditDashboard}
                className="px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white text-[12px] font-medium rounded-[2px] cursor-pointer"
              >
                Edit
              </button>
            )}
            {onSave && (
              <button
                type="button"
                disabled={isSaving}
                onClick={onSave}
                className="px-3 py-1.5 bg-[#1B96FF] hover:bg-[#0D7CE0] disabled:opacity-60 text-white text-[12px] font-medium rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            )}
            {onExitFullScreen && (
              <button
                type="button"
                onClick={onExitFullScreen}
                className="px-3.5 py-1.5 bg-white hover:bg-[#F3F4F6] text-[#1F2937] text-[12px] font-semibold rounded-[2px] inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Exit full screen</span>
              </button>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}
