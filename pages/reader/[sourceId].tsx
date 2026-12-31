import { useRouter } from 'next/router';
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import InshortsFeed from '@/components/news/inshortsFeed';
import ArticleGrid from '@/components/news/articleGrid';
import { newsSources, findNewsSource, getGoogleLogoUrl, NewsSource } from '@/components/data/newsSources';
import { useNewsFeed } from '@/lib/hooks/useNewsFeed';
import { ArrowLeft, LayoutGrid, Smartphone, RefreshCw } from 'lucide-react';
import { WordPressPost, NormalizedArticle } from '@/components/data/newsTypes';
import { articleToWordPressPost } from '@/lib/fetchers/clientFetcher';
import GoogleLoader from '@/components/utility/loader';
import Header from '@/components/header/header';
import Footer from '@/components/footer/footer';
import LogoSVG from '@/components/utility/logo';
import { useTheme } from '@/lib/context/ThemeContext';
import { useBookmarks } from '@/lib/context/BookmarkContext';

const allSource: NewsSource = {
  id: 'all',
  name: 'All Coastal & Kannada Feeds',
  sourceName: 'All Coastal & Kannada Feeds',
  kannadaName: 'ಎಲ್ಲಾ ಕರಾವಳಿ ಮತ್ತು ಕನ್ನಡ ಸುದ್ದಿ ಮೂಲಗಳು',
  endpoint: '',
  description: 'Combined live wire across all Coastal and Kannada API endpoints.',
  category: 'General',
  language: 'kn',
  type: 'wordpress',
  format: 'wp',
  needsProxy: true,
  health: 'unknown',
  logo: '/assets/aistudio/images_8efc4be7.png',
};

const HEALTH_LABELS: Record<string, string> = {
  working: 'Working',
  empty: 'Empty',
  error: 'Error',
  unknown: 'Idle',
};

export default function ReaderPage() {
  const router = useRouter();
  const sourceId = router.query.sourceId;
  const {
    articles,
    posts,
    loading,
    error,
    clearError,
    hasMore,
    currentPage,
    sourceStates,
    fetchMore,
  } = useNewsFeed();
  const { darkMode, setDarkMode } = useTheme();
  const { savedPosts, savedCount, isSaved, toggleBookmark, setSavedModalOpen } = useBookmarks();

  const [mounted, setMounted] = useState(false);
  const [selectedSource, setSelectedSource] = useState<NewsSource | null>(null);
  const [viewMode, setViewMode] = useState<'classic' | 'modern'>('classic');
  const [readerLayout, setReaderLayout] = useState<'grid' | 'swipe'>('grid');

  useEffect(() => {
    setMounted(true);
    try {
      const storedView = localStorage.getItem('news_view_mode') as 'classic' | 'modern';
      if (storedView === 'classic' || storedView === 'modern') setViewMode(storedView);
      const storedLayout = localStorage.getItem('news_reader_layout') as 'grid' | 'swipe';
      if (storedLayout === 'grid' || storedLayout === 'swipe') setReaderLayout(storedLayout);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (mounted && router.isReady && sourceId) {
      const srcId = Array.isArray(sourceId) ? sourceId[0] : sourceId;
      if (srcId === 'all') {
        const source = newsSources.find((s) => s.id === 'all') || allSource;
        setSelectedSource(source);
        fetchMore('all', '', 1, false);
      } else {
        const source = findNewsSource(srcId);
        if (source) {
          setSelectedSource(source);
          fetchMore(source.id, '', 1, false);
        } else {
          setSelectedSource(newsSources.find((s) => s.id === 'all') || allSource);
          fetchMore('all', '', 1, false);
        }
      }
    }
  }, [sourceId, router.isReady, fetchMore, mounted]);

  const handleToggleBookmarkPost = (post: WordPressPost) => {
    toggleBookmark(post);
  };

  const handleToggleBookmarkArticle = (article: NormalizedArticle) => {
    toggleBookmark(articleToWordPressPost(article));
  };

  const loadMore = () => {
    if (selectedSource && !loading) {
      fetchMore(selectedSource.id, '', currentPage + 1, true);
    }
  };

  const handleRetry = () => {
    if (selectedSource) {
      clearError();
      fetchMore(selectedSource.id, '', 1, false, true);
    }
  };

  const handleViewChange = (mode: 'classic' | 'modern') => {
    setViewMode(mode);
    if (typeof window !== 'undefined') {
      localStorage.setItem('news_view_mode', mode);
      router.push('/').catch(() => {});
    }
  };

  const handleLayoutChange = (layout: 'grid' | 'swipe') => {
    setReaderLayout(layout);
    try {
      localStorage.setItem('news_reader_layout', layout);
    } catch {
      // ignore
    }
  };

  if (!mounted || !router.isReady) {
    return (
      <div className="min-h-screen w-full bg-[#FBF9F5] dark:bg-stone-950 flex items-center justify-center">
        <GoogleLoader size="md" />
      </div>
    );
  }

  const runtimeState = selectedSource ? sourceStates[selectedSource.id] : undefined;
  const healthStatus = runtimeState?.health || selectedSource?.health || 'unknown';
  const articleCount = runtimeState?.articleCount ?? articles.length;
  const viaLabel = runtimeState?.lastVia;

  const breadcrumbs = [
    { label: 'Feeds', href: '/' },
    { label: selectedSource?.kannadaName || selectedSource?.sourceName || 'News Reader', isCurrent: true },
  ];

  return (
    <>
      <Head>
        <title>{selectedSource?.kannadaName || 'Reader'} — NewsPulse</title>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=0, viewport-fit=cover"
        />
      </Head>

      <div
        className={`w-full flex flex-col bg-[#FBF9F5] dark:bg-stone-950 text-stone-900 dark:text-stone-100 transition-colors duration-300 ${
          readerLayout === 'swipe' ? 'h-screen overflow-hidden' : 'min-h-screen'
        }`}
      >
        <Header
          darkMode={darkMode}
          setDarkMode={setDarkMode}
          savedCount={savedCount}
          onOpenSaved={() => setSavedModalOpen(true)}
          viewMode={viewMode}
          setViewMode={handleViewChange}
          breadcrumbs={breadcrumbs}
        />

        {readerLayout === 'swipe' ? (
          <div className="flex-1 min-h-0 relative overflow-hidden">
            {/* Floating layout switch & home button positioned above the sticky footer */}
            <div className="fixed bottom-16 bottom-safe mb-2 right-4 z-40 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => handleLayoutChange('grid')}
                className="p-3 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-full shadow-lg active:scale-95 transition-transform"
                aria-label="Switch to card grid view"
                title="Switch to card grid"
              >
                <LayoutGrid className="w-5 h-5" />
              </button>
              <Link
                href="/"
                className="p-3 bg-red-600 text-white rounded-full shadow-lg active:scale-95 transition-transform lg:hidden"
                aria-label="Back to home"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>
            </div>

            <InshortsFeed
              posts={posts}
              savedPosts={savedPosts}
              onToggleBookmark={handleToggleBookmarkPost}
              onLoadMore={loadMore}
              hasMore={hasMore}
              loadingMore={loading}
              error={error}
              onRetry={handleRetry}
              sourceName={selectedSource?.kannadaName || selectedSource?.sourceName}
              language={selectedSource?.language as 'kn' | 'en'}
            />
          </div>
        ) : (
          <main className="w-full max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-16 sm:pb-16 flex-1 block text-left items-stretch">
            {/* Reader Source Header & Controls */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 mb-5 border-b border-stone-200 dark:border-stone-800">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 mb-1.5 flex-wrap">
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1 hover:text-stone-900 dark:hover:text-stone-100 transition-colors whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>All Sources</span>
                  </Link>
                  <span aria-hidden="true">·</span>
                  <span>{selectedSource?.category || 'General'}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      healthStatus === 'working'
                        ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                        : healthStatus === 'error'
                        ? 'text-red-600 dark:text-red-400 font-medium'
                        : 'text-stone-500 dark:text-stone-400'
                    }
                  >
                    {HEALTH_LABELS[healthStatus] || 'Idle'}
                  </span>
                  {articleCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{articleCount} loaded</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Page {currentPage}</span>
                  {viaLabel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{viaLabel}</span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-3 min-w-0">
                  {selectedSource && (
                    <LogoSVG
                      name={selectedSource.kannadaName || selectedSource.sourceName}
                      logo={selectedSource.logo}
                      fallbackLogo={
                        selectedSource.id === 'all'
                          ? undefined
                          : getGoogleLogoUrl(selectedSource.name, selectedSource.endpoint)
                      }
                      compact
                    />
                  )}
                  <div className="min-w-0">
                    <h1 className="text-2xl sm:text-3xl font-serif font-bold tracking-tight text-stone-900 dark:text-stone-100 truncate">
                      {selectedSource?.kannadaName || selectedSource?.sourceName || 'News Reader'}
                    </h1>
                    {selectedSource?.sourceName &&
                      selectedSource.sourceName !== selectedSource.kannadaName && (
                        <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                          {selectedSource.sourceName}
                        </p>
                      )}
                  </div>
                </div>
              </div>

              {/* Layout Toggle + Refresh */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-1 p-1 bg-stone-200/70 dark:bg-stone-900 rounded-lg border border-stone-200 dark:border-stone-800">
                  <button
                    type="button"
                    onClick={() => handleLayoutChange('grid')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-sm whitespace-nowrap"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Cards</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLayoutChange('swipe')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 whitespace-nowrap"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Swipe</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleRetry}
                  disabled={loading}
                  aria-label="Refresh feed"
                  title="Refresh feed"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            <ArticleGrid
              articles={articles}
              loading={loading}
              hasMore={hasMore}
              error={error}
              sourceName={selectedSource?.kannadaName || selectedSource?.sourceName}
              language={selectedSource?.language as 'kn' | 'en'}
              currentPage={currentPage}
              isBookmarked={isSaved}
              onToggleBookmark={handleToggleBookmarkArticle}
              onLoadMore={loadMore}
              onRetry={handleRetry}
            />
          </main>
        )}

        <Footer />
      </div>
    </>
  );
}
