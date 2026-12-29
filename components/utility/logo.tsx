import React, { useState, useEffect } from 'react';

const COLORS = [
  '#DC2626', // Crimson
  '#2563EB', // Blue
  '#059669', // Emerald
  '#D97706', // Amber
  '#7C3AED', // Violet
  '#DB2777', // Rose
  '#0891B2', // Cyan
  '#EA580C', // Orange
];

function getHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash);
}

interface LogoSVGProps {
  name: string;
  logo?: string;
  fallbackLogo?: string;
  compact?: boolean;
  size?: 'xs' | 'sm' | 'md';
}

const LogoSVG = ({
  name,
  logo,
  fallbackLogo,
  compact = false,
  size,
}: LogoSVGProps) => {
  const candidates = React.useMemo(() => {
    const list: string[] = [];
    if (logo) list.push(logo);
    if (fallbackLogo && fallbackLogo !== logo) list.push(fallbackLogo);
    return list;
  }, [logo, fallbackLogo]);

  const [candidateIndex, setCandidateIndex] = useState(0);

  useEffect(() => {
    setCandidateIndex(0);
  }, [logo, fallbackLogo]);

  const activeSrc = candidates[candidateIndex];
  const isGoogleFavicon = Boolean(
    activeSrc && activeSrc.includes('google.com/s2/favicons')
  );

  const sizeClasses =
    size === 'xs'
      ? 'w-5 h-5 rounded-md'
      : compact
      ? 'w-9 h-9 sm:w-11 sm:h-11 rounded-xl'
      : 'w-10 h-10 sm:w-12 sm:h-12 rounded-xl';

  const handleNext = () => {
    setCandidateIndex((prev) => prev + 1);
  };

  if (activeSrc) {
    return (
      <div
        className={`relative ${sizeClasses} overflow-hidden shadow-sm border border-stone-200/80 dark:border-stone-700/80 bg-white shrink-0 flex items-center justify-center ${
          isGoogleFavicon ? (size === 'xs' ? 'p-0.5' : 'p-1.5') : ''
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={activeSrc}
          alt={name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={handleNext}
          onLoad={(e) => {
            // Skip Google's tiny default 16x16 globe fallback so monogram renders cleanly instead
            if (isGoogleFavicon) {
              const img = e.currentTarget;
              if (img.naturalWidth <= 16 && img.naturalHeight <= 16) {
                handleNext();
              }
            }
          }}
          className={`w-full h-full ${isGoogleFavicon ? 'object-contain' : 'object-cover'}`}
        />
      </div>
    );
  }

  const hash = getHash(name || 'NP');
  const color = COLORS[hash % COLORS.length];
  const initials = (name || 'NP').trim().substring(0, 2).toUpperCase();

  return (
    <div
      className={`relative ${sizeClasses} flex items-center justify-center border shrink-0 transition-transform duration-200`}
      style={{
        backgroundColor: `${color}14`,
        borderColor: `${color}30`,
        color,
      }}
      aria-hidden="true"
    >
      <span
        className={`font-serif font-black tracking-tight ${
          size === 'xs' ? 'text-[9px]' : 'text-xs sm:text-sm'
        }`}
      >
        {initials}
      </span>
    </div>
  );
};

export default LogoSVG;
