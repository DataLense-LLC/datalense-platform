import { SAMPLE_SUPERSTORE_SOURCE } from '../workspace/excelParser';
import type { DataSourceConfig, SheetItem } from '../workspace/types';
import type { WorksheetProjectState } from '../workspace/WorksheetView';
import type { ComposedDashboardState } from '../workspace/dashboard/DashboardBuilder';
import {
  DEFAULT_INSIGHTS,
  DEFAULT_VISUALS,
  type SavedDashboardPayload,
  type StoredDatasetSnapshot,
} from '../workspace/dashboard/types';

export type StorageSource = 'backend' | 'local';

export interface DashboardListResult {
  dashboards: SavedDashboardPayload[];
  source: StorageSource;
}

export interface DashboardMutationResult {
  dashboard: SavedDashboardPayload;
  source: StorageSource;
}

const API_BASE = '/api/dashboards';
const LOCAL_STORAGE_KEY = 'datalense_public_dashboards';

export const FEATURED_DATA_APPS: SavedDashboardPayload[] = [
  {
    id: 'showcase-superstore-reimagined',
    title: 'Superstore Reimagined',
    author: 'DataLense Team',
    description: 'Interactive role-based exploration for sales, profit, and fulfillment.',
    dataSourceName: 'sample_-_superstore',
    category: 'Data Apps',
    defaultTab: 'DESCRIPTIVE',
    visualConfigJson: JSON.stringify({
      region: 'All',
      dateComparison: 'Prior Period',
      granularity: 'Month',
      kpi: 'sales',
      yAxis: 'sales',
      xAxis: 'discount',
      breakdown: 'Sub-Category',
    }),
    insightsJson: JSON.stringify(DEFAULT_INSIGHTS),
    viewsCount: 1142,
    likesCount: 33,
    visuals: DEFAULT_VISUALS,
  },
  {
    id: 'showcase-fluxwell-exec-pulse',
    title: 'Fluxwell Exec Pulse',
    author: 'DataLense Team',
    description: 'Executive ARR outlook, net new revenue, and churn pulse tracking.',
    dataSourceName: 'sample_-_superstore',
    category: 'Data Apps',
    defaultTab: 'PRESCRIPTIVE',
    visualConfigJson: JSON.stringify({
      region: 'West',
      dateComparison: 'Prior Year',
      granularity: 'Quarter',
      kpi: 'profitRatio',
      yAxis: 'profit',
      xAxis: 'sales',
      breakdown: 'Category',
    }),
    insightsJson: JSON.stringify(DEFAULT_INSIGHTS),
    viewsCount: 700,
    likesCount: 21,
    visuals: DEFAULT_VISUALS,
  },
  {
    id: 'showcase-web-growth-desk',
    title: 'Web Growth Desk',
    author: 'DataLense Team',
    description: 'Channel anomaly detection and guided conversion funnel diagnostics.',
    dataSourceName: 'sample_-_superstore',
    category: 'Data Apps',
    defaultTab: 'PRESCRIPTIVE',
    visualConfigJson: JSON.stringify({
      region: 'East',
      dateComparison: 'Prior Period',
      granularity: 'Month',
      kpi: 'sales',
      yAxis: 'sales',
      xAxis: 'discount',
      breakdown: 'Sub-Category',
    }),
    insightsJson: JSON.stringify(DEFAULT_INSIGHTS),
    viewsCount: 283,
    likesCount: 8,
    visuals: DEFAULT_VISUALS,
  },
  {
    id: 'showcase-netflix-catalog',
    title: 'Netflix Catalog Explorer',
    author: 'DataLense Team',
    description: 'Explore catalog trends, category breakdown, and regional performance.',
    dataSourceName: 'sample_-_superstore',
    category: 'Data Apps',
    defaultTab: 'ANNOTATIONS',
    visualConfigJson: JSON.stringify({
      region: 'Central',
      dateComparison: 'Prior Period',
      granularity: 'Month',
      kpi: 'avgDaysToShip',
      yAxis: 'quantity',
      xAxis: 'discount',
      breakdown: 'Segment',
    }),
    insightsJson: JSON.stringify(DEFAULT_INSIGHTS),
    viewsCount: 416,
    likesCount: 14,
    visuals: DEFAULT_VISUALS,
  },
];

export const FEATURED_BUSINESS_DASHBOARDS: SavedDashboardPayload[] = [
  {
    id: 'showcase-super-sample-superstore',
    title: 'Super Sample Superstore Dashboard',
    author: 'Ryan Sleeper',
    description: 'Descriptive, prescriptive, and annotated KPI scorecard for Superstore.',
    dataSourceName: 'sample_-_superstore',
    category: 'Business Dashboards',
    defaultTab: 'DESCRIPTIVE',
    visualConfigJson: JSON.stringify({
      region: 'East',
      dateComparison: 'Prior Period',
      granularity: 'Month',
      kpi: 'sales',
      yAxis: 'sales',
      xAxis: 'discount',
      breakdown: 'Sub-Category',
    }),
    insightsJson: JSON.stringify(DEFAULT_INSIGHTS),
    viewsCount: 2480,
    likesCount: 92,
    visuals: DEFAULT_VISUALS,
  },
  {
    id: 'showcase-help-desk',
    title: 'Help Desk Overview',
    author: 'Operations BI',
    description: 'Track ticket volume, fulfillment velocity, and service performance.',
    dataSourceName: 'sample_-_superstore',
    category: 'Business Dashboards',
    defaultTab: 'DESCRIPTIVE',
    visualConfigJson: JSON.stringify({
      region: 'South',
      dateComparison: 'Prior Period',
      granularity: 'Month',
      kpi: 'avgDaysToShip',
      yAxis: 'avgDaysToShip',
      xAxis: 'quantity',
      breakdown: 'Ship Mode',
    }),
    insightsJson: JSON.stringify(DEFAULT_INSIGHTS),
    viewsCount: 615,
    likesCount: 19,
    visuals: DEFAULT_VISUALS,
  },
  {
    id: 'showcase-occupancy-turnover',
    title: 'Occupancy and Tenancy Turnover',
    author: 'Analytics Studio',
    description: 'Regional comparison of profitability and turnover indicators.',
    dataSourceName: 'sample_-_superstore',
    category: 'Business Dashboards',
    defaultTab: 'PRESCRIPTIVE',
    visualConfigJson: JSON.stringify({
      region: 'Central',
      dateComparison: 'Prior Year',
      granularity: 'Quarter',
      kpi: 'profitRatio',
      yAxis: 'profitRatio',
      xAxis: 'discount',
      breakdown: 'State/Province',
    }),
    insightsJson: JSON.stringify(DEFAULT_INSIGHTS),
    viewsCount: 488,
    likesCount: 16,
    visuals: DEFAULT_VISUALS,
  },
  {
    id: 'showcase-medical-devices',
    title: 'Medical Devices Sales & Inventory',
    author: 'Enterprise Analytics',
    description: 'Sales YoY, gross margin, and delivery lead time scorecards.',
    dataSourceName: 'sample_-_superstore',
    category: 'Business Dashboards',
    defaultTab: 'DESCRIPTIVE',
    visualConfigJson: JSON.stringify({
      region: 'West',
      dateComparison: 'Prior Period',
      granularity: 'Month',
      kpi: 'sales',
      yAxis: 'sales',
      xAxis: 'profit',
      breakdown: 'Category',
    }),
    insightsJson: JSON.stringify(DEFAULT_INSIGHTS),
    viewsCount: 932,
    likesCount: 41,
    visuals: DEFAULT_VISUALS,
  },
];

export const ALL_FEATURED_DASHBOARDS: SavedDashboardPayload[] = [
  ...FEATURED_DATA_APPS,
  ...FEATURED_BUSINESS_DASHBOARDS,
];

function isShowcaseId(id?: string): boolean {
  return Boolean(id && id.startsWith('showcase-'));
}

function readLocalDashboards(): SavedDashboardPayload[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedDashboardPayload[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalDashboards(items: SavedDashboardPayload[]): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function serializeDatasetSnapshot(
  dataSource: DataSourceConfig,
  selectedSheets?: SheetItem[]
): string {
  const sourceSheets =
    selectedSheets && selectedSheets.length > 0 ? selectedSheets : dataSource.sheets;
  const trimmedSheets = sourceSheets.map((sheet) => ({
    ...sheet,
    rows: (sheet.rows ?? []).slice(0, 300),
  }));
  const snapshot: StoredDatasetSnapshot = {
    sourceName: dataSource.name,
    connectorLabel: dataSource.connectorLabel,
    sheet: trimmedSheets[0],
    sheets: trimmedSheets,
  };
  return JSON.stringify(snapshot);
}

export function reconstructDataSource(
  datasetJson?: string,
  fallbackName?: string
): DataSourceConfig {
  if (datasetJson) {
    try {
      const snapshot = JSON.parse(datasetJson) as StoredDatasetSnapshot;
      const sheets =
        Array.isArray(snapshot?.sheets) && snapshot.sheets.length > 0
          ? snapshot.sheets
          : snapshot?.sheet && Array.isArray(snapshot.sheet.rows)
            ? [snapshot.sheet]
            : [];
      if (sheets.length > 0) {
        return {
          name: snapshot.sourceName || fallbackName || 'sample_-_superstore',
          connectorLabel: snapshot.connectorLabel || 'Microsoft Excel',
          sheets,
          autoLoadModel: false,
        };
      }
    } catch {
      // fall through to default sample source
    }
  }
  return SAMPLE_SUPERSTORE_SOURCE;
}

export async function listDashboards(): Promise<DashboardListResult> {
  try {
    const res = await fetch(API_BASE, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as SavedDashboardPayload[];
    if (!Array.isArray(data)) throw new Error('Invalid payload');
    return { dashboards: data, source: 'backend' };
  } catch {
    return { dashboards: readLocalDashboards(), source: 'local' };
  }
}

export async function getDashboard(
  id: string
): Promise<{ dashboard: SavedDashboardPayload | null; source: StorageSource }> {
  const showcase = ALL_FEATURED_DASHBOARDS.find((item) => item.id === id);
  if (showcase) {
    return { dashboard: showcase, source: 'local' };
  }

  try {
    const res = await fetch(`${API_BASE}/${encodeURIComponent(id)}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as SavedDashboardPayload;
    return { dashboard: data, source: 'backend' };
  } catch {
    const local = readLocalDashboards().find((item) => item.id === id) ?? null;
    return { dashboard: local, source: 'local' };
  }
}

export async function createDashboard(
  payload: SavedDashboardPayload
): Promise<DashboardMutationResult> {
  try {
    const res = await fetch(API_BASE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const saved = (await res.json()) as SavedDashboardPayload;
    return { dashboard: saved, source: 'backend' };
  } catch {
    const now = new Date().toISOString();
    const localItem: SavedDashboardPayload = {
      ...payload,
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      viewsCount: payload.viewsCount ?? 0,
      likesCount: payload.likesCount ?? 0,
      createdAt: now,
      updatedAt: now,
    };
    const next = [localItem, ...readLocalDashboards()];
    writeLocalDashboards(next);
    return { dashboard: localItem, source: 'local' };
  }
}

export async function updateDashboard(
  id: string,
  payload: SavedDashboardPayload
): Promise<DashboardMutationResult> {
  if (isShowcaseId(id) || id.startsWith('local-')) {
    if (isShowcaseId(id)) {
      return createDashboard({ ...payload, id: undefined });
    }
    const existing = readLocalDashboards();
    const now = new Date().toISOString();
    const updated: SavedDashboardPayload = {
      ...payload,
      id,
      updatedAt: now,
    };
    const next = existing.some((item) => item.id === id)
      ? existing.map((item) => (item.id === id ? { ...item, ...updated } : item))
      : [updated, ...existing];
    writeLocalDashboards(next);
    return { dashboard: updated, source: 'local' };
  }

  try {
    const res = await fetch(`${API_BASE}/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const saved = (await res.json()) as SavedDashboardPayload;
    return { dashboard: saved, source: 'backend' };
  } catch {
    const existing = readLocalDashboards();
    const now = new Date().toISOString();
    const updated: SavedDashboardPayload = {
      ...payload,
      id,
      updatedAt: now,
    };
    const next = existing.some((item) => item.id === id)
      ? existing.map((item) => (item.id === id ? { ...item, ...updated } : item))
      : [updated, ...existing];
    writeLocalDashboards(next);
    return { dashboard: updated, source: 'local' };
  }
}

export async function deleteDashboard(id: string): Promise<StorageSource> {
  if (id.startsWith('local-')) {
    writeLocalDashboards(readLocalDashboards().filter((item) => item.id !== id));
    return 'local';
  }
  try {
    const res = await fetch(`${API_BASE}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok && res.status !== 204) throw new Error(`HTTP ${res.status}`);
    return 'backend';
  } catch {
    writeLocalDashboards(readLocalDashboards().filter((item) => item.id !== id));
    return 'local';
  }
}

export async function incrementViews(id: string): Promise<number | null> {
  if (isShowcaseId(id) || id.startsWith('local-')) {
    const existing = readLocalDashboards();
    const match = existing.find((item) => item.id === id);
    if (match) {
      const nextCount = (match.viewsCount ?? 0) + 1;
      writeLocalDashboards(
        existing.map((item) =>
          item.id === id ? { ...item, viewsCount: nextCount } : item
        )
      );
      return nextCount;
    }
    return null;
  }

  try {
    const res = await fetch(`${API_BASE}/${encodeURIComponent(id)}/view`, {
      method: 'POST',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as SavedDashboardPayload;
    return data.viewsCount ?? null;
  } catch {
    return null;
  }
}

export async function incrementLikes(id: string): Promise<number | null> {
  if (isShowcaseId(id) || id.startsWith('local-')) {
    const existing = readLocalDashboards();
    const match = existing.find((item) => item.id === id);
    if (match) {
      const nextCount = (match.likesCount ?? 0) + 1;
      writeLocalDashboards(
        existing.map((item) =>
          item.id === id ? { ...item, likesCount: nextCount } : item
        )
      );
      return nextCount;
    }
    return null;
  }

  try {
    const res = await fetch(`${API_BASE}/${encodeURIComponent(id)}/like`, {
      method: 'POST',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as SavedDashboardPayload;
    return data.likesCount ?? null;
  } catch {
    return null;
  }
}

export function parseWorksheetState(
  item?: SavedDashboardPayload | null
): WorksheetProjectState | null {
  if (!item?.visualConfigJson) return null;
  try {
    const parsed = JSON.parse(item.visualConfigJson) as Partial<WorksheetProjectState>;
    if (item.category === 'Worksheet' || parsed.kind === 'worksheet') {
      return {
        kind: 'worksheet',
        sheetLabel: parsed.sheetLabel || item.title || 'Sheet 1',
        columnPills: Array.isArray(parsed.columnPills) ? parsed.columnPills : [],
        rowPills: Array.isArray(parsed.rowPills) ? parsed.rowPills : [],
        filterPills: Array.isArray(parsed.filterPills) ? parsed.filterPills : [],
        filterValues: parsed.filterValues ?? {},
        colorField: parsed.colorField ?? null,
        sizeField: parsed.sizeField ?? null,
        labelField: parsed.labelField ?? null,
        showLabels: Boolean(parsed.showLabels),
        chartKind: parsed.chartKind ?? 'horizontal-bars',
        sortMode: parsed.sortMode ?? 'none',
        selectedSlice: parsed.selectedSlice ?? null,
        droppedTableIds: Array.isArray(parsed.droppedTableIds)
          ? parsed.droppedTableIds
          : [],
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function parseComposedDashboardState(
  item?: SavedDashboardPayload | null
): ComposedDashboardState | null {
  if (!item?.visualConfigJson) return null;
  try {
    const parsed = JSON.parse(item.visualConfigJson) as Partial<ComposedDashboardState>;
    if (
      item.category === 'Composed Dashboard' ||
      parsed.kind === 'composed-dashboard'
    ) {
      return {
        kind: 'composed-dashboard',
        dashboardLabel: parsed.dashboardLabel || 'Dashboard 1',
        title: parsed.title || item.title || 'Dashboard 1',
        showTitle: Boolean(parsed.showTitle),
        sizePreset: parsed.sizePreset ?? 'auto',
        placedSheetIds: Array.isArray(parsed.placedSheetIds)
          ? parsed.placedSheetIds
          : [],
        sheets:
          parsed.sheets && typeof parsed.sheets === 'object' ? parsed.sheets : {},
        droppedTableIds: Array.isArray(parsed.droppedTableIds)
          ? parsed.droppedTableIds
          : [],
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function formatViewCount(count = 0): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}K+`;
  }
  return String(count);
}
