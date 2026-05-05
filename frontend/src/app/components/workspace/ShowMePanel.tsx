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
  id: string;
  label: string;
  chartKind?: ChartKind;
  renderIcon: () => React.ReactNode;
}

const SHOW_ME_TILES: ShowMeTile[] = [
  // Row 1
  {
    id: 'text-table',
    label: 'Text table',
    chartKind: 'text-table',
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
    id: 'heat-map',
    label: 'Heat map',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        <rect x="2" y="2" width="40" height="24" fill="#fff" stroke="#D5DAE0" />
        {[0, 1, 2].map((r) =>
          [0, 1, 2, 3].map((c) => {
            const colors = ['#76B7B2', '#F28E2B', '#E15759', '#59A14F'];
            const sz = 2 + ((r * 3 + c * 2) % 4);
            return (
              <rect
                key={`${r}-${c}`}
                x={8 + c * 8 - sz / 2}
                y={8 + r * 6 - sz / 2}
                width={sz}
                height={sz}
                fill={colors[(r + c) % colors.length]}
                opacity="0.7"
              />
            );
          })
        )}
      </svg>
    ),
  },
  {
    id: 'highlight-table',
    label: 'Highlight table',
    chartKind: 'highlight-table',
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
  // Row 2
  {
    id: 'symbol-map',
    label: 'Symbol map',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        <rect x="2" y="2" width="40" height="24" fill="#F3F4F6" stroke="#E0E4E8" />
        <path d="M5 10 L15 6 L20 14 L12 22 L6 18 Z" fill="#E5E7EB" />
        <path d="M24 8 L37 7 L39 17 L28 21 L23 14 Z" fill="#E5E7EB" />
        <circle cx="14" cy="14" r="3" fill="#E15759" opacity="0.55" />
        <circle cx="29" cy="12" r="2.2" fill="#E15759" opacity="0.55" />
        <circle cx="33" cy="17" r="1.8" fill="#E15759" opacity="0.55" />
      </svg>
    ),
  },
  {
    id: 'filled-map',
    label: 'Filled map',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        <rect x="2" y="2" width="40" height="24" fill="#F3F4F6" stroke="#E0E4E8" />
        <path d="M4 9 L16 5 L21 15 L12 22 L5 18 Z" fill="#E7A5A1" opacity="0.7" />
        <path d="M24 7 L38 6 L40 16 L30 22 L23 14 Z" fill="#D56C68" opacity="0.65" />
      </svg>
    ),
  },
  {
    id: 'pie',
    label: 'Pie chart',
    chartKind: 'pie',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        <circle cx="22" cy="14" r="10" fill="#4E79A7" />
        <path d="M22 14 L22 4 A10 10 0 0 1 31.5 17 Z" fill="#F28E2B" />
        <path d="M22 14 L31.5 17 A10 10 0 0 1 20 23.8 Z" fill="#E15759" />
      </svg>
    ),
  },
  // Row 3
  {
    id: 'horizontal-bars',
    label: 'Horizontal bars',
    chartKind: 'horizontal-bars',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        <rect x="4" y="4" width="22" height="5" fill="#4E79A7" />
        <rect x="4" y="11.5" width="35" height="5" fill="#4E79A7" />
        <rect x="4" y="19" width="28" height="5" fill="#4E79A7" />
      </svg>
    ),
  },
  {
    id: 'stacked-bars',
    label: 'Stacked bars',
    chartKind: 'vertical-bars',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        <rect x="6" y="12" width="6" height="12" fill="#4E79A7" />
        <rect x="6" y="7" width="6" height="5" fill="#76A4CF" />
        <rect x="15" y="9" width="6" height="15" fill="#4E79A7" />
        <rect x="15" y="4" width="6" height="5" fill="#76A4CF" />
        <rect x="24" y="14" width="6" height="10" fill="#4E79A7" />
        <rect x="24" y="9" width="6" height="5" fill="#76A4CF" />
        <rect x="33" y="10" width="6" height="14" fill="#4E79A7" />
      </svg>
    ),
  },
  {
    id: 'side-by-side-bars',
    label: 'Side-by-side bars',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        <rect x="5" y="10" width="3.5" height="14" fill="#4E79A7" opacity="0.5" />
        <rect x="9" y="6" width="3.5" height="18" fill="#8FB5D8" opacity="0.6" />
        <rect x="17" y="13" width="3.5" height="11" fill="#4E79A7" opacity="0.5" />
        <rect x="21" y="8" width="3.5" height="16" fill="#8FB5D8" opacity="0.6" />
        <rect x="29" y="11" width="3.5" height="13" fill="#4E79A7" opacity="0.5" />
        <rect x="33" y="5" width="3.5" height="19" fill="#8FB5D8" opacity="0.6" />
      </svg>
    ),
  },
  // Row 4
  {
    id: 'treemap',
    label: 'Treemap',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        <rect x="3" y="3" width="22" height="22" fill="#4E79A7" opacity="0.65" />
        <rect x="26" y="3" width="15" height="11" fill="#F28E2B" opacity="0.6" />
        <rect x="26" y="15" width="9" height="10" fill="#76B7B2" opacity="0.65" />
        <rect x="36" y="15" width="5" height="10" fill="#E15759" opacity="0.55" />
      </svg>
    ),
  },
  {
    id: 'circle-views',
    label: 'Circle views',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        {[10, 22, 34].map((x) => (
          <g key={x} fill="none" stroke="#6E9BC5" strokeWidth="1.2" opacity="0.6">
            <circle cx={x} cy="8" r="3" />
            <circle cx={x} cy="15" r="2.2" />
            <circle cx={x} cy="21" r="2.8" />
          </g>
        ))}
      </svg>
    ),
  },
  {
    id: 'side-by-side-circles',
    label: 'Side-by-side circles',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        {[9, 22, 35].map((x) => (
          <g key={x} opacity="0.55">
            <circle cx={x - 3} cy="9" r="2.5" fill="none" stroke="#6E9BC5" />
            <circle cx={x + 2} cy="14" r="2" fill="none" stroke="#6E9BC5" />
            <circle cx={x - 1} cy="20" r="2.5" fill="none" stroke="#6E9BC5" />
          </g>
        ))}
      </svg>
    ),
  },
  // Row 5
  {
    id: 'lines-continuous',
    label: 'Line chart',
    chartKind: 'line',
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
    id: 'lines-discrete',
    label: 'Lines (discrete)',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full" opacity="0.55">
        <polyline points="3,18 11,11 19,14" fill="none" stroke="#4E79A7" strokeWidth="1.5" />
        <polyline points="24,19 32,9 41,13" fill="none" stroke="#4E79A7" strokeWidth="1.5" />
        <polyline points="3,22 11,19 19,21" fill="none" stroke="#F28E2B" strokeWidth="1.5" />
        <polyline points="24,23 32,17 41,20" fill="none" stroke="#F28E2B" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    id: 'lines-dual',
    label: 'Lines (dual)',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full" opacity="0.55">
        <polyline points="3,11 15,7 28,12 41,6" fill="none" stroke="#4E79A7" strokeWidth="1.5" />
        <polyline points="3,22 15,18 28,20 41,16" fill="none" stroke="#F28E2B" strokeWidth="1.5" />
      </svg>
    ),
  },
  // Row 6
  {
    id: 'area-continuous',
    label: 'Area chart',
    chartKind: 'area',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full">
        <path d="M3,25 L3,16 L14,10 L25,14 L36,6 L41,9 L41,25 Z" fill="#F28E2B" opacity="0.6" />
        <path d="M3,25 L3,20 L14,16 L25,19 L36,13 L41,16 L41,25 Z" fill="#4E79A7" opacity="0.7" />
      </svg>
    ),
  },
  {
    id: 'area-discrete',
    label: 'Area (discrete)',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full" opacity="0.55">
        <path d="M3,25 L3,14 L12,9 L20,14 L20,25 Z" fill="#4E79A7" opacity="0.65" />
        <path d="M23,25 L23,12 L32,8 L41,13 L41,25 Z" fill="#F28E2B" opacity="0.65" />
      </svg>
    ),
  },
  {
    id: 'dual-combination',
    label: 'Dual combination',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full" opacity="0.6">
        <rect x="6" y="13" width="5" height="12" fill="#4E79A7" />
        <rect x="15" y="9" width="5" height="16" fill="#4E79A7" />
        <rect x="24" y="15" width="5" height="10" fill="#4E79A7" />
        <rect x="33" y="11" width="5" height="14" fill="#4E79A7" />
        <polyline points="8,10 17,6 26,11 35,7" fill="none" stroke="#F28E2B" strokeWidth="1.6" />
      </svg>
    ),
  },
  // Row 7
  {
    id: 'scatter',
    label: 'Scatter plot',
    chartKind: 'scatter',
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
    id: 'histogram',
    label: 'Histogram',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full" opacity="0.65">
        <rect x="5" y="19" width="6" height="6" fill="#59A14F" />
        <rect x="11" y="13" width="6" height="12" fill="#59A14F" />
        <rect x="17" y="6" width="6" height="19" fill="#59A14F" />
        <rect x="23" y="10" width="6" height="15" fill="#59A14F" />
        <rect x="29" y="16" width="6" height="9" fill="#59A14F" />
        <rect x="35" y="21" width="4" height="4" fill="#59A14F" />
      </svg>
    ),
  },
  {
    id: 'box-plot',
    label: 'Box-and-whisker',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full" opacity="0.6">
        {[11, 22, 33].map((x) => (
          <g key={x} stroke="#4E79A7" strokeWidth="1.2">
            <line x1={x} y1="4" x2={x} y2="24" />
            <rect x={x - 3} y="9" width="6" height="9" fill="#DCE9F5" />
            <line x1={x - 3} y1="14" x2={x + 3} y2="14" />
          </g>
        ))}
      </svg>
    ),
  },
  // Row 8
  {
    id: 'gantt',
    label: 'Gantt',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full" opacity="0.6">
        <rect x="4" y="6" width="14" height="3.5" fill="#4E79A7" />
        <rect x="14" y="12" width="18" height="3.5" fill="#F28E2B" />
        <rect x="22" y="18" width="16" height="3.5" fill="#76B7B2" />
      </svg>
    ),
  },
  {
    id: 'bullet',
    label: 'Bullet graph',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full" opacity="0.6">
        {[6, 13, 20].map((y, i) => (
          <g key={y}>
            <rect x="4" y={y} width="36" height="4" fill="#E5E7EB" />
            <rect x="4" y={y + 1} width={18 + i * 7} height="2" fill="#4E79A7" />
            <line x1={26 + (i % 2) * 5} y1={y - 1} x2={26 + (i % 2) * 5} y2={y + 5} stroke="#374151" strokeWidth="1.4" />
          </g>
        ))}
      </svg>
    ),
  },
  {
    id: 'packed-bubbles',
    label: 'Packed bubbles',
    renderIcon: () => (
      <svg viewBox="0 0 44 28" className="w-full h-full" opacity="0.7">
        <circle cx="17" cy="14" r="8" fill="#59A14F" opacity="0.7" />
        <circle cx="29" cy="12" r="6" fill="#F28E2B" opacity="0.75" />
        <circle cx="27" cy="21" r="4" fill="#4E79A7" opacity="0.75" />
        <circle cx="36" cy="18" r="3" fill="#E15759" opacity="0.7" />
        <circle cx="11" cy="21" r="2.5" fill="#76B7B2" opacity="0.75" />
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
      aria-label="Show Me chart selector"
      className="w-[218px] flex-shrink-0 bg-[#FFFFFF] border-l border-[#D4D4D4] shadow-[-2px_0_6px_rgba(0,0,0,0.04)] px-3 py-3 overflow-y-auto select-none"
    >
      <div className="grid grid-cols-3 gap-2">
        {SHOW_ME_TILES.map((tile) => {
          const isInteractive = Boolean(tile.chartKind);
          const isActive = tile.chartKind === activeChart;

          return (
            <button
              key={tile.id}
              type="button"
              disabled={!isInteractive}
              onClick={() => tile.chartKind && onSelectChart(tile.chartKind)}
              title={tile.label}
              className={`h-[44px] p-1 rounded-[2px] border transition-colors bg-white ${
                isActive
                  ? 'border-[#333333] ring-1 ring-[#333333]'
                  : isInteractive
                    ? 'border-[#D1D5DB] hover:border-[#4A8FE0] cursor-pointer'
                    : 'border-[#E5E7EB] opacity-55 cursor-default'
              }`}
            >
              {tile.renderIcon()}
            </button>
          );
        })}
      </div>
    </aside>
  );
}
