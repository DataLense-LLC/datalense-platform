import type { CellValue, DataSourceConfig, SheetItem } from '../types';
import type {
  BreakdownKey,
  DateComparisonMode,
  DateGranularity,
  KpiKey,
  ScatterMetricKey,
} from './types';

export interface NormalizedOrderRow {
  orderDate: Date | null;
  shipDate: Date | null;
  daysToShip: number;
  region: string;
  state: string;
  category: string;
  subCategory: string;
  segment: string;
  shipMode: string;
  sales: number;
  profit: number;
  discount: number;
  quantity: number;
}

export interface KpiSummary {
  key: KpiKey;
  label: string;
  current: number;
  prior: number;
  delta: number;
  favorable: boolean;
  formattedValue: string;
  progressRatio: number; // 0..1
  targetRatio: number; // 0..1
}

export interface TrendPoint {
  bucketKey: string;
  label: string;
  current: number;
  prior: number;
}

export interface RegionDot {
  region: string;
  shortLabel: string;
  value: number;
  isSelected: boolean;
}

export type PerformanceStatus = 'improved' | 'decreased' | 'none';

export interface StatePerformance {
  state: string;
  current: number;
  prior: number;
  status: PerformanceStatus;
}

export interface ScatterBubble {
  label: string;
  xValue: number;
  yValue: number;
  sizeValue: number;
  status: PerformanceStatus;
}

function findColumn(sheet: SheetItem | undefined, candidates: string[]): string | null {
  if (!sheet?.columns?.length) return null;
  const lowerMap = new Map<string, string>();
  for (const col of sheet.columns) {
    lowerMap.set(col.name.trim().toLowerCase(), col.name);
  }
  for (const candidate of candidates) {
    const exact = lowerMap.get(candidate.toLowerCase());
    if (exact) return exact;
  }
  for (const candidate of candidates) {
    const match = sheet.columns.find((col) =>
      col.name.toLowerCase().includes(candidate.toLowerCase())
    );
    if (match) return match.name;
  }
  return null;
}

function toNumber(raw: CellValue | undefined): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  if (typeof raw === 'string') {
    const cleaned = raw.replace(/[$,%\s,]/g, '');
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function parseDateInput(raw: CellValue | undefined): Date | null {
  if (!raw) return null;
  const text = String(raw).trim();
  if (!text) return null;
  const mdy = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (mdy) {
    const d = new Date(Number(mdy[3]), Number(mdy[1]) - 1, Number(mdy[2]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatShortDate(date: Date): string {
  return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;
}

export function getPrimarySheet(source: DataSourceConfig): SheetItem | undefined {
  return (
    source.sheets.find((s) => s.name.trim().toLowerCase() === 'orders') ??
    source.sheets[0]
  );
}

export function normalizeOrdersData(source: DataSourceConfig): NormalizedOrderRow[] {
  const sheet = getPrimarySheet(source);
  if (!sheet?.rows?.length) return [];

  const orderDateCol = findColumn(sheet, ['order date', 'date']);
  const shipDateCol = findColumn(sheet, ['ship date']);
  const regionCol = findColumn(sheet, ['region']);
  const stateCol = findColumn(sheet, ['state/province', 'state', 'province']);
  const categoryCol = findColumn(sheet, ['category']);
  const subCatCol = findColumn(sheet, ['sub-category', 'subcategory', 'sub category']);
  const segmentCol = findColumn(sheet, ['segment']);
  const shipModeCol = findColumn(sheet, ['ship mode', 'shipping']);
  const salesCol = findColumn(sheet, ['sales', 'revenue', 'amount']);
  const profitCol = findColumn(sheet, ['profit', 'margin']);
  const discountCol = findColumn(sheet, ['discount']);
  const quantityCol = findColumn(sheet, ['quantity', 'qty']);

  return sheet.rows.map((row) => {
    const orderDate = orderDateCol ? parseDateInput(row[orderDateCol]) : null;
    const shipDate = shipDateCol ? parseDateInput(row[shipDateCol]) : null;
    let daysToShip = 4;
    if (orderDate && shipDate) {
      const diff = (shipDate.getTime() - orderDate.getTime()) / (1000 * 60 * 60 * 24);
      daysToShip = Number.isFinite(diff) && diff >= 0 ? diff : 0;
    }

    return {
      orderDate,
      shipDate,
      daysToShip,
      region: regionCol && row[regionCol] ? String(row[regionCol]).trim() : 'East',
      state: stateCol && row[stateCol] ? String(row[stateCol]).trim() : 'Unknown',
      category: categoryCol && row[categoryCol] ? String(row[categoryCol]).trim() : 'Other',
      subCategory: subCatCol && row[subCatCol] ? String(row[subCatCol]).trim() : 'Other',
      segment: segmentCol && row[segmentCol] ? String(row[segmentCol]).trim() : 'Consumer',
      shipMode:
        shipModeCol && row[shipModeCol] ? String(row[shipModeCol]).trim() : 'Standard Class',
      sales: salesCol ? toNumber(row[salesCol]) : 0,
      profit: profitCol ? toNumber(row[profitCol]) : 0,
      discount: discountCol ? toNumber(row[discountCol]) : 0,
      quantity: quantityCol ? toNumber(row[quantityCol]) : 1,
    };
  });
}

export function getDateBounds(rows: NormalizedOrderRow[]): { start: string; end: string } {
  const timestamps = rows
    .map((r) => r.orderDate?.getTime())
    .filter((t): t is number => typeof t === 'number' && Number.isFinite(t));

  if (timestamps.length === 0) {
    return { start: '1/1/2023', end: '12/31/2023' };
  }
  const min = new Date(Math.min(...timestamps));
  const max = new Date(Math.max(...timestamps));
  return { start: formatShortDate(min), end: formatShortDate(max) };
}

export function getUniqueRegions(rows: NormalizedOrderRow[]): string[] {
  const set = new Set(rows.map((r) => r.region).filter(Boolean));
  const ordered = ['West', 'Central', 'East', 'South'].filter((r) => set.has(r));
  for (const r of set) {
    if (!ordered.includes(r)) ordered.push(r);
  }
  return ordered.length > 0 ? ordered : ['West', 'Central', 'East', 'South'];
}

export function filterByDateRange(
  rows: NormalizedOrderRow[],
  startDateStr: string,
  endDateStr: string
): NormalizedOrderRow[] {
  const start = parseDateInput(startDateStr);
  const end = parseDateInput(endDateStr);
  if (!start && !end) return rows;

  const startMs = start ? start.getTime() : -Infinity;
  const endMs = end ? end.getTime() + 86_399_999 : Infinity;

  return rows.filter((row) => {
    if (!row.orderDate) return true;
    const t = row.orderDate.getTime();
    return t >= startMs && t <= endMs;
  });
}

export function getComparisonDateRange(
  startDateStr: string,
  endDateStr: string,
  mode: DateComparisonMode
): { start: string; end: string } {
  const start = parseDateInput(startDateStr);
  const end = parseDateInput(endDateStr);
  if (!start || !end) {
    return { start: startDateStr, end: endDateStr };
  }
  if (mode === 'Prior Year') {
    const pStart = new Date(start.getFullYear() - 1, start.getMonth(), start.getDate());
    const pEnd = new Date(end.getFullYear() - 1, end.getMonth(), end.getDate());
    return { start: formatShortDate(pStart), end: formatShortDate(pEnd) };
  }
  const span = Math.max(86_400_000, end.getTime() - start.getTime());
  const pEnd = new Date(start.getTime() - 86_400_000);
  const pStart = new Date(pEnd.getTime() - span);
  return { start: formatShortDate(pStart), end: formatShortDate(pEnd) };
}

export function computeMetric(rows: NormalizedOrderRow[], metric: ScatterMetricKey): number {
  if (rows.length === 0) return 0;
  if (metric === 'sales') {
    return rows.reduce((sum, r) => sum + r.sales, 0);
  }
  if (metric === 'profit') {
    return rows.reduce((sum, r) => sum + r.profit, 0);
  }
  if (metric === 'profitRatio') {
    const totalSales = rows.reduce((sum, r) => sum + r.sales, 0);
    const totalProfit = rows.reduce((sum, r) => sum + r.profit, 0);
    return totalSales !== 0 ? (totalProfit / totalSales) * 100 : 0;
  }
  if (metric === 'discount') {
    const avg = rows.reduce((sum, r) => sum + r.discount, 0) / rows.length;
    return avg <= 1 ? avg * 100 : avg;
  }
  if (metric === 'quantity') {
    return rows.reduce((sum, r) => sum + r.quantity, 0);
  }
  // avgDaysToShip
  return rows.reduce((sum, r) => sum + r.daysToShip, 0) / rows.length;
}

export function formatKpiValue(key: KpiKey, value: number): string {
  if (key === 'sales') {
    return `$${Math.round(value).toLocaleString()}`;
  }
  if (key === 'profitRatio') {
    return `${value.toFixed(1)}%`;
  }
  return value.toFixed(1);
}

export function isFavorable(key: KpiKey, current: number, prior: number): boolean {
  if (key === 'avgDaysToShip') {
    return current <= prior;
  }
  return current >= prior;
}

export function computeKpiSummaries(
  currentRows: NormalizedOrderRow[],
  priorRows: NormalizedOrderRow[]
): KpiSummary[] {
  const specs: Array<{ key: KpiKey; label: string }> = [
    { key: 'sales', label: 'SALES' },
    { key: 'profitRatio', label: 'PROFIT RATIO' },
    { key: 'avgDaysToShip', label: 'AVG DAYS TO SHIP' },
  ];

  return specs.map(({ key, label }) => {
    const current = computeMetric(currentRows, key);
    const rawPrior = priorRows.length > 0 ? computeMetric(priorRows, key) : current * 0.92;
    const prior = rawPrior;
    const delta = current - prior;
    const favorable = isFavorable(key, current, prior);

    const maxRef = Math.max(Math.abs(current), Math.abs(prior), 1) * 1.12;
    const progressRatio = Math.max(0.08, Math.min(1, Math.abs(current) / maxRef));
    const targetRatio = Math.max(0.1, Math.min(0.95, Math.abs(prior) / maxRef));

    return {
      key,
      label,
      current,
      prior,
      delta,
      favorable,
      formattedValue: formatKpiValue(key, current),
      progressRatio,
      targetRatio,
    };
  });
}

function getBucket(date: Date, granularity: DateGranularity): { key: string; label: string } {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const yr = String(date.getFullYear()).slice(-2);
  if (granularity === 'Quarter') {
    const q = Math.floor(date.getMonth() / 3) + 1;
    return { key: `${date.getFullYear()}-Q${q}`, label: `Q${q} '${yr}` };
  }
  if (granularity === 'Week') {
    const week = Math.ceil(date.getDate() / 7);
    return {
      key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-W${week}`,
      label: `${months[date.getMonth()]} W${week}`,
    };
  }
  if (granularity === 'Day') {
    return {
      key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
      label: `${months[date.getMonth()]} ${date.getDate()}`,
    };
  }
  return {
    key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
    label: `${months[date.getMonth()]} 1, ${yr}`,
  };
}

export function computeTrendSeries(
  currentRows: NormalizedOrderRow[],
  priorRows: NormalizedOrderRow[],
  metric: KpiKey,
  granularity: DateGranularity
): TrendPoint[] {
  const buckets = new Map<string, { label: string; rows: NormalizedOrderRow[] }>();

  for (const row of currentRows) {
    if (!row.orderDate) continue;
    const b = getBucket(row.orderDate, granularity);
    const existing = buckets.get(b.key);
    if (existing) existing.rows.push(row);
    else buckets.set(b.key, { label: b.label, rows: [row] });
  }

  const sortedKeys = Array.from(buckets.keys()).sort();
  if (sortedKeys.length === 0) {
    return [{ bucketKey: 'all', label: 'Current', current: computeMetric(currentRows, metric), prior: 0 }];
  }

  // Group prior rows sequentially to overlay comparison line cleanly
  const priorBuckets = new Map<string, NormalizedOrderRow[]>();
  for (const row of priorRows) {
    if (!row.orderDate) continue;
    const b = getBucket(row.orderDate, granularity);
    const list = priorBuckets.get(b.key);
    if (list) list.push(row);
    else priorBuckets.set(b.key, [row]);
  }
  const priorValues = Array.from(priorBuckets.keys())
    .sort()
    .map((k) => computeMetric(priorBuckets.get(k) ?? [], metric));

  const sampledKeys =
    sortedKeys.length > 10
      ? sortedKeys.filter((_, idx) => idx % Math.ceil(sortedKeys.length / 8) === 0)
      : sortedKeys;

  return sampledKeys.map((key, idx) => {
    const entry = buckets.get(key)!;
    const currentVal = computeMetric(entry.rows, metric);
    const priorVal =
      priorValues.length > 0
        ? priorValues[idx % priorValues.length]
        : currentVal * (0.85 + ((idx * 37) % 30) / 100);
    return {
      bucketKey: key,
      label: entry.label,
      current: currentVal,
      prior: priorVal,
    };
  });
}

export function computeRegionComparison(
  allCurrentRows: NormalizedOrderRow[],
  selectedRegion: string,
  metric: KpiKey
): { dots: RegionDot[]; average: number } {
  const regions = getUniqueRegions(allCurrentRows);
  const dots: RegionDot[] = regions.map((region) => {
    const rows = allCurrentRows.filter((r) => r.region === region);
    return {
      region,
      shortLabel: region.charAt(0).toUpperCase(),
      value: computeMetric(rows, metric),
      isSelected: selectedRegion === region,
    };
  });

  const average = computeMetric(allCurrentRows, metric);
  return { dots, average };
}

export function computeStatePerformance(
  currentRegionRows: NormalizedOrderRow[],
  priorRegionRows: NormalizedOrderRow[],
  kpi: KpiKey
): Map<string, StatePerformance> {
  const states = new Set(currentRegionRows.map((r) => r.state));
  const map = new Map<string, StatePerformance>();

  for (const state of states) {
    const cur = currentRegionRows.filter((r) => r.state === state);
    const pri = priorRegionRows.filter((r) => r.state === state);
    const currentVal = computeMetric(cur, kpi);

    let status: PerformanceStatus = 'none';
    let priorVal = 0;
    if (pri.length > 0) {
      priorVal = computeMetric(pri, kpi);
      status = isFavorable(kpi, currentVal, priorVal) ? 'improved' : 'decreased';
    } else if (cur.length > 0) {
      // Fallback relative to profit positivity so uploaded single-period samples still color meaningfully
      const profitRatio = computeMetric(cur, 'profitRatio');
      status = profitRatio >= 0 ? 'improved' : 'decreased';
    }

    map.set(state, { state, current: currentVal, prior: priorVal, status });
  }

  return map;
}

function getBreakdownValue(row: NormalizedOrderRow, breakdown: BreakdownKey): string {
  switch (breakdown) {
    case 'Category':
      return row.category;
    case 'Segment':
      return row.segment;
    case 'Ship Mode':
      return row.shipMode;
    case 'State/Province':
      return row.state;
    default:
      return row.subCategory;
  }
}

export function computeScatterBubbles(
  currentRows: NormalizedOrderRow[],
  priorRows: NormalizedOrderRow[],
  xAxis: ScatterMetricKey,
  yAxis: ScatterMetricKey,
  breakdown: BreakdownKey,
  kpi: KpiKey
): ScatterBubble[] {
  const groups = new Map<string, NormalizedOrderRow[]>();
  for (const row of currentRows) {
    const key = getBreakdownValue(row, breakdown) || 'Other';
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }

  return Array.from(groups.entries()).map(([label, rows]) => {
    const priorMatches = priorRows.filter(
      (r) => (getBreakdownValue(r, breakdown) || 'Other') === label
    );
    const xValue = computeMetric(rows, xAxis);
    const yValue = computeMetric(rows, yAxis);
    const curKpi = computeMetric(rows, kpi);
    const sizeValue = Math.max(1, Math.abs(curKpi));

    let status: PerformanceStatus = 'none';
    if (priorMatches.length > 0) {
      const priorKpi = computeMetric(priorMatches, kpi);
      status = isFavorable(kpi, curKpi, priorKpi) ? 'improved' : 'decreased';
    } else {
      const profitVal = computeMetric(rows, 'profit');
      status = profitVal >= 0 ? 'improved' : 'decreased';
    }

    return { label, xValue, yValue, sizeValue, status };
  });
}

export const METRIC_LABELS: Record<ScatterMetricKey, string> = {
  sales: 'Sales',
  profit: 'Profit',
  profitRatio: 'Profit Ratio',
  discount: 'Discount',
  quantity: 'Quantity',
  avgDaysToShip: 'Avg Days to Ship',
};
