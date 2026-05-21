import { useMemo, useState } from 'react';
import type { DataSourceConfig, SheetItem } from '../types';
import type { WorksheetProjectState } from '../WorksheetView';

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

function formatCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (abs >= 1_000) return `${Math.round(value / 1_000)}K`;
  return String(Math.round(value));
}

export interface CrossFilterSelection {
  field: string;
  value: string;
}

interface SheetVisualPreviewProps {
  sheetState: WorksheetProjectState;
  dataSource: DataSourceConfig;
  droppedTables: SheetItem[];
  crossFilter?: CrossFilterSelection | null;
  onSliceClick?: (field: string, value: string) => void;
}

export function SheetVisualPreview({
  sheetState,
  dataSource,
  droppedTables,
  crossFilter,
  onSliceClick,
}: SheetVisualPreviewProps) {
  const [hovered, setHovered] = useState<{ label: string; value: number } | null>(null);

  const sourceTables = droppedTables.length > 0 ? droppedTables : dataSource.sheets;
  const activeDim =
    sheetState.rowPills.find((f) => f.role === 'dimension') ??
    sheetState.columnPills.find((f) => f.role === 'dimension') ??
    null;
  const activeMeasure =
    sheetState.columnPills.find((f) => f.role === 'measure') ??
    sheetState.rowPills.find((f) => f.role === 'measure') ??
    null;

  const aggregated = useMemo(() => {
    if (!activeDim || !activeMeasure) return [];

    const sheet =
      sourceTables.find((s) => s.name === activeDim.tableName) ??
      sourceTables.find((s) => s.name === activeMeasure.tableName) ??
      sourceTables[0];
    const rows = sheet?.rows ?? [];

    const filteredRows = rows.filter((row) => {
      const passesSheetFilters = sheetState.filterPills.every((pill) => {
        const chosen = sheetState.filterValues[pill.id];
        if (!chosen || chosen === '__all__') return true;
        return String(row[pill.name] ?? '') === chosen;
      });
      if (!passesSheetFilters) return false;
      if (crossFilter && crossFilter.field !== activeDim.name && crossFilter.field in row) {
        return String(row[crossFilter.field] ?? '') === crossFilter.value;
      }
      return true;
    });

    const buckets = new Map<string, { value: number; colorKey: string; sizeValue: number }>();
    for (const row of filteredRows) {
      const rawKey = row[activeDim.name];
      const key =
        rawKey === null || rawKey === undefined || String(rawKey).trim() === ''
          ? '(Blank)'
          : String(rawKey);
      let delta = 1;
      if (!activeMeasure.isCount) {
        const n = Number(row[activeMeasure.name]);
        delta = Number.isFinite(n) ? n : 0;
      }
      let sizeDelta = delta;
      if (sheetState.sizeField && !sheetState.sizeField.isCount) {
        const s = Number(row[sheetState.sizeField.name]);
        sizeDelta = Number.isFinite(s) ? Math.abs(s) : 0;
      } else if (sheetState.sizeField?.isCount) {
        sizeDelta = 1;
      }
      const existing = buckets.get(key);
      if (existing) {
        existing.value += delta;
        existing.sizeValue += sizeDelta;
      } else {
        buckets.set(key, {
          value: delta,
          sizeValue: sizeDelta,
          colorKey: sheetState.colorField
            ? String(row[sheetState.colorField.name] ?? '(Blank)')
            : key,
        });
      }
    }

    const list = Array.from(buckets.entries()).map(([label, info]) => ({
      label,
      value: info.value,
      sizeValue: info.sizeValue,
      colorKey: info.colorKey,
    }));

    if (sheetState.sortMode === 'asc') list.sort((a, b) => a.value - b.value);
    else if (sheetState.sortMode === 'desc') list.sort((a, b) => b.value - a.value);
    else list.sort((a, b) => a.label.localeCompare(b.label));

    return list;
  }, [activeDim, activeMeasure, crossFilter, sheetState, sourceTables]);

  const maxValue = useMemo(
    () => Math.max(...aggregated.map((d) => Math.max(0, d.value)), 1),
    [aggregated]
  );

  const maxSize = useMemo(
    () => Math.max(...aggregated.map((d) => Math.max(0, d.sizeValue)), 1),
    [aggregated]
  );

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

  const getColor = (item: { colorKey: string }, idx: number) =>
    sheetState.colorField
      ? colorMap.get(item.colorKey) ?? COLOR_PALETTE[idx % COLOR_PALETTE.length]
      : sheetState.chartKind === 'pie'
        ? COLOR_PALETTE[idx % COLOR_PALETTE.length]
        : '#4E79A7';

  const getOpacity = (label: string) =>
    crossFilter && activeDim && crossFilter.field === activeDim.name && crossFilter.value !== label
      ? 0.3
      : 1;

  if (!activeDim || !activeMeasure || aggregated.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-center text-[12px] text-[#9CA3AF] px-4 py-8">
        No visual fields mapped on {sheetState.sheetLabel} yet.
      </div>
    );
  }

  const chart = sheetState.chartKind;

  return (
    <div className="flex-1 min-h-[160px] flex flex-col justify-center px-3 py-2 relative overflow-auto">
      {(chart === 'text-table' || chart === 'highlight-table') && (
        <table className="w-full border-collapse text-[11.5px]">
          <thead>
            <tr>
              <th className="text-left font-semibold text-[#374151] border-b border-r border-[#E2E8F0] px-2 py-1">
                {activeDim.name}
              </th>
              <th className="text-right font-semibold text-[#374151] border-b border-[#E2E8F0] px-2 py-1">
                {activeMeasure.name}
              </th>
            </tr>
          </thead>
          <tbody>
            {aggregated.slice(0, 12).map((item) => {
              const intensity = Math.max(0.08, item.value / maxValue);
              return (
                <tr
                  key={item.label}
                  onClick={() => onSliceClick?.(activeDim.name, item.label)}
                  className="cursor-pointer hover:bg-[#F8FAFC]"
                  style={{ opacity: getOpacity(item.label) }}
                >
                  <td className="border-b border-r border-[#F1F5F9] px-2 py-1 text-[#374151] truncate max-w-[140px]">
                    {item.label}
                  </td>
                  <td
                    className="border-b border-[#F1F5F9] px-2 py-1 text-right tabular-nums text-[#111827]"
                    style={
                      chart === 'highlight-table'
                        ? { backgroundColor: `rgba(78, 121, 167, ${intensity * 0.6})` }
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
      )}

      {chart === 'pie' && (
        <div className="flex items-center justify-center gap-5 flex-wrap py-2">
          <svg width="160" height="160" viewBox="-80 -80 160 160" className="flex-shrink-0">
            {(() => {
              const total = aggregated.reduce((s, d) => s + Math.max(0, d.value), 0) || 1;
              let cum = 0;
              return aggregated.map((item, idx) => {
                const frac = Math.max(0, item.value) / total;
                const a1 = cum * 2 * Math.PI - Math.PI / 2;
                cum += frac;
                const a2 = cum * 2 * Math.PI - Math.PI / 2;
                const x1 = Math.cos(a1) * 70;
                const y1 = Math.sin(a1) * 70;
                const x2 = Math.cos(a2) * 70;
                const y2 = Math.sin(a2) * 70;
                const d = `M 0 0 L ${x1} ${y1} A 70 70 0 ${frac > 0.5 ? 1 : 0} 1 ${x2} ${y2} Z`;
                return (
                  <path
                    key={item.label}
                    d={d}
                    fill={getColor(item, idx)}
                    fillOpacity={getOpacity(item.label)}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                    className="cursor-pointer"
                    onClick={() => onSliceClick?.(activeDim.name, item.label)}
                    onMouseEnter={() => setHovered(item)}
                    onMouseLeave={() => setHovered(null)}
                  />
                );
              });
            })()}
          </svg>
          <div className="space-y-1 text-[11px] max-w-[160px]">
            {aggregated.slice(0, 6).map((item, idx) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onSliceClick?.(activeDim.name, item.label)}
                className="flex items-center gap-1.5 text-left hover:underline cursor-pointer w-full"
                style={{ opacity: getOpacity(item.label) }}
              >
                <span
                  className="w-2.5 h-2.5 rounded-[2px] flex-shrink-0"
                  style={{ backgroundColor: getColor(item, idx) }}
                />
                <span className="text-[#374151] truncate">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {(chart === 'line' || chart === 'area' || chart === 'scatter') && (
        <svg viewBox="0 0 380 180" className="w-full h-[180px] block">
          {(() => {
            const padL = 42;
            const padR = 16;
            const padT = 14;
            const padB = 34;
            const plotW = 380 - padL - padR;
            const plotH = 180 - padT - padB;
            const pts = aggregated.map((item, idx) => ({
              ...item,
              idx,
              x:
                aggregated.length === 1
                  ? padL + plotW / 2
                  : padL + (idx / (aggregated.length - 1)) * plotW,
              y: padT + plotH - (Math.max(0, item.value) / maxValue) * plotH,
              r: sheetState.sizeField
                ? 3.5 + Math.sqrt(Math.max(0, item.sizeValue) / maxSize) * 9
                : chart === 'scatter'
                  ? 5
                  : 3.5,
            }));
            const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
            const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${padT + plotH} L ${pts[0].x} ${padT + plotH} Z`;
            return (
              <>
                <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#CBD5E1" />
                <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="#CBD5E1" />
                <text x={padL - 5} y={padT + 8} textAnchor="end" fontSize="9" fill="#6B7280">
                  {formatCompact(maxValue)}
                </text>
                <text x={padL - 5} y={padT + plotH} textAnchor="end" fontSize="9" fill="#6B7280">
                  0
                </text>
                {chart === 'area' && <path d={areaPath} fill="#4E79A7" fillOpacity="0.28" />}
                {(chart === 'line' || chart === 'area') && (
                  <path d={linePath} fill="none" stroke="#4E79A7" strokeWidth="2" />
                )}
                {pts.map((p) => (
                  <g
                    key={p.label}
                    className="cursor-pointer"
                    onClick={() => onSliceClick?.(activeDim.name, p.label)}
                    onMouseEnter={() => setHovered(p)}
                    onMouseLeave={() => setHovered(null)}
                    style={{ opacity: getOpacity(p.label) }}
                  >
                    <circle cx={p.x} cy={p.y} r={p.r} fill={getColor(p, p.idx)} stroke="#FFF" strokeWidth="1" />
                    <text x={p.x} y={padT + plotH + 14} textAnchor="middle" fontSize="9" fill="#4B5563">
                      {p.label.length > 9 ? `${p.label.slice(0, 8)}…` : p.label}
                    </text>
                  </g>
                ))}
              </>
            );
          })()}
        </svg>
      )}

      {chart === 'horizontal-bars' && (
        <div className="space-y-1.5 py-1">
          {aggregated.slice(0, 10).map((item, idx) => {
            const pct = Math.max(2, Math.min(100, (item.value / maxValue) * 100));
            return (
              <div
                key={item.label}
                onClick={() => onSliceClick?.(activeDim.name, item.label)}
                onMouseEnter={() => setHovered(item)}
                onMouseLeave={() => setHovered(null)}
                className="flex items-center gap-2 cursor-pointer group"
                style={{ opacity: getOpacity(item.label) }}
              >
                <span className="w-[82px] text-[11px] text-[#4B5563] text-right truncate flex-shrink-0">
                  {item.label}
                </span>
                <div className="flex-1 flex items-center gap-1.5 min-w-0">
                  <div
                    className="h-[14px] rounded-[1px] transition-all"
                    style={{ width: `${pct}%`, backgroundColor: getColor(item, idx) }}
                  />
                  {sheetState.showLabels && (
                    <span className="text-[10px] text-[#374151] tabular-nums flex-shrink-0">
                      {formatCompact(item.value)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {chart === 'vertical-bars' && (
        <div className="flex flex-col justify-end h-[170px] pt-3">
          <div className="flex items-end gap-2.5 flex-1 border-b border-l border-[#D1D5DB] px-2.5">
            {aggregated.slice(0, 10).map((item, idx) => {
              const pct = Math.max(3, Math.min(100, (item.value / maxValue) * 100));
              return (
                <div
                  key={item.label}
                  onClick={() => onSliceClick?.(activeDim.name, item.label)}
                  onMouseEnter={() => setHovered(item)}
                  onMouseLeave={() => setHovered(null)}
                  className="flex-1 flex flex-col items-center justify-end h-full cursor-pointer min-w-[20px]"
                  style={{ opacity: getOpacity(item.label) }}
                >
                  <div
                    className="w-full max-w-[42px] rounded-t-[1px] transition-all"
                    style={{ height: `${pct}%`, backgroundColor: getColor(item, idx) }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex gap-2.5 px-2.5 pt-1">
            {aggregated.slice(0, 10).map((item) => (
              <span
                key={item.label}
                className="flex-1 text-center text-[9.5px] text-[#4B5563] truncate"
              >
                {item.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {hovered && (
        <div className="absolute right-2 top-2 z-20 bg-white/95 border border-[#CBD5E1] shadow-sm px-2 py-1 rounded-[3px] text-[10.5px] pointer-events-none">
          <span className="text-[#6B7280]">{hovered.label}: </span>
          <span className="font-semibold text-[#111827] tabular-nums">
            {Math.round(hovered.value).toLocaleString()}
          </span>
        </div>
      )}
    </div>
  );
}
