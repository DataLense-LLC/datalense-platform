import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { StateChoroplethMap } from './RegionMaps';
import { InsightsPreviewStrip } from './AnnotationsTab';
import {
  computeScatterBubbles,
  computeStatePerformance,
  METRIC_LABELS,
  type NormalizedOrderRow,
  type ScatterBubble,
} from './superstoreMetrics';
import type {
  BreakdownKey,
  DashboardFilters,
  DashboardInsight,
  ScatterMetricKey,
} from './types';

const METRIC_OPTIONS: ScatterMetricKey[] = [
  'sales',
  'profit',
  'profitRatio',
  'discount',
  'quantity',
  'avgDaysToShip',
];

const BREAKDOWN_OPTIONS: BreakdownKey[] = [
  'Sub-Category',
  'Category',
  'Segment',
  'Ship Mode',
  'State/Province',
];

function formatAxisLabel(metric: ScatterMetricKey, val: number): string {
  if (metric === 'sales' || metric === 'profit') {
    const abs = Math.abs(val);
    if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${Math.round(val / 1_000)}K`;
    return String(Math.round(val));
  }
  if (metric === 'profitRatio' || metric === 'discount') {
    return String(Math.round(val));
  }
  return val.toFixed(1);
}

interface PrescriptiveTabProps {
  regionCurrentRows: NormalizedOrderRow[];
  regionPriorRows: NormalizedOrderRow[];
  filters: DashboardFilters;
  insights: DashboardInsight[];
  onChangeFilters: (patch: Partial<DashboardFilters>) => void;
}

export function PrescriptiveTab({
  regionCurrentRows,
  regionPriorRows,
  filters,
  insights,
  onChangeFilters,
}: PrescriptiveTabProps) {
  const [hoveredBubble, setHoveredBubble] = useState<ScatterBubble | null>(null);

  const statePerf = useMemo(
    () => computeStatePerformance(regionCurrentRows, regionPriorRows, filters.kpi),
    [regionCurrentRows, regionPriorRows, filters.kpi]
  );

  const scatterCurrentRows = useMemo(
    () =>
      filters.selectedState
        ? regionCurrentRows.filter((r) => r.state === filters.selectedState)
        : regionCurrentRows,
    [regionCurrentRows, filters.selectedState]
  );

  const scatterPriorRows = useMemo(
    () =>
      filters.selectedState
        ? regionPriorRows.filter((r) => r.state === filters.selectedState)
        : regionPriorRows,
    [regionPriorRows, filters.selectedState]
  );

  const bubbles = useMemo(
    () =>
      computeScatterBubbles(
        scatterCurrentRows,
        scatterPriorRows,
        filters.xAxis,
        filters.yAxis,
        filters.breakdown,
        filters.kpi
      ),
    [
      scatterCurrentRows,
      scatterPriorRows,
      filters.xAxis,
      filters.yAxis,
      filters.breakdown,
      filters.kpi,
    ]
  );

  const handleToggleState = (stateName: string) => {
    onChangeFilters({
      selectedState: filters.selectedState === stateName ? null : stateName,
    });
  };

  // Scatter plot layout math
  const svgW = 600;
  const svgH = 290;
  const padL = 56;
  const padR = 30;
  const padT = 18;
  const padB = 46;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const maxX = Math.max(...bubbles.map((b) => b.xValue), 1) * 1.12;
  const minX = Math.min(...bubbles.map((b) => b.xValue), 0);
  const maxY = Math.max(...bubbles.map((b) => b.yValue), 1) * 1.14;
  const minY = Math.min(...bubbles.map((b) => b.yValue), 0);
  const maxSize = Math.max(...bubbles.map((b) => b.sizeValue), 1);

  const spanX = Math.max(1e-3, maxX - minX);
  const spanY = Math.max(1e-3, maxY - minY);

  const xTicks = [0, 0.2, 0.4, 0.6, 0.8, 1].map((f) => minX + spanX * f);
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => minY + spanY * f);

  return (
    <div className="flex-1 flex flex-col bg-white overflow-y-auto">
      {/* Legend Strip */}
      <div className="px-6 py-2.5 border-b border-[#E5E7EB] flex flex-wrap items-center justify-center gap-5 text-[11px] font-medium tracking-[0.02em] select-none">
        <span className="text-[#366482]">IMPROVED PERFORMANCE</span>
        <span className="text-[#EF443A]">DECREASED PERFORMANCE</span>
        <span className="text-[#9CA3AF]">NO COMP AVAILABLE</span>
        <span className="text-[#D1D5DB]">|</span>
        <span className="text-[#4B5563] font-normal tracking-normal">
          Circle size represents current period value
        </span>
      </div>

      {/* Main 2-Column Map & Scatter Plot Grid */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E7EB] min-h-[340px]">
        {/* Left: Interactive State Choropleth Map */}
        <div className="flex items-center justify-center bg-white">
          <StateChoroplethMap
            region={filters.region}
            statePerformance={statePerf}
            selectedState={filters.selectedState}
            onToggleState={handleToggleState}
          />
        </div>

        {/* Right: Bubble Scatter Plot */}
        <div className="px-6 py-4 flex flex-col bg-white relative">
          {/* Axis & Breakdown selectors */}
          <div className="grid grid-cols-3 gap-4 mb-3">
            <div>
              <label className="block text-[10.5px] font-medium tracking-[0.03em] text-[#4B5563] uppercase mb-1">
                Y-Axis
              </label>
              <div className="relative">
                <select
                  value={filters.yAxis}
                  onChange={(e) =>
                    onChangeFilters({ yAxis: e.target.value as ScatterMetricKey })
                  }
                  className="w-full appearance-none bg-white border border-[#6B7280] rounded-[1px] pl-2 pr-6 py-0.5 text-[12px] text-[#222222] focus:outline-none cursor-pointer"
                >
                  {METRIC_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {METRIC_LABELS[m]}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3 h-3 text-[#374151] pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            <div>
              <label className="block text-[10.5px] font-medium tracking-[0.03em] text-[#4B5563] uppercase mb-1">
                X-Axis
              </label>
              <div className="relative">
                <select
                  value={filters.xAxis}
                  onChange={(e) =>
                    onChangeFilters({ xAxis: e.target.value as ScatterMetricKey })
                  }
                  className="w-full appearance-none bg-white border border-[#6B7280] rounded-[1px] pl-2 pr-6 py-0.5 text-[12px] text-[#222222] focus:outline-none cursor-pointer"
                >
                  {METRIC_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {METRIC_LABELS[m]}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3 h-3 text-[#374151] pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            <div>
              <label className="block text-[10.5px] font-medium tracking-[0.03em] text-[#4B5563] uppercase mb-1">
                Breakdown
              </label>
              <div className="relative">
                <select
                  value={filters.breakdown}
                  onChange={(e) =>
                    onChangeFilters({ breakdown: e.target.value as BreakdownKey })
                  }
                  className="w-full appearance-none bg-white border border-[#6B7280] rounded-[1px] pl-2 pr-6 py-0.5 text-[12px] text-[#222222] focus:outline-none cursor-pointer"
                >
                  {BREAKDOWN_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3 h-3 text-[#374151] pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>

          {/* SVG Scatter Plot */}
          <div className="flex-1 flex items-center justify-center relative">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full max-w-[620px] h-auto block">
              {/* Axes */}
              <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#CBD5E1" />
              <line
                x1={padL}
                y1={padT + plotH}
                x2={padL + plotW}
                y2={padT + plotH}
                stroke="#CBD5E1"
              />

              {/* Y ticks */}
              {yTicks.map((t, i) => {
                const y = padT + plotH - ((t - minY) / spanY) * plotH;
                return (
                  <g key={i}>
                    <line x1={padL - 4} y1={y} x2={padL} y2={y} stroke="#CBD5E1" />
                    <text
                      x={padL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fontSize="10"
                      fill="#5F6670"
                    >
                      {formatAxisLabel(filters.yAxis, t)}
                    </text>
                  </g>
                );
              })}

              {/* X ticks */}
              {xTicks.map((t, i) => {
                const x = padL + ((t - minX) / spanX) * plotW;
                return (
                  <g key={i}>
                    <line
                      x1={x}
                      y1={padT + plotH}
                      x2={x}
                      y2={padT + plotH + 4}
                      stroke="#CBD5E1"
                    />
                    <text
                      x={x}
                      y={padT + plotH + 16}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#5F6670"
                    >
                      {formatAxisLabel(filters.xAxis, t)}
                    </text>
                  </g>
                );
              })}

              {/* Axis Titles */}
              <text
                x={14}
                y={padT + plotH / 2}
                textAnchor="middle"
                fontSize="10.5"
                fill="#4B5563"
                transform={`rotate(-90 14 ${padT + plotH / 2})`}
              >
                {METRIC_LABELS[filters.yAxis].toUpperCase()}
              </text>
              <text
                x={padL + plotW / 2}
                y={svgH - 8}
                textAnchor="middle"
                fontSize="10.5"
                fill="#4B5563"
              >
                {METRIC_LABELS[filters.xAxis].toUpperCase()}
              </text>

              {/* Bubbles */}
              {bubbles.map((b) => {
                const cx = padL + ((b.xValue - minX) / spanX) * plotW;
                const cy = padT + plotH - ((b.yValue - minY) / spanY) * plotH;
                const r = 5 + (Math.sqrt(b.sizeValue) / Math.sqrt(maxSize)) * 15;
                const fill =
                  b.status === 'improved'
                    ? '#437391'
                    : b.status === 'decreased'
                      ? '#F14F42'
                      : '#9CA3AF';

                return (
                  <g
                    key={b.label}
                    onMouseEnter={() => setHoveredBubble(b)}
                    onMouseLeave={() => setHoveredBubble(null)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r}
                      fill={fill}
                      fillOpacity="0.92"
                      stroke="#FFFFFF"
                      strokeWidth="1"
                    />
                    {r >= 7.5 && (
                      <text
                        x={cx}
                        y={cy + r + 11}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#374151"
                      >
                        {b.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {hoveredBubble && (
              <div className="absolute top-2 right-2 bg-white border border-[#CBD5E1] shadow-md px-3 py-2 rounded-[2px] text-[11.5px] pointer-events-none z-20">
                <div className="font-semibold text-[#111827] mb-0.5">
                  {hoveredBubble.label}
                </div>
                <div className="text-[#4B5563]">
                  {METRIC_LABELS[filters.yAxis]}:{' '}
                  <span className="font-medium tabular-nums">
                    {hoveredBubble.yValue.toFixed(1)}
                  </span>
                </div>
                <div className="text-[#4B5563]">
                  {METRIC_LABELS[filters.xAxis]}:{' '}
                  <span className="font-medium tabular-nums">
                    {hoveredBubble.xValue.toFixed(1)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Synced Insights Footer */}
      <div className="px-7 py-4 border-t border-[#E5E7EB] bg-white">
        <InsightsPreviewStrip insights={insights} />
      </div>
    </div>
  );
}
