'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { NewsSource, getGoogleLogoUrl } from '../data/newsSources';
import LogoSVG from '../utility/logo';
import { ArrowRight, Shuffle, Activity } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface ModernSourceGridProps {
  sources: NewsSource[];
}

interface SourceCardProps {
  source: NewsSource;
  index: number;
}

const SourceCard = React.forwardRef<HTMLDivElement, SourceCardProps>(({ source, index }, ref) => {
  const isRemix = source.id === 'all';
  const langLabel = source.language === 'kn' ? 'Kannada' : 'English';
  const shortLang = source.language === 'kn' ? 'KN' : 'EN';

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.18, delay: Math.min(index * 0.015, 0.2) }}
    >
      <Link
        href={`/reader/${source.id}`}
        prefetch={false}
        className={`group text-left relative rounded-2xl sm:rounded-3xl p-2.5 sm:p-5 border cursor-pointer transition-all duration-200 flex flex-col justify-between h-full min-h-[122px] sm:min-h-[210px] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 ${
          isRemix
            ? 'bg-red-600 border-red-500 text-white shadow-md hover:bg-red-700'
            : 'bg-white dark:bg-stone-900 border-stone-200/90 dark:border-stone-800 hover:border-red-500/50 hover:shadow-lg'
        }`}
      >
        {/* Top Row: Emblem + Desktop Arrow */}
        <div className="flex items-start justify-between gap-2 w-full">
          <div
            className={`rounded-xl sm:p-2 transition-transform duration-200 group-hover:scale-105 shrink-0 ${
              isRemix ? 'sm:bg-white/15' : 'sm:bg-stone-50 sm:dark:bg-stone-800/70'
            }`}
          >
            <LogoSVG
            name={source.kannadaName}
            logo={source.logo}
            fallbackLogo={isRemix ? undefined : getGoogleLogoUrl(source.name, source.endpoint)}
            compact
          />
          </div>

          <span
            className={`hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full transition-colors ${
              isRemix
                ? 'bg-white/20 text-white'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400 group-hover:bg-red-600 group-hover:text-white'
            }`}
          >
            {isRemix ? <Shuffle className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
          </span>
        </div>

        {/* Title & Description */}
        <div className="mt-2 sm:mt-4 w-full min-w-0">
          <h3
            className={`text-[11px] sm:text-base lg:text-lg font-serif font-bold leading-snug line-clamp-2 ${
              isRemix
                ? 'text-white'
                : 'text-stone-900 dark:text-stone-100 group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors'
            }`}
          >
            {isRemix ? 'Remix All' : source.kannadaName}
          </h3>
          <p
            className={`hidden sm:block mt-0.5 text-xs font-medium truncate ${
              isRemix ? 'text-white/80' : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            {source.name}
          </p>
        </div>

        {/* Unboxed Clean Metadata Line */}
        <div
          className={`mt-1.5 sm:mt-4 pt-1.5 sm:pt-3 border-t w-full flex items-center justify-between gap-1 text-[9px] sm:text-xs font-medium truncate ${
            isRemix
              ? 'border-white/15 text-white/80'
              : 'border-stone-100 dark:border-stone-800/70 text-stone-500 dark:text-stone-400'
          }`}
        >
          <span className="truncate sm:hidden">
            {isRemix ? 'All · Live' : `${source.category} · ${shortLang}`}
          </span>
          <span className="hidden sm:inline truncate">
            {isRemix ? 'Multi-API Wire' : `${source.category} · ${langLabel}`}
          </span>
        </div>
      </Link>
    </motion.div>
  );
});

SourceCard.displayName = 'SourceCard';

export default function ModernSourceGrid({ sources }: ModernSourceGridProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const filteredSources = useMemo(() => {
    if (selectedCategory === 'All') return sources;
    return sources.filter(
      (s) => s.id === 'all' || s.category.toLowerCase() === selectedCategory.toLowerCase()
    );
  }, [sources, selectedCategory]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    sources
      .filter((s) => s.id !== 'all')
      .forEach((s) => {
        if (s.category) set.add(s.category);
      });
    return ['All', ...Array.from(set)];
  }, [sources]);

  return (
    <div className="space-y-5 sm:space-y-7 pb-12">
      {/* Interactive Category Segmented Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar py-1.5 border-b border-stone-200/70 dark:border-stone-800">
        {categories.map((cat) => {
          const isActive = selectedCategory === cat;
          const count =
            cat === 'All'
              ? sources.filter((s) => s.id !== 'all').length
              : sources.filter((s) => s.id !== 'all' && s.category === cat).length;

          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 min-h-[36px] ${
                isActive
                  ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 shadow-sm'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800/70'
              }`}
            >
              <span>{cat}</span>
              <span className="text-[11px] opacity-70 tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>

      {/* 3-cards-per-row mobile grid, expanding to 4 columns on desktop */}
      <motion.div
        layout
        className="grid grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4 lg:gap-5"
      >
        <AnimatePresence mode="popLayout">
          {filteredSources.map((source, index) => (
            <SourceCard
              key={source.id}
              source={source}
              index={index}
            />
          ))}

          {/* API Diagnostics Card in grid */}
          {selectedCategory === 'All' && (
            <motion.div
              key="api-health-card"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Link
                href="/api-health"
                prefetch={false}
                className="group text-left relative rounded-2xl sm:rounded-3xl p-2.5 sm:p-5 border border-stone-800 bg-stone-900 text-white cursor-pointer transition-all duration-200 flex flex-col justify-between h-full min-h-[122px] sm:min-h-[210px] active:scale-[0.98] hover:bg-stone-800"
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-red-600/20 text-red-400 border border-red-500/30 flex items-center justify-center shrink-0">
                    <Activity className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <span className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/10 text-white group-hover:bg-red-600 transition-colors">
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="mt-2 sm:mt-4 w-full min-w-0">
                  <h3 className="text-[11px] sm:text-base lg:text-lg font-serif font-bold leading-snug line-clamp-2">
                    API Monitor
                  </h3>
                  <p className="hidden sm:block mt-0.5 text-xs text-stone-400 truncate">
                    Status Codes & Proxy Table
                  </p>
                </div>
                <div className="mt-1.5 sm:mt-4 pt-1.5 sm:pt-3 border-t border-stone-800 w-full text-[9px] sm:text-xs font-medium text-stone-400 truncate">
                  <span className="sm:hidden">Health · Proxy</span>
                  <span className="hidden sm:inline">Live Probe · All Endpoints</span>
                </div>
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
