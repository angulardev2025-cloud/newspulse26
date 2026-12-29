import type {
  NormalizedArticle,
  SourceHealthStatus,
  ApiErrorStage,
} from '@/lib/fetchers/wordpressCore';

export type { NormalizedArticle, SourceHealthStatus, ApiErrorStage };
export { ApiError } from '@/lib/fetchers/wordpressCore';

export interface NewsItem {
  name: string;
  url: string;
  image?: {
    thumbnail?: {
      contentUrl?: string;
    };
  };
  description: string;
  datePublished: string;
  provider: {
    name: string;
  }[];
  category?: string;
  content?: string;
}

export interface WordPressPost {
  id: number | string;
  date: string;
  link: string;
  title: {
    rendered: string;
  };
  excerpt: {
    rendered: string;
  };
  content?: {
    rendered: string;
  };
  _embedded?: {
    'wp:featuredmedia'?: Array<{
      source_url?: string;
    }>;
    author?: Array<{
      name?: string;
    }>;
    'wp:term'?: Array<Array<{ name?: string }>>;
  };
  author?: string;
  category?: string;
  sourceId?: string;
  sourceName?: string;
  language?: string;
  customSourceName?: string;
  customSourceId?: string;
  customSourceLogo?: string;
  customCategory?: string;
  customDomainBadge?: string;
}

export interface ApiErrorInfo {
  status: number | string;
  statusText?: string;
  message: string;
  endpoint?: string;
  method?: string;
  contentType?: string;
  stage?: ApiErrorStage;
  sourceId?: string;
  sourceName?: string;
  timestamp?: string;
  details?: string;
}