import type { SheetItem } from '../types';

export type DashboardTabId = 'DESCRIPTIVE' | 'PRESCRIPTIVE' | 'ANNOTATIONS';

export type InsightSentiment = 'positive' | 'neutral' | 'negative';

export interface DashboardInsight {
  id: number;
  text: string;
  sentiment: InsightSentiment;
}

export type DateComparisonMode = 'Prior Period' | 'Prior Year';

export type DateGranularity = 'Month' | 'Quarter' | 'Week' | 'Day';

export type KpiKey = 'sales' | 'profitRatio' | 'avgDaysToShip';

export type ScatterMetricKey =
  | 'sales'
  | 'profit'
  | 'profitRatio'
  | 'discount'
  | 'quantity'
  | 'avgDaysToShip';

export type BreakdownKey =
  | 'Sub-Category'
  | 'Category'
  | 'Segment'
  | 'Ship Mode'
  | 'State/Province';

export interface DashboardFilters {
  startDate: string;
  endDate: string;
  region: string;
  dateComparison: DateComparisonMode;
  granularity: DateGranularity;
  kpi: KpiKey;
  yAxis: ScatterMetricKey;
  xAxis: ScatterMetricKey;
  breakdown: BreakdownKey;
  selectedState: string | null;
}

export interface DashboardVisualRecord {
  id?: string;
  visualKey: string;
  title: string;
  visualType: string;
  tabName: DashboardTabId;
  configJson: string;
  sortOrder: number;
}

export interface SavedDashboardPayload {
  id?: string;
  title: string;
  author: string;
  description: string;
  dataSourceName: string;
  category: string;
  defaultTab: DashboardTabId;
  visualConfigJson: string;
  insightsJson: string;
  datasetJson?: string;
  viewsCount?: number;
  likesCount?: number;
  createdAt?: string;
  updatedAt?: string;
  visuals: DashboardVisualRecord[];
}

export interface StoredDatasetSnapshot {
  sourceName: string;
  connectorLabel: string;
  sheet?: SheetItem;
  sheets?: SheetItem[];
}

export const DEFAULT_INSIGHTS: DashboardInsight[] = [
  {
    id: 1,
    text: 'Sales are up on average nationwide across all three of our product categories. How can we improve profitability of Furniture?',
    sentiment: 'positive',
  },
  {
    id: 2,
    text: "Let's keep an eye on days to ship as it was up slightly in three of four regions. Standard Class shipping appears to be the culprit.",
    sentiment: 'neutral',
  },
  {
    id: 3,
    text: 'Profit ratio was down in the East driven by a -134% profit ratio in Machines; this needs to be addressed immediately.',
    sentiment: 'negative',
  },
];

export const DEFAULT_VISUALS: DashboardVisualRecord[] = [
  {
    visualKey: 'kpi-sales',
    title: 'Sales KPI & Trend',
    visualType: 'kpi-trend',
    tabName: 'DESCRIPTIVE',
    configJson: JSON.stringify({ metric: 'sales' }),
    sortOrder: 0,
  },
  {
    visualKey: 'kpi-profit-ratio',
    title: 'Profit Ratio KPI & Trend',
    visualType: 'kpi-trend',
    tabName: 'DESCRIPTIVE',
    configJson: JSON.stringify({ metric: 'profitRatio' }),
    sortOrder: 1,
  },
  {
    visualKey: 'kpi-avg-ship-days',
    title: 'Avg Days to Ship KPI & Trend',
    visualType: 'kpi-trend',
    tabName: 'DESCRIPTIVE',
    configJson: JSON.stringify({ metric: 'avgDaysToShip' }),
    sortOrder: 2,
  },
  {
    visualKey: 'region-selector',
    title: 'Region Selector Maps',
    visualType: 'region-map-strip',
    tabName: 'DESCRIPTIVE',
    configJson: JSON.stringify({}),
    sortOrder: 3,
  },
  {
    visualKey: 'prescriptive-state-map',
    title: 'State Performance Map',
    visualType: 'state-choropleth',
    tabName: 'PRESCRIPTIVE',
    configJson: JSON.stringify({}),
    sortOrder: 4,
  },
  {
    visualKey: 'prescriptive-scatter',
    title: 'Breakdown Bubble Scatter',
    visualType: 'bubble-scatter',
    tabName: 'PRESCRIPTIVE',
    configJson: JSON.stringify({
      xAxis: 'discount',
      yAxis: 'sales',
      breakdown: 'Sub-Category',
    }),
    sortOrder: 5,
  },
  {
    visualKey: 'annotations-editor',
    title: 'Insight Annotations',
    visualType: 'annotations',
    tabName: 'ANNOTATIONS',
    configJson: JSON.stringify({}),
    sortOrder: 6,
  },
];
