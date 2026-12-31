'use client';

import React, { useState, useEffect } from 'react';

interface CompactClockProps {
  compact?: boolean;
}

export default function CompactClock({ compact = false }: CompactClockProps) {
  const [timeStr, setTimeStr] = useState<string>('');
  const [dateStr, setDateStr] = useState<string>('');

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setTimeStr(
        now.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
      setDateStr(
        now
          .toLocaleDateString('en-US', {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
          })
          .toUpperCase()
      );
    };

    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  if (!timeStr) {
    return (
      <span
        className={
          compact
            ? 'inline-block h-5 w-24 rounded bg-stone-200/70 dark:bg-stone-800/70'
            : 'inline-block h-7 w-28 rounded-xl bg-stone-200/70 dark:bg-stone-800/70'
        }
        aria-hidden="true"
      />
    );
  }

  if (compact) {
    return (
      <div
        className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 py-1 rounded-md bg-stone-100/90 dark:bg-stone-800/90 border border-stone-200/80 dark:border-stone-700/80 shrink-0"
        aria-label="Live digital clock"
      >
        <span className="relative flex h-1.5 w-1.5 shrink-0" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75 animate-ping" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
        </span>
        <span className="hidden sm:inline text-[10px] font-medium tracking-wider text-stone-500 dark:text-stone-400 whitespace-nowrap">
          {dateStr}
        </span>
        <span className="hidden sm:inline text-stone-300 dark:text-stone-600 text-[10px]" aria-hidden="true">
          ·
        </span>
        <span
          className="font-mono text-[11px] sm:text-xs font-bold tracking-wider tabular-nums text-stone-900 dark:text-stone-100 whitespace-nowrap"
          suppressHydrationWarning
        >
          {timeStr}
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-white/80 dark:bg-stone-900/90 border border-stone-200/80 dark:border-stone-800 shadow-sm backdrop-blur-md">
      <div className="relative flex items-center justify-center">
        <div className="w-2 h-2 rounded-full bg-red-600 animate-ping absolute opacity-75" />
        <div className="w-2 h-2 rounded-full bg-red-600 relative" />
      </div>

      <div className="flex items-center gap-1.5 font-mono text-xs font-black tracking-wider tabular-nums">
        <span className="text-[10px] font-sans font-bold text-stone-400 dark:text-stone-500 hidden xl:inline">
          {dateStr}
        </span>
        <span className="text-stone-300 dark:text-stone-700 hidden xl:inline">•</span>
        <span className="bg-gradient-to-r from-red-600 via-rose-500 to-amber-500 bg-clip-text text-transparent drop-shadow-sm font-extrabold">
          {timeStr}
        </span>
      </div>
    </div>
  );
}
