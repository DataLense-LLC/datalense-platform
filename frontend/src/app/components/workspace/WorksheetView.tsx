import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Globe,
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

const COLOR_PALETTE = [
  '#4E79A7',
  '#F28E2B',
  '#E15759',
  '#76B7B2',
  '#59A14F',
  '#EDC948',
  '#B07AA1',
  '#FF9DA7',
];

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

function buildFieldsForSheet(sheet: SheetItem): WorksheetField[] {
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

  fields.push({
    id: `${sheet.id}::__count__`,
    tableName: sheet.name,
    name: `${sheet.name} (Count)`,
    dataType: 'number',
    role: 'measure',
    isCount: true,
    aggregation: 'COUNT',
  });

  fields.sort((a, b) => {
    if (a.role !== b.role) return a.role === 'dimension' ? -1 : 1;
    if (a.isCount) return 1;
    if (b.isCount) return -1;
    return a.name.localeCompare(b.name);
  });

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

type DropZone = 'columns' | 'rows' | 'filters' | 'color' | 'size' | 'label';

export interface WorksheetProjectState {
  kind: 'worksheet';
  sheetLabel: string;
  columnPills: WorksheetField[];
  rowPills: WorksheetField[];
  filterPills: WorksheetField[];
  filterValues: Record<string, string>;
  colorField: WorksheetField | null;
  sizeField: WorksheetField | null;
  labelField: WorksheetField | null;
  showLabels: boolean;
  chartKind: ChartKind;
  sortMode: 'none' | 'asc' | 'desc';
  selectedSlice: string | null;
  droppedTableIds: string[];
}

export interface WorksheetViewHandle {
  getProjectState: () => WorksheetProjectState;
}

interface WorksheetViewProps {
  sheetLabel: string;
  activeSource: DataSourceConfig;
  droppedTables: SheetItem[];
  showMeOpen: boolean;
  sortMode: 'none' | 'asc' | 'desc';
  swapCounter: number;
  clearCounter: number;
  initialState?: Partial<WorksheetProjectState> | null;
  onStatusChange?: (status: WorksheetStatusInfo) => void;
  onStateChange?: (state: WorksheetProjectState) => void;
}

interface AggregatedMark {
  label: string;
  value: number;
  sizeValue: number;
  colorKey: string;
  rows: Record<string, string | number | boolean | null>[];
}

export const WorksheetView = forwardRef<WorksheetViewHandle, WorksheetViewProps>(
function WorksheetView({
  sheetLabel,
  activeSource,
  droppedTables,
  showMeOpen,
  sortMode,
  swapCounter,
  clearCounter,
  initialState,
  onStatusChange,
  onStateChange,
}, ref) {
  const sourceTables = droppedTables.length > 0 ? droppedTables : activeSource.sheets;
  const primaryTable = sourceTables[0] ?? activeSource.sheets[0];

  const allTableGroups = useMemo(
    () =>
      sourceTables.map((sheet) => ({
        sheet,
        fields: buildFieldsForSheet(sheet),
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

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [fieldQuery, setFieldQuery] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [columnPills, setColumnPills] = useState<WorksheetField[]>(() =>
    initialState?.columnPills
      ? initialState.columnPills
      : defaultMeasure
        ? [defaultMeasure]
        : []
  );
  const [rowPills, setRowPills] = useState<WorksheetField[]>(() =>
    initialState?.rowPills
      ? initialState.rowPills
      : defaultDimension
        ? [defaultDimension]
        : []
  );
  const [filterPills, setFilterPills] = useState<WorksheetField[]>(
    () => initialState?.filterPills ?? []
  );
  const [filterValues, setFilterValues] = useState<Record<string, string>>(
    () => initialState?.filterValues ?? {}
  );
  const [colorField, setColorField] = useState<WorksheetField | null>(
    () => initialState?.colorField ?? null
  );
  const [sizeField, setSizeField] = useState<WorksheetField | null>(
    () => initialState?.sizeField ?? null
  );
  const [labelField, setLabelField] = useState<WorksheetField | null>(
    () => initialState?.labelField ?? null
  );
  const [showLabels, setShowLabels] = useState<boolean>(
    () => initialState?.showLabels ?? false
  );
  const [chartKind, setChartKind] = useState<ChartKind>(
    () => initialState?.chartKind ?? 'horizontal-bars'
  );
  const [dragTarget, setDragTarget] = useState<DropZone | null>(null);
  const [selectedSlice, setSelectedSlice] = useState<string | null>(
    () => initialState?.selectedSlice ?? null
  );
  const [showRowsDrawer, setShowRowsDrawer] = useState(false);
  const [hoveredItem, setHoveredItem] = useState<{ label: string; value: number } | null>(null);

  useImperativeHandle(ref, () => ({
    getProjectState: () => ({
      kind: 'worksheet',
      sheetLabel,
      columnPills,
      rowPills,
      filterPills,
      filterValues,
      colorField,
      sizeField,
      labelField,
      showLabels,
      chartKind,
      sortMode,
      selectedSlice,
      droppedTableIds: droppedTables.map((t) => t.id),
    }),
  }));

  useEffect(() => {
    onStateChange?.({
      kind: 'worksheet',
      sheetLabel,
      columnPills,
      rowPills,
      filterPills,
      filterValues,
      colorField,
      sizeField,
      labelField,
      showLabels,
      chartKind,
      sortMode,
      selectedSlice,
      droppedTableIds: droppedTables.map((t) => t.id),
    });
  }, [
    chartKind,
    colorField,
    columnPills,
    droppedTables,
    filterPills,
    filterValues,
    labelField,
    onStateChange,
    rowPills,
    selectedSlice,
    sheetLabel,
    showLabels,
    sizeField,
    sortMode,
  ]);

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

  useEffect(() => {
    if (clearCounter === 0) return;
    setColumnPills([]);
    setRowPills([]);
    setFilterPills([]);
    setFilterValues({});
    setColorField(null);
    setSizeField(null);
    setLabelField(null);
    setSelectedSlice(null);
    setShowRowsDrawer(false);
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
    return columnPills.some((f) => f.role === 'measure');
  }, [chartKind, columnPills]);

  const activeSourceSheet = useMemo(() => {
    if (!activeDim && !activeMeasure) return primaryTable;
    return (
      (activeDim && sourceTables.find((s) => s.name === activeDim.tableName)) ||
      (activeMeasure && sourceTables.find((s) => s.name === activeMeasure.tableName)) ||
      primaryTable
    );
  }, [activeDim, activeMeasure, primaryTable, sourceTables]);

  // Distinct values for each dropped filter field
  const filterOptions = useMemo(() => {
    const rows = activeSourceSheet?.rows ?? [];
    const map: Record<string, string[]> = {};
    for (const pill of filterPills) {
      const unique = new Set<string>();
      for (const row of rows) {
        const val = row[pill.name];
        if (val !== null && val !== undefined && String(val).trim() !== '') {
          unique.add(String(val));
        }
      }
      map[pill.id] = Array.from(unique).sort();
    }
    return map;
  }, [activeSourceSheet, filterPills]);

  const filteredRows = useMemo(() => {
    const rows = activeSourceSheet?.rows ?? [];
    return rows.filter((row) =>
      filterPills.every((pill) => {
        const chosen = filterValues[pill.id];
        if (!chosen || chosen === '__all__') return true;
        return String(row[pill.name] ?? '') === chosen;
      })
    );
  }, [activeSourceSheet, filterPills, filterValues]);

  const aggregated = useMemo<AggregatedMark[]>(() => {
    if (!activeDim || !activeMeasure) return [];

    const buckets = new Map<
      string,
      {
        value: number;
        sizeValue: number;
        colorKey: string;
        rows: Record<string, string | number | boolean | null>[];
      }
    >();

    for (const row of filteredRows) {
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

      let sizeDelta = delta;
      if (sizeField && !sizeField.isCount) {
        const rawSize = row[sizeField.name];
        const numSize = typeof rawSize === 'number' ? rawSize : Number(rawSize);
        sizeDelta = Number.isFinite(numSize) ? Math.abs(numSize) : 0;
      } else if (sizeField?.isCount) {
        sizeDelta = 1;
      }

      const existing = buckets.get(key);
      if (existing) {
        existing.value += delta;
        existing.sizeValue += sizeDelta;
        existing.rows.push(row);
      } else {
        buckets.set(key, {
          value: delta,
          sizeValue: sizeDelta,
          colorKey: colorField ? String(row[colorField.name] ?? '(Blank)') : key,
          rows: [row],
        });
      }
    }

    const result: AggregatedMark[] = Array.from(buckets.entries()).map(
      ([label, info]) => ({
        label,
        value: info.value,
        sizeValue: info.sizeValue,
        colorKey: info.colorKey,
        rows: info.rows,
      })
    );

    if (sortMode === 'asc') result.sort((a, b) => a.value - b.value);
    else if (sortMode === 'desc') result.sort((a, b) => b.value - a.value);
    else result.sort((a, b) => a.label.localeCompare(b.label));

    return result;
  }, [activeDim, activeMeasure, colorField, filteredRows, sizeField, sortMode]);

  const colorMap = useMemo(() => {
    const map = new Map<string, string>();
    let idx = 0;
    for (const item of aggregated) {
      if (!map.has(item.colorKey)) {
        map.set(item.colorKey, COLOR_PALETTE[idx % COLOR_PALETTE.length]);
        idx += 1;
      }
    }
    return map;
  }, [aggregated]);

  const getMarkColor = (item: AggregatedMark) => {
    if (colorField) {
      return colorMap.get(item.colorKey) ?? '#4E79A7';
    }
    return '#4E79A7';
  };

  const getMarkOpacity = (label: string) =>
    selectedSlice && selectedSlice !== label ? 0.3 : 1;

  const maxSizeValue = useMemo(
    () => Math.max(...aggregated.map((d) => Math.abs(d.sizeValue)), 1),
    [aggregated]
  );

  const selectedRows = useMemo(() => {
    if (!selectedSlice || !activeDim) return [];
    return filteredRows.filter((row) => {
      const rawKey = row[activeDim.name];
      const key =
        rawKey === null || rawKey === undefined || String(rawKey).trim() === ''
          ? '(Blank)'
          : String(rawKey);
      return key === selectedSlice;
    });
  }, [activeDim, filteredRows, selectedSlice]);

  const measureTotal = useMemo(
    () => aggregated.reduce((acc, item) => acc + item.value, 0),
    [aggregated]
  );

  useEffect(() => {
    onStatusChange?.({
      marks: aggregated.length,
      rows: selectedSlice ? selectedRows.length : filteredRows.length,
      cols: activeMeasure ? 1 : 0,
      measureLabel: activeMeasure
        ? `${activeMeasure.isCount ? 'CNT' : activeMeasure.aggregation ?? 'SUM'}(${activeMeasure.name})`
        : null,
      measureTotal: activeMeasure ? measureTotal : null,
    });
  }, [activeMeasure, aggregated.length, filteredRows.length, measureTotal, onStatusChange, selectedRows.length, selectedSlice]);

  const handleFieldDragStart = (
    event: React.DragEvent<HTMLButtonElement>,
    field: WorksheetField
  ) => {
    event.dataTransfer.setData('application/x-datalense-field', field.id);
    event.dataTransfer.effectAllowed = 'copy';
  };

  const handleDrop = (event: React.DragEvent<HTMLElement>, target: DropZone) => {
    event.preventDefault();
    setDragTarget(null);
    const fieldId = event.dataTransfer.getData('application/x-datalense-field');
    const field = flatFields.find((f) => f.id === fieldId);
    if (!field) return;

    if (target === 'columns') {
      setColumnPills((prev) => (prev.some((f) => f.id === field.id) ? prev : [...prev, field]));
    } else if (target === 'rows') {
      setRowPills((prev) => (prev.some((f) => f.id === field.id) ? prev : [...prev, field]));
    } else if (target === 'filters') {
      setFilterPills((prev) => (prev.some((f) => f.id === field.id) ? prev : [...prev, field]));
    } else if (target === 'color') {
      setColorField(field);
    } else if (target === 'size') {
      setSizeField(field);
    } else if (target === 'label') {
      setLabelField(field);
      setShowLabels(true);
    }
  };

  const handleFieldDoubleClick = (field: WorksheetField) => {
    if (field.role === 'dimension') {
      setRowPills((prev) => (prev.some((f) => f.id === field.id) ? prev : [...prev, field]));
    } else {
      setColumnPills((prev) => (prev.some((f) => f.id === field.id) ? prev : [...prev, field]));
    }
  };

  const handleSliceClick = (label: string) => {
    setSelectedSlice((prev) => {
      const next = prev === label ? null : label;
      setShowRowsDrawer(next !== null);
      return next;
    });
  };

  const removePill = (shelf: 'columns' | 'rows' | 'filters', id: string) => {
    if (shelf === 'columns') setColumnPills((prev) => prev.filter((f) => f.id !== id));
    else if (shelf === 'rows') setRowPills((prev) => prev.filter((f) => f.id !== id));
    else {
      setFilterPills((prev) => prev.filter((f) => f.id !== id));
      setFilterValues((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const formatLabel = (item: AggregatedMark) => {
    if (!labelField || labelField.id === activeMeasure?.id) {
      return Math.round(item.value).toLocaleString();
    }
    if (labelField.id === activeDim?.id) return item.label;
    if (labelField.isCount) return String(item.rows.length);
    const total = item.rows.reduce((acc, r) => {
      const v = Number(r[labelField.name]);
      return acc + (Number.isFinite(v) ? v : 0);
    }, 0);
    return Number.isFinite(total) && labelField.role === 'measure'
      ? Math.round(total).toLocaleString()
      : String(item.rows[0]?.[labelField.name] ?? '');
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
    for (let v = 0; v <= maxValue; v += step) list.push(v);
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
      <div key={`${shelf}-${field.id}`} className="flex flex-col gap-1">
        <div
          className={`h-[22px] pl-3 pr-2 rounded-full inline-flex items-center gap-1.5 text-[12px] font-medium text-white select-none flex-shrink-0 w-fit ${
            isMeasure ? 'bg-[#1D9473]' : 'bg-[#4B89B8]'
          }`}
        >
          <span className="truncate max-w-[140px]">{label}</span>
          <button
            type="button"
            onClick={() => removePill(shelf, field.id)}
            title={`Remove ${field.name}`}
            className="text-white/75 hover:text-white cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
        {shelf === 'filters' && field.role === 'dimension' && (
          <select
            value={filterValues[field.id] ?? '__all__'}
            onChange={(e) =>
              setFilterValues((prev) => ({ ...prev, [field.id]: e.target.value }))
            }
            aria-label={`Filter ${field.name}`}
            className="text-[11px] bg-white border border-[#D1D5DB] rounded-[2px] px-1.5 py-0.5 text-[#374151] focus:outline-none focus:border-[#4A8FE0] w-full"
          >
            <option value="__all__">All</option>
            {(filterOptions[field.id] ?? []).slice(0, 60).map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        )}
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
                const isSelected = selectedSlice === item.label;
                return (
                  <tr
                    key={item.label}
                    onClick={() => handleSliceClick(item.label)}
                    className={`cursor-pointer hover:bg-[#F1F5F9] ${
                      isSelected ? 'ring-1 ring-inset ring-[#2D5E7D] bg-[#EBF3F9]' : ''
                    }`}
                  >
                    <td className="border-b border-r border-[#E8EAED] px-3 py-1.5 text-[#374151]">
                      {item.label}
                    </td>
                    <td
                      className="border-b border-[#E8EAED] px-3 py-1.5 text-right tabular-nums text-[#1F2937]"
                      style={
                        chartKind === 'highlight-table'
                          ? {
                              backgroundColor: `rgba(78, 121, 167, ${intensity * 0.65})`,
                              opacity: getMarkOpacity(item.label),
                            }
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
              const fill = colorField ? getMarkColor(item) : COLOR_PALETTE[idx % COLOR_PALETTE.length];
              return (
                <path
                  key={item.label}
                  d={d}
                  fill={fill}
                  fillOpacity={getMarkOpacity(item.label)}
                  stroke="#FFFFFF"
                  strokeWidth={selectedSlice === item.label ? '2.5' : '1.5'}
                  className="cursor-pointer transition-opacity"
                  onClick={() => handleSliceClick(item.label)}
                  onMouseEnter={() => setHoveredItem(item)}
                  onMouseLeave={() => setHoveredItem(null)}
                />
              );
            })}
          </svg>
          <div className="space-y-2 text-[12.5px]">
            {aggregated.map((item, idx) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleSliceClick(item.label)}
                className="flex items-center gap-2 cursor-pointer hover:underline text-left"
                style={{ opacity: getMarkOpacity(item.label) }}
              >
                <span
                  className="w-3 h-3 rounded-[2px] flex-shrink-0"
                  style={{
                    backgroundColor: colorField
                      ? getMarkColor(item)
                      : COLOR_PALETTE[idx % COLOR_PALETTE.length],
                  }}
                />
                <span className="text-[#374151]">{item.label}</span>
                <span className="text-[#6B7280] tabular-nums ml-2">
                  {Math.round(item.value).toLocaleString()}
                </span>
              </button>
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
        const radius = sizeField
          ? 4 + Math.sqrt(Math.max(0, item.sizeValue) / maxSizeValue) * 14
          : chartKind === 'scatter'
            ? 5.5
            : 4;
        return { ...item, x, y, radius };
      });

      const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
      const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${padT + plotH} L ${pts[0].x} ${padT + plotH} Z`;

      return (
        <div className="pt-2 overflow-x-auto">
          <svg width={svgW} height={svgH} className="block">
            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#CBD5E1" />
            <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="#CBD5E1" />
            {ticks.slice(0, 6).map((tick) => {
              const y = padT + plotH - (tick / maxValue) * plotH;
              return (
                <g key={tick}>
                  <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="#F1F5F9" strokeDasharray="2 2" />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#6B7280">
                    {formatAxisTick(tick)}
                  </text>
                </g>
              );
            })}
            {chartKind === 'area' && <path d={areaPath} fill="#4E79A7" fillOpacity="0.28" />}
            {(chartKind === 'line' || chartKind === 'area') && (
              <path d={linePath} fill="none" stroke="#4E79A7" strokeWidth="2.2" />
            )}
            {pts.map((p) => (
              <g
                key={p.label}
                className="cursor-pointer"
                onClick={() => handleSliceClick(p.label)}
                onMouseEnter={() => setHoveredItem(p)}
                onMouseLeave={() => setHoveredItem(null)}
                style={{ opacity: getMarkOpacity(p.label) }}
              >
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={p.radius}
                  fill={chartKind === 'scatter' ? getMarkColor(p) : getMarkColor(p)}
                  fillOpacity={chartKind === 'scatter' ? 0.78 : 1}
                  stroke={selectedSlice === p.label ? '#111827' : '#FFFFFF'}
                  strokeWidth={selectedSlice === p.label ? '2' : '1.2'}
                />
                {showLabels && (
                  <text x={p.x} y={p.y - p.radius - 5} textAnchor="middle" fontSize="10.5" fill="#374151">
                    {formatLabel(p)}
                  </text>
                )}
                <text x={p.x} y={padT + plotH + 18} textAnchor="middle" fontSize="11" fill="#4B5563">
                  {p.label.length > 14 ? `${p.label.slice(0, 12)}…` : p.label}
                </text>
              </g>
            ))}
          </svg>
        </div>
      );
    }

    if (isHorizontal) {
      return (
        <div className="pt-1 select-none">
          <div className="flex">
            <div className="w-[108px] flex-shrink-0 pr-2.5">
              <div className="text-[12px] font-medium text-[#374151] text-right mb-1">
                {activeDim.name}
              </div>
              <div className="space-y-[4px]">
                {aggregated.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    title={item.label}
                    onClick={() => handleSliceClick(item.label)}
                    className="w-full h-[21px] flex items-center justify-end text-[12px] text-[#4B5563] hover:text-[#111827] truncate cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-w-[320px] max-w-[920px]">
              <div className="h-[22px]" />
              <div className="border-b border-[#E5E7EB] space-y-[4px] pb-[2px] relative">
                {aggregated.map((item) => {
                  const pct = Math.max(0, Math.min(100, (item.value / maxValue) * 100));
                  const barHeight = sizeField
                    ? Math.round(6 + (Math.max(0, item.sizeValue) / maxSizeValue) * 13)
                    : 17;
                  return (
                    <div
                      key={item.label}
                      className="h-[21px] flex items-center relative group cursor-pointer"
                      onClick={() => handleSliceClick(item.label)}
                      onMouseEnter={() => setHoveredItem(item)}
                      onMouseLeave={() => setHoveredItem(null)}
                      style={{ opacity: getMarkOpacity(item.label) }}
                    >
                      <div
                        className="transition-all"
                        style={{
                          width: `${pct}%`,
                          height: `${barHeight}px`,
                          backgroundColor: getMarkColor(item),
                        }}
                      />
                      {showLabels && (
                        <span className="ml-2 text-[11px] text-[#374151] tabular-nums">
                          {formatLabel(item)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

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

              <div className="text-center text-[12px] font-medium text-[#374151] mt-1">
                {activeMeasure.name}
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="pt-2 overflow-x-auto">
        <div className="flex items-end gap-5 h-[220px] pl-12 pr-6 pb-1 border-b border-l border-[#D1D5DB] relative min-w-[320px]">
          {aggregated.map((item) => {
            const pct = Math.max(0, Math.min(100, (item.value / maxValue) * 100));
            const widthPct = sizeField
              ? Math.round(35 + (Math.max(0, item.sizeValue) / maxSizeValue) * 65)
              : 100;
            return (
              <div
                key={item.label}
                className="flex flex-col items-center justify-end h-full min-w-[54px] flex-1 cursor-pointer"
                onClick={() => handleSliceClick(item.label)}
                onMouseEnter={() => setHoveredItem(item)}
                onMouseLeave={() => setHoveredItem(null)}
                style={{ opacity: getMarkOpacity(item.label) }}
              >
                {showLabels && (
                  <span className="text-[11px] text-[#374151] tabular-nums mb-1">
                    {formatLabel(item)}
                  </span>
                )}
                <div
                  className="max-w-[68px] transition-all"
                  style={{
                    height: `${pct}%`,
                    width: `${widthPct}%`,
                    backgroundColor: getMarkColor(item),
                  }}
                />
              </div>
            );
          })}
        </div>
        <div className="flex gap-5 pl-12 pr-6 mt-1.5 min-w-[320px]">
          {aggregated.map((item) => (
            <div key={item.label} className="flex-1 text-center text-[11.5px] text-[#4B5563] truncate">
              {item.label}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const drawerColumns = useMemo(() => {
    const first = selectedRows[0];
    if (!first) return [];
    return Object.keys(first).slice(0, 8);
  }, [selectedRows]);

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden bg-white">
      {/* Left Data Fields Sidebar */}
      {sidebarOpen ? (
        <aside className="w-[220px] flex-shrink-0 bg-[#FFFFFF] border-r border-[#DCDCDC] flex flex-col min-h-0 select-none">
          <div className="h-[34px] border-b border-[#E5E7EB] flex items-center justify-between px-3 flex-shrink-0 bg-[#FAFAFA]">
            <span className="text-[12.5px] font-semibold text-[#111827]">Data Fields</span>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              title="Collapse fields pane"
              className="text-[#6B7280] hover:text-[#111827] cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="px-3 py-2 border-b border-[#E5E7EB] flex items-center gap-1.5 text-[12px] text-[#374151] flex-shrink-0">
            <Database className="w-3.5 h-3.5 text-[#4B81B0] flex-shrink-0" />
            <span className="truncate" title={headingLabel}>
              {headingLabel}
            </span>
          </div>

          <div className="px-2.5 py-2 border-b border-[#E5E7EB] flex-shrink-0">
            <div className="flex items-center border border-[#D1D5DB] rounded-[2px] bg-white px-1.5 py-0.5">
              <input
                type="text"
                value={fieldQuery}
                onChange={(e) => setFieldQuery(e.target.value)}
                placeholder="Search fields"
                className="w-full text-[11.5px] text-[#222222] focus:outline-none bg-transparent"
              />
              <Search className="w-3 h-3 text-[#9CA3AF] flex-shrink-0" />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2 py-2 space-y-2.5">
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
                          title="Drag onto Rows, Columns, Filters, Color, Size, or Label"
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
                          title="Drag onto Rows, Columns, Filters, Color, Size, or Label"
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
        </aside>
      ) : (
        <div className="w-[26px] border-r border-[#DCDCDC] bg-[#FAFAFA] flex flex-col items-center pt-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            title="Expand fields pane"
            className="p-1 text-[#6B7280] hover:text-[#111827] cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Minimal Filters & Marks Drop Targets */}
      <div className="w-[160px] flex-shrink-0 bg-[#F7F7F7] border-r border-[#E2E4E7] p-2 space-y-2 overflow-y-auto select-none">
        {/* Filters Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragTarget('filters');
          }}
          onDragLeave={() => setDragTarget(null)}
          onDrop={(e) => handleDrop(e, 'filters')}
          className={`bg-white border rounded-[2px] min-h-[82px] px-2.5 py-2 transition-colors ${
            dragTarget === 'filters' ? 'border-[#4A8FE0] bg-[#F0F7FF]' : 'border-[#D8DCE0]'
          }`}
        >
          <div className="text-[12px] font-medium text-[#374151] mb-1.5">Filters</div>
          {filterPills.length === 0 ? (
            <p className="text-[10.5px] text-[#9CA3AF] leading-snug">
              Drop a field here to filter
            </p>
          ) : (
            <div className="space-y-1.5">
              {filterPills.map((f) => renderPill(f, 'filters'))}
            </div>
          )}
        </div>

        {/* Marks Encoding Drop Targets: Color, Size, Label */}
        <div className="bg-white border border-[#D8DCE0] rounded-[2px] px-2 py-2 space-y-2">
          <div className="text-[12px] font-medium text-[#374151] px-0.5">Marks</div>

          <div className="grid grid-cols-3 gap-1.5">
            {/* Color Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragTarget('color');
              }}
              onDragLeave={() => setDragTarget(null)}
              onDrop={(e) => handleDrop(e, 'color')}
              title="Drop a field to encode Color"
              className={`h-[44px] border rounded-[2px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                dragTarget === 'color' || colorField
                  ? 'border-[#4A8FE0] bg-[#EBF3FC]'
                  : 'border-[#D8DCE0] hover:bg-[#F3F4F6]'
              }`}
            >
              <div className="grid grid-cols-2 gap-[2px]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E15759]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#F28E2B]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#4E79A7]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#76B7B2]" />
              </div>
              <span className="text-[9.5px] text-[#374151]">Color</span>
            </div>

            {/* Size Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragTarget('size');
              }}
              onDragLeave={() => setDragTarget(null)}
              onDrop={(e) => handleDrop(e, 'size')}
              title="Drop a field to encode Size"
              className={`h-[44px] border rounded-[2px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                dragTarget === 'size' || sizeField
                  ? 'border-[#4A8FE0] bg-[#EBF3FC]'
                  : 'border-[#D8DCE0] hover:bg-[#F3F4F6]'
              }`}
            >
              <span className="w-3 h-3 rounded-full border-[1.5px] border-[#4B5563]" />
              <span className="text-[9.5px] text-[#374151]">Size</span>
            </div>

            {/* Label Drop / Toggle Zone */}
            <button
              type="button"
              onClick={() => setShowLabels((prev) => !prev)}
              onDragOver={(e) => {
                e.preventDefault();
                setDragTarget('label');
              }}
              onDragLeave={() => setDragTarget(null)}
              onDrop={(e) => handleDrop(e, 'label')}
              title="Toggle labels or drop a field onto Label"
              className={`h-[44px] border rounded-[2px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                dragTarget === 'label' || showLabels
                  ? 'border-[#4A8FE0] bg-[#EBF3FC]'
                  : 'border-[#D8DCE0] hover:bg-[#F3F4F6]'
              }`}
            >
              <Type className="w-3.5 h-3.5 text-[#374151]" />
              <span className="text-[9.5px] text-[#374151]">Label</span>
            </button>
          </div>

          {/* Active Marks Encoding Chips */}
          {(colorField || sizeField || labelField) && (
            <div className="space-y-1 pt-1 border-t border-[#ECEEF1]">
              {colorField && (
                <div className="flex items-center justify-between gap-1 text-[10.5px] px-1.5 py-0.5 rounded-[2px] bg-[#EBF3FC] text-[#1E3A5F]">
                  <span className="truncate">Color: {colorField.name}</span>
                  <button
                    type="button"
                    onClick={() => setColorField(null)}
                    className="text-[#4B5563] hover:text-[#111827] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              {sizeField && (
                <div className="flex items-center justify-between gap-1 text-[10.5px] px-1.5 py-0.5 rounded-[2px] bg-[#EBF3FC] text-[#1E3A5F]">
                  <span className="truncate">Size: {sizeField.name}</span>
                  <button
                    type="button"
                    onClick={() => setSizeField(null)}
                    className="text-[#4B5563] hover:text-[#111827] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              {labelField && (
                <div className="flex items-center justify-between gap-1 text-[10.5px] px-1.5 py-0.5 rounded-[2px] bg-[#EBF3FC] text-[#1E3A5F]">
                  <span className="truncate">Label: {labelField.name}</span>
                  <button
                    type="button"
                    onClick={() => setLabelField(null)}
                    className="text-[#4B5563] hover:text-[#111827] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Shelves + Chart Area + Drill-Down Underlying Rows */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#F7F7F7]">
        {/* Columns Shelf */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragTarget('columns');
          }}
          onDragLeave={() => setDragTarget(null)}
          onDrop={(e) => handleDrop(e, 'columns')}
          className={`h-[32px] flex items-center gap-2 px-2.5 border-b border-[#DCDCDC] flex-shrink-0 transition-colors ${
            dragTarget === 'columns' ? 'bg-[#EBF3FC]' : 'bg-white'
          }`}
        >
          <span className="text-[12px] text-[#4B5563] w-[62px] flex-shrink-0">Columns</span>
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
          onDrop={(e) => handleDrop(e, 'rows')}
          className={`h-[32px] flex items-center gap-2 px-2.5 border-b border-[#DCDCDC] flex-shrink-0 transition-colors ${
            dragTarget === 'rows' ? 'bg-[#EBF3FC]' : 'bg-white'
          }`}
        >
          <span className="text-[12px] text-[#4B5563] w-[62px] flex-shrink-0">Rows</span>
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {rowPills.map((f) => renderPill(f, 'rows'))}
          </div>
        </div>

        {/* Chart Canvas */}
        <div className="flex-1 p-2 overflow-auto min-h-0 bg-[#F7F7F7] flex flex-col gap-2">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="bg-white border border-[#E2E4E7] flex-1 min-h-[260px] px-4 pt-2 pb-6 relative overflow-auto"
          >
            <div className="flex items-center justify-between gap-3 pb-2 border-b border-[#ECEEF1] mb-2">
              <h2 className="text-[20px] font-light text-[#4B5563] leading-tight">
                {sheetLabel}
              </h2>
              {selectedSlice && (
                <div className="flex items-center gap-2">
                  <span className="text-[11.5px] px-2 py-0.5 rounded-full bg-[#EBF3F9] border border-[#BFD7EA] text-[#2D5E7D] font-medium">
                    Filtered: {activeDim?.name} = {selectedSlice} ({selectedRows.length} rows)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSlice(null);
                      setShowRowsDrawer(false);
                    }}
                    className="text-[11.5px] text-[#6B7280] hover:text-[#111827] hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            {renderVisualization()}

            {hoveredItem && (
              <div className="fixed bottom-12 right-52 z-40 bg-white border border-[#CBD5E1] shadow-md px-3 py-2 rounded-[2px] text-[12px] pointer-events-none">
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
                <div className="text-[10.5px] text-[#9CA3AF] mt-0.5">
                  Click to slice & inspect rows
                </div>
              </div>
            )}
          </motion.div>

          {/* Drill-down Underlying Rows Drawer (shown when a mark/slice is clicked) */}
          {selectedSlice && showRowsDrawer && (
            <div className="bg-white border border-[#CBD5E1] h-[185px] flex flex-col flex-shrink-0 overflow-hidden">
              <div className="h-[30px] px-3 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between text-[12px]">
                <span className="font-medium text-[#1F2937]">
                  Underlying Rows — {activeDim?.name}: {selectedSlice} ({selectedRows.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowRowsDrawer(false)}
                  className="text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex-1 overflow-auto">
                <table className="w-full border-collapse text-[11.5px]">
                  <thead className="sticky top-0 bg-[#F1F5F9]">
                    <tr>
                      {drawerColumns.map((col) => (
                        <th
                          key={col}
                          className="text-left font-semibold text-[#374151] px-2.5 py-1 border-b border-r border-[#E2E8F0] whitespace-nowrap"
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {selectedRows.slice(0, 50).map((row, idx) => (
                      <tr key={idx} className="hover:bg-[#F8FAFC]">
                        {drawerColumns.map((col) => (
                          <td
                            key={col}
                            className="px-2.5 py-1 border-b border-r border-[#F1F5F9] text-[#334155] whitespace-nowrap"
                          >
                            {String(row[col] ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Chart Type Selector (only working charts shown) */}
      {showMeOpen && <ShowMePanel activeChart={chartKind} onSelectChart={setChartKind} />}
    </div>
  );
});
