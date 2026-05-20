import { forwardRef, useImperativeHandle, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, ChevronDown, Maximize2, Minimize2, Save, Share2 } from 'lucide-react';
import type { DataSourceConfig } from '../types';
import { AnnotationsTab } from './AnnotationsTab';
import { DescriptiveTab } from './DescriptiveTab';
import { PrescriptiveTab } from './PrescriptiveTab';
import {
  filterByDateRange,
  getComparisonDateRange,
  getDateBounds,
  getPrimarySheet,
  getUniqueRegions,
  normalizeOrdersData,
} from './superstoreMetrics';
import {
  DEFAULT_INSIGHTS,
  DEFAULT_VISUALS,
  type DashboardFilters,
  type DashboardInsight,
  type DashboardTabId,
  type DateComparisonMode,
  type DateGranularity,
  type KpiKey,
  type SavedDashboardPayload,
  type StoredDatasetSnapshot,
} from './types';

export interface SuperstoreDashboardHandle {
  save: () => void;
}

interface SuperstoreDashboardProps {
  dataSource: DataSourceConfig;
  initialDashboard?: SavedDashboardPayload | null;
  isFullScreen?: boolean;
  onExitFullScreen?: () => void;
  onEnterFullScreen?: () => void;
  onSaveToProfile?: (payload: SavedDashboardPayload) => Promise<void> | void;
  saveStatus?: string | null;
  isSaving?: boolean;
  onEditDashboard?: () => void;
  footerActions?: React.ReactNode;
}

export const SuperstoreDashboard = forwardRef<
  SuperstoreDashboardHandle,
  SuperstoreDashboardProps
>(function SuperstoreDashboard({
  dataSource,
  initialDashboard,
  isFullScreen = false,
  onExitFullScreen,
  onEnterFullScreen,
  onSaveToProfile,
  saveStatus,
  isSaving = false,
  onEditDashboard,
  footerActions,
}, ref) {
  const normalizedRows = useMemo(
    () => normalizeOrdersData(dataSource),
    [dataSource]
  );

  const bounds = useMemo(() => getDateBounds(normalizedRows), [normalizedRows]);
  const regions = useMemo(() => getUniqueRegions(normalizedRows), [normalizedRows]);

  const parsedInitialConfig = useMemo<Partial<DashboardFilters>>(() => {
    if (!initialDashboard?.visualConfigJson) return {};
    try {
      return JSON.parse(initialDashboard.visualConfigJson) as Partial<DashboardFilters>;
    } catch {
      return {};
    }
  }, [initialDashboard]);

  const parsedInitialInsights = useMemo<DashboardInsight[]>(() => {
    if (!initialDashboard?.insightsJson) return DEFAULT_INSIGHTS;
    try {
      const parsed = JSON.parse(initialDashboard.insightsJson) as DashboardInsight[];
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_INSIGHTS;
    } catch {
      return DEFAULT_INSIGHTS;
    }
  }, [initialDashboard]);

  const [title, setTitle] = useState(
    initialDashboard?.title ?? 'Super Sample Superstore Dashboard'
  );
  const [activeTab, setActiveTab] = useState<DashboardTabId>(
    initialDashboard?.defaultTab ?? 'DESCRIPTIVE'
  );
  const [insights, setInsights] = useState<DashboardInsight[]>(parsedInitialInsights);
  const [copiedLink, setCopiedLink] = useState(false);
  const [filters, setFilters] = useState<DashboardFilters>({
    startDate: parsedInitialConfig.startDate ?? bounds.start,
    endDate: parsedInitialConfig.endDate ?? bounds.end,
    region:
      parsedInitialConfig.region ??
      (regions.includes('East') ? 'East' : regions[0] ?? 'All'),
    dateComparison: parsedInitialConfig.dateComparison ?? 'Prior Period',
    granularity: parsedInitialConfig.granularity ?? 'Month',
    kpi: parsedInitialConfig.kpi ?? 'sales',
    yAxis: parsedInitialConfig.yAxis ?? 'sales',
    xAxis: parsedInitialConfig.xAxis ?? 'discount',
    breakdown: parsedInitialConfig.breakdown ?? 'Sub-Category',
    selectedState: parsedInitialConfig.selectedState ?? null,
  });

  const updateFilters = (patch: Partial<DashboardFilters>) => {
    setFilters((prev) => ({
      ...prev,
      ...patch,
      selectedState:
        patch.region !== undefined && patch.region !== prev.region
          ? null
          : patch.selectedState !== undefined
            ? patch.selectedState
            : prev.selectedState,
    }));
  };

  const allCurrentRows = useMemo(
    () => filterByDateRange(normalizedRows, filters.startDate, filters.endDate),
    [normalizedRows, filters.startDate, filters.endDate]
  );

  const priorBounds = useMemo(
    () =>
      getComparisonDateRange(
        filters.startDate,
        filters.endDate,
        filters.dateComparison
      ),
    [filters.startDate, filters.endDate, filters.dateComparison]
  );

  const allPriorRows = useMemo(
    () => filterByDateRange(normalizedRows, priorBounds.start, priorBounds.end),
    [normalizedRows, priorBounds.start, priorBounds.end]
  );

  const regionCurrentRows = useMemo(
    () =>
      filters.region === 'All'
        ? allCurrentRows
        : allCurrentRows.filter((r) => r.region === filters.region),
    [allCurrentRows, filters.region]
  );

  const regionPriorRows = useMemo(
    () =>
      filters.region === 'All'
        ? allPriorRows
        : allPriorRows.filter((r) => r.region === filters.region),
    [allPriorRows, filters.region]
  );

  const handleSave = () => {
    if (!onSaveToProfile) return;
    const primarySheet = getPrimarySheet(dataSource);
    let datasetJson: string | undefined;
    if (primarySheet) {
      const snapshot: StoredDatasetSnapshot = {
        sourceName: dataSource.name,
        connectorLabel: dataSource.connectorLabel,
        sheet: {
          ...primarySheet,
          rows: (primarySheet.rows ?? []).slice(0, 300),
        },
      };
      datasetJson = JSON.stringify(snapshot);
    }

    const payload: SavedDashboardPayload = {
      id: initialDashboard?.id,
      title: title.trim() || 'Super Sample Superstore Dashboard',
      author: initialDashboard?.author ?? 'DataLense User',
      description:
        initialDashboard?.description ??
        `Interactive Superstore dashboard built from ${dataSource.name}.`,
      dataSourceName: dataSource.name,
      category: initialDashboard?.category ?? 'Business Dashboards',
      defaultTab: activeTab,
      visualConfigJson: JSON.stringify(filters),
      insightsJson: JSON.stringify(insights),
      datasetJson,
      visuals: DEFAULT_VISUALS,
    };

    onSaveToProfile(payload);
  };

  useImperativeHandle(ref, () => ({
    save: handleSave,
  }));

  const handleCopyShareLink = async () => {
    if (!initialDashboard?.id) return;
    const url = `${window.location.origin}/public-profile/${encodeURIComponent(initialDashboard.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // clipboard permission unavailable
    }
  };

  return (
    <div
      className={`flex flex-col bg-white overflow-hidden ${
        isFullScreen ? 'fixed inset-0 z-50 h-screen w-screen' : 'flex-1 min-h-0 h-full'
      }`}
    >
      {/* Top Slate-Blue Header Bar */}
      <header className="h-[46px] bg-[#2D5E7D] text-white flex items-stretch justify-between flex-shrink-0 select-none">
        <div className="flex items-center px-5 min-w-0 flex-1">
          {isFullScreen ? (
            <h1 className="text-[19px] font-normal tracking-tight truncate">
              {title}
            </h1>
          ) : (
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-label="Dashboard title"
              className="bg-transparent text-white text-[19px] font-normal tracking-tight focus:outline-none focus:bg-white/10 rounded-[2px] px-1.5 -ml-1.5 w-full max-w-[420px]"
            />
          )}
        </div>

        {/* 3 Dashboard Tabs */}
        <nav className="flex items-stretch flex-shrink-0">
          {(['DESCRIPTIVE', 'PRESCRIPTIVE', 'ANNOTATIONS'] as DashboardTabId[]).map(
            (tab) => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`w-[144px] flex items-center justify-center text-[11.5px] font-semibold tracking-[0.04em] transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#2D5E7D]'
                      : 'bg-[#2D5E7D] text-[#D7E8F5] hover:bg-[#386E91] hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              );
            }
          )}
        </nav>
      </header>

      {/* Filter Bar (shown on DESCRIPTIVE & PRESCRIPTIVE tabs) */}
      {activeTab !== 'ANNOTATIONS' && (
        <div className="px-7 py-3.5 bg-white border-b border-[#E5E7EB] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 flex-shrink-0">
          <div>
            <label className="block text-[10.5px] font-medium tracking-[0.03em] text-[#4B5563] uppercase mb-1">
              Start Date
            </label>
            <input
              type="text"
              value={filters.startDate}
              onChange={(e) => updateFilters({ startDate: e.target.value })}
              className="w-full px-2 py-0.5 text-[12px] text-[#222222] border border-[#4B5563] rounded-[1px] bg-white focus:outline-none focus:border-[#2D5E7D]"
            />
          </div>

          <div>
            <label className="block text-[10.5px] font-medium tracking-[0.03em] text-[#4B5563] uppercase mb-1">
              End Date
            </label>
            <input
              type="text"
              value={filters.endDate}
              onChange={(e) => updateFilters({ endDate: e.target.value })}
              className="w-full px-2 py-0.5 text-[12px] text-[#222222] border border-[#4B5563] rounded-[1px] bg-white focus:outline-none focus:border-[#2D5E7D]"
            />
          </div>

          <div>
            <label className="block text-[10.5px] font-medium tracking-[0.03em] text-[#4B5563] uppercase mb-1">
              Select Region
            </label>
            <div className="relative">
              <select
                value={filters.region}
                onChange={(e) => updateFilters({ region: e.target.value })}
                className="w-full appearance-none bg-white border border-[#4B5563] rounded-[1px] pl-2 pr-6 py-0.5 text-[12px] text-[#222222] focus:outline-none cursor-pointer"
              >
                <option value="All">All</option>
                {regions.map((region) => (
                  <option key={region} value={region}>
                    {region}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-[#374151] pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div>
            <label className="block text-[10.5px] font-medium tracking-[0.03em] text-[#4B5563] uppercase mb-1">
              Date Comparison
            </label>
            <div className="relative">
              <select
                value={filters.dateComparison}
                onChange={(e) =>
                  updateFilters({
                    dateComparison: e.target.value as DateComparisonMode,
                  })
                }
                className="w-full appearance-none bg-white border border-[#4B5563] rounded-[1px] pl-2 pr-6 py-0.5 text-[12px] text-[#222222] focus:outline-none cursor-pointer"
              >
                <option value="Prior Period">Prior Period</option>
                <option value="Prior Year">Prior Year</option>
              </select>
              <ChevronDown className="w-3 h-3 text-[#374151] pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          {activeTab === 'DESCRIPTIVE' ? (
            <div>
              <label className="block text-[10.5px] font-medium tracking-[0.03em] text-[#4B5563] uppercase mb-1">
                Date Granularity
              </label>
              <div className="relative">
                <select
                  value={filters.granularity}
                  onChange={(e) =>
                    updateFilters({
                      granularity: e.target.value as DateGranularity,
                    })
                  }
                  className="w-full appearance-none bg-white border border-[#4B5563] rounded-[1px] pl-2 pr-6 py-0.5 text-[12px] text-[#222222] focus:outline-none cursor-pointer"
                >
                  <option value="Month">Month</option>
                  <option value="Quarter">Quarter</option>
                  <option value="Week">Week</option>
                  <option value="Day">Day</option>
                </select>
                <ChevronDown className="w-3 h-3 text-[#374151] pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-[10.5px] font-medium tracking-[0.03em] text-[#4B5563] uppercase mb-1">
                Select KPI
              </label>
              <div className="relative">
                <select
                  value={filters.kpi}
                  onChange={(e) =>
                    updateFilters({ kpi: e.target.value as KpiKey })
                  }
                  className="w-full appearance-none bg-white border border-[#4B5563] rounded-[1px] pl-2 pr-6 py-0.5 text-[12px] text-[#222222] focus:outline-none cursor-pointer"
                >
                  <option value="sales">Sales</option>
                  <option value="profitRatio">Profit Ratio</option>
                  <option value="avgDaysToShip">Avg Days to Ship</option>
                </select>
                <ChevronDown className="w-3 h-3 text-[#374151] pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Active Tab Body */}
      <motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="flex-1 flex flex-col min-h-0"
      >
        {activeTab === 'DESCRIPTIVE' && (
          <DescriptiveTab
            allCurrentRows={allCurrentRows}
            regionCurrentRows={regionCurrentRows}
            regionPriorRows={regionPriorRows}
            selectedRegion={filters.region}
            granularity={filters.granularity}
            onSelectRegion={(region) => updateFilters({ region })}
          />
        )}

        {activeTab === 'PRESCRIPTIVE' && (
          <PrescriptiveTab
            regionCurrentRows={regionCurrentRows}
            regionPriorRows={regionPriorRows}
            filters={filters}
            insights={insights}
            onChangeFilters={updateFilters}
          />
        )}

        {activeTab === 'ANNOTATIONS' && (
          <AnnotationsTab insights={insights} onChange={setInsights} />
        )}
      </motion.div>

      {/* Bottom Attribution Bar */}
      <footer className="h-[44px] bg-[#2D5E7D] text-white px-5 flex items-center justify-between gap-4 flex-shrink-0 text-[12.5px]">
        <div className="truncate text-white/95">
          This workbook uses the{' '}
          <span className="font-semibold">{dataSource.name}</span> data source.
          {saveStatus && (
            <span className="ml-3 text-[11.5px] bg-white/15 px-2 py-0.5 rounded-[2px]">
              {saveStatus}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {footerActions}
          {initialDashboard?.id && (
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white text-[12px] font-medium rounded-[2px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Link Copied' : 'Share'}</span>
            </button>
          )}

          {onEditDashboard && isFullScreen && (
            <button
              type="button"
              onClick={onEditDashboard}
              className="px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white text-[12px] font-medium rounded-[2px] transition-colors cursor-pointer"
            >
              Edit
            </button>
          )}

          {onSaveToProfile && (
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSave}
              className="px-3 py-1.5 bg-[#1B96FF] hover:bg-[#0D7CE0] disabled:opacity-60 text-white text-[12px] font-medium rounded-[2px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Saving...' : 'Save to Public Profile'}</span>
            </button>
          )}

          {isFullScreen && onExitFullScreen ? (
            <button
              type="button"
              onClick={onExitFullScreen}
              className="px-3.5 py-1.5 bg-white hover:bg-[#F3F4F6] text-[#1F2937] text-[12px] font-semibold rounded-[2px] inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Exit full screen</span>
            </button>
          ) : (
            onEnterFullScreen && (
              <button
                type="button"
                onClick={onEnterFullScreen}
                className="px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white text-[12px] font-medium rounded-[2px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Full Screen</span>
              </button>
            )
          )}
        </div>
      </footer>
    </div>
  );
});
