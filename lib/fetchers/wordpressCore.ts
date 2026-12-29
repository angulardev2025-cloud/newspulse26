export type SourceHealthStatus = 'unknown' | 'working' | 'error' | 'empty';

export type ApiErrorStage = 'config' | 'proxy' | 'direct' | 'normalize' | 'upstream';

export interface ApiErrorDetails {
  message: string;
  status: number;
  endpoint: string;
  method?: string;
  contentType?: string;
  details?: string;
  stage?: ApiErrorStage;
}

export class ApiError extends Error {
  status: number;
  endpoint: string;
  method: string;
  contentType: string;
  details?: string;
  stage: ApiErrorStage;

  constructor(params: ApiErrorDetails) {
    super(params.message);
    this.name = 'ApiError';
    this.status = params.status;
    this.endpoint = params.endpoint;
    this.method = params.method || 'GET';
    this.contentType = params.contentType || '';
    this.details = params.details;
    this.stage = params.stage || 'upstream';
    Object.setPrototypeOf(this, ApiError.prototype);
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      status: this.status,
      endpoint: this.endpoint,
      method: this.method,
      contentType: this.contentType,
      details: this.details,
      stage: this.stage,
    };
  }
}

export interface NormalizedArticle {
  id: string;
  title: string;
  description: string;
  imageUrl?: string;
  author: string;
  category: string;
  publishedAt: string;
  articleUrl: string;
  sourceId: string;
  sourceName: string;
  language: string;
}

export interface SourceNormalizationContext {
  sourceId: string;
  sourceName: string;
  language: string;
  endpoint?: string;
  fallbackCategory?: string;
}

export interface NormalizeWpEndpointOptions {
  page?: number;
  perPage?: number;
  orderby?: string;
  order?: string;
}

const WP_POSTS_REGEX = /\/wp-json\/wp\/v2\/posts/i;
const WP_JSON_REGEX = /\/wp-json\//i;

export function isWordPressPostsEndpoint(endpoint: string): boolean {
  return Boolean(endpoint && WP_POSTS_REGEX.test(endpoint));
}

export function isWordPressJsonEndpoint(endpoint: string): boolean {
  return Boolean(endpoint && WP_JSON_REGEX.test(endpoint));
}

export function isSafeHttpUrl(rawUrl: unknown): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function isHtmlPayload(contentType: string, body: string): boolean {
  const ct = (contentType || '').toLowerCase();
  if (ct.includes('text/html') || ct.includes('application/xhtml+xml')) {
    return true;
  }
  const head = (body || '').trimStart().slice(0, 256).toLowerCase();
  return (
    head.startsWith('<!doctype html') ||
    head.startsWith('<html') ||
    head.includes('<head>') && head.includes('<body')
  );
}

/**
 * Normalizes a WordPress REST endpoint:
 * - Automatically appends `_embed` if the URL contains `/wp-json/wp/v2/posts` and lacks `_embed`.
 * - Sets `page`, `per_page=10`, and defaults `orderby=date` & `order=desc` if not already set.
 */
export function normalizeWpEndpoint(
  endpoint: string,
  options: NormalizeWpEndpointOptions = {}
): string {
  const { page = 1, perPage = 10, orderby = 'date', order = 'desc' } = options;
  if (!endpoint || typeof endpoint !== 'string') return endpoint;
  if (!isWordPressPostsEndpoint(endpoint)) return endpoint;

  try {
    const parsed = new URL(endpoint);
    const hasEmbed = Array.from(parsed.searchParams.keys()).some(
      (k) => k.toLowerCase() === '_embed'
    );

    parsed.searchParams.set('page', String(Math.max(1, page)));
    parsed.searchParams.set('per_page', String(Math.max(1, perPage)));
    if (!parsed.searchParams.has('orderby')) {
      parsed.searchParams.set('orderby', orderby);
    }
    if (!parsed.searchParams.has('order')) {
      parsed.searchParams.set('order', order);
    }

    let result = parsed.toString();
    // Preserve bare `?_embed` / `&_embed` flag cleanly without redundant `=`
    result = result.replace(/([?&])_embed=(?=&|$)/i, '$1_embed');
    if (!hasEmbed) {
      result += result.includes('?') ? '&_embed' : '?_embed';
    }
    return result;
  } catch {
    let url = endpoint;
    const hasQuery = url.includes('?');
    if (!/[?&]_embed(?:[=&]|$)/i.test(url)) {
      url += hasQuery ? '&_embed' : '?_embed';
    }
    const setParam = (input: string, key: string, value: string, overwrite: boolean): string => {
      const regex = new RegExp(`([?&])${key}=[^&]*`, 'i');
      if (regex.test(input)) {
        return overwrite ? input.replace(regex, `$1${key}=${encodeURIComponent(value)}`) : input;
      }
      return `${input}${input.includes('?') ? '&' : '?'}${key}=${encodeURIComponent(value)}`;
    };
    url = setParam(url, 'page', String(Math.max(1, page)), true);
    url = setParam(url, 'per_page', String(Math.max(1, perPage)), true);
    url = setParam(url, 'orderby', orderby, false);
    url = setParam(url, 'order', order, false);
    return url;
  }
}

export function stripEmbedParam(endpoint: string): string {
  try {
    const parsed = new URL(endpoint);
    const keysToDelete: string[] = [];
    parsed.searchParams.forEach((_val, key) => {
      if (key.toLowerCase() === '_embed') keysToDelete.push(key);
    });
    keysToDelete.forEach((key) => parsed.searchParams.delete(key));
    return parsed.toString();
  } catch {
    return endpoint
      .replace(/([?&])_embed(?:=[^&]*)?(&?)/i, (_m, sep, trailing) => {
        if (sep === '?' && trailing === '&') return '?';
        if (sep === '&' && trailing === '&') return '&';
        return '';
      })
      .replace(/[?&]$/, '');
  }
}

const NAMED_HTML_ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  hellip: '...',
  mdash: '\u2014',
  ndash: '\u2013',
  rsquo: '\u2019',
  lsquo: '\u2018',
  rdquo: '\u201D',
  ldquo: '\u201C',
  copy: '\u00A9',
  reg: '\u00AE',
  trade: '\u2122',
};

function decodeHtmlEntitiesRegex(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&([a-z]+);/gi, (match, name) => {
      const lower = name.toLowerCase();
      return lower in NAMED_HTML_ENTITIES ? NAMED_HTML_ENTITIES[lower] : match;
    });
}

/**
 * Extracts HTML-decoded, script/style-stripped plain text using DOMParser
 * when in a browser environment, with regex entity fallback for SSR/Node.
 */
export function extractPlainText(input: unknown): string {
  if (!input || typeof input !== 'string') return '';

  const preStripped = input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
    .replace(/<(script|style|noscript|iframe|object|embed)[^>]*>[\s\S]*?<\/\1>/gi, ' ');

  if (typeof window !== 'undefined' && typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(preStripped, 'text/html');
      doc
        .querySelectorAll('script, style, noscript, iframe, object, embed')
        .forEach((node) => node.remove());
      const rawText = doc.body?.textContent || '';
      const decoded = decodeHtmlEntitiesRegex(rawText);
      return decoded.replace(/\s+/g, ' ').trim();
    } catch {
      // Fall through to regex fallback
    }
  }

  return decodeHtmlEntitiesRegex(
    preStripped.replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveCandidateUrl(candidate: unknown, origin?: string): string {
  if (!candidate || typeof candidate !== 'string') return '';
  const trimmed = candidate.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('//')) {
    return isSafeHttpUrl(`https:${trimmed}`);
  }
  if (trimmed.startsWith('/') && origin) {
    return isSafeHttpUrl(`${origin}${trimmed}`);
  }
  return isSafeHttpUrl(trimmed);
}

function getOrigin(url?: string): string {
  if (!url) return '';
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

export function normalizePublishedAt(dateGmt?: unknown, dateLocal?: unknown): string {
  const candidates: string[] = [];
  if (typeof dateGmt === 'string' && dateGmt.trim()) {
    const raw = dateGmt.trim();
    const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
    const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T');
    candidates.push(hasTz ? normalized : `${normalized}Z`);
  }
  if (typeof dateLocal === 'string' && dateLocal.trim()) {
    candidates.push(dateLocal.trim());
  }

  for (const candidate of candidates) {
    const parsed = new Date(candidate);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  return new Date().toISOString();
}

export function extractWpImageUrl(item: any, origin?: string): string | undefined {
  const candidates: unknown[] = [
    item?._embedded?.['wp:featuredmedia']?.[0]?.source_url,
    item?.spectra_blocks_featured_image_url?.full?.url,
    item?.spectra_blocks_featured_image_url?.large?.url,
    item?.featured_image_src,
    item?.featured_image_url,
    item?.featured_image_link,
    item?.jetpack_featured_media_url,
    item?.yoast_head_json?.og_image?.[0]?.url,
  ];

  for (const candidate of candidates) {
    const valid = resolveCandidateUrl(candidate, origin);
    if (valid) return valid;
  }
  return undefined;
}

export function dedupeAndSortArticles(articles: NormalizedArticle[]): NormalizedArticle[] {
  const seen = new Set<string>();
  const deduped: NormalizedArticle[] = [];

  for (const article of articles) {
    const key = article.articleUrl || `${article.sourceId}:${article.id}`;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push(article);
  }

  return deduped.sort((a, b) => {
    const timeA = new Date(a.publishedAt).getTime() || 0;
    const timeB = new Date(b.publishedAt).getTime() || 0;
    return timeB - timeA;
  });
}

/**
 * Normalizes a WordPress REST API response payload (`wp-json/wp/v2/posts`)
 * into a deduplicated, newest-first array of `NormalizedArticle`.
 * Accepts either a raw array or an object containing `data`, `posts`, or `items`.
 */
export function normalizeWordPress(
  payload: unknown,
  context: SourceNormalizationContext
): NormalizedArticle[] {
  const endpoint = context.endpoint || '';
  let parsedPayload = payload;

  if (typeof parsedPayload === 'string') {
    const trimmed = parsedPayload.trim();
    if (isHtmlPayload('', trimmed)) {
      throw new ApiError({
        message: 'Upstream WordPress endpoint returned an HTML block page',
        status: 502,
        endpoint,
        method: 'GET',
        contentType: 'text/html',
        stage: 'normalize',
        details: trimmed.slice(0, 300),
      });
    }
    try {
      parsedPayload = JSON.parse(trimmed);
    } catch (err: any) {
      throw new ApiError({
        message: 'Invalid JSON returned from WordPress endpoint',
        status: 502,
        endpoint,
        method: 'GET',
        contentType: 'text/plain',
        stage: 'normalize',
        details: err?.message || trimmed.slice(0, 300),
      });
    }
  }

  let items: unknown[] | null = null;
  if (Array.isArray(parsedPayload)) {
    items = parsedPayload;
  } else if (parsedPayload && typeof parsedPayload === 'object') {
    const obj = parsedPayload as Record<string, unknown>;
    if (Array.isArray(obj.data)) items = obj.data;
    else if (Array.isArray(obj.posts)) items = obj.posts;
    else if (Array.isArray(obj.items)) items = obj.items;
  }

  if (!items) {
    throw new ApiError({
      message: 'Unexpected WordPress response shape: expected array or { data | posts | items }',
      status: 502,
      endpoint,
      method: 'GET',
      contentType: 'application/json',
      stage: 'normalize',
      details:
        parsedPayload && typeof parsedPayload === 'object'
          ? JSON.stringify(parsedPayload).slice(0, 400)
          : String(parsedPayload).slice(0, 400),
    });
  }

  const origin = getOrigin(endpoint);

  const normalized: NormalizedArticle[] = items
    .map((raw): NormalizedArticle | null => {
      if (!raw || typeof raw !== 'object') return null;
      const item = raw as any;

      const id =
        item.id !== undefined && item.id !== null
          ? String(item.id)
          : String(item.slug || item.link || '');
      if (!id) return null;

      const rawTitle =
        typeof item.title === 'object' && item.title !== null
          ? item.title.rendered
          : item.title;
      const title = extractPlainText(rawTitle) || 'Untitled Story';

      const rawExcerpt =
        typeof item.excerpt === 'object' && item.excerpt !== null
          ? item.excerpt.rendered
          : item.excerpt;
      const rawContent =
        typeof item.content === 'object' && item.content !== null
          ? item.content.rendered
          : item.content;
      const description = extractPlainText(rawExcerpt || rawContent || '');

      const imageUrl = extractWpImageUrl(item, origin);

      const authorRaw =
        item._embedded?.author?.[0]?.name ||
        item.spectra_blocks_author_info?.display_name ||
        'Staff Reporter';
      const author = extractPlainText(authorRaw) || 'Staff Reporter';

      const termList = item._embedded?.['wp:term']?.[0];
      const categoryRaw = Array.isArray(termList)
        ? termList
            .map((t: any) => extractPlainText(t?.name || ''))
            .filter(Boolean)
            .join(', ')
        : '';
      const category = categoryRaw || context.fallbackCategory || 'News';

      const publishedAt = normalizePublishedAt(item.date_gmt, item.date);
      const articleUrl = resolveCandidateUrl(item.link, origin) || '';

      return {
        id,
        title,
        description,
        imageUrl,
        author,
        category,
        publishedAt,
        articleUrl,
        sourceId: context.sourceId,
        sourceName: context.sourceName,
        language: context.language,
      };
    })
    .filter((a): a is NormalizedArticle => Boolean(a));

  return dedupeAndSortArticles(normalized);
}

/**
 * Generates a deterministic numeric ID for compatibility with legacy WordPressPost consumers.
 */
export function stableNumericId(input: string | number | undefined): number {
  if (typeof input === 'number' && !Number.isNaN(input)) return input;
  const str = String(input || '');
  if (/^\d+$/.test(str)) {
    const parsed = parseInt(str, 10);
    if (Number.isSafeInteger(parsed)) return parsed;
  }
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) || 1;
}

/**
 * Creates an AbortSignal timeout compatible with Node 18+/22+ and modern browsers.
 */
export function createTimeoutSignal(timeoutMs: number): AbortSignal {
  if (typeof AbortSignal !== 'undefined' && typeof (AbortSignal as any).timeout === 'function') {
    return (AbortSignal as any).timeout(timeoutMs);
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(new Error(`Request timed out after ${timeoutMs}ms`)), timeoutMs);
  return controller.signal;
}
