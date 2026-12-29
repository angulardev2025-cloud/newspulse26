'use client';

import React, { useState, useCallback } from 'react';
import {
  ExternalLink,
  Share2,
  Check,
  Bookmark,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { NormalizedArticle, ApiErrorInfo } from '@/components/data/newsTypes';
import { findNewsSource, getGoogleLogoUrl } from '@/components/data/newsSources';
import { isSafeHttpUrl } from '@/lib/fetchers/wordpressCore';
import { articleToWordPressPost } from '@/lib/fetchers/clientFetcher';
import ApiErrorBanner from '@/components/utility/apiErrorBanner';
import LogoSVG from '@/components/utility/logo';

interface ArticleGridProps {
  articles: NormalizedArticle[];
  loading: boolean;
  hasMore: boolean;
  error?: ApiErrorInfo | string | null;
  sourceName?: string;
  language?: 'kn' | 'en';
  currentPage: number;
  isBookmarked?: (identifier: string | number | undefined) => boolean;
  onToggleBookmark?: (article: NormalizedArticle) => void;
  onLoadMore: () => void;
  onRetry?: () => void;
}

const FALLBACK_GRADIENTS = [
  'from-stone-800 via-stone-700 to-stone-900',
  'from-red-900 via-stone-800 to-stone-950',
  'from-slate-800 via-stone-800 to-slate-950',
  'from-neutral-800 via-zinc-800 to-stone-950',
];

function formatDateChip(isoDate: string): string {
  if (!isoDate) return 'Recent';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return 'Recent';

  const now = Date.now();
  const diffMs = now - parsed.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin >= 0 && diffMin < 1) return 'Just now';
  if (diffMin >= 1 && diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs >= 1 && diffHrs < 24) return `${diffHrs}h ago`;

  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

function getGradientForKey(key: string): string {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash << 5) - hash + key.charCodeAt(i);
    hash |= 0;
  }
  return FALLBACK_GRADIENTS[Math.abs(hash) % FALLBACK_GRADIENTS.length];
}

interface CompactArticleCardProps {
  article: NormalizedArticle;
  index: number;
  saved: boolean;
  copied: boolean;
  onShare: (article: NormalizedArticle) => void;
  onToggleBookmark?: (article: NormalizedArticle) => void;
  language?: 'kn' | 'en';
}

const CompactArticleCard = React.memo(function CompactArticleCard({
  article,
  index,
  saved,
  copied,
  onShare,
  onToggleBookmark,
  language = 'en',
}: CompactArticleCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const safeImageUrl = article.imageUrl ? isSafeHttpUrl(article.imageUrl) : '';
  const showImage = Boolean(safeImageUrl) && !imgFailed;
  const safeArticleUrl = article.articleUrl ? isSafeHttpUrl(article.articleUrl) : '';
  const hasDescription = Boolean(article.description && article.description.trim().length > 0);
  const gradientClass = getGradientForKey(article.sourceName || article.id);
  const initials = (article.sourceName || 'NP').trim().slice(0, 2).toUpperCase();
  const dateLabel = formatDateChip(article.publishedAt);
  const showAuthor = Boolean(article.author && article.author.trim().length > 0);

  return (
    <div
      className="group relative flex flex-col h-full rounded-2xl overflow-hidden bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 hover:border-stone-400/70 dark:hover:border-stone-600 transition-colors duration-200 [content-visibility:auto]"
      style={{ containIntrinsicSize: 'auto 340px' }}
    >
      {/* Subtle desktop-only ambient hover sheen (disabled on mobile for 60fps scroll) */}
      <div
        aria-hidden="true"
        className="hidden sm:block pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-gradient-to-br from-red-500/[0.03] via-transparent to-stone-500/[0.04]"
      />

      {/* Fixed-height banner with React state gradient fallback */}
      <div className="relative h-36 min-[420px]:h-40 sm:h-44 w-full shrink-0 overflow-hidden bg-stone-200 dark:bg-stone-800">
        {showImage ? (
          <img
            src={safeImageUrl}
            alt={article.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 sm:group-hover:scale-[1.03]"
          />
        ) : (
          <div
            className={`h-full w-full bg-gradient-to-br ${gradientClass} flex items-center justify-center px-4`}
          >
            <span className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-white/25 select-none">
              {initials}
            </span>
          </div>
        )}

        {/* Measured contrast scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/45 pointer-events-none"
        />

        {/* Flex-based top overlay row so source badge & #number never collide */}
        <div className="absolute inset-x-0 top-0 p-2.5 flex items-center justify-between gap-2 min-w-0">
          <span className="min-w-0 flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-md bg-black/65 sm:backdrop-blur-sm text-white text-[11px] font-medium max-w-[80%]">
            <LogoSVG
              name={article.sourceName}
              logo={
                findNewsSource(article.sourceId)?.logo ||
                getGoogleLogoUrl(article.sourceName, article.articleUrl)
              }
              fallbackLogo={getGoogleLogoUrl(article.sourceName, article.articleUrl)}
              size="xs"
            />
            <span className="truncate">{article.sourceName}</span>
          </span>
          <span className="shrink-0 px-1.5 py-0.5 rounded-md bg-black/65 sm:backdrop-blur-sm text-white/95 text-[11px] font-mono tabular-nums font-medium">
            #{index + 1}
          </span>
        </div>

        {/* Bottom-right truncated category tag */}
        {article.category && (
          <div className="absolute bottom-2.5 right-2.5 left-2.5 flex justify-end pointer-events-none">
            <span className="max-w-[75%] truncate px-2 py-0.5 rounded-md bg-red-600/90 text-white text-[11px] font-medium">
              {article.category}
            </span>
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="flex flex-col flex-1 p-3.5 sm:p-4 gap-2 min-w-0">
        {/* Single-line meta row: date chip shrink-0 + optional author min-w-0 truncate */}
        <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 min-w-0">
          <span className="shrink-0 font-mono tabular-nums text-[11px] text-stone-700 dark:text-stone-300 font-medium">
            {dateLabel}
          </span>
          {showAuthor && (
            <>
              <span aria-hidden="true" className="shrink-0 text-stone-300 dark:text-stone-700">
                ·
              </span>
              <span className="min-w-0 truncate text-[12px]">
                {article.author}
              </span>
            </>
          )}
        </div>

        {/* Clickable headline */}
        {safeArticleUrl ? (
          <a
            href={safeArticleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-serif text-[15px] sm:text-base font-bold leading-snug text-stone-900 dark:text-stone-100 hover:text-red-600 dark:hover:text-red-400 transition-colors line-clamp-2 sm:line-clamp-3 break-words"
          >
            {article.title}
          </a>
        ) : (
          <h3 className="font-serif text-[15px] sm:text-base font-bold leading-snug text-stone-900 dark:text-stone-100 line-clamp-2 sm:line-clamp-3 break-words">
            {article.title}
          </h3>
        )}

        {/* Description rendered ONLY when non-empty (no blank gap) */}
        {hasDescription && (
          <p className="text-[13px] leading-relaxed text-stone-600 dark:text-stone-400 line-clamp-2 break-words">
            {article.description}
          </p>
        )}

        {/* Footer pinned to bottom for equal-height alignment */}
        <div className="mt-auto pt-3 border-t border-stone-100 dark:border-stone-800/80 flex items-center justify-between gap-2">
          {safeArticleUrl ? (
            <a
              href={safeArticleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
            >
              <span>{language === 'kn' ? 'ಸಂಪೂರ್ಣ ಓದಿ' : 'Read Story'}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          ) : (
            <span className="text-xs text-stone-400 dark:text-stone-500 whitespace-nowrap">
              No external link
            </span>
          )}

          <div className="flex items-center gap-1 shrink-0">
            {onToggleBookmark && (
              <button
                type="button"
                onClick={() => onToggleBookmark(article)}
                aria-label={saved ? 'Remove bookmark' : 'Save story'}
                title={saved ? 'Saved for offline reading' : 'Save story'}
                className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors ${
                  saved
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />
              </button>
            )}

            <button
              type="button"
              onClick={() => onShare(article)}
              aria-label={copied ? 'Link copied' : 'Share or copy link'}
              title={copied ? 'Copied!' : 'Share or copy story link'}
              className={`inline-flex items-center gap-1 px-2.5 h-9 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                copied
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                  : 'bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden min-[420px]:inline">Share</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

export default function ArticleGrid({
  articles,
  loading,
  hasMore,
  error,
  sourceName = 'NewsPulse',
  language = 'en',
  currentPage,
  isBookmarked,
  onToggleBookmark,
  onLoadMore,
  onRetry,
}: ArticleGridProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleShare = useCallback(async (article: NormalizedArticle) => {
    const shareUrl = article.articleUrl || (typeof window !== 'undefined' ? window.location.href : '');
    const key = `${article.sourceId}:${article.id}`;

    const copyFallback = () => {
      if (typeof navigator !== 'undefined' && navigator.clipboard && shareUrl) {
        navigator.clipboard.writeText(shareUrl).catch(() => {});
      }
      setCopiedId(key);
      setTimeout(() => {
        setCopiedId((curr) => (curr === key ? null : curr));
      }, 2200);
    };

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && shareUrl) {
      try {
        await navigator.share({
          title: article.title,
          text: article.description || article.title,
          url: shareUrl,
        });
        return;
      } catch {
        copyFallback();
        return;
      }
    }

    copyFallback();
  }, []);

  // Initial skeleton grid while page 1 loads
  if (loading && articles.length === 0) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 items-stretch">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="flex flex-col rounded-2xl overflow-hidden bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 animate-pulse"
          >
            <div className="h-36 min-[420px]:h-40 sm:h-44 w-full bg-stone-200 dark:bg-stone-800" />
            <div className="p-3.5 sm:p-4 space-y-2.5">
              <div className="h-3 w-1/3 rounded bg-stone-200 dark:bg-stone-800" />
              <div className="h-4 w-full rounded bg-stone-200 dark:bg-stone-800" />
              <div className="h-4 w-4/5 rounded bg-stone-200 dark:bg-stone-800" />
              <div className="h-3 w-full rounded bg-stone-100 dark:bg-stone-800/70" />
              <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex justify-between">
                <div className="h-4 w-20 rounded bg-stone-200 dark:bg-stone-800" />
                <div className="h-8 w-16 rounded-lg bg-stone-200 dark:bg-stone-800" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Clean "Unable to Connect to Server" error card when empty and errored
  if (!loading && articles.length === 0) {
    const errorObj: ApiErrorInfo = error
      ? typeof error === 'string'
        ? { status: 502, message: error, sourceName, timestamp: new Date().toISOString() }
        : { ...error, sourceName: error.sourceName || sourceName }
      : {
          status: 204,
          statusText: 'Empty Feed',
          message: `No stories are currently available from ${sourceName}.`,
          sourceName,
          timestamp: new Date().toISOString(),
        };

    return (
      <div className="max-w-xl mx-auto py-8">
        <ApiErrorBanner
          error={errorObj}
          onRetry={onRetry}
          title={
            error
              ? 'Unable to Connect to Server'
              : `No Stories Available from ${sourceName}`
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && (
        <ApiErrorBanner
          error={error}
          compact
          onRetry={onRetry}
          title="Unable to Connect to Server"
        />
      )}

      {/* Responsive compact card grid: 1 col mobile, 2 cols md+ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 items-stretch">
        {articles.map((article, index) => {
          const key = `${article.sourceId}:${article.id}`;
          const saved = isBookmarked
            ? isBookmarked(article.articleUrl || article.id)
            : false;

          return (
            <CompactArticleCard
              key={article.articleUrl || key}
              article={article}
              index={index}
              saved={saved}
              copied={copiedId === key}
              onShare={handleShare}
              onToggleBookmark={
                onToggleBookmark
                  ? (a) => {
                      // Ensure legacy bookmark store receives compatible shape via consumer
                      onToggleBookmark(a);
                    }
                  : undefined
              }
              language={language}
            />
          );
        })}
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 pb-8 border-t border-stone-200/80 dark:border-stone-800">
        <p className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
          Showing <span className="font-semibold text-stone-900 dark:text-stone-100">{articles.length}</span> stories · Page {currentPage}
        </p>

        <div className="flex items-center gap-2">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          )}

          {hasMore && (
            <button
              type="button"
              onClick={onLoadMore}
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Loading Page {currentPage + 1}...</span>
                </>
              ) : (
                <span>Load More</span>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export { articleToWordPressPost };
