import type { ChartKind } from '../workspace/ShowMePanel';

interface DashboardThumbnailProps {
  variant:
    | 'superstore'
    | 'composed-dashboard'
    | 'reimagined'
    | 'fluxwell'
    | 'web-growth'
    | 'netflix'
    | 'help-desk'
    | 'occupancy'
    | 'medical'
    | `worksheet-${ChartKind}`;
}

export function DashboardThumbnail({ variant }: DashboardThumbnailProps) {
  if (variant === 'composed-dashboard') {
    return (
      <svg viewBox="0 0 320 180" className="w-full h-full block bg-[#F2F4F7]">
        <rect width="320" height="22" fill="#2D5E7D" />
        <rect x="10" y="7" width="84" height="8" rx="2" fill="#FFFFFF" opacity="0.85" />
        <rect x="10" y="30" width="146" height="68" rx="4" fill="#FFFFFF" stroke="#DCE1E7" />
        <rect x="20" y="42" width="38" height="7" rx="1" fill="#4E79A7" />
        <rect x="20" y="54" width="76" height="7" rx="1" fill="#4E79A7" />
        <rect x="20" y="66" width="108" height="7" rx="1" fill="#4E79A7" />
        <rect x="20" y="78" width="58" height="7" rx="1" fill="#4E79A7" />
        <rect x="164" y="30" width="146" height="68" rx="4" fill="#FFFFFF" stroke="#DCE1E7" />
        <polyline
          points="178,84 206,60 236,70 264,46 296,56"
          fill="none"
          stroke="#4E79A7"
          strokeWidth="2.5"
        />
        <circle cx="206" cy="60" r="3" fill="#4E79A7" />
        <circle cx="264" cy="46" r="3" fill="#4E79A7" />
        <rect x="10" y="106" width="146" height="64" rx="4" fill="#FFFFFF" stroke="#DCE1E7" />
        <circle cx="83" cy="138" r="22" fill="#4E79A7" />
        <path d="M 83 138 L 83 116 A 22 22 0 0 1 103 147 Z" fill="#F28E2B" />
        <path d="M 83 138 L 103 147 A 22 22 0 0 1 68 154 Z" fill="#E15759" />
        <rect x="164" y="106" width="146" height="64" rx="4" fill="#FFFFFF" stroke="#DCE1E7" />
        {[184, 212, 240, 268].map((x, i) => (
          <rect
            key={x}
            x={x}
            y={156 - (i % 3 + 1) * 12}
            width="16"
            height={(i % 3 + 1) * 12}
            fill="#4E79A7"
            rx="1"
          />
        ))}
      </svg>
    );
  }

  if (variant.startsWith('worksheet-')) {
    const chart = variant.replace('worksheet-', '') as ChartKind;
    return (
      <svg viewBox="0 0 320 180" className="w-full h-full block bg-white">
        <rect width="320" height="24" fill="#F8FAFC" />
        <line x1="0" y1="24" x2="320" y2="24" stroke="#E2E8F0" />
        <rect x="12" y="7" width="46" height="10" rx="5" fill="#1D9473" />
        <rect x="64" y="7" width="52" height="10" rx="5" fill="#4B89B8" />
        <text x="272" y="15" fill="#64748B" fontSize="7" fontWeight="600" fontFamily="sans-serif">
          SHEET
        </text>

        {chart === 'vertical-bars' && (
          <g>
            <line x1="36" y1="152" x2="288" y2="152" stroke="#CBD5E1" />
            {[
              { x: 54, h: 78 },
              { x: 106, h: 104 },
              { x: 158, h: 62 },
              { x: 210, h: 92 },
              { x: 256, h: 50 },
            ].map((b) => (
              <rect key={b.x} x={b.x} y={152 - b.h} width="26" height={b.h} fill="#4E79A7" rx="1" />
            ))}
          </g>
        )}

        {chart === 'pie' && (
          <g transform="translate(160 100)">
            <circle r="52" fill="#4E79A7" />
            <path d="M 0 0 L 0 -52 A 52 52 0 0 1 49 17 Z" fill="#F28E2B" />
            <path d="M 0 0 L 49 17 A 52 52 0 0 1 -18 48 Z" fill="#E15759" />
            <circle r="2" fill="#FFFFFF" />
          </g>
        )}

        {(chart === 'line' || chart === 'area') && (
          <g>
            <line x1="32" y1="152" x2="290" y2="152" stroke="#CBD5E1" />
            {chart === 'area' && (
              <path
                d="M 40 126 L 96 92 L 154 110 L 214 66 L 278 84 L 278 152 L 40 152 Z"
                fill="#4E79A7"
                fillOpacity="0.28"
              />
            )}
            <polyline
              points="40,126 96,92 154,110 214,66 278,84"
              fill="none"
              stroke="#4E79A7"
              strokeWidth="3"
            />
            {[
              [40, 126],
              [96, 92],
              [154, 110],
              [214, 66],
              [278, 84],
            ].map(([cx, cy]) => (
              <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4" fill="#FFFFFF" stroke="#4E79A7" strokeWidth="2" />
            ))}
          </g>
        )}

        {chart === 'scatter' && (
          <g>
            <line x1="36" y1="152" x2="290" y2="152" stroke="#CBD5E1" />
            <line x1="36" y1="42" x2="36" y2="152" stroke="#CBD5E1" />
            {[
              [66, 120, 8, '#4E79A7'],
              [112, 86, 12, '#F28E2B'],
              [158, 112, 6, '#59A14F'],
              [206, 72, 10, '#E15759'],
              [250, 96, 14, '#4E79A7'],
              [136, 132, 7, '#76B7B2'],
            ].map(([cx, cy, r, fill]) => (
              <circle
                key={`${cx}-${cy}`}
                cx={Number(cx)}
                cy={Number(cy)}
                r={Number(r)}
                fill={String(fill)}
                opacity="0.78"
              />
            ))}
          </g>
        )}

        {(chart === 'text-table' || chart === 'highlight-table') && (
          <g>
            {[0, 1, 2, 3].map((r) => (
              <g key={r}>
                <rect x="28" y={46 + r * 26} width="120" height="22" fill="#F8FAFC" stroke="#E2E8F0" />
                <rect
                  x="150"
                  y={46 + r * 26}
                  width="142"
                  height="22"
                  fill={chart === 'highlight-table' ? '#4E79A7' : '#FFFFFF'}
                  fillOpacity={chart === 'highlight-table' ? 0.18 + r * 0.16 : 1}
                  stroke="#E2E8F0"
                />
                <rect x="38" y={54 + r * 26} width="64" height="5" rx="2" fill="#94A3B8" />
                <rect x="234" y={54 + r * 26} width="44" height="5" rx="2" fill="#475569" />
              </g>
            ))}
          </g>
        )}

        {chart === 'horizontal-bars' && (
          <g>
            {[
              { y: 46, w: 190 },
              { y: 74, w: 148 },
              { y: 102, w: 214 },
              { y: 130, w: 112 },
            ].map((b) => (
              <g key={b.y}>
                <rect x="24" y={b.y + 4} width="48" height="6" rx="2" fill="#CBD5E1" />
                <rect x="82" y={b.y} width={b.w} height="16" rx="1" fill="#4E79A7" />
              </g>
            ))}
          </g>
        )}
      </svg>
    );
  }

  // Default: Super Sample Superstore Dashboard starter template
  return (
    <svg viewBox="0 0 320 180" className="w-full h-full block bg-white">
      <rect width="320" height="22" fill="#2D5E7D" />
      <text x="10" y="14" fill="#FFFFFF" fontSize="8" fontWeight="600" fontFamily="sans-serif">
        Super Sample Superstore
      </text>
      <rect x="180" y="0" width="46" height="22" fill="#FFFFFF" />
      <text x="188" y="14" fill="#2D5E7D" fontSize="5" fontWeight="700" fontFamily="sans-serif">
        DESC
      </text>
      <text x="234" y="14" fill="#D7E8F5" fontSize="5" fontWeight="700" fontFamily="sans-serif">
        PRESC
      </text>
      <text x="280" y="14" fill="#D7E8F5" fontSize="5" fontWeight="700" fontFamily="sans-serif">
        ANNOT
      </text>
      <rect x="12" y="34" width="296" height="32" fill="#F8FAFC" />
      <polygon points="30,44 62,44 58,58 34,58" fill="#E5E7EB" />
      <polygon points="88,38 118,38 114,62 92,62" fill="#E5E7EB" />
      <polygon points="146,38 172,38 168,62 148,62" fill="#E5E7EB" />
      <polygon points="202,42 238,38 232,58 198,60" fill="#2D5E7D" />
      <polygon points="262,42 292,42 288,60 264,58" fill="#E5E7EB" />
      {[
        { x: 10, val: '$104,007', color: '#2D5E7D', pct: 74 },
        { x: 114, val: '9.2%', color: '#F04438', pct: 56 },
        { x: 218, val: '4.0', color: '#F04438', pct: 84 },
      ].map((kpi) => (
        <g key={kpi.x}>
          <text x={kpi.x + 6} y="88" fill="#2D3748" fontSize="9.5" fontWeight="600" fontFamily="sans-serif">
            {kpi.val}
          </text>
          <rect x={kpi.x + 6} y="94" width="84" height="8" fill="#F3F4F6" />
          <rect x={kpi.x + 6} y="94" width={(84 * kpi.pct) / 100} height="8" fill={kpi.color} />
          <path
            d={`M ${kpi.x + 6} 138 L ${kpi.x + 26} 126 L ${kpi.x + 48} 118 L ${kpi.x + 68} 134 L ${kpi.x + 90} 128`}
            fill="none"
            stroke="#2D5E7D"
            strokeWidth="1.5"
          />
          <circle cx={kpi.x + 48} cy="118" r="2.5" fill="#2D5E7D" />
          <circle cx={kpi.x + 20} cy="160" r="4" fill="#E5E7EB" />
          <circle cx={kpi.x + 46} cy="160" r="4" fill="#2D5E7D" />
          <circle cx={kpi.x + 70} cy="160" r="4" fill="#E5E7EB" />
        </g>
      ))}
      <line x1="108" y1="74" x2="108" y2="172" stroke="#E5E7EB" />
      <line x1="212" y1="74" x2="212" y2="172" stroke="#E5E7EB" />
    </svg>
  );
}
