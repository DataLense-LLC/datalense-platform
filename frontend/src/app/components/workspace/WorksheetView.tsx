import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Filter,
  Globe,
  MessageSquare,
  Search,
  Table2,
  Type,
  X,
} from 'lucide-react';
import { ShowMePanel, type ChartKind } from './ShowMePanel';
import type { ColumnDataType, DataSourceConfig, SheetItem } from './types';

export interface WorksheetField {
  id: string;
  tableName: string;
  name: string;
  dataType: ColumnDataType;
  role: 'dimension' | 'measure';
  isGeo?: boolean;
  isCount?: boolean;
  aggregation?: 'SUM' | 'AVG' | 'COUNT';
}

export interface WorksheetStatusInfo {
  marks: number;
  rows: number;
  cols: number;
  measureLabel: string | null;
  measureTotal: number | null;
}

const GEO_COLUMN_NAMES = new Set([
  'city',
  'country',
  'country/region',
  'state',
  'state/province',
  'postal code',
  'zip',
  'zip code',
  'latitude',
  'longitude',
]);

function formatAxisTick(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 1)}M`;
  if (abs >= 1_000) return `${Math.round(value / 1_000)}K`;
  return String(Math.round(value));
}

function niceStep(maxValue: number): number {
  if (maxValue <= 0) return 10;
  if (maxValue <= 50) return 10;
  if (maxValue <= 200) return 25;
  if (maxValue <= 1_000) return 200;
  if (maxValue <= 10_000) return 1_000;
  if (maxValue <= 100_000) return 10_000;
  if (maxValue <= 1_000_000) return 50_000;
  return 200_000;
}

function buildFieldsForSheet(sheet: SheetItem, isPrimary: boolean): WorksheetField[] {
  const cols = sheet.columns ?? [];
  const fields: WorksheetField[] = cols.map((col) => {
    const lower = col.name.trim().toLowerCase();
    const isGeo = GEO_COLUMN_NAMES.has(lower);
    const isMeasure =
      col.type === 'number' && !lower.includes('row id') && !lower.includes('postal');
    return {
      id: `${sheet.id}::${col.name}`,
      tableName: sheet.name,
      name: col.name,
      dataType: col.type,
      role: isMeasure ? 'measure' : 'dimension',
      isGeo,
      aggregation: isMeasure ? 'SUM' : undefined,
    };
  });

  // Match Tableau's synthetic count field at the bottom of each table group
  fields.push({
    id: `${sheet.id}::__count__`,
    tableName: sheet.name,
    name: `${sheet.name} (Count)`,
    dataType: 'number',
    role: 'measure',
    isCount: true,
    aggregation: 'COUNT',
  });

  // For secondary tables, keep fields sorted neatly
  if (!isPrimary) {
    fields.sort((a, b) => {
      if (a.role !== b.role) return a.role === 'dimension' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  } else {
    fields.sort((a, b) => {
      if (a.role !== b.role) return a.role === 'dimension' ? -1 : 1;
      if (a.isCount) return 1;
      if (b.isCount) return -1;
      return a.name.localeCompare(b.name);
    });
  }

  return fields;
}

function FieldTypeIcon({ field }: { field: WorksheetField }) {
  const colorClass = field.role === 'measure' ? 'text-[#248A68]' : 'text-[#4B81B0]';
  if (field.isGeo) return <Globe className={`w-3.5 h-3.5 ${colorClass} flex-shrink-0`} />;
  if (field.dataType === 'date') {
    return <Calendar className={`w-3.5 h-3.5 ${colorClass} flex-shrink-0`} />;
  }
  if (field.dataType === 'number') {
    return (
      <span className={`text-[12px] font-bold w-3.5 text-center leading-none ${colorClass}`}>
        #
      </span>
    );
  }
  return (
    <span className={`text-[10px] font-bold w-3.5 text-center leading-none ${colorClass}`}>
      Abc
    </span>
  );
}

interface WorksheetViewProps {
  sheetLabel: string;
  activeSource: DataSourceConfig;
  droppedTables: SheetItem[];
  showMeOpen: boolean;
  sortMode: 'none' | 'asc' | 'desc';
  swapCounter: number;
  clearCounter: number;
  onStatusChange?: (status: WorksheetStatusInfo) => void;
}

export function WorksheetView({
  sheetLabel,
  activeSource,
  droppedTables,
  showMeOpen,
  sortMode,
  swapCounter,
  clearCounter,
  onStatusChange,
}: WorksheetViewProps) {
  const sourceTables = droppedTables.length > 0 ? droppedTables : activeSource.sheets;
  const primaryTable = sourceTables[0] ?? activeSource.sheets[0];

  const allTableGroups = useMemo(
    () =>
      sourceTables.map((sheet, idx) => ({
        sheet,
        fields: buildFieldsForSheet(sheet, idx === 0),
      })),
    [sourceTables]
  );

  const flatFields = useMemo(
    () => allTableGroups.flatMap((group) => group.fields),
    [allTableGroups]
  );

  const defaultDimension = useMemo(() => {
    const primaryFields = allTableGroups[0]?.fields ?? [];
    return (
      primaryFields.find((f) => f.name.toLowerCase() === 'category') ??
      primaryFields.find((f) => f.role === 'dimension' && !f.isGeo && f.dataType === 'string') ??
      primaryFields.find((f) => f.role === 'dimension') ??
      null
    );
  }, [allTableGroups]);

  const defaultMeasure = useMemo(() => {
    const primaryFields = allTableGroups[0]?.fields ?? [];
    return (
      primaryFields.find((f) => f.name.toLowerCase() === 'sales') ??
      primaryFields.find((f) => f.role === 'measure' && !f.isCount) ??
      primaryFields.find((f) => f.role === 'measure') ??
      null
    );
  }, [allTableGroups]);

  const [sidebarTab, setSidebarTab] = useState<'data' | 'analytics'>('data');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [fieldQuery, setFieldQuery] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [columnPills, setColumnPills] = useState<WorksheetField[]>(
    defaultMeasure ? [defaultMeasure] : []
  );
  const [rowPills, setRowPills] = useState<WorksheetField[]>(
    defaultDimension ? [defaultDimension] : []
  );
  const [filterPills, setFilterPills] = useState<WorksheetField[]>([]);
  const [markType, setMarkType] = useState('Automatic');
  const [showLabels, setShowLabels] = useState(false);
  const [chartKind, setChartKind] = useState<ChartKind>('horizontal-bars');
  const [dragTarget, setDragTarget] = useState<'columns' | 'rows' | 'filters' | null>(null);
  const [hoveredItem, setHoveredItem] = useState<{ label: string; value: number } | null>(null);

  // Swap Rows & Columns when toolbar swap button clicked
  useEffect(() => {
    if (swapCounter === 0) return;
    const nextCols = rowPills;
    const nextRows = columnPills;
    setColumnPills(nextCols);
    setRowPills(nextRows);
    setChartKind((prev) =>
      prev === 'horizontal-bars'
        ? 'vertical-bars'
        : prev === 'vertical-bars'
          ? 'horizontal-bars'
          : prev
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swapCounter]);

  // Clear sheet shelves when toolbar clear button clicked
  useEffect(() => {
    if (clearCounter === 0) return;
    setColumnPills([]);
    setRowPills([]);
    setFilterPills([]);
  }, [clearCounter]);

  const activeDim =
    rowPills.find((f) => f.role === 'dimension') ??
    columnPills.find((f) => f.role === 'dimension') ??
    null;

  const activeMeasure =
    columnPills.find((f) => f.role === 'measure') ??
    rowPills.find((f) => f.role === 'measure') ??
    null;

  const isHorizontal = useMemo(() => {
    if (chartKind === 'horizontal-bars') return true;
    if (chartKind === 'vertical-bars') return false;
    const measureOnCols = columnPills.some((f) => f.role === 'measure');
    return measureOnCols;
  }, [chartKind, columnPills]);

  // Aggregate real rows from the uploaded workbook
  const aggregated = useMemo(() => {
    if (!activeDim || !activeMeasure) return [];

    const sourceSheet =
      sourceTables.find((s) => s.name === activeDim.tableName) ??
      sourceTables.find((s) => s.name === activeMeasure.tableName) ??
      primaryTable;
    const rows = sourceSheet?.rows ?? [];

    const buckets = new Map<string, number>();
    for (const row of rows) {
      const rawKey = row[activeDim.name];
      const key =
        rawKey === null || rawKey === undefined || String(rawKey).trim() === ''
          ? '(Blank)'
          : String(rawKey);

      let delta = 1;
      if (!activeMeasure.isCount) {
        const rawVal = row[activeMeasure.name];
        const numeric = typeof rawVal === 'number' ? rawVal : Number(rawVal);
        delta = Number.isFinite(numeric) ? numeric : 0;
      }

      buckets.set(key, (buckets.get(key) ?? 0) + delta);
    }

    const result = Array.from(buckets.entries()).map(([label, value]) => ({
      label,
      value,
    }));

    if (sortMode === 'asc') {
      result.sort((a, b) => a.value - b.value);
    } else if (sortMode === 'desc') {
      result.sort((a, b) => b.value - a.value);
    } else {
      result.sort((a, b) => a.label.localeCompare(b.label));
    }

    return result;
  }, [activeDim, activeMeasure, primaryTable, sortMode, sourceTables]);

  const measureTotal = useMemo(
    () => aggregated.reduce((acc, item) => acc + item.value, 0),
    [aggregated]
  );

  useEffect(() => {
    onStatusChange?.({
      marks: aggregated.length,
      rows: aggregated.length,
      cols: activeMeasure ? 1 : 0,
      measureLabel: activeMeasure
        ? `${activeMeasure.isCount ? 'CNT' : activeMeasure.aggregation ?? 'SUM'}(${activeMeasure.name})`
        : null,
      measureTotal: activeMeasure ? measureTotal : null,
    });
  }, [activeMeasure, aggregated.length, measureTotal, onStatusChange]);

  const handleFieldDragStart = (
    event: React.DragEvent<HTMLButtonElement>,
    field: WorksheetField
  ) => {
    event.dataTransfer.setData('application/x-datalense-field', field.id);
    event.dataTransfer.effectAllowed = 'copy';
  };

  const handleShelfDrop = (
    event: React.DragEvent<HTMLDivElement>,
    target: 'columns' | 'rows' | 'filters'
  ) => {
    event.preventDefault();
    setDragTarget(null);
    const fieldId = event.dataTransfer.getData('application/x-datalense-field');
    const field = flatFields.find((f) => f.id === fieldId);
    if (!field) return;

    if (target === 'columns') {
      setColumnPills((prev) =>
        prev.some((f) => f.id === field.id) ? prev : [...prev, field]
      );
    } else if (target === 'rows') {
      setRowPills((prev) =>
        prev.some((f) => f.id === field.id) ? prev : [...prev, field]
      );
    } else {
      setFilterPills((prev) =>
        prev.some((f) => f.id === field.id) ? prev : [...prev, field]
      );
    }
  };

  const handleFieldDoubleClick = (field: WorksheetField) => {
    if (field.role === 'dimension') {
      setRowPills((prev) =>
        prev.some((f) => f.id === field.id) ? prev : [...prev, field]
      );
    } else {
      setColumnPills((prev) =>
        prev.some((f) => f.id === field.id) ? prev : [...prev, field]
      );
    }
  };

  const removePill = (shelf: 'columns' | 'rows' | 'filters', id: string) => {
    if (shelf === 'columns') setColumnPills((prev) => prev.filter((f) => f.id !== id));
    else if (shelf === 'rows') setRowPills((prev) => prev.filter((f) => f.id !== id));
    else setFilterPills((prev) => prev.filter((f) => f.id !== id));
  };

  const headingLabel =
    sourceTables.length > 1
      ? `${sourceTables[0].name}+ (${activeSource.name})`
      : activeSource.name;

  const maxValue = useMemo(() => {
    const rawMax = Math.max(...aggregated.map((d) => d.value), 0);
    if (rawMax === 0) return 100;
    const step = niceStep(rawMax);
    return Math.ceil(rawMax / step) * step;
  }, [aggregated]);

  const ticks = useMemo(() => {
    const step = niceStep(maxValue);
    const list: number[] = [];
    for (let v = 0; v <= maxValue; v += step) {
      list.push(v);
    }
    if (list.length > 16) {
      const reduced: number[] = [];
      const stride = Math.ceil(list.length / 12);
      for (let i = 0; i < list.length; i += stride) reduced.push(list[i]);
      return reduced;
    }
    return list;
  }, [maxValue]);

  const renderPill = (field: WorksheetField, shelf: 'columns' | 'rows' | 'filters') => {
    const isMeasure = field.role === 'measure';
    const label = isMeasure
      ? field.isCount
        ? `CNT(${field.name})`
        : `${field.aggregation ?? 'SUM'}(${field.name})`
      : field.name;

    return (
      <div
        key={`${shelf}-${field.id}`}
        className={`group h-[22px] pl-3 pr-2 rounded-full inline-flex items-center gap-1.5 text-[12px] font-medium text-white select-none flex-shrink-0 ${
          isMeasure ? 'bg-[#1D9473]' : 'bg-[#4B89B8]'
        }`}
      >
        <span className="truncate max-w-[160px]">{label}</span>
        <button
          type="button"
          onClick={() => removePill(shelf, field.id)}
          title={`Remove ${field.name}`}
          className="text-white/75 hover:text-white cursor-pointer"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    );
  };

  const renderVisualization = () => {
    if (!activeDim || !activeMeasure || aggregated.length === 0) {
      return (
        <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center text-[#9CA3AF] px-6">
          <p className="text-[14px]">
            Drag dimensions to <strong className="text-[#6B7280]">Rows</strong> and measures
            to <strong className="text-[#6B7280]">Columns</strong> to build a view.
          </p>
        </div>
      );
    }

    if (chartKind === 'text-table' || chartKind === 'highlight-table') {
      return (
        <div className="pt-2">
          <table className="border-collapse text-[12.5px] min-w-[280px]">
            <thead>
              <tr>
                <th className="text-left font-semibold text-[#374151] border-b border-r border-[#DCDCDC] px-3 py-1.5">
                  {activeDim.name}
                </th>
                <th className="text-right font-semibold text-[#374151] border-b border-[#DCDCDC] px-3 py-1.5">
                  {activeMeasure.name}
                </th>
              </tr>
            </thead>
            <tbody>
              {aggregated.map((item) => {
                const intensity = maxValue > 0 ? Math.max(0.08, item.value / maxValue) : 0.1;
                return (
                  <tr key={item.label}>
                    <td className="border-b border-r border-[#E8EAED] px-3 py-1.5 text-[#374151]">
                      {item.label}
                    </td>
                    <td
                      className="border-b border-[#E8EAED] px-3 py-1.5 text-right tabular-nums text-[#1F2937]"
                      style={
                        chartKind === 'highlight-table'
                          ? { backgroundColor: `rgba(78, 121, 167, ${intensity * 0.65})` }
                          : undefined
                      }
                    >
                      {Math.round(item.value).toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      );
    }

    if (chartKind === 'pie') {
      const palette = ['#4E79A7', '#F28E2B', '#E15759', '#76B7B2', '#59A14F', '#EDC948'];
      const total = aggregated.reduce((s, d) => s + Math.max(0, d.value), 0) || 1;
      let cumulativeAngle = 0;

      return (
        <div className="pt-4 flex flex-wrap items-center gap-8">
          <svg width="240" height="240" viewBox="-120 -120 240 240">
            {aggregated.map((item, idx) => {
              const frac = Math.max(0, item.value) / total;
              const startAngle = cumulativeAngle * 2 * Math.PI - Math.PI / 2;
              cumulativeAngle += frac;
              const endAngle = cumulativeAngle * 2 * Math.PI - Math.PI / 2;
              const x1 = Math.cos(startAngle) * 98;
              const y1 = Math.sin(startAngle) * 98;
              const x2 = Math.cos(endAngle) * 98;
              const y2 = Math.sin(endAngle) * 98;
              const largeArc = frac > 0.5 ? 1 : 0;
              const d = `M 0 0 L ${x1} ${y1} A 98 98 0 ${largeArc} 1 ${x2} ${y2} Z`;
              return (
                <path
                  key={item.label}
                  d={d}
                  fill={palette[idx % palette.length]}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                  onMouseEnter={() => setHoveredItem(item)}
                  onMouseLeave={() => setHoveredItem(null)}
                />
              );
            })}
          </svg>
          <div className="space-y-2 text-[12.5px]">
            {aggregated.map((item, idx) => (
              <div key={item.label} className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-[2px] flex-shrink-0"
                  style={{ backgroundColor: palette[idx % palette.length] }}
                />
                <span className="text-[#374151]">{item.label}</span>
                <span className="text-[#6B7280] tabular-nums ml-2">
                  {Math.round(item.value).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (chartKind === 'line' || chartKind === 'area' || chartKind === 'scatter') {
      const svgW = Math.max(520, aggregated.length * 90 + 100);
      const svgH = 260;
      const padL = 62;
      const padR = 24;
      const padT = 20;
      const padB = 46;
      const plotW = svgW - padL - padR;
      const plotH = svgH - padT - padB;

      const pts = aggregated.map((item, idx) => {
        const x =
          aggregated.length === 1
            ? padL + plotW / 2
            : padL + (idx / (aggregated.length - 1)) * plotW;
        const y = padT + plotH - (Math.max(0, item.value) / maxValue) * plotH;
        return { ...item, x, y };
      });

      const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
      const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${padT + plotH} L ${pts[0].x} ${padT + plotH} Z`;

      return (
        <div className="pt-2 overflow-x-auto">
          <svg width={svgW} height={svgH} className="block">
            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#CBD5E1" />
            <line
              x1={padL}
              y1={padT + plotH}
              x2={padL + plotW}
              y2={padT + plotH}
              stroke="#CBD5E1"
            />
            {ticks.slice(0, 6).map((tick) => {
              const y = padT + plotH - (tick / maxValue) * plotH;
              return (
                <g key={tick}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={padL + plotW}
                    y2={y}
                    stroke="#F1F5F9"
                    strokeDasharray="2 2"
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="#6B7280"
                  >
                    {formatAxisTick(tick)}
                  </text>
                </g>
              );
            })}
            {chartKind === 'area' && (
              <path d={areaPath} fill="#4E79A7" fillOpacity="0.32" />
            )}
            {(chartKind === 'line' || chartKind === 'area') && (
              <path d={linePath} fill="none" stroke="#4E79A7" strokeWidth="2.2" />
            )}
            {pts.map((p) => (
              <g
                key={p.label}
                onMouseEnter={() => setHoveredItem(p)}
                onMouseLeave={() => setHoveredItem(null)}
              >
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={chartKind === 'scatter' ? 5 : 3.5}
                  fill={chartKind === 'scatter' ? '#FFFFFF' : '#4E79A7'}
                  stroke="#4E79A7"
                  strokeWidth="2"
                />
                {showLabels && (
                  <text
                    x={p.x}
                    y={p.y - 9}
                    textAnchor="middle"
                    fontSize="10.5"
                    fill="#374151"
                  >
                    {Math.round(p.value).toLocaleString()}
                  </text>
                )}
                <text
                  x={p.x}
                  y={padT + plotH + 18}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#4B5563"
                >
                  {p.label.length > 14 ? `${p.label.slice(0, 12)}…` : p.label}
                </text>
              </g>
            ))}
          </svg>
        </div>
      );
    }

    // Default signature Horizontal Bars (matching the uploaded Tableau screenshot!)
    if (isHorizontal) {
      return (
        <div className="pt-1 select-none">
          <div className="flex">
            {/* Category label column */}
            <div className="w-[104px] flex-shrink-0 pr-2.5">
              <div className="text-[12px] font-medium text-[#374151] text-right mb-1">
                {activeDim.name}
              </div>
              <div className="space-y-[3px]">
                {aggregated.map((item) => (
                  <div
                    key={item.label}
                    title={item.label}
                    className="h-[19px] flex items-center justify-end text-[12px] text-[#4B5563] truncate"
                  >
                    {item.label}
                  </div>
                ))}
              </div>
            </div>

            {/* Bars + Axis */}
            <div className="flex-1 min-w-[320px] max-w-[920px]">
              {/* Spacer aligned with Category header */}
              <div className="h-[22px]" />

              {/* Bar tracks */}
              <div className="border-b border-[#E5E7EB] space-y-[3px] pb-[2px] relative">
                {aggregated.map((item) => {
                  const pct = Math.max(0, Math.min(100, (item.value / maxValue) * 100));
                  return (
                    <div
                      key={item.label}
                      className="h-[19px] flex items-center relative group"
                      onMouseEnter={() => setHoveredItem(item)}
                      onMouseLeave={() => setHoveredItem(null)}
                    >
                      <div
                        className="h-[16px] bg-[#4E79A7] group-hover:bg-[#3F6892] transition-colors"
                        style={{ width: `${pct}%` }}
                      />
                      {showLabels && (
                        <span className="ml-2 text-[11px] text-[#374151] tabular-nums">
                          {Math.round(item.value).toLocaleString()}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* X Axis Ticks */}
              <div className="relative h-[22px] mt-1">
                {ticks.map((tick) => {
                  const leftPct = (tick / maxValue) * 100;
                  return (
                    <span
                      key={tick}
                      className="absolute top-0 text-[11px] text-[#555555] tabular-nums whitespace-nowrap"
                      style={{
                        left: `${leftPct}%`,
                        transform: tick === 0 ? 'translateX(0)' : 'translateX(-50%)',
                      }}
                    >
                      {formatAxisTick(tick)}
                    </span>
                  );
                })}
              </div>

              {/* Measure Axis Title */}
              <div className="text-center text-[12px] font-medium text-[#374151] mt-1">
                {activeMeasure.name}
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Vertical Bars
    return (
      <div className="pt-2 overflow-x-auto">
        <div className="flex items-end gap-5 h-[220px] pl-12 pr-6 pb-1 border-b border-l border-[#D1D5DB] relative min-w-[320px]">
          {aggregated.map((item) => {
            const pct = Math.max(0, Math.min(100, (item.value / maxValue) * 100));
            return (
              <div
                key={item.label}
                className="flex flex-col items-center justify-end h-full min-w-[54px] flex-1 group"
                onMouseEnter={() => setHoveredItem(item)}
                onMouseLeave={() => setHoveredItem(null)}
              >
                {showLabels && (
                  <span className="text-[11px] text-[#374151] tabular-nums mb-1">
                    {Math.round(item.value).toLocaleString()}
                  </span>
                )}
                <div
                  className="w-full max-w-[68px] bg-[#4E79A7] group-hover:bg-[#3F6892] transition-colors"
                  style={{ height: `${pct}%` }}
                />
              </div>
            );
          })}
        </div>
        <div className="flex gap-5 pl-12 pr-6 mt-1.5 min-w-[320px]">
          {aggregated.map((item) => (
            <div
              key={item.label}
              className="flex-1 text-center text-[11.5px] text-[#4B5563] truncate"
            >
              {item.label}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden bg-white">
      {/* Left Data / Analytics Sidebar */}
      {sidebarOpen ? (
        <aside className="w-[224px] flex-shrink-0 bg-[#FFFFFF] border-r border-[#DCDCDC] flex flex-col min-h-0 select-none">
          {/* Data / Analytics Tabs */}
          <div className="h-[34px] border-b border-[#E5E7EB] flex items-center justify-between px-3 flex-shrink-0 bg-[#FAFAFA]">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setSidebarTab('data')}
                className={`text-[12.5px] cursor-pointer ${
                  sidebarTab === 'data'
                    ? 'font-semibold text-[#111827]'
                    : 'font-normal text-[#6B7280] hover:text-[#374151]'
                }`}
              >
                Data
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('analytics')}
                className={`text-[12.5px] cursor-pointer ${
                  sidebarTab === 'analytics'
                    ? 'font-semibold text-[#111827]'
                    : 'font-normal text-[#6B7280] hover:text-[#374151]'
                }`}
              >
                Analytics
              </button>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              title="Collapse data pane"
              className="text-[#6B7280] hover:text-[#111827] cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          {sidebarTab === 'data' ? (
            <>
              {/* Active Connection Header */}
              <div className="px-3 py-2 border-b border-[#E5E7EB] flex items-center gap-1.5 text-[12px] text-[#374151] flex-shrink-0">
                <Database className="w-3.5 h-3.5 text-[#4B81B0] flex-shrink-0" />
                <span className="truncate" title={headingLabel}>
                  {headingLabel}
                </span>
              </div>

              {/* Search Bar */}
              <div className="px-2.5 py-2 border-b border-[#E5E7EB] flex items-center gap-1.5 flex-shrink-0">
                <div className="flex-1 flex items-center border border-[#D1D5DB] rounded-[2px] bg-white px-1.5 py-0.5">
                  <input
                    type="text"
                    value={fieldQuery}
                    onChange={(e) => setFieldQuery(e.target.value)}
                    placeholder="Search"
                    className="w-full text-[11.5px] text-[#222222] focus:outline-none bg-transparent"
                  />
                  <Search className="w-3 h-3 text-[#9CA3AF] flex-shrink-0" />
                </div>
                <Filter className="w-3 h-3 text-[#9CA3AF] flex-shrink-0" />
              </div>

              {/* Tables & Fields Tree */}
              <div className="flex-1 overflow-y-auto px-2 py-2 space-y-2.5">
                <div className="text-[12.5px] font-semibold text-[#222222] px-1">
                  Tables
                </div>

                {allTableGroups.map(({ sheet, fields }) => {
                  const isCollapsed = Boolean(collapsedGroups[sheet.id]);
                  const visibleFields = fields.filter((f) =>
                    f.name.toLowerCase().includes(fieldQuery.trim().toLowerCase())
                  );
                  if (fieldQuery.trim() && visibleFields.length === 0) return null;

                  const dimensions = visibleFields.filter((f) => f.role === 'dimension');
                  const measures = visibleFields.filter((f) => f.role === 'measure');

                  return (
                    <div key={sheet.id}>
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedGroups((prev) => ({
                            ...prev,
                            [sheet.id]: !prev[sheet.id],
                          }))
                        }
                        className="w-full flex items-center gap-1 px-1 py-0.5 text-[12px] font-semibold text-[#222222] hover:bg-[#F3F4F6] rounded-[2px] cursor-pointer"
                      >
                        <ChevronDown
                          className={`w-3 h-3 text-[#6B7280] transition-transform ${
                            isCollapsed ? '-rotate-90' : ''
                          }`}
                        />
                        <Table2 className="w-3 h-3 text-[#5F6670] flex-shrink-0" />
                        <span className="truncate">{sheet.name}</span>
                      </button>

                      {!isCollapsed && (
                        <div className="mt-0.5 pl-3">
                          {dimensions.map((field) => (
                            <button
                              key={field.id}
                              type="button"
                              draggable
                              onDragStart={(e) => handleFieldDragStart(e, field)}
                              onDoubleClick={() => handleFieldDoubleClick(field)}
                              title="Drag to Rows/Columns or double-click to add"
                              className="w-full flex items-center gap-1.5 px-1.5 py-[3px] text-[12px] text-[#333333] hover:bg-[#EBF3FC] rounded-[2px] cursor-grab active:cursor-grabbing text-left"
                            >
                              <FieldTypeIcon field={field} />
                              <span className="truncate">{field.name}</span>
                            </button>
                          ))}

                          {dimensions.length > 0 && measures.length > 0 && (
                            <div className="my-1 border-t border-[#E5E7EB]" />
                          )}

                          {measures.map((field) => (
                            <button
                              key={field.id}
                              type="button"
                              draggable
                              onDragStart={(e) => handleFieldDragStart(e, field)}
                              onDoubleClick={() => handleFieldDoubleClick(field)}
                              title="Drag to Rows/Columns or double-click to add"
                              className="w-full flex items-center gap-1.5 px-1.5 py-[3px] text-[12px] text-[#333333] hover:bg-[#E8F6F1] rounded-[2px] cursor-grab active:cursor-grabbing text-left"
                            >
                              <FieldTypeIcon field={field} />
                              <span className={`truncate ${field.isCount ? 'italic' : ''}`}>
                                {field.name}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="flex-1 p-3 text-[12px] text-[#6B7280] space-y-2">
              <div className="font-semibold text-[#374151]">Summarize</div>
              <div className="pl-2 space-y-1">
                <div>Constant Line</div>
                <div>Average Line</div>
                <div>Median with Quartiles</div>
                <div>Box Plot</div>
                <div>Totals</div>
              </div>
            </div>
          )}
        </aside>
      ) : (
        <div className="w-[26px] border-r border-[#DCDCDC] bg-[#FAFAFA] flex flex-col items-center pt-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            title="Expand data pane"
            className="p-1 text-[#6B7280] hover:text-[#111827] cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Middle Pages / Filters / Marks Cards */}
      <div className="w-[156px] flex-shrink-0 bg-[#F7F7F7] border-r border-[#E2E4E7] p-2 space-y-2 overflow-y-auto select-none">
        {/* Pages */}
        <div className="bg-white border border-[#D8DCE0] rounded-[2px] min-h-[58px] px-2.5 py-2">
          <div className="text-[12px] font-normal text-[#4B5563]">Pages</div>
        </div>

        {/* Filters */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragTarget('filters');
          }}
          onDragLeave={() => setDragTarget(null)}
          onDrop={(e) => handleShelfDrop(e, 'filters')}
          className={`bg-white border rounded-[2px] min-h-[78px] px-2.5 py-2 transition-colors ${
            dragTarget === 'filters' ? 'border-[#4A8FE0] bg-[#F0F7FF]' : 'border-[#D8DCE0]'
          }`}
        >
          <div className="text-[12px] font-normal text-[#4B5563] mb-1.5">Filters</div>
          <div className="space-y-1">
            {filterPills.map((f) => renderPill(f, 'filters'))}
          </div>
        </div>

        {/* Marks */}
        <div className="bg-white border border-[#D8DCE0] rounded-[2px] px-2 py-2">
          <div className="text-[12px] font-normal text-[#4B5563] mb-2 px-0.5">Marks</div>
          <div className="relative mb-2">
            <select
              value={markType}
              onChange={(e) => {
                setMarkType(e.target.value);
                if (e.target.value === 'Bar') setChartKind('horizontal-bars');
                else if (e.target.value === 'Line') setChartKind('line');
                else if (e.target.value === 'Area') setChartKind('area');
                else if (e.target.value === 'Pie') setChartKind('pie');
                else if (e.target.value === 'Text') setChartKind('text-table');
              }}
              aria-label="Marks card chart type"
              className="w-full appearance-none bg-white border border-[#CFD5DC] rounded-[2px] pl-2 pr-5 py-1 text-[11.5px] text-[#333333] focus:outline-none focus:border-[#4A8FE0] cursor-pointer"
            >
              <option value="Automatic">Automatic</option>
              <option value="Bar">Bar</option>
              <option value="Line">Line</option>
              <option value="Area">Area</option>
              <option value="Pie">Pie</option>
              <option value="Text">Text</option>
            </select>
            <ChevronDown className="w-3 h-3 text-[#4B5563] pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2" />
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              title="Color"
              className="h-[42px] border border-[#D8DCE0] rounded-[2px] flex flex-col items-center justify-center gap-0.5 hover:bg-[#F3F4F6] cursor-pointer"
            >
              <div className="grid grid-cols-2 gap-[2px]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E15759]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#F28E2B]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#4E79A7]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#76B7B2]" />
              </div>
              <span className="text-[9.5px] text-[#374151]">Color</span>
            </button>
            <button
              type="button"
              title="Size"
              className="h-[42px] border border-[#D8DCE0] rounded-[2px] flex flex-col items-center justify-center gap-0.5 hover:bg-[#F3F4F6] cursor-pointer"
            >
              <span className="w-3 h-3 rounded-full border-[1.5px] border-[#4B5563]" />
              <span className="text-[9.5px] text-[#374151]">Size</span>
            </button>
            <button
              type="button"
              onClick={() => setShowLabels((prev) => !prev)}
              title="Toggle mark labels"
              className={`h-[42px] border rounded-[2px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                showLabels
                  ? 'border-[#4A8FE0] bg-[#EBF3FC]'
                  : 'border-[#D8DCE0] hover:bg-[#F3F4F6]'
              }`}
            >
              <Type className="w-3.5 h-3.5 text-[#374151]" />
              <span className="text-[9.5px] text-[#374151]">Label</span>
            </button>
            <button
              type="button"
              title="Detail"
              className="h-[42px] border border-[#D8DCE0] rounded-[2px] flex flex-col items-center justify-center gap-0.5 hover:bg-[#F3F4F6] cursor-pointer"
            >
              <div className="flex gap-[2px]">
                <span className="w-1 h-1 rounded-full bg-[#4B5563]" />
                <span className="w-1 h-1 rounded-full bg-[#4B5563]" />
                <span className="w-1 h-1 rounded-full bg-[#4B5563]" />
              </div>
              <span className="text-[9.5px] text-[#374151]">Detail</span>
            </button>
            <button
              type="button"
              title="Tooltip"
              className="h-[42px] border border-[#D8DCE0] rounded-[2px] flex flex-col items-center justify-center gap-0.5 hover:bg-[#F3F4F6] cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#4B5563]" />
              <span className="text-[9.5px] text-[#374151]">Tooltip</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Shelves + Chart Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#F7F7F7]">
        {/* Columns Shelf */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragTarget('columns');
          }}
          onDragLeave={() => setDragTarget(null)}
          onDrop={(e) => handleShelfDrop(e, 'columns')}
          className={`h-[30px] flex items-center gap-2 px-2.5 border-b border-[#DCDCDC] flex-shrink-0 transition-colors ${
            dragTarget === 'columns' ? 'bg-[#EBF3FC]' : 'bg-white'
          }`}
        >
          <span className="text-[12px] text-[#4B5563] w-[62px] flex-shrink-0">
            Columns
          </span>
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {columnPills.map((f) => renderPill(f, 'columns'))}
          </div>
        </div>

        {/* Rows Shelf */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragTarget('rows');
          }}
          onDragLeave={() => setDragTarget(null)}
          onDrop={(e) => handleShelfDrop(e, 'rows')}
          className={`h-[30px] flex items-center gap-2 px-2.5 border-b border-[#DCDCDC] flex-shrink-0 transition-colors ${
            dragTarget === 'rows' ? 'bg-[#EBF3FC]' : 'bg-white'
          }`}
        >
          <span className="text-[12px] text-[#4B5563] w-[62px] flex-shrink-0">Rows</span>
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {rowPills.map((f) => renderPill(f, 'rows'))}
          </div>
        </div>

        {/* Chart Canvas */}
        <div className="flex-1 p-2 overflow-auto min-h-0 bg-[#F7F7F7]">
          <div className="bg-white border border-[#E2E4E7] min-h-full px-4 pt-2 pb-6 relative">
            <h2 className="text-[22px] font-light text-[#4B5563] leading-tight pb-2 border-b border-[#ECEEF1] mb-2">
              {sheetLabel}
            </h2>

            {renderVisualization()}

            {hoveredItem && (
              <div className="fixed bottom-12 right-60 z-40 bg-white border border-[#CBD5E1] shadow-md px-3 py-2 rounded-[2px] text-[12px] pointer-events-none">
                <div className="text-[#6B7280]">
                  {activeDim?.name}:{' '}
                  <span className="font-semibold text-[#111827]">{hoveredItem.label}</span>
                </div>
                <div className="text-[#6B7280]">
                  {activeMeasure?.name}:{' '}
                  <span className="font-semibold text-[#111827] tabular-nums">
                    {Math.round(hoveredItem.value).toLocaleString()}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Show Me Panel */}
      {showMeOpen && (
        <ShowMePanel activeChart={chartKind} onSelectChart={setChartKind} />
      )}
    </div>
  );
}
