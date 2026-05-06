export type ChartKind =
  | 'text-table'
  | 'highlight-table'
  | 'horizontal-bars'
  | 'vertical-bars'
  | 'pie'
  | 'line'
  | 'area'
  | 'scatter';

interface ShowMeTile {
  id: ChartKind;
  label: string;
  renderIcon: () => React.ReactNode;
}

const SHOW_ME_TILES: ShowMeTile[] = [
  {
    id: 'horizontal-bars',
    label: 'Horizontal bars',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        <rect x="4" y="4" width="22" height="5" fill="#4E79A7" />
        <rect x="4" y="11.5" width="35" height="5" fill="#4E79A7" />
        <rect x="4" y="19" width="28" height="5" fill="#4E79A7" />
      </svg>
    ),
  },
  {
    id: 'vertical-bars',
    label: 'Vertical bars',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        <rect x="6" y="12" width="6" height="12" fill="#4E79A7" />
        <rect x="15" y="7" width="6" height="17" fill="#4E79A7" />
        <rect x="24" y="14" width="6" height="10" fill="#4E79A7" />
        <rect x="33" y="9" width="6" height="15" fill="#4E79A7" />
      </svg>
    ),
  },
  {
    id: 'line',
    label: 'Line chart',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        <polyline
          points="3,20 12,12 22,16 32,7 41,11"
          fill="none"
          stroke="#4E79A7"
          strokeWidth="1.8"
        />
        <polyline
          points="3,23 12,19 22,22 32,14 41,18"
          fill="none"
          stroke="#F28E2B"
          strokeWidth="1.6"
        />
      </svg>
    ),
  },
  {
    id: 'area',
    label: 'Area chart',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        <path d="M3,25 L3,16 L14,10 L25,14 L36,6 L41,9 L41,25 Z" fill="#F28E2B" opacity="0.6" />
        <path d="M3,25 L3,20 L14,16 L25,19 L36,13 L41,16 L41,25 Z" fill="#4E79A7" opacity="0.7" />
      </svg>
    ),
  },
  {
    id: 'pie',
    label: 'Pie chart',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        <circle cx="22" cy="14" r="10" fill="#4E79A7" />
        <path d="M22 14 L22 4 A10 10 0 0 1 31.5 17 Z" fill="#F28E2B" />
        <path d="M22 14 L31.5 17 A10 10 0 0 1 20 23.8 Z" fill="#E15759" />
      </svg>
    ),
  },
  {
    id: 'scatter',
    label: 'Scatter plot',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        {[
          [9, 20, '#F28E2B'],
          [14, 14, '#4E79A7'],
          [18, 17, '#F28E2B'],
          [24, 10, '#4E79A7'],
          [27, 13, '#59A14F'],
          [32, 7, '#F28E2B'],
          [36, 11, '#4E79A7'],
        ].map(([cx, cy, c], i) => (
          <circle
            key={i}
            cx={Number(cx)}
            cy={Number(cy)}
            r="2.2"
            fill="none"
            stroke={String(c)}
            strokeWidth="1.3"
          />
        ))}
      </svg>
    ),
  },
  {
    id: 'text-table',
    label: 'Text table',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        <rect x="2" y="2" width="40" height="24" fill="#fff" stroke="#C5CBD3" />
        <line x1="2" y1="8" x2="42" y2="8" stroke="#D1D5DB" />
        <line x1="15" y1="2" x2="15" y2="26" stroke="#D1D5DB" />
        {[12, 16, 20, 24].map((y) => (
          <g key={y} fill="#9CA3AF">
            <rect x="5" y={y - 1} width="7" height="1.5" />
            <rect x="19" y={y - 1} width="8" height="1.5" />
            <rect x="31" y={y - 1} width="8" height="1.5" />
          </g>
        ))}
      </svg>
    ),
  },
  {
    id: 'highlight-table',
    label: 'Highlight table',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        <rect x="2" y="2" width="40" height="24" fill="#fff" stroke="#C5CBD3" />
        {[
          ['#F2A264', '#4E89B8', '#83B997', '#D96B52'],
          ['#83B997', '#F2C17A', '#4E89B8', '#91C4A7'],
          ['#4E89B8', '#83B997', '#F2A264', '#6CA6C8'],
        ].map((row, r) =>
          row.map((color, c) => (
            <rect
              key={`${r}-${c}`}
              x={3 + c * 9.5}
              y={3 + r * 7.5}
              width="9"
              height="7"
              fill={color}
              opacity="0.85"
            />
          ))
        )}
      </svg>
    ),
  },
];

interface ShowMePanelProps {
  activeChart: ChartKind;
  onSelectChart: (kind: ChartKind) => void;
}

export function ShowMePanel({ activeChart, onSelectChart }: ShowMePanelProps) {
  return (
    <aside
      aria-label="Chart type selector"
      className="w-[184px] flex-shrink-0 bg-[#FFFFFF] border-l border-[#D4D4D4] px-3 py-3 overflow-y-auto select-none"
    >
      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6B7280] mb-2.5">
        Chart Type
      </div>
      <div className="grid grid-cols-2 gap-2">
        {SHOW_ME_TILES.map((tile) => {
          const isActive = tile.id === activeChart;
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => onSelectChart(tile.id)}
              title={tile.label}
              className={`p-1.5 rounded-[3px] border transition-colors bg-white cursor-pointer flex flex-col items-center gap-1 ${
                isActive
                  ? 'border-[#2D5E7D] ring-1 ring-[#2D5E7D] bg-[#F2F7FB]'
                  : 'border-[#D1D5DB] hover:border-[#4A8FE0]'
              }`}
            >
              <div className="w-full h-[28px]">{tile.renderIcon()}</div>
              <span className="text-[10px] text-[#374151] leading-tight text-center">
                {tile.label}
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
