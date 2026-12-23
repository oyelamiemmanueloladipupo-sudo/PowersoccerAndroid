import React from 'react';

export const EmmanuelTechLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 28,
  className = '',
}) => (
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
      <linearGradient id="emmanuelTechGrad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fbbf24" />
        <stop offset="55%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#ea580c" />
      </linearGradient>
    </defs>
    <path
      d="M20 2L35 10.5V29.5L20 38L5 29.5V10.5L20 2Z"
      fill="#0b1323"
      stroke="url(#emmanuelTechGrad)"
      strokeWidth="2.4"
    />
    {/* Crisp ET monogram */}
    <path
      d="M11 14H19.5M11 20H18M11 26H19.5M11 14V26"
      stroke="url(#emmanuelTechGrad)"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M22.5 14H30M26.25 14V26"
      stroke="#f8fafc"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const PowerSoccerWordmark: React.FC<{
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}> = ({ size = 'md', className = '' }) => {
  const sizeClass =
    size === 'xl'
      ? 'text-6xl sm:text-8xl tracking-[0.06em]'
      : size === 'lg'
        ? 'text-5xl sm:text-6xl tracking-[0.05em]'
        : size === 'md'
          ? 'text-3xl sm:text-4xl tracking-[0.05em]'
          : 'text-2xl tracking-[0.04em]';

  return (
    <div className={`font-display font-extrabold uppercase leading-none select-none ${sizeClass} ${className}`}>
      <span className="bg-gradient-to-b from-white via-slate-100 to-slate-300 bg-clip-text text-transparent drop-shadow-[0_4px_18px_rgba(0,0,0,0.65)]">
        Power
      </span>{' '}
      <span className="bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 bg-clip-text text-transparent drop-shadow-[0_4px_22px_rgba(245,158,11,0.45)]">
        Soccer
      </span>
    </div>
  );
};
