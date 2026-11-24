import React from 'react';
import Image from 'next/image';

const LogoSVG = ({
  name,
  logo,
  compact = false,
}: {
  name: string;
  logo?: string;
  compact?: boolean;
}) => {
  const sizeClasses = compact
    ? 'w-9 h-9 sm:w-11 sm:h-11'
    : 'w-10 h-10 sm:w-12 sm:h-12';

  if (logo) {
    return (
      <div
        className={`relative ${sizeClasses} rounded-xl overflow-hidden shadow-sm border border-stone-100 dark:border-stone-800 shrink-0`}
      >
        <Image
          src={logo}
          alt={name}
          fill
          sizes="(max-width: 640px) 40px, 48px"
          className="object-cover"
          referrerPolicy="no-referrer"
        />
      </div>
    );
  }

  const colors = [
    '#DC2626', // Crimson
    '#2563EB', // Blue
    '#059669', // Emerald
    '#D97706', // Amber
    '#7C3AED', // Violet
    '#DB2777', // Rose
    '#0891B2', // Cyan
    '#EA580C', // Orange
  ];

  const getHash = (str: string) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return Math.abs(hash);
  };

  const hash = getHash(name);
  const color = colors[hash % colors.length];
  const initials = (name || 'NP').trim().substring(0, 2).toUpperCase();

  return (
    <div
      className={`relative ${sizeClasses} rounded-xl flex items-center justify-center border shrink-0 transition-transform duration-200`}
      style={{
        backgroundColor: `${color}14`,
        borderColor: `${color}30`,
        color,
      }}
      aria-hidden="true"
    >
      <span className="font-serif font-black text-xs sm:text-sm tracking-tight">
        {initials}
      </span>
    </div>
  );
};

export default LogoSVG;
