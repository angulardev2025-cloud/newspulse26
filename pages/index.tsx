import Head from 'next/head';
import Link from 'next/link';
import React, { useEffect, useState, useMemo } from 'react';
import Footer from '@/components/footer/footer';
import Search from '@/components/search/search';
import Header from '@/components/header/header';
import ArticleModal from '@/components/news/articleModal';
import { useDebounce } from '@/components/utility/useDebounce';
import { OfflineIndicator } from '@/components/utility/pwaInstall';
import { readableNewsSources, getGoogleLogoUrl } from '@/components/data/newsSources';
import { useNewsFeed } from '@/lib/hooks/useNewsFeed';
import LogoSVG from '@/components/utility/logo';
import { Shuffle, ArrowRight, Activity } from 'lucide-react';
import { NewsItem } from '@/components/data/newsTypes';
import ModernSourceGrid from '@/components/news/modernSourceGrid';
import ApiErrorBanner from '@/components/utility/apiErrorBanner';

import { useTheme } from '@/lib/context/ThemeContext';
import { useBookmarks } from '@/lib/context/BookmarkContext';

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const { darkMode, setDarkMode } = useTheme();
  const { savedCount, isSaved, toggleBookmark, setSavedModalOpen } = useBookmarks();
  const { error, clearError, fetchMore } = useNewsFeed();
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedQuery = useDebounce(searchQuery, 300);
  const [selectedArticle, setSelectedArticle] = useState<NewsItem | null>(null);
  const [viewMode, setViewMode] = useState<'classic' | 'modern'>('classic');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [activeLang, setActiveLang] = useState<'all' | 'kn' | 'en'>('all');

  useEffect(() => {
    setMounted(true);
    try {
      const storedView = localStorage.getItem('news_view_mode') as 'classic' | 'modern';
      if (storedView === 'classic' || storedView === 'modern') setViewMode(storedView);
    } catch (e) {
      console.error('Failed to load view mode:', e);
    }
  }, []);

  useEffect(() => {
    if (mounted) {
      localStorage.setItem('news_view_mode', viewMode);
    }
  }, [viewMode, mounted]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    readableNewsSources
      .filter((s) => s.id !== 'all')
      .forEach((s) => {
        if (s.category) set.add(s.category);
      });
    return ['All', ...Array.from(set)];
  }, []);

  const filteredSources = useMemo(() => {
    const query = debouncedQuery.toLowerCase().trim();
    return readableNewsSources.filter((s) => {
      if (s.id === 'all') return true;
      const matchesQuery =
        !query ||
        s.name.toLowerCase().includes(query) ||
        s.kannadaName.toLowerCase().includes(query) ||
        s.category.toLowerCase().includes(query) ||
        s.id.toLowerCase().includes(query);

      const matchesCategory =
        activeCategory === 'All' || s.category.toLowerCase() === activeCategory.toLowerCase();

      const matchesLang = activeLang === 'all' || s.language === activeLang;

      return matchesQuery && matchesCategory && matchesLang;
    });
  }, [debouncedQuery, activeCategory, activeLang]);

  const individualSources = useMemo(
    () => filteredSources.filter((s) => s.id !== 'all'),
    [filteredSources]
  );

  const showSpotlightCards =
    !debouncedQuery.trim() && activeCategory === 'All' && activeLang === 'all';

  return (
    <>
      <Head>
        <title>NewsPulse: Coastal & Kannada News</title>
        <meta
          name="description"
          content="Premium Inshorts-style news reader for Coastal Karnataka and Kannada news."
        />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=0, viewport-fit=cover"
        />
      </Head>

      <div className="min-h-screen bg-[#FBF9F5] dark:bg-stone-950 text-stone-900 dark:text-stone-100 font-sans transition-colors duration-300 flex flex-col">
        <Header
          darkMode={darkMode}
          setDarkMode={setDarkMode}
          savedCount={savedCount}
          onOpenSaved={() => setSavedModalOpen(true)}
          viewMode={viewMode}
          setViewMode={setViewMode}
          breadcrumbs={[
            {
              label: viewMode === 'modern' ? 'Modern Wire' : 'Classic Wire',
              isCurrent: true,
            },
          ]}
        />

        <main className="w-full max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-16 sm:pb-16 flex-1 block text-left items-stretch">
          {/* Editorial Masthead */}
          <section className="text-center max-w-3xl mx-auto mb-6 sm:mb-10">
            <p className="text-[11px] sm:text-xs font-medium uppercase tracking-widest text-stone-500 dark:text-stone-400 mb-2">
              Coastal Karnataka · Kannada & Market Wire
            </p>
            <h1 className="inline-flex items-start justify-center gap-2 text-4xl sm:text-6xl font-serif font-black tracking-tight text-stone-900 dark:text-stone-100 text-balance">
              <span>ಸುದ್ದಿ ಪಲ್ಸ್</span>
              <span className="mt-1 sm:mt-2 px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-xs font-mono font-bold uppercase tracking-wider leading-none rounded bg-red-600/10 dark:bg-red-500/15 text-red-700 dark:text-red-400 border border-red-200/80 dark:border-red-500/30">
                v3
              </span>
            </h1>
            <p className="text-stone-600 dark:text-stone-400 text-sm sm:text-base mt-2.5 max-w-xl mx-auto leading-relaxed">
              {individualSources.length} curated regional, finance, sports, and tech editions in instant Inshorts cards.
            </p>

            <div className="mt-5 sm:mt-7 max-w-xl mx-auto">
              <Search searchQuery={searchQuery} setSearchQuery={setSearchQuery} />
            </div>
          </section>

          {error && (
            <div className="mb-6">
              <ApiErrorBanner
                error={error}
                onRetry={() => fetchMore('all', searchQuery, 1, false)}
                onDismiss={clearError}
                title="Live News API Status Warning"
              />
            </div>
          )}

          {viewMode === 'modern' ? (
            <ModernSourceGrid sources={filteredSources} />
          ) : (
            <div className="space-y-4 sm:space-y-6 pb-4">
              {/* Interactive Filter Controls Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-stone-200/80 dark:border-stone-800">
                <div className="flex items-center gap-1 overflow-x-auto hide-scrollbar py-0.5">
                  {categories.map((cat) => {
                    const isActive = activeCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setActiveCategory(cat)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors min-h-[36px] ${
                          isActive
                            ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                            : 'text-stone-600 dark:text-stone-400 hover:bg-stone-200/60 dark:hover:bg-stone-800/70'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>

                {/* Language Switcher */}
                <div className="flex items-center gap-1 p-1 bg-stone-200/60 dark:bg-stone-900 rounded-lg self-start sm:self-auto shrink-0 border border-stone-200/80 dark:border-stone-800">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'kn', label: 'Kannada' },
                      { id: 'en', label: 'English' },
                    ] as const
                  ).map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => setActiveLang(lang.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                        activeLang === lang.id
                          ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-sm'
                          : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3 Cards Per Row in Mobile View (grid-cols-3) -> 4 Columns on Desktop (lg:grid-cols-4) */}
              <div className="grid grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4 lg:gap-5">
                {/* Featured Spotlight 1: Remix All News */}
                {showSpotlightCards && (
                  <Link
                    href="/reader/all"
                    prefetch={false}
                    className="group text-left p-2.5 sm:p-5 bg-red-600 hover:bg-red-700 text-white rounded-2xl sm:rounded-3xl border border-red-500 cursor-pointer transition-all duration-200 flex flex-col justify-between min-h-[122px] sm:min-h-[210px] shadow-md active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                  >
                    <div className="flex items-start justify-between gap-2 w-full">
                      <div className="sm:p-2 sm:bg-white/15 rounded-xl shrink-0">
                        <LogoSVG name="ALL" logo="/assets/aistudio/images_8efc4be7.png" compact />
                      </div>
                      <span className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/20 text-white group-hover:bg-white group-hover:text-red-600 transition-colors">
                        <Shuffle className="w-3.5 h-3.5" />
                      </span>
                    </div>

                    <div className="mt-2 sm:mt-4 w-full min-w-0">
                      <h3 className="text-[11px] sm:text-base lg:text-lg font-serif font-bold leading-snug line-clamp-2 text-white">
                        Remix All
                      </h3>
                      <p className="hidden sm:block text-xs text-white/80 mt-1 line-clamp-2 leading-relaxed">
                        Combined live feed sorted by publish timestamp across all active sources.
                      </p>
                    </div>

                    <div className="mt-1.5 sm:mt-4 pt-1.5 sm:pt-3 border-t border-white/20 w-full flex items-center justify-between text-[9px] sm:text-xs font-medium text-white/85 truncate">
                      <span className="truncate sm:hidden">All · Live</span>
                      <span className="hidden sm:inline truncate">Multi-Wire Remix</span>
                      <ArrowRight className="hidden sm:block w-3.5 h-3.5 shrink-0" />
                    </div>
                  </Link>
                )}

                {/* Featured Spotlight 2: API Health Diagnostics */}
                {showSpotlightCards && (
                  <Link
                    href="/api-health"
                    prefetch={false}
                    className="group text-left p-2.5 sm:p-5 bg-stone-900 hover:bg-stone-800 text-white rounded-2xl sm:rounded-3xl border border-stone-800 cursor-pointer transition-all duration-200 flex flex-col justify-between min-h-[122px] sm:min-h-[210px] shadow-md active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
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
                      <h3 className="text-[11px] sm:text-base lg:text-lg font-serif font-bold leading-snug line-clamp-2 text-white">
                        API Monitor
                      </h3>
                      <p className="hidden sm:block text-xs text-stone-400 mt-1 line-clamp-2 leading-relaxed">
                        Sequential endpoint probe, HTTP status codes, and resilient proxy fallback.
                      </p>
                    </div>

                    <div className="mt-1.5 sm:mt-4 pt-1.5 sm:pt-3 border-t border-stone-800 w-full flex items-center justify-between text-[9px] sm:text-xs font-medium text-stone-400 truncate">
                      <span className="truncate sm:hidden">Status · Proxy</span>
                      <span className="hidden sm:inline truncate">Live Health Table</span>
                      <ArrowRight className="hidden sm:block w-3.5 h-3.5 shrink-0" />
                    </div>
                  </Link>
                )}

                {/* Publisher Feed Cards */}
                {individualSources.map((source) => {
                  const shortLang = source.language === 'kn' ? 'KN' : 'EN';
                  const fullLang = source.language === 'kn' ? 'Kannada' : 'English';

                  return (
                    <Link
                      key={source.id}
                      href={`/reader/${source.id}`}
                      prefetch={false}
                      className="group text-left p-2.5 sm:p-5 bg-white dark:bg-stone-900 rounded-2xl sm:rounded-3xl border border-stone-200/90 dark:border-stone-800 cursor-pointer hover:border-red-500/50 hover:shadow-lg transition-all duration-200 flex flex-col justify-between min-h-[122px] sm:min-h-[210px] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                    >
                      <div className="flex items-start justify-between gap-2 w-full">
                        <div className="rounded-xl sm:p-2 sm:bg-stone-50 sm:dark:bg-stone-800/60 group-hover:scale-105 transition-transform duration-200 shrink-0">
                          <LogoSVG
                            name={source.kannadaName}
                            logo={source.logo}
                            fallbackLogo={getGoogleLogoUrl(source.name, source.endpoint)}
                            compact
                          />
                        </div>

                        <span className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400 group-hover:bg-red-600 group-hover:text-white transition-colors">
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>

                      <div className="mt-2 sm:mt-4 w-full min-w-0">
                        <h3 className="text-[11px] sm:text-base lg:text-lg font-serif font-bold leading-snug line-clamp-2 text-stone-900 dark:text-stone-100 group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
                          {source.kannadaName}
                        </h3>
                        <p className="hidden sm:block text-xs text-stone-500 dark:text-stone-400 mt-0.5 font-medium truncate">
                          {source.name}
                        </p>
                      </div>

                      <div className="mt-1.5 sm:mt-4 pt-1.5 sm:pt-3 border-t border-stone-100 dark:border-stone-800/70 w-full flex items-center justify-between gap-1 text-[9px] sm:text-xs font-medium text-stone-500 dark:text-stone-400 truncate">
                        <span className="truncate sm:hidden">
                          {source.category} · {shortLang}
                        </span>
                        <span className="hidden sm:inline truncate">
                          {source.category} · {fullLang}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>

              {individualSources.length === 0 && (
                <div className="text-center py-12 bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800">
                  <p className="text-sm font-medium text-stone-600 dark:text-stone-400">
                    No news sources match your filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setActiveCategory('All');
                      setActiveLang('all');
                    }}
                    className="mt-3 px-4 py-2 bg-red-600 text-white rounded-xl text-xs font-bold hover:bg-red-700 transition-colors"
                  >
                    Reset Filters
                  </button>
                </div>
              )}
            </div>
          )}
        </main>

        <ArticleModal
          article={selectedArticle}
          onClose={() => setSelectedArticle(null)}
          isBookmarked={
            selectedArticle ? isSaved(selectedArticle.url || selectedArticle.name) : false
          }
          onToggleBookmark={(art) => {
            toggleBookmark(art);
          }}
        />
        <OfflineIndicator />
        <Footer />
      </div>
    </>
  );
}