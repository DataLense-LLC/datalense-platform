interface DashboardThumbnailProps {
  variant:
    | 'superstore'
    | 'reimagined'
    | 'fluxwell'
    | 'web-growth'
    | 'netflix'
    | 'help-desk'
    | 'occupancy'
    | 'medical';
}

export function DashboardThumbnail({ variant }: DashboardThumbnailProps) {
  if (variant === 'netflix') {
    return (
      <svg viewBox="0 0 320 180" className="w-full h-full block bg-[#0F0F12]">
        <rect width="320" height="180" fill="#0F0F12" />
        <rect x="0" y="0" width="320" height="14" fill="#18181D" />
        <text x="14" y="10" fill="#E50914" fontSize="6.5" fontWeight="700" fontFamily="sans-serif">
          DATA STORIES
        </text>
        <rect x="255" y="3" width="52" height="8" rx="4" fill="#2A2A32" />
        <text x="14" y="38" fill="#FFFFFF" fontSize="12" fontWeight="700" fontFamily="sans-serif">
          What does the catalog say about
        </text>
        <text x="14" y="54" fill="#FFFFFF" fontSize="12" fontWeight="700" fontFamily="sans-serif">
          the movies we watch?
        </text>
        <text x="14" y="68" fill="#9CA3AF" fontSize="6.5" fontFamily="sans-serif">
          Explore era, rating floor, and genre performance across regions.
        </text>
        <rect x="14" y="82" width="292" height="44" rx="4" fill="#1A1A21" stroke="#2D2D38" />
        <text x="24" y="96" fill="#E50914" fontSize="6" fontWeight="700" fontFamily="sans-serif">
          THE SIGNAL
        </text>
        <text x="24" y="110" fill="#FFFFFF" fontSize="8.5" fontWeight="600" fontFamily="sans-serif">
          Drama leads this slice of the catalog
        </text>
        <line x1="24" y1="152" x2="180" y2="152" stroke="#3F3F46" strokeWidth="4" strokeLinecap="round" />
        <line x1="24" y1="152" x2="118" y2="152" stroke="#E50914" strokeWidth="4" strokeLinecap="round" />
        <circle cx="118" cy="152" r="5" fill="#FFFFFF" />
        <rect x="200" y="142" width="106" height="18" rx="3" fill="#1A1A21" stroke="#2D2D38" />
        <rect x="208" y="148" width="28" height="6" rx="2" fill="#E50914" />
        <rect x="242" y="148" width="22" height="6" rx="2" fill="#4B5563" />
        <rect x="270" y="148" width="28" height="6" rx="2" fill="#4B5563" />
      </svg>
    );
  }

  if (variant === 'web-growth') {
    return (
      <svg viewBox="0 0 320 180" className="w-full h-full block bg-[#F5F7FC]">
        <rect width="320" height="180" fill="#F5F7FC" />
        <rect x="0" y="0" width="212" height="180" fill="#FFFFFF" />
        <rect x="0" y="0" width="212" height="34" fill="#1A2B5F" />
        <text x="12" y="16" fill="#FFFFFF" fontSize="9.5" fontWeight="700" fontFamily="sans-serif">
          Web Growth Desk
        </text>
        <text x="12" y="27" fill="#BFDBFE" fontSize="5.5" fontFamily="sans-serif">
          15 landing pages · 6 channels · 17 countries
        </text>
        <rect x="12" y="46" width="90" height="44" rx="4" fill="#F8FAFC" stroke="#E2E8F0" />
        <text x="20" y="57" fill="#64748B" fontSize="5.5" fontWeight="600" fontFamily="sans-serif">
          SESSIONS
        </text>
        <text x="20" y="75" fill="#1E293B" fontSize="14" fontWeight="700" fontFamily="sans-serif">
          1.09B
        </text>
        <rect x="110" y="46" width="90" height="44" rx="4" fill="#F8FAFC" stroke="#E2E8F0" />
        <text x="118" y="57" fill="#64748B" fontSize="5.5" fontWeight="600" fontFamily="sans-serif">
          CONVERSIONS
        </text>
        <text x="118" y="75" fill="#1E293B" fontSize="14" fontWeight="700" fontFamily="sans-serif">
          1.3M
        </text>
        <rect x="12" y="98" width="90" height="44" rx="4" fill="#FEF2F2" stroke="#FECACA" />
        <text x="20" y="110" fill="#DC2626" fontSize="5.5" fontWeight="600" fontFamily="sans-serif">
          CHANNEL ANOMALIES
        </text>
        <text x="20" y="128" fill="#B91C1C" fontSize="12" fontWeight="700" fontFamily="sans-serif">
          6 of 6
        </text>
        <rect x="110" y="98" width="90" height="44" rx="4" fill="#EEF2FF" stroke="#C7D2FE" />
        <text x="118" y="110" fill="#4338CA" fontSize="5.5" fontWeight="600" fontFamily="sans-serif">
          BIGGEST PAGE LEAK
        </text>
        <text x="118" y="127" fill="#312E81" fontSize="9.5" fontWeight="700" fontFamily="sans-serif">
          Lead Start Page
        </text>
        {/* Right assistant panel */}
        <rect x="212" y="0" width="108" height="180" fill="#EEF2F6" />
        <rect x="220" y="12" width="92" height="24" rx="4" fill="#FFFFFF" />
        <circle cx="232" cy="24" r="6" fill="#2563EB" />
        <text x="242" y="23" fill="#0F172A" fontSize="6.5" fontWeight="700" fontFamily="sans-serif">
          Growth Agent
        </text>
        <text x="242" y="31" fill="#64748B" fontSize="5" fontFamily="sans-serif">
          Guided insights
        </text>
        <rect x="220" y="46" width="84" height="32" rx="4" fill="#DBEAFE" />
        <rect x="226" y="54" width="66" height="4" rx="2" fill="#3B82F6" />
        <rect x="226" y="62" width="52" height="4" rx="2" fill="#60A5FA" />
        <rect x="220" y="88" width="90" height="46" rx="4" fill="#FFFFFF" />
        <rect x="228" y="97" width="70" height="4" rx="2" fill="#CBD5E1" />
        <rect x="228" y="106" width="62" height="4" rx="2" fill="#CBD5E1" />
        <rect x="228" y="115" width="48" height="4" rx="2" fill="#93C5FD" />
      </svg>
    );
  }

  if (variant === 'fluxwell') {
    return (
      <svg viewBox="0 0 320 180" className="w-full h-full block bg-white">
        <rect width="320" height="180" fill="#FFFFFF" />
        <text x="14" y="19" fill="#0F172A" fontSize="8.5" fontWeight="700" fontFamily="sans-serif">
          Fluxwell Exec Pulse
        </text>
        <rect x="256" y="10" width="50" height="12" rx="6" fill="#2563EB" />
        <text x="267" y="18.5" fill="#FFFFFF" fontSize="5.5" fontWeight="600" fontFamily="sans-serif">
          What-if
        </text>
        <line x1="14" y1="30" x2="306" y2="30" stroke="#E2E8F0" />
        <text x="14" y="48" fill="#0F172A" fontSize="9.5" fontWeight="700" fontFamily="sans-serif">
          ARR on track for $131M in FY26, +98% Y/Y
        </text>
        {[
          { x: 14, label: 'ARR (outlook)', val: '$131M', color: '#16A34A' },
          { x: 114, label: 'Net New ARR', val: '$65M', color: '#16A34A' },
          { x: 214, label: 'Gross Profit', val: '$71.2M', color: '#16A34A' },
        ].map((card) => (
          <g key={card.label}>
            <rect x={card.x} y="62" width="92" height="50" rx="4" fill="#F8FAFC" stroke="#E2E8F0" />
            <text x={card.x + 8} y="75" fill="#64748B" fontSize="5.5" fontFamily="sans-serif">
              {card.label}
            </text>
            <text x={card.x + 8} y="92" fill="#0F172A" fontSize="12" fontWeight="700" fontFamily="sans-serif">
              {card.val}
            </text>
            <path
              d={`M ${card.x + 56} 98 L ${card.x + 65} 92 L ${card.x + 74} 88 L ${card.x + 84} 78`}
              fill="none"
              stroke={card.color}
              strokeWidth="2"
            />
          </g>
        ))}
        {[
          { x: 14, label: 'Churn (outlook)', val: '$6.2M', color: '#DC2626' },
          { x: 114, label: 'Revenue (outlook)', val: '$95.5M', color: '#16A34A' },
        ].map((card) => (
          <g key={card.label}>
            <rect x={card.x} y="120" width="92" height="48" rx="4" fill="#F8FAFC" stroke="#E2E8F0" />
            <text x={card.x + 8} y="133" fill="#64748B" fontSize="5.5" fontFamily="sans-serif">
              {card.label}
            </text>
            <text x={card.x + 8} y="150" fill="#0F172A" fontSize="12" fontWeight="700" fontFamily="sans-serif">
              {card.val}
            </text>
            <path
              d={`M ${card.x + 56} 148 L ${card.x + 66} 142 L ${card.x + 76} 145 L ${card.x + 84} 136`}
              fill="none"
              stroke={card.color}
              strokeWidth="2"
            />
          </g>
        ))}
      </svg>
    );
  }

  if (variant === 'reimagined') {
    return (
      <svg viewBox="0 0 320 180" className="w-full h-full block bg-[#F8FAFC]">
        <rect width="320" height="180" fill="#F8FAFC" />
        <rect x="14" y="12" width="14" height="14" rx="3" fill="#0F766E" />
        <text x="34" y="21" fill="#0F172A" fontSize="8" fontWeight="700" fontFamily="sans-serif">
          Superstore Reimagined
        </text>
        <text x="14" y="48" fill="#0F172A" fontSize="12" fontWeight="700" fontFamily="sans-serif">
          Who&apos;s exploring today?
        </text>
        <text x="14" y="60" fill="#64748B" fontSize="6" fontFamily="sans-serif">
          Pick a lens and open KPIs, metrics, and regional filters tailored to your role.
        </text>
        {[
          { x: 14, color: '#14B8A6', title: 'Executive', kpi: '$116K' },
          { x: 114, color: '#6366F1', title: 'Regional manager', kpi: '4' },
          { x: 214, color: '#F59E0B', title: 'Product & category', kpi: '88' },
        ].map((card) => (
          <g key={card.title}>
            <rect x={card.x} y="74" width="92" height="90" rx="5" fill="#FFFFFF" stroke="#E2E8F0" />
            <rect x={card.x + 10} y="84" width="18" height="18" rx="4" fill={card.color} opacity="0.2" />
            <circle cx={card.x + 19} cy="93" r="4" fill={card.color} />
            <text x={card.x + 10} y="114" fill="#0F172A" fontSize="7" fontWeight="700" fontFamily="sans-serif">
              {card.title}
            </text>
            <text x={card.x + 10} y="142" fill="#0F172A" fontSize="15" fontWeight="700" fontFamily="sans-serif">
              {card.kpi}
            </text>
            <rect x={card.x + 10} y="150" width="54" height="5" rx="2.5" fill={card.color} opacity="0.55" />
          </g>
        ))}
      </svg>
    );
  }

  if (variant === 'occupancy') {
    return (
      <svg viewBox="0 0 320 180" className="w-full h-full block bg-[#F1F5F9]">
        <rect width="320" height="32" fill="#1E293B" />
        <text x="14" y="20" fill="#FFFFFF" fontSize="9.5" fontWeight="600" fontFamily="sans-serif">
          Occupancy and Tenancy Turnover
        </text>
        {[
          { x: 14, label: 'REVENUE', val: '£416K' },
          { x: 90, label: 'VACANCY', val: '6.1%' },
          { x: 166, label: 'UNITS', val: '14' },
          { x: 242, label: 'TURNOVER', val: '40' },
        ].map((k) => (
          <g key={k.label}>
            <rect x={k.x} y="44" width="66" height="40" rx="3" fill="#FFFFFF" stroke="#CBD5E1" />
            <text x={k.x + 7} y="56" fill="#64748B" fontSize="5" fontFamily="sans-serif">
              {k.label}
            </text>
            <text x={k.x + 7} y="74" fill="#0F172A" fontSize="11" fontWeight="700" fontFamily="sans-serif">
              {k.val}
            </text>
          </g>
        ))}
        <rect x="14" y="96" width="294" height="70" rx="3" fill="#FFFFFF" stroke="#CBD5E1" />
        {[24, 52, 80, 108, 136, 164, 192, 220, 248, 276].map((x, idx) => (
          <rect
            key={x}
            x={x}
            y={156 - (idx % 4) * 12 - 14}
            width="16"
            height={(idx % 4) * 12 + 14}
            fill={idx % 3 === 0 ? '#2D5E7D' : '#64748B'}
          />
        ))}
      </svg>
    );
  }

  if (variant === 'help-desk' || variant === 'medical') {
    const accent = variant === 'medical' ? '#0284C7' : '#2563EB';
    return (
      <svg viewBox="0 0 320 180" className="w-full h-full block bg-[#F8FAFC]">
        <rect width="320" height="28" fill="#FFFFFF" />
        <line x1="0" y1="28" x2="320" y2="28" stroke="#E2E8F0" />
        <rect x="0" y="0" width="8" height="28" fill={accent} />
        <text x="16" y="18" fill="#0F172A" fontSize="9.5" fontWeight="700" fontFamily="sans-serif">
          {variant === 'medical' ? 'Medical Devices Sales & Inventory' : 'Help Desk Overview'}
        </text>
        {[14, 114, 214].map((x, i) => (
          <g key={x}>
            <rect x={x} y="40" width="92" height="54" rx="4" fill="#FFFFFF" stroke="#E2E8F0" />
            <circle cx={x + 28} cy="67" r="14" fill="none" stroke="#E2E8F0" strokeWidth="5" />
            <circle
              cx={x + 28}
              cy="67"
              r="14"
              fill="none"
              stroke={accent}
              strokeWidth="5"
              strokeDasharray={`${52 + i * 14} 100`}
              transform={`rotate(-90 ${x + 28} 67)`}
            />
            <rect x={x + 50} y="58" width="32" height="6" rx="2" fill="#0F172A" opacity="0.8" />
            <rect x={x + 50} y="69" width="24" height="4" rx="2" fill="#94A3B8" />
          </g>
        ))}
        <rect x="14" y="106" width="292" height="60" rx="4" fill="#FFFFFF" stroke="#E2E8F0" />
        <path
          d="M 28 150 L 68 134 L 108 142 L 148 122 L 188 130 L 228 118 L 286 124"
          fill="none"
          stroke={accent}
          strokeWidth="2.5"
        />
        <path
          d="M 28 154 L 68 148 L 108 150 L 148 142 L 188 146 L 228 136 L 286 140"
          fill="none"
          stroke="#CBD5E1"
          strokeWidth="2"
        />
      </svg>
    );
  }

  // Default: Super Sample Superstore Dashboard thumbnail matching Images 1-3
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
      {/* Mini map strip */}
      <rect x="12" y="34" width="296" height="32" fill="#F8FAFC" />
      <polygon points="30,44 62,44 58,58 34,58" fill="#E5E7EB" />
      <polygon points="88,38 118,38 114,62 92,62" fill="#E5E7EB" />
      <polygon points="146,38 172,38 168,62 148,62" fill="#E5E7EB" />
      <polygon points="202,42 238,38 232,58 198,60" fill="#2D5E7D" />
      <polygon points="262,42 292,42 288,60 264,58" fill="#E5E7EB" />
      {/* 3 KPI columns */}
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
