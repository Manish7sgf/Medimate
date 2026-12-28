interface MedimateLogoProps {
  size?: number;
  className?: string;
}

/**
 * Medimate Brand Mark
 * -------------------
 * Combines the app's three core functions into one geometric symbol:
 * 1. Speech Bubble  -> Conversational health companion ("Mate")
 * 2. Continuous 'M' -> Brand monogram for Medimate
 * 3. Vital Pulse    -> Clinical triage & emergency awareness ("Medi")
 */
export function MedimateLogo({ size = 36, className = '' }: MedimateLogoProps) {
  const gradId = `medimate-bg-${size}`;
  const pulseId = `medimate-pulse-${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0284c7" />
          <stop offset="52%" stopColor="#0891b2" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id={pulseId} x1="10" y1="19" x2="30" y2="19" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>

      {/* Rounded squircle badge */}
      <rect width="40" height="40" rx="11" fill={`url(#${gradId})`} />
      <rect
        x="0.75"
        y="0.75"
        width="38.5"
        height="38.5"
        rx="10.25"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="1.5"
      />

      {/* Minimal conversational speech bubble (Mate / consultation) */}
      <path
        d="M20 8.5C13.1 8.5 8 13.1 8 19C8 21.7 9.1 24.1 10.9 25.9L9.6 31.2C9.5 31.6 9.9 31.9 10.3 31.7L15.4 28.9C16.9 29.3 18.4 29.5 20 29.5C26.9 29.5 32 24.9 32 19C32 13.1 26.9 8.5 20 8.5Z"
        fill="rgba(255,255,255,0.96)"
      />

      {/* Continuous 'M' vital-sign pulse monogram inside the bubble (Medi + Medimate) */}
      <path
        d="M12.5 20.5H15L17.1 14.5L20 23.2L22.9 14.5L25 20.5H27.5"
        stroke={`url(#${pulseId})`}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
