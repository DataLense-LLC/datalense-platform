import type { PerformanceStatus, StatePerformance } from './superstoreMetrics';

interface StateShape {
  name: string;
  abbr: string;
  region: 'West' | 'Central' | 'East' | 'South';
  d: string;
}

const US_REGION_SHAPES: StateShape[] = [
  // West
  { name: 'Washington', abbr: 'WA', region: 'West', d: 'M14,14 L42,14 L42,30 L12,30 Z' },
  { name: 'Oregon', abbr: 'OR', region: 'West', d: 'M12,30 L42,30 L42,50 L10,50 Z' },
  { name: 'California', abbr: 'CA', region: 'West', d: 'M10,50 L30,50 L36,86 L18,90 L8,68 Z' },
  { name: 'Idaho', abbr: 'ID', region: 'West', d: 'M42,14 L54,14 L54,50 L42,50 Z' },
  { name: 'Nevada', abbr: 'NV', region: 'West', d: 'M30,50 L48,50 L48,78 L34,78 Z' },
  { name: 'Arizona', abbr: 'AZ', region: 'West', d: 'M34,78 L54,78 L54,102 L32,100 Z' },
  { name: 'Montana', abbr: 'MT', region: 'West', d: 'M54,14 L84,14 L84,34 L54,34 Z' },
  { name: 'Wyoming', abbr: 'WY', region: 'West', d: 'M54,34 L82,34 L82,54 L54,54 Z' },
  { name: 'Utah', abbr: 'UT', region: 'West', d: 'M48,50 L66,50 L66,78 L48,78 Z' },
  { name: 'Colorado', abbr: 'CO', region: 'West', d: 'M66,54 L90,54 L90,78 L66,78 Z' },
  { name: 'New Mexico', abbr: 'NM', region: 'West', d: 'M54,78 L78,78 L78,104 L54,102 Z' },

  // Central
  { name: 'North Dakota', abbr: 'ND', region: 'Central', d: 'M84,14 L112,14 L112,30 L84,30 Z' },
  { name: 'South Dakota', abbr: 'SD', region: 'Central', d: 'M84,30 L112,30 L112,48 L84,48 Z' },
  { name: 'Nebraska', abbr: 'NE', region: 'Central', d: 'M82,48 L114,48 L114,64 L82,64 Z' },
  { name: 'Kansas', abbr: 'KS', region: 'Central', d: 'M90,64 L118,64 L118,80 L90,80 Z' },
  { name: 'Oklahoma', abbr: 'OK', region: 'Central', d: 'M88,80 L120,80 L120,94 L92,94 L88,88 Z' },
  { name: 'Texas', abbr: 'TX', region: 'Central', d: 'M78,94 L120,94 L126,118 L108,130 L96,126 L88,110 L76,104 Z' },
  { name: 'Minnesota', abbr: 'MN', region: 'Central', d: 'M112,14 L132,14 L130,44 L112,44 Z' },
  { name: 'Iowa', abbr: 'IA', region: 'Central', d: 'M112,44 L136,44 L136,62 L114,62 Z' },
  { name: 'Missouri', abbr: 'MO', region: 'Central', d: 'M114,62 L140,62 L142,84 L118,84 Z' },
  { name: 'Wisconsin', abbr: 'WI', region: 'Central', d: 'M130,24 L148,24 L148,48 L132,48 Z' },
  { name: 'Illinois', abbr: 'IL', region: 'Central', d: 'M136,48 L152,48 L150,78 L138,78 Z' },
  { name: 'Michigan', abbr: 'MI', region: 'Central', d: 'M148,22 L166,22 L168,50 L150,50 Z' },
  { name: 'Indiana', abbr: 'IN', region: 'Central', d: 'M152,50 L166,50 L166,76 L152,76 Z' },

  // East
  { name: 'Ohio', abbr: 'OH', region: 'East', d: 'M166,46 L186,44 L188,68 L166,70 Z' },
  { name: 'Pennsylvania', abbr: 'PA', region: 'East', d: 'M186,42 L212,42 L212,62 L186,62 Z' },
  { name: 'New York', abbr: 'NY', region: 'East', d: 'M192,24 L218,22 L218,44 L188,44 Z' },
  { name: 'Vermont', abbr: 'VT', region: 'East', d: 'M218,20 L226,20 L226,38 L218,38 Z' },
  { name: 'New Hampshire', abbr: 'NH', region: 'East', d: 'M226,18 L234,18 L234,38 L226,38 Z' },
  { name: 'Maine', abbr: 'ME', region: 'East', d: 'M234,6 L248,12 L242,32 L232,32 Z' },
  { name: 'Massachusetts', abbr: 'MA', region: 'East', d: 'M218,38 L238,38 L238,46 L218,46 Z' },
  { name: 'Connecticut', abbr: 'CT', region: 'East', d: 'M218,46 L232,46 L232,54 L218,54 Z' },
  { name: 'Rhode Island', abbr: 'RI', region: 'East', d: 'M232,46 L238,46 L238,54 L232,54 Z' },
  { name: 'New Jersey', abbr: 'NJ', region: 'East', d: 'M212,48 L220,48 L220,66 L212,64 Z' },
  { name: 'Delaware', abbr: 'DE', region: 'East', d: 'M208,62 L214,62 L214,72 L208,72 Z' },
  { name: 'Maryland', abbr: 'MD', region: 'East', d: 'M194,62 L210,62 L210,72 L194,70 Z' },
  { name: 'West Virginia', abbr: 'WV', region: 'East', d: 'M176,66 L194,64 L190,82 L176,80 Z' },

  // South
  { name: 'Arkansas', abbr: 'AR', region: 'South', d: 'M120,84 L142,84 L142,104 L120,104 Z' },
  { name: 'Louisiana', abbr: 'LA', region: 'South', d: 'M122,104 L144,104 L146,122 L122,122 Z' },
  { name: 'Kentucky', abbr: 'KY', region: 'South', d: 'M152,74 L182,70 L182,84 L152,86 Z' },
  { name: 'Tennessee', abbr: 'TN', region: 'South', d: 'M144,86 L184,84 L184,96 L144,98 Z' },
  { name: 'Mississippi', abbr: 'MS', region: 'South', d: 'M142,98 L158,98 L158,120 L142,118 Z' },
  { name: 'Alabama', abbr: 'AL', region: 'South', d: 'M158,96 L176,96 L178,120 L158,118 Z' },
  { name: 'Georgia', abbr: 'GA', region: 'South', d: 'M176,96 L196,94 L200,118 L178,120 Z' },
  { name: 'Florida', abbr: 'FL', region: 'South', d: 'M178,118 L200,118 L210,140 L198,142 L190,126 L176,124 Z' },
  { name: 'Virginia', abbr: 'VA', region: 'South', d: 'M182,72 L212,72 L210,86 L182,86 Z' },
  { name: 'North Carolina', abbr: 'NC', region: 'South', d: 'M182,86 L216,84 L212,96 L180,96 Z' },
  { name: 'South Carolina', abbr: 'SC', region: 'South', d: 'M186,96 L208,96 L200,110 L184,106 Z' },
];

const REGION_VIEWBOX: Record<string, string> = {
  All: '0 0 258 148',
  West: '0 6 102 106',
  Central: '68 8 108 130',
  East: '158 2 98 86',
  South: '112 64 114 84',
};

function statusFill(status: PerformanceStatus | undefined, isSelected: boolean): string {
  if (status === 'improved') return isSelected ? '#1E4C6A' : '#537E99';
  if (status === 'decreased') return isSelected ? '#D94336' : '#E7968E';
  return isSelected ? '#9CA3AF' : '#DCDFE3';
}

interface RegionSelectorStripProps {
  selectedRegion: string;
  onSelectRegion: (region: string) => void;
}

export function RegionSelectorStrip({
  selectedRegion,
  onSelectRegion,
}: RegionSelectorStripProps) {
  const options = ['All', 'West', 'Central', 'East', 'South'];

  return (
    <div className="grid grid-cols-5 items-center gap-4 px-8 py-4 border-b border-[#E5E7EB] bg-white">
      {options.map((region) => {
        const isActive = selectedRegion === region;
        const shapes =
          region === 'All'
            ? US_REGION_SHAPES
            : US_REGION_SHAPES.filter((s) => s.region === region);

        return (
          <button
            key={region}
            type="button"
            onClick={() => onSelectRegion(region)}
            title={region === 'All' ? 'All Regions' : `${region} Region`}
            className="flex flex-col items-center justify-center group cursor-pointer focus:outline-none py-1"
          >
            <svg
              viewBox={REGION_VIEWBOX[region]}
              className={`transition-transform duration-150 group-hover:scale-105 ${
                region === 'All' ? 'w-[76px] h-[44px]' : 'w-[126px] h-[106px]'
              }`}
            >
              {shapes.map((shape) => (
                <path
                  key={shape.name}
                  d={shape.d}
                  fill={isActive ? '#326382' : '#E1E3E6'}
                  stroke="#FFFFFF"
                  strokeWidth={region === 'All' ? 1.2 : 1.0}
                />
              ))}
            </svg>
          </button>
        );
      })}
    </div>
  );
}

interface StateChoroplethMapProps {
  region: string;
  statePerformance: Map<string, StatePerformance>;
  selectedState: string | null;
  onToggleState: (stateName: string) => void;
}

export function StateChoroplethMap({
  region,
  statePerformance,
  selectedState,
  onToggleState,
}: StateChoroplethMapProps) {
  const shapes =
    region === 'All'
      ? US_REGION_SHAPES
      : US_REGION_SHAPES.filter((s) => s.region === region);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center px-4 py-2 select-none">
      <div className="text-[11px] font-medium tracking-[0.04em] text-[#9CA3AF] uppercase mb-2">
        Click state to filter scatter plot
      </div>

      <svg
        viewBox={REGION_VIEWBOX[region] ?? REGION_VIEWBOX.East}
        className="w-full max-w-[440px] h-[250px] block"
      >
        {shapes.map((shape) => {
          const perf = statePerformance.get(shape.name);
          const isSelected = selectedState === shape.name;
          const fill = statusFill(perf?.status, isSelected);

          return (
            <path
              key={shape.name}
              d={shape.d}
              fill={fill}
              stroke={isSelected ? '#111827' : '#5E6C7B'}
              strokeWidth={isSelected ? 1.5 : 0.7}
              onClick={() => onToggleState(shape.name)}
              className="cursor-pointer transition-opacity hover:opacity-85"
            >
              <title>
                {shape.name}
                {perf ? ` — ${perf.status} (${Math.round(perf.current).toLocaleString()})` : ' — no comp'}
              </title>
            </path>
          );
        })}
      </svg>

      {selectedState && (
        <button
          type="button"
          onClick={() => onToggleState(selectedState)}
          className="mt-2 text-[11.5px] text-[#1D6FA5] hover:underline cursor-pointer"
        >
          Clear state filter ({selectedState})
        </button>
      )}
    </div>
  );
}
