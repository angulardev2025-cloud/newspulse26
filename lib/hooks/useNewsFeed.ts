import { useState, useCallback } from 'react';
import { fetchNewsFeed } from '@/services/newsService';
import {
  WordPressPost,
  ApiErrorInfo,
  NormalizedArticle,
  SourceHealthStatus,
} from '@/components/data/newsTypes';
import { dedupeAndSortArticles } from '@/lib/fetchers/wordpressCore';
import { articleToWordPressPost } from '@/lib/fetchers/clientFetcher';

export interface SourceRuntimeState {
  health: SourceHealthStatus;
  articleCount: number;
  currentPage: number;
  lastVia?: 'proxy' | 'direct' | 'aggregate' | 'cache';
  lastEndpoint?: string;
}

const PER_PAGE = 10;

export const useNewsFeed = () => {
  const [articles, setArticles] = useState<NormalizedArticle[]>([]);
  const [posts, setPosts] = useState<WordPressPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiErrorInfo | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [sourceStates, setSourceStates] = useState<Record<string, SourceRuntimeState>>({});

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const updateSourceState = useCallback(
    (sourceId: string, patch: Partial<SourceRuntimeState>) => {
      setSourceStates((prev) => {
        const existing = prev[sourceId] || {
          health: 'unknown' as SourceHealthStatus,
          articleCount: 0,
          currentPage: 1,
        };
        return {
          ...prev,
          [sourceId]: {
            ...existing,
            ...patch,
          },
        };
      });
    },
    []
  );

  const fetchMore = useCallback(
    async (
      sourceId: string,
      searchQuery: string = '',
      page: number = 1,
      append: boolean = false,
      forceRefresh: boolean = false
    ) => {
      setLoading(true);
      setError(null);

      try {
        const result = await fetchNewsFeed(sourceId, searchQuery, page, forceRefresh, PER_PAGE);
        const incoming = result.articles || [];

        if (result.error) {
          setError(result.error);
        }

        if (incoming.length === 0) {
          setHasMore(false);
          if (!append) {
            setArticles([]);
            setPosts([]);
            updateSourceState(sourceId, {
              health: result.error ? 'error' : 'empty',
              articleCount: 0,
              currentPage: page,
              lastVia: result.via,
              lastEndpoint: result.endpoint,
            });
            if (!result.error) {
              setError({
                status: 204,
                statusText: 'Empty Feed',
                message: `No news stories returned for source "${sourceId}".`,
                endpoint: result.endpoint || `/api/posts?source=${sourceId}&page=${page}`,
                sourceId,
                stage: 'upstream',
                timestamp: new Date().toISOString(),
              });
            }
          } else {
            updateSourceState(sourceId, {
              currentPage: page,
              lastVia: result.via,
              lastEndpoint: result.endpoint,
            });
          }
          return;
        }

        setCurrentPage(page);
        setHasMore(incoming.length >= PER_PAGE || sourceId === 'all');

        setArticles((prev) => {
          const merged = append ? dedupeAndSortArticles([...prev, ...incoming]) : incoming;
          setPosts(merged.map(articleToWordPressPost));
          updateSourceState(sourceId, {
            health: result.error ? 'error' : 'working',
            articleCount: merged.length,
            currentPage: page,
            lastVia: result.via,
            lastEndpoint: result.endpoint,
          });
          return merged;
        });
      } catch (err: any) {
        setError({
          status: 500,
          statusText: 'Internal Error',
          message: err?.message || 'An unexpected exception occurred while fetching news API.',
          endpoint: `/api/posts?source=${sourceId}&page=${page}`,
          sourceId,
          stage: 'upstream',
          timestamp: new Date().toISOString(),
        });
        setHasMore(false);
        updateSourceState(sourceId, {
          health: 'error',
          currentPage: page,
        });
      } finally {
        setLoading(false);
      }
    },
    [updateSourceState]
  );

  return {
    articles,
    posts,
    loading,
    error,
    setError,
    clearError,
    hasMore,
    currentPage,
    sourceStates,
    fetchMore,
    setPosts,
    setArticles,
  };
};
