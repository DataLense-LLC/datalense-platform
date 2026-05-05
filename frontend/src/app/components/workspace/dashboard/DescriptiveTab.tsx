import { RegionSelectorStrip } from './RegionMaps';
import {
  computeKpiSummaries,
  computeRegionComparison,
  computeTrendSeries,
  formatKpiValue,
  type NormalizedOrderRow,
  type TrendPoint,
} from './superstoreMetrics';
import type { DateGranularity, KpiKey } from './types';

function DualTrendChart({
  points,
  metricKey,
}: {
  points: TrendPoint[];
  metricKey: KpiKey;
}) {
  const width = 320;
  const height = 132;
  const padL = 14;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const allVals = points.flatMap((p) => [p.current, p.prior]);
  const minVal = Math.min(...allVals, 0);
  const maxVal = Math.max(...allVals, 1);
  const span = Math.max(1e-3, maxVal - minVal);

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? padL + plotW / 2
        : padL + (idx / (points.length - 1)) * plotW;
    const yCur = padT + plotH - ((p.current - minVal) / span) * plotH;
    const yPri = padT + plotH - ((p.prior - minVal) / span) * plotH;
    return { ...p, x, yCur, yPri };
  });

  const curPath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.yCur}`).join(' ');
  const priPath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.yPri}`).join(' ');

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[132px] block">
      {[0.25, 0.5, 0.75].map((f) => {
        const y = padT + plotH * f;
        return (
          <line
            key={f}
            x1={padL}
            y1={y}
            x2={width - padR}
            y2={y}
            stroke="#ECEFF2"
            strokeDasharray="2 2"
          />
        );
      })}

      {/* Prior period comparison line */}
      <path d={priPath} fill="none" stroke="#DDE1E5" strokeWidth="1.8" />
      {coords.map((c) => (
        <circle key={`pri-${c.bucketKey}`} cx={c.x} cy={c.yPri} r="2.2" fill="#DDE1E5" />
      ))}

      {/* Current period line */}
      <path d={curPath} fill="none" stroke="#2F6383" strokeWidth="2" />
      {coords.map((c) => (
        <circle key={`cur-${c.bucketKey}`} cx={c.x} cy={c.yCur} r="2.6" fill="#2F6383">
          <title>
            {c.label}: {formatKpiValue(metricKey, c.current)} (prior:{' '}
            {formatKpiValue(metricKey, c.prior)})
          </title>
        </circle>
      ))}

      {/* X labels */}
      {coords.map((c, idx) => {
        if (coords.length > 7 && idx % 2 !== 0 && idx !== coords.length - 1) return null;
        return (
          <text
            key={`lbl-${c.bucketKey}`}
            x={c.x}
            y={height - 6}
            textAnchor="middle"
            fontSize="8.5"
            fill="#7A828A"
          >
            {c.label}
          </text>
        );
      })}
    </svg>
  );
}

interface DescriptiveTabProps {
  allCurrentRows: NormalizedOrderRow[];
  regionCurrentRows: NormalizedOrderRow[];
  regionPriorRows: NormalizedOrderRow[];
  selectedRegion: string;
  granularity: DateGranularity;
  onSelectRegion: (region: string) => void;
}

export function DescriptiveTab({
  allCurrentRows,
  regionCurrentRows,
  regionPriorRows,
  selectedRegion,
  granularity,
  onSelectRegion,
}: DescriptiveTabProps) {
  const kpis = computeKpiSummaries(regionCurrentRows, regionPriorRows);

  return (
    <div className="flex-1 flex flex-col bg-white overflow-y-auto">
      {/* 5-Region Mini Map Selector Strip */}
      <RegionSelectorStrip
        selectedRegion={selectedRegion}
        onSelectRegion={onSelectRegion}
      />

      {/* 3-Column KPI Scorecard Row */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E7EB]">
        {kpis.map((kpi) => {
          const trendPoints = computeTrendSeries(
            regionCurrentRows,
            regionPriorRows,
            kpi.key,
            granularity
          );
          const { dots, average } = computeRegionComparison(
            allCurrentRows,
            selectedRegion,
            kpi.key
          );

          const minDot = Math.min(...dots.map((d) => d.value), average, 0);
          const maxDot = Math.max(...dots.map((d) => d.value), average, 1);
          const dotSpan = Math.max(1e-3, maxDot - minDot);
          const dotPct = (val: number) => 8 + ((val - minDot) / dotSpan) * 84;

          return (
            <div key={kpi.key} className="px-7 py-5 flex flex-col justify-between">
              {/* Top Metric Header & Bullet Bar */}
              <div>
                <div className="flex items-baseline gap-2 mb-2">
                  <span
                    className={`text-[12px] ${
                      kpi.favorable ? 'text-[#2E5D7C]' : 'text-[#EF443A]'
                    }`}
                  >
                    {kpi.delta >= 0 ? '▲' : '▼'}
                  </span>
                  <span className="text-[24px] font-normal text-[#2D3A45] tabular-nums leading-none">
                    {kpi.formattedValue}
                  </span>
                  <span className="text-[11px] font-medium tracking-[0.04em] text-[#5F6C7B] uppercase">
                    {kpi.label}
                  </span>
                </div>

                {/* Progress / Bullet Bar */}
                <div className="h-[18px] w-full bg-[#F9FAFB] border border-[#F0F2F4] relative overflow-hidden mb-5">
                  <div
                    className={`h-full transition-all duration-300 ${
                      kpi.favorable ? 'bg-[#316382]' : 'bg-[#F14F42]'
                    }`}
                    style={{ width: `${Math.round(kpi.progressRatio * 100)}%` }}
                  />
                  <div
                    title={`Prior period: ${formatKpiValue(kpi.key, kpi.prior)}`}
                    className="absolute inset-y-0 w-[2.5px] bg-[#1D3B4F]"
                    style={{ left: `${Math.round(kpi.targetRatio * 100)}%` }}
                  />
                </div>
              </div>

              {/* Trend Section */}
              <div className="mb-4">
                <div className="text-[11px] font-medium tracking-[0.04em] text-[#4B5563] uppercase mb-1">
                  Trend
                </div>
                <DualTrendChart points={trendPoints} metricKey={kpi.key} />
              </div>

              {/* Region Comparison Dot Plot */}
              <div className="pt-2">
                <div className="text-[11px] font-medium tracking-[0.04em] text-[#4B5563] uppercase mb-3">
                  Region Comparison
                </div>
                <div className="relative h-[44px] flex items-center">
                  {/* Reference average line */}
                  <div
                    title={`Overall average: ${formatKpiValue(kpi.key, average)}`}
                    className="absolute inset-y-0 w-[2px] bg-[#2D4759] z-10"
                    style={{ left: `${dotPct(average)}%` }}
                  />

                  {/* Region letter circles */}
                  {dots.map((dot) => (
                    <button
                      key={dot.region}
                      type="button"
                      onClick={() => onSelectRegion(dot.region)}
                      title={`${dot.region}: ${formatKpiValue(kpi.key, dot.value)}`}
                      className={`absolute -translate-x-1/2 w-[26px] h-[26px] rounded-full flex items-center justify-center text-[11px] font-semibold transition-all cursor-pointer z-20 ${
                        dot.isSelected
                          ? 'bg-[#316382] text-white ring-2 ring-[#A9CAE0] scale-105'
                          : 'bg-[#DFE2E6] text-[#374151] hover:bg-[#CBD2D9]'
                      }`}
                      style={{ left: `${dotPct(dot.value)}%` }}
                    >
                      {dot.shortLabel}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
