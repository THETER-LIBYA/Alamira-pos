import React from 'react';

export const AmiraCrownSvg: React.FC<{ className?: string }> = ({ className = 'w-8 h-5' }) => (
  <svg
    viewBox="0 0 64 38"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    <defs>
      <linearGradient id="amiraCrownGold" x1="8" y1="4" x2="56" y2="34" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#F5DF9F" />
        <stop offset="48%" stopColor="#D6B66D" />
        <stop offset="100%" stopColor="#A98233" />
      </linearGradient>
    </defs>
    <path
      d="M12 29L7 12.5L20.5 21L32 7L43.5 21L57 12.5L52 29H12Z"
      fill="url(#amiraCrownGold)"
    />
    <rect x="11.5" y="31" width="41" height="3.2" rx="1.6" fill="url(#amiraCrownGold)" />
    <circle cx="7" cy="10.5" r="2.2" fill="#F6E5AD" />
    <circle cx="32" cy="5" r="2.6" fill="#F6E5AD" />
    <circle cx="57" cy="10.5" r="2.2" fill="#F6E5AD" />
    <circle cx="19" cy="14" r="1.5" fill="#EAD08B" />
    <circle cx="45" cy="14" r="1.5" fill="#EAD08B" />
  </svg>
);

export const BarcodeBracketIcon: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
    <path
      d="M8 8v8M11 8v8M13.5 8v8M16 8v8"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    />
  </svg>
);

export const HeaderScannerFrameIcon: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M4 8.5V6a2 2 0 0 1 2-2h2.5M15.5 4H18a2 2 0 0 1 2 2v2.5M20 15.5V18a2 2 0 0 1-2 2h-2.5M8.5 20H6a2 2 0 0 1-2-2v-2.5"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
    />
    <rect x="7.5" y="7.5" width="3.5" height="3.5" rx="0.8" stroke="currentColor" strokeWidth="1.6" />
    <rect x="13" y="7.5" width="3.5" height="3.5" rx="0.8" stroke="currentColor" strokeWidth="1.6" />
    <rect x="7.5" y="13" width="3.5" height="3.5" rx="0.8" stroke="currentColor" strokeWidth="1.6" />
    <path
      d="M13.2 13.2h1.6v1.6h-1.6zM15.2 15.2h1.6v1.6h-1.6z"
      fill="currentColor"
    />
  </svg>
);

export const PromoGiftBoxArtwork: React.FC<{ className?: string }> = ({
  className = 'w-full h-full',
}) => (
  <svg
    viewBox="0 0 220 136"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    <defs>
      <linearGradient id="giftBoxFront" x1="58" y1="54" x2="112" y2="120" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#147C4A" />
        <stop offset="100%" stopColor="#043A22" />
      </linearGradient>
      <linearGradient id="giftBoxSide" x1="112" y1="54" x2="156" y2="116" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0B5B35" />
        <stop offset="100%" stopColor="#022515" />
      </linearGradient>
      <linearGradient id="giftLidTop" x1="52" y1="36" x2="156" y2="62" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#1C975B" />
        <stop offset="100%" stopColor="#095632" />
      </linearGradient>
      <linearGradient id="giftRibbonGold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#F5E2A6" />
        <stop offset="50%" stopColor="#D6B66D" />
        <stop offset="100%" stopColor="#A67E2E" />
      </linearGradient>
      <radialGradient id="giftGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#D6B66D" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#D6B66D" stopOpacity="0" />
      </radialGradient>
    </defs>

    {/* Ambient Glow + Sweeping Gold Ribbon Arc */}
    <ellipse cx="106" cy="78" rx="68" ry="48" fill="url(#giftGlow)" />
    <path
      d="M-8 118C42 128 118 122 214 96"
      stroke="url(#giftRibbonGold)"
      strokeOpacity="0.55"
      strokeWidth="3.5"
      strokeLinecap="round"
    />

    {/* Floating Frosted % Discount Tags */}
    <g transform="translate(22 28) rotate(-14)">
      <rect
        x="0"
        y="0"
        width="30"
        height="24"
        rx="6"
        fill="#FFFFFF"
        fillOpacity="0.14"
        stroke="#E9D69B"
        strokeOpacity="0.55"
        strokeWidth="1.2"
      />
      <text
        x="15"
        y="16.5"
        textAnchor="middle"
        fill="#F4E7BC"
        fontSize="13"
        fontWeight="800"
        fontFamily="sans-serif"
      >
        %
      </text>
    </g>

    <g transform="translate(158 18) rotate(14)">
      <rect
        x="0"
        y="0"
        width="34"
        height="26"
        rx="7"
        fill="#FFFFFF"
        fillOpacity="0.13"
        stroke="#E9D69B"
        strokeOpacity="0.5"
        strokeWidth="1.2"
      />
      <text
        x="17"
        y="18"
        textAnchor="middle"
        fill="#F4E7BC"
        fontSize="14"
        fontWeight="800"
        fontFamily="sans-serif"
      >
        %
      </text>
    </g>

    <g transform="translate(168 72) rotate(-12)">
      <rect
        x="0"
        y="0"
        width="32"
        height="24"
        rx="6"
        fill="#FFFFFF"
        fillOpacity="0.12"
        stroke="#E9D69B"
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />
      <text
        x="16"
        y="16.5"
        textAnchor="middle"
        fill="#F4E7BC"
        fontSize="12"
        fontWeight="800"
        fontFamily="sans-serif"
      >
        %
      </text>
    </g>

    {/* Ground Shadow */}
    <ellipse cx="104" cy="119" rx="50" ry="9" fill="#00150C" fillOpacity="0.58" />

    {/* Gift Box Body Left Face */}
    <path d="M58 58L108 69V118L58 103V58Z" fill="url(#giftBoxFront)" />
    {/* Gift Box Body Right Face */}
    <path d="M108 69L150 56V101L108 118V69Z" fill="url(#giftBoxSide)" />

    {/* Gold Vertical Ribbon Bands */}
    <path d="M77 62L91 65V113L77 109V62Z" fill="url(#giftRibbonGold)" />
    <path d="M123 64L135 60.5V107L123 112V64Z" fill="url(#giftRibbonGold)" />

    {/* Lid Shadow */}
    <path d="M55 56L108 68L153 54L153 60L108 73L55 61V56Z" fill="#001A0F" fillOpacity="0.45" />

    {/* Gift Lid */}
    <path d="M53 46L108 57L155 44L104 34L53 46Z" fill="url(#giftLidTop)" />
    <path d="M53 46L108 57V68L53 56V46Z" fill="#0F6B3F" />
    <path d="M108 57L155 44V55L108 68V57Z" fill="#08482A" />

    {/* Lid Gold Ribbon */}
    <path d="M74 40.5L125 51L138 47.5L88 37L74 40.5Z" fill="url(#giftRibbonGold)" />
    <path d="M75 50.5L90 53.5V64L75 60.8V50.5Z" fill="url(#giftRibbonGold)" />
    <path d="M124 52.5L137 49V60L124 63.5V52.5Z" fill="url(#giftRibbonGold)" />

    {/* Luxury Satin Bow */}
    <path
      d="M105 42C92 27 72 26 74 37C75.5 44 92 44 105 42Z"
      fill="url(#giftRibbonGold)"
      stroke="#8C671E"
      strokeWidth="0.8"
    />
    <path
      d="M107 42C120 26 140 27 137 38C135 45 119 44 107 42Z"
      fill="url(#giftRibbonGold)"
      stroke="#8C671E"
      strokeWidth="0.8"
    />
    <circle cx="106" cy="42" r="5.5" fill="#F5DF9F" stroke="#9C7526" strokeWidth="1" />
  </svg>
);
