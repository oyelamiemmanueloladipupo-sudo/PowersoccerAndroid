import React from 'react';
import { Club, ClubLogoConfig } from '../game/types';

type CrestInput = Pick<
  Club,
  'shortName' | 'primaryColor' | 'secondaryColor' | 'accentColor' | 'crestPattern'
> & {
  logoConfig?: ClubLogoConfig;
};

export const ClubCrest: React.FC<{
  club: CrestInput;
  size?: number;
  className?: string;
}> = ({ club, size = 36, className = '' }) => {
  const cfg = club.logoConfig;
  const shape = cfg?.shape || club.crestPattern || 'shield';
  const emblem = cfg?.emblem || 'code';
  const primary = cfg?.primaryColor || club.primaryColor || '#0f172a';
  const secondary = cfg?.secondaryColor || club.secondaryColor || '#1e293b';
  const accent = cfg?.accentColor || club.accentColor || '#fbbf24';

  const isLightPrimary = ['#f8fafc', '#facc15', '#ffffff', '#fef08a', '#e2e8f0'].includes(
    String(primary).toLowerCase()
  );
  const textFill = isLightPrimary ? '#0f172a' : '#f8fafc';

  const renderShape = () => {
    switch (shape) {
      case 'circle':
        return (
          <>
            <circle cx="24" cy="24" r="20" fill={primary} stroke={accent} strokeWidth="3.2" />
            <path d="M9 17H39" stroke={secondary} strokeWidth="3.6" opacity="0.72" />
            <path d="M9 31H39" stroke={secondary} strokeWidth="3.6" opacity="0.72" />
          </>
        );
      case 'diamond':
        return (
          <>
            <path
              d="M24 3L43 24L24 45L5 24L24 3Z"
              fill={primary}
              stroke={accent}
              strokeWidth="3"
            />
            <path d="M16 14L32 34" stroke={secondary} strokeWidth="4.2" opacity="0.72" />
          </>
        );
      case 'hexagon':
        return (
          <>
            <path
              d="M24 3L42 13.5V34.5L24 45L6 34.5V13.5L24 3Z"
              fill={primary}
              stroke={accent}
              strokeWidth="3"
            />
            <path d="M24 6V42" stroke={secondary} strokeWidth="4.5" opacity="0.48" />
          </>
        );
      case 'banner':
        return (
          <>
            <path
              d="M9 5H39V32L24 44L9 32V5Z"
              fill={primary}
              stroke={accent}
              strokeWidth="3"
            />
            <rect x="9" y="5" width="30" height="8" fill={secondary} opacity="0.82" />
          </>
        );
      case 'crowned':
        return (
          <>
            <path
              d="M14 9L18 3L24 8L30 3L34 9H14Z"
              fill={accent}
            />
            <path
              d="M8 11H40V27C40 36 24 45 24 45C24 45 8 36 8 27V11Z"
              fill={primary}
              stroke={accent}
              strokeWidth="3"
            />
            <path d="M24 12V43" stroke={secondary} strokeWidth="4" opacity="0.55" />
          </>
        );
      case 'star':
        return (
          <>
            <path
              d="M24 3L29.5 16L43.5 17L32.8 26.2L36.2 40L24 32.5L11.8 40L15.2 26.2L4.5 17L18.5 16L24 3Z"
              fill={primary}
              stroke={accent}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <circle cx="24" cy="24" r="9.5" fill={secondary} opacity="0.32" />
          </>
        );
      default:
        return (
          <>
            <path
              d="M8 7H40V25C40 35 24 44 24 44C24 44 8 35 8 25V7Z"
              fill={primary}
              stroke={accent}
              strokeWidth="3"
            />
            <path d="M14 9V35" stroke={secondary} strokeWidth="4" opacity="0.72" />
            <path d="M34 9V35" stroke={secondary} strokeWidth="4" opacity="0.72" />
          </>
        );
    }
  };

  const renderEmblem = () => {
    const cy = shape === 'crowned' ? 27 : 24.5;
    switch (emblem) {
      case 'star':
        return (
          <path
            d={`M24 ${cy - 9}L26.7 ${cy - 2.6}L33.5 ${cy - 2}L28.3 ${cy + 2.4}L29.9 ${cy + 9}L24 ${cy + 5.4}L18.1 ${cy + 9}L19.7 ${cy + 2.4}L14.5 ${cy - 2}L21.3 ${cy - 2.6}Z`}
            fill={accent}
            stroke={textFill}
            strokeWidth="0.8"
          />
        );
      case 'crown':
        return (
          <path
            d={`M14 ${cy + 6}L12.5 ${cy - 5}L19 ${cy}L24 ${cy - 7}L29 ${cy}L35.5 ${cy - 5}L34 ${cy + 6}Z`}
            fill={accent}
            stroke={textFill}
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
        );
      case 'bolt':
        return (
          <path
            d={`M26.5 ${cy - 10}L16 ${cy + 1}H23.5L21 ${cy + 10}L32 ${cy - 1}H24.5L26.5 ${cy - 10}Z`}
            fill={accent}
            stroke={textFill}
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
        );
      case 'ball':
        return (
          <g>
            <circle cx="24" cy={cy} r="8.5" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.4" />
            <polygon
              points={`24,${cy - 4.2} 28,${cy - 1.3} 26.5,${cy + 3.4} 21.5,${cy + 3.4} 20,${cy - 1.3}`}
              fill="#0f172a"
            />
          </g>
        );
      case 'stripes':
        return (
          <g>
            <rect x="17" y={cy - 8} width="3.5" height="16" rx="1" fill={accent} />
            <rect x="22.3" y={cy - 10} width="3.5" height="20" rx="1" fill={textFill} />
            <rect x="27.6" y={cy - 8} width="3.5" height="16" rx="1" fill={accent} />
          </g>
        );
      default:
        return (
          <text
            x="24"
            y={cy + 1.5}
            textAnchor="middle"
            dominantBaseline="middle"
            fill={textFill}
            fontFamily="Barlow Condensed, sans-serif"
            fontWeight="800"
            fontSize="12.5"
            letterSpacing="0.04em"
          >
            {club.shortName}
          </text>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-label={`${club.shortName} crest`}
    >
      {renderShape()}
      {renderEmblem()}
    </svg>
  );
};
