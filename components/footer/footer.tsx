import React from 'react';
import CompactClock from '../utility/clock';

const Footer = () => {
  return (
    <footer className="sticky bottom-0 z-30 w-full border-t border-stone-200 dark:border-stone-800 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md text-stone-600 dark:text-stone-400 bottom-safe transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-8 h-11 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <p className="text-[11px] sm:text-xs font-medium truncate" suppressHydrationWarning>
            &copy; {new Date().getFullYear()} <span className="font-semibold text-stone-900 dark:text-stone-100">NewsPulse</span>
            <span className="hidden sm:inline"> · All rights reserved.</span>
          </p>
          <span className="px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase tracking-wider rounded bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700 shrink-0">
            v3
          </span>
        </div>

        <CompactClock compact />
      </div>
    </footer>
  );
};

export default Footer;