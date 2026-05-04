export function VizThumbnail() {
  const dots = [
    { cx: 34, cy: 14, r: 4, o: 0.45 },
    { cx: 48, cy: 20, r: 5.5, o: 0.55 },
    { cx: 61, cy: 18, r: 3.5, o: 0.4 },
    { cx: 74, cy: 24, r: 5, o: 0.5 },
    { cx: 88, cy: 19, r: 4.5, o: 0.5 },
    { cx: 94, cy: 36, r: 7, o: 0.65 },
    { cx: 112, cy: 26, r: 4.5, o: 0.5 },
    { cx: 108, cy: 48, r: 3.5, o: 0.4 },
    { cx: 126, cy: 52, r: 4, o: 0.45 },
    { cx: 84, cy: 58, r: 6.5, o: 0.45 },
    { cx: 64, cy: 44, r: 5, o: 0.45 },
    { cx: 42, cy: 38, r: 6, o: 0.5 },
    { cx: 55, cy: 62, r: 4.5, o: 0.35 },
    { cx: 148, cy: 22, r: 3, o: 0.45 },
    { cx: 164, cy: 28, r: 4, o: 0.5 },
    { cx: 178, cy: 46, r: 3.5, o: 0.45 },
    { cx: 132, cy: 76, r: 5.5, o: 0.5 },
    { cx: 146, cy: 84, r: 4.5, o: 0.45 },
    { cx: 112, cy: 88, r: 4, o: 0.4 },
    { cx: 74, cy: 90, r: 6, o: 0.45 },
    { cx: 90, cy: 74, r: 3.5, o: 0.45 },
    { cx: 158, cy: 68, r: 3.5, o: 0.4 },
    { cx: 192, cy: 62, r: 3, o: 0.4 },
    { cx: 24, cy: 26, r: 3.5, o: 0.35 },
    { cx: 98, cy: 11, r: 3, o: 0.5 },
    { cx: 119, cy: 12, r: 4.5, o: 0.55 },
    { cx: 72, cy: 69, r: 4, o: 0.4 },
    { cx: 102, cy: 63, r: 3, o: 0.5 },
    { cx: 142, cy: 42, r: 3.5, o: 0.45 },
    { cx: 166, cy: 56, r: 3, o: 0.45 },
  ];

  return (
    <div className="w-full aspect-[16/9] rounded-[2px] overflow-hidden border border-[#DCDFE4] bg-[#E8E6E1]">
      <svg
        viewBox="0 0 220 118"
        className="w-full h-full block"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Lodging and Attractions in London visualization preview"
      >
        {/* Base map land & parks */}
        <rect width="220" height="118" fill="#EBEAE6" />
        <path d="M0 30 L42 22 L66 48 L36 74 L0 68 Z" fill="#E1E6DC" />
        <path d="M136 8 L178 4 L196 36 L148 44 Z" fill="#E2E4DF" />
        <path d="M0 84 L54 78 L62 118 L0 118 Z" fill="#E2E6DC" />

        {/* Subtle road network */}
        <g stroke="#FFFFFF" strokeWidth="1.2" opacity="0.85">
          <path d="M0 24 L220 52" />
          <path d="M0 58 L220 18" />
          <path d="M36 0 L82 118" />
          <path d="M98 0 L124 118" />
          <path d="M158 0 L140 118" />
          <path d="M0 88 L220 74" />
        </g>

        {/* River Thames silhouette */}
        <path
          d="M0 112 C28 106, 56 102, 74 92 C94 80, 108 62, 134 58 C156 55, 174 68, 220 62"
          fill="none"
          stroke="#D4DFE8"
          strokeWidth="12"
          strokeLinecap="round"
        />

        {/* Map labels */}
        <text
          x="104"
          y="46"
          fill="#6E747A"
          fontSize="7.5"
          fontWeight="600"
          fontFamily="sans-serif"
          textAnchor="middle"
        >
          London
        </text>
        <text
          x="176"
          y="20"
          fill="#8A8F95"
          fontSize="6"
          fontFamily="sans-serif"
          textAnchor="middle"
        >
          City of London
        </text>
        <text
          x="90"
          y="74"
          fill="#8A8F95"
          fontSize="6"
          fontFamily="sans-serif"
          textAnchor="middle"
        >
          Westminster
        </text>

        {/* Data bubble overlay */}
        {dots.map((dot, idx) => (
          <circle
            key={idx}
            cx={dot.cx}
            cy={dot.cy}
            r={dot.r}
            fill={idx % 5 === 0 ? '#9B2242' : '#E06C65'}
            fillOpacity={dot.o}
          />
        ))}
      </svg>
    </div>
  );
}
