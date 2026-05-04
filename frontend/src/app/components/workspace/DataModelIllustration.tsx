export function DataModelIllustration() {
  return (
    <svg
      width="210"
      height="148"
      viewBox="0 0 210 148"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="select-none"
    >
      {/* Window frame */}
      <rect
        x="14"
        y="12"
        width="180"
        height="122"
        rx="2"
        fill="#FFFFFF"
        stroke="#B5D0F2"
        strokeWidth="1.5"
      />
      {/* Left sidebar background */}
      <path
        d="M14.75 14C14.75 13.3096 15.3096 12.75 16 12.75H84V133.25H16C15.3096 133.25 14.75 12.6904 14.75 132V14Z"
        fill="#F2F6FC"
      />
      <rect x="14.75" y="12.75" width="69.25" height="120.5" fill="#F2F6FC" />
      <line x1="84" y1="12.75" x2="84" y2="133.25" stroke="#DDE7F6" strokeWidth="1" />

      {/* Sidebar header lines */}
      <rect x="25" y="25" width="22" height="5" rx="1" fill="#C9DCF5" />
      <rect x="25" y="34" width="38" height="4" rx="1" fill="#DCE8F8" />
      <rect x="25" y="42" width="16" height="4" rx="1" fill="#DCE8F8" />

      {/* Dragged source pill placeholder */}
      <rect x="20" y="54" width="52" height="11" rx="2" fill="#BAD4F7" />

      {/* Remaining sheet lines */}
      <rect x="25" y="75" width="28" height="5" rx="1" fill="#DCE8F8" />
      <rect x="25" y="88" width="24" height="5" rx="1" fill="#DCE8F8" />
      <rect x="25" y="101" width="31" height="5" rx="1" fill="#DCE8F8" />

      {/* Subtle corner fold */}
      <line x1="14" y1="12" x2="194" y2="12" stroke="#9FC3F0" strokeWidth="1.5" />

      {/* Dashed drag path curve */}
      <path
        d="M52 65 C62 84, 88 86, 102 68"
        stroke="#8BB6ED"
        strokeWidth="1.25"
        strokeDasharray="3.5 3"
        strokeLinecap="round"
        fill="none"
      />

      {/* Target table pill being dragged */}
      <rect
        x="89"
        y="59"
        width="54"
        height="11"
        rx="2"
        fill="#E8F1FD"
        stroke="#4A8FE0"
        strokeWidth="1.25"
      />

      {/* Hand cursor grabbing the pill */}
      <g transform="translate(121, 59)">
        <path
          d="M9.5 11.5V3.5C9.5 2.4 10.4 1.5 11.5 1.5C12.6 1.5 13.5 2.4 13.5 3.5V9.5M13.5 7.5C13.5 6.4 14.4 5.5 15.5 5.5C16.6 5.5 17.5 6.4 17.5 7.5V10.5M17.5 8.5C17.5 7.4 18.4 6.5 19.5 6.5C20.6 6.5 21.5 7.4 21.5 8.5V11.5M21.5 9.8C21.5 8.9 22.2 8.2 23.1 8.2C24 8.2 24.7 8.9 24.7 9.8V16.8C24.7 21.2 21.2 24.7 16.8 24.7H14.2C11.4 24.7 8.8 23.3 7.2 21L3.3 15.3C2.6 14.3 2.9 12.9 3.9 12.2C4.9 11.5 6.2 11.8 6.9 12.7L9.5 16V11.5"
          fill="#FFFFFF"
          stroke="#0B5CAD"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
