import { NewsSourceFormat } from '@/components/data/newsSources';
import {
  ApiError,
  extractPlainText,
  isHtmlPayload,
  isSafeHttpUrl,
  isWordPressPostsEndpoint,
  normalizePublishedAt,
  normalizeWpEndpoint,
  stableNumericId,
} from './wordpressCore';

export interface NormalizedPost {
  id: number | string;
  date: string;
  link: string;
  title: { rendered: string };
  excerpt: { rendered: string };
  content: { rendered: string };
  author?: string;
  category?: string;
  _embedded?: {
    'wp:featuredmedia'?: Array<{ source_url: string }>;
    author?: Array<{ name: string }>;
    'wp:term'?: Array<Array<{ name: string }>>;
  };
}

/**
 * HTML-decoded, script/style-stripped plain text extraction using the shared
 * DOMParser + regex entity decoder from wordpressCore.
 */
export function stripHtml(html: any): string {
  return extractPlainText(html);
}

/**
 * Shared endpoint builder for both client and server fetchers so WP-JSON and all
 * non-WP APIs (Liquide, Quintype, News18, Udayavani, Upstox, Cricket, RSS) use
 * identical pagination and query normalization rules.
 */
export function buildSourceEndpoint(
  endpoint: string,
  page: number = 1,
  perPage: number = 10,
  format?: NewsSourceFormat
): string {
  if (!endpoint) return endpoint;

  const isWp =
    String(format || '').toLowerCase() === 'wp' ||
    isWordPressPostsEndpoint(endpoint);

  if (isWp) {
    return normalizeWpEndpoint(endpoint, { page, perPage });
  }

  // Liquide returns HTTP 500 unless both `page` and `limit` numeric query params are present.
  if (format === 'LIQUIDE') {
    try {
      const parsed = new URL(endpoint);
      parsed.searchParams.set('page', String(Math.max(1, page)));
      parsed.searchParams.set('limit', String(Math.max(1, perPage)));
      return parsed.toString();
    } catch {
      const sep = endpoint.includes('?') ? '&' : '?';
      return `${endpoint}${sep}page=${Math.max(1, page)}&limit=${Math.max(1, perPage)}`;
    }
  }

  if (format === 'QUINTYPE' && page > 1) {
    try {
      const parsed = new URL(endpoint);
      parsed.searchParams.set('offset', String((Math.max(1, page) - 1) * Math.max(1, perPage)));
      parsed.searchParams.set('limit', String(Math.max(1, perPage)));
      return parsed.toString();
    } catch {
      const separator = endpoint.includes('?') ? '&' : '?';
      return `${endpoint}${separator}offset=${(page - 1) * perPage}&limit=${perPage}`;
    }
  }

  if (
    format === 'RSS' ||
    format === 'NEWS18' ||
    format === 'CRICKET' ||
    format === 'UDAYAVANI' ||
    format === 'UPSTOX' ||
    format === 'QUINTYPE'
  ) {
    return endpoint;
  }

  if (page <= 1) return endpoint;
  const separator = endpoint.includes('?') ? '&' : '?';
  return endpoint.includes('page=')
    ? endpoint.replace(/page=\d+/, `page=${page}`)
    : `${endpoint}${separator}page=${page}`;
}

function getOrigin(endpoint: string): string {
  try {
    return new URL(endpoint).origin;
  } catch {
    return '';
  }
}

function resolveUrl(candidate: unknown, origin: string): string {
  if (!candidate || typeof candidate !== 'string') return '';
  const trimmed = candidate.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('//')) return isSafeHttpUrl(`https:${trimmed}`);
  if (trimmed.startsWith('/') && origin) return isSafeHttpUrl(`${origin}${trimmed}`);
  return isSafeHttpUrl(trimmed);
}

function safeIsoDate(primary?: unknown, secondary?: unknown): string {
  if (typeof primary === 'number' && Number.isFinite(primary)) {
    const parsed = new Date(primary);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  if (typeof secondary === 'number' && Number.isFinite(secondary)) {
    const parsed = new Date(secondary);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return normalizePublishedAt(primary, secondary);
}

function extractTagContent(block: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(regex);
  if (!match) return '';
  return match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1').trim();
}

function extractAttr(block: string, tagPattern: string, attrName: string): string {
  const regex = new RegExp(`<${tagPattern}[^>]*\\s${attrName}=["']([^"']+)["'][^>]*>`, 'i');
  const match = block.match(regex);
  return match ? match[1].trim() : '';
}

function buildEmbedded(imageUrl: string, author?: string, category?: string) {
  const safeImage = imageUrl && /^https?:\/\//i.test(imageUrl) ? imageUrl : '';
  return {
    ...(safeImage ? { 'wp:featuredmedia': [{ source_url: safeImage }] } : {}),
    ...(author ? { author: [{ name: author }] } : {}),
    ...(category ? { 'wp:term': [[{ name: category }]] } : {}),
  };
}

export function parseRssFeed(xmlString: string, endpoint: string): NormalizedPost[] {
  if (!xmlString || typeof xmlString !== 'string') return [];
  const origin = getOrigin(endpoint);

  // Match RSS <item>...</item> or Atom <entry>...</entry>
  const itemMatches = xmlString.match(/<item\b[^>]*>[\s\S]*?<\/item>/gi) || [];
  const entryMatches =
    itemMatches.length === 0 ? xmlString.match(/<entry\b[^>]*>[\s\S]*?<\/entry>/gi) || [] : [];
  const blocks = itemMatches.length > 0 ? itemMatches : entryMatches;

  return blocks.slice(0, 20).map((block, index) => {
    const rawTitle = extractTagContent(block, 'title') || 'News Update';
    let rawLink = extractTagContent(block, 'link');
    if (!rawLink || rawLink.startsWith('<')) {
      rawLink =
        extractAttr(block, 'link', 'href') ||
        extractTagContent(block, 'guid') ||
        origin ||
        '';
    }
    const rawDesc =
      extractTagContent(block, 'content:encoded') ||
      extractTagContent(block, 'description') ||
      extractTagContent(block, 'summary') ||
      extractTagContent(block, 'content') ||
      '';

    const pubDate =
      extractTagContent(block, 'pubDate') ||
      extractTagContent(block, 'published') ||
      extractTagContent(block, 'updated') ||
      extractTagContent(block, 'dc:date');

    const rawAuthor =
      extractTagContent(block, 'dc:creator') ||
      extractTagContent(block, 'author') ||
      '';
    const author = extractPlainText(rawAuthor) || 'Staff Reporter';

    const rawCategory = extractTagContent(block, 'category') || '';
    const category = extractPlainText(rawCategory) || '';

    let mediaUrl =
      extractAttr(block, 'media:content', 'url') ||
      extractAttr(block, 'media:thumbnail', 'url') ||
      extractAttr(block, 'enclosure', 'url') ||
      '';

    if (!mediaUrl && rawDesc) {
      const imgMatch = rawDesc.match(/<img[^>]+src=["']([^"']+)["']/i);
      if (imgMatch && imgMatch[1]) mediaUrl = imgMatch[1];
    }

    const cleanTitle = extractPlainText(rawTitle) || 'News Update';
    const cleanExcerpt = extractPlainText(rawDesc).slice(0, 320) || cleanTitle;
    const guid =
      extractTagContent(block, 'guid') ||
      extractTagContent(block, 'id') ||
      `${rawLink}-${index}`;
    const safeLink = resolveUrl(rawLink, origin) || '#';
    const safeMedia = resolveUrl(mediaUrl, origin);

    return {
      id: stableNumericId(guid),
      date: safeIsoDate(pubDate),
      link: safeLink,
      title: { rendered: cleanTitle },
      excerpt: { rendered: cleanExcerpt },
      content: { rendered: cleanExcerpt },
      author,
      ...(category ? { category } : {}),
      _embedded: buildEmbedded(safeMedia, author, category),
    };
  });
}

export function normalizeFeedData(
  data: any,
  endpoint: string,
  format?: NewsSourceFormat
): NormalizedPost[] {
  if (data === null || data === undefined || data === '') return [];

  if (typeof data === 'string') {
    const trimmed = data.trim();
    if (!trimmed) return [];

    if (isHtmlPayload('', trimmed)) {
      throw new ApiError({
        message: 'Upstream API endpoint returned an HTML block page',
        status: 502,
        endpoint,
        method: 'GET',
        contentType: 'text/html',
        stage: 'normalize',
        details: trimmed.slice(0, 300),
      });
    }

    if (
      format === 'RSS' ||
      /^<\?xml\b/i.test(trimmed) ||
      /^<(?:rss|feed)\b/i.test(trimmed) ||
      /<(?:item|entry)\b/i.test(trimmed.slice(0, 1000))
    ) {
      return parseRssFeed(trimmed, endpoint);
    }

    try {
      data = JSON.parse(trimmed);
    } catch (err: any) {
      throw new ApiError({
        message: 'Invalid JSON returned from upstream API endpoint',
        status: 502,
        endpoint,
        method: 'GET',
        contentType: 'text/plain',
        stage: 'normalize',
        details: err?.message || trimmed.slice(0, 300),
      });
    }
  }

  const origin = getOrigin(endpoint);

  // 1. LIQUIDE (api.v2.liquide.life/api/news?page=N&limit=M)
  if (format === 'LIQUIDE' || Array.isArray(data?.message?.data)) {
    const list =
      (Array.isArray(data?.message?.data) && data.message.data) ||
      (Array.isArray(data?.data) && data.data) ||
      (Array.isArray(data) && data) ||
      [];

    return list
      .map((item: any): NormalizedPost | null => {
        if (!item || typeof item !== 'object') return null;
        const title = extractPlainText(
          item.title || item.headline || item.summary || 'Market Update'
        );
        const excerpt = extractPlainText(
          item.summary || item.description || item.content || title
        );
        const mediaUrl = resolveUrl(item.mediaUrl || item.imageUrl || item.image, origin);
        const link = resolveUrl(item.url || item.link, origin) || '#';
        const author = extractPlainText(item.publisher?.name || item.author || 'Liquide') || 'Liquide';
        const category = extractPlainText(item.category || 'Finance') || 'Finance';

        return {
          id: stableNumericId(item._id || item.id || link),
          date: safeIsoDate(item.createdAt, item.publishedAt),
          link,
          title: { rendered: title },
          excerpt: { rendered: excerpt },
          content: { rendered: excerpt },
          author,
          category,
          _embedded: buildEmbedded(mediaUrl, author, category),
        };
      })
      .filter((x: NormalizedPost | null): x is NormalizedPost => Boolean(x));
  }

  // 2. QUINTYPE (Vijayavani, Kannada Prabha)
  if (format === 'QUINTYPE' || (data && Array.isArray(data.items) && data.items[0]?.story)) {
    const items = Array.isArray(data.items) ? data.items : [];
    return items
      .map((entry: any): NormalizedPost | null => {
        const story = entry?.story || entry;
        if (!story || typeof story !== 'object') return null;

        const headline = extractPlainText(story.headline || story.title || 'News');
        const subheadline = extractPlainText(
          story.subheadline || story.summary || story.seo?.['meta-description'] || headline
        );
        const s3Key = story['hero-image-s3-key'];
        const rawMedia = s3Key
          ? `https://media.assettype.com/${s3Key}`
          : story['hero-image-url'] || '';
        const mediaUrl = resolveUrl(rawMedia, origin);
        const storyUrl =
          resolveUrl(
            story.url || (story.slug && origin ? `${origin}/${story.slug}` : ''),
            origin
          ) || '#';
        const timestamp =
          story['published-at'] || story['last-published-at'] || story['content-created-at'];
        const author = extractPlainText(
          story['author-name'] || story.authors?.[0]?.name || 'Staff Reporter'
        ) || 'Staff Reporter';
        const category = extractPlainText(
          story.sections?.[0]?.['display-name'] || story.sections?.[0]?.name || ''
        );

        return {
          id: stableNumericId(story.id || story['story-content-id'] || story.slug),
          date: safeIsoDate(timestamp),
          link: storyUrl,
          title: { rendered: headline },
          excerpt: { rendered: subheadline },
          content: { rendered: subheadline },
          author,
          ...(category ? { category } : {}),
          _embedded: buildEmbedded(mediaUrl, author, category),
        };
      })
      .filter((x: NormalizedPost | null): x is NormalizedPost => Boolean(x));
  }

  // 3. UDAYAVANI (kanapi.udayavani.com)
  if (format === 'UDAYAVANI' || Array.isArray(data?.data?.docs)) {
    const docs = data?.data?.docs || [];
    return docs
      .map((doc: any): NormalizedPost | null => {
        if (!doc || typeof doc !== 'object') return null;
        const title = extractPlainText(doc.title || 'Udayavani News');
        const excerpt = extractPlainText(doc.secondTitle || doc.summary || doc.description || title);
        const imgPath =
          doc.representativeImage?.full ||
          doc.representativeImage?.medium ||
          doc.representativeImage?.mobile_large ||
          doc.representativeImage?.mobile_medium ||
          '';
        const rawMedia = imgPath
          ? imgPath.startsWith('http')
            ? imgPath
            : `https://media.udayavani.com${imgPath.startsWith('/') ? '' : '/'}${imgPath}`
          : '';
        const mediaUrl = resolveUrl(rawMedia, origin);
        const catSlug = doc.categories?.[0]?.slug || 'karnataka';
        const category = extractPlainText(doc.categories?.[0]?.name || doc.categories?.[0]?.title || '');
        const author = extractPlainText(doc.author?.name || doc.byline || 'Udayavani Desk') || 'Udayavani Desk';
        const rawLink =
          doc.url ||
          (doc.slug
            ? `https://www.udayavani.com/kannada/news/${catSlug}/${doc.slug}`
            : 'https://www.udayavani.com');
        const link = resolveUrl(rawLink, origin) || '#';

        return {
          id: stableNumericId(doc._id || doc.id || doc.slug),
          date: safeIsoDate(doc.publishedAt, doc.createdAt || doc.updatedAt),
          link,
          title: { rendered: title },
          excerpt: { rendered: excerpt },
          content: { rendered: excerpt },
          author,
          ...(category ? { category } : {}),
          _embedded: buildEmbedded(mediaUrl, author, category),
        };
      })
      .filter((x: NormalizedPost | null): x is NormalizedPost => Boolean(x));
  }

  // 4. UPSTOX (service.upstox.com)
  if (format === 'UPSTOX' || Array.isArray(data?.data?.news)) {
    const newsList = data?.data?.news || [];
    return newsList
      .map((item: any): NormalizedPost | null => {
        if (!item || typeof item !== 'object') return null;
        const headline = extractPlainText(item.headline || item.title || 'Upstox Story');
        const category = extractPlainText(item.category?.name || item.subCategory?.name || '');
        const excerpt = extractPlainText(
          item.summary || item.description || category || headline
        );
        const mediaUrl = resolveUrl(item.thumbnailImage?.url || item.imageUrl, origin);
        const rawLink =
          item.url ||
          (item.slug
            ? `https://upstox.com/news/${item.categorySlug || 'trending'}/${item.subCategorySlug || 'latest-updates'}/${item.slug}/webstory-${item.id}/`
            : 'https://upstox.com/news/');
        const link = resolveUrl(rawLink, origin) || '#';
        const author = extractPlainText(item.author?.name || 'Upstox Desk') || 'Upstox Desk';

        return {
          id: stableNumericId(item.id || item.slug),
          date: safeIsoDate(item.publishedAt, item.createdAt),
          link,
          title: { rendered: headline },
          excerpt: { rendered: excerpt },
          content: { rendered: excerpt },
          author,
          ...(category ? { category } : {}),
          _embedded: buildEmbedded(mediaUrl, author, category),
        };
      })
      .filter((x: NormalizedPost | null): x is NormalizedPost => Boolean(x));
  }

  // 5. NEWS18 KANNADA (api-lomaka.news18.com — articles + webstories)
  if (format === 'NEWS18') {
    const list =
      (Array.isArray(data?.data) && data.data) ||
      (Array.isArray(data?.items) && data.items) ||
      (Array.isArray(data?.result) && data.result) ||
      (Array.isArray(data) && data) ||
      [];

    return list
      .map((item: any): NormalizedPost | null => {
        if (!item || typeof item !== 'object') return null;
        const fallbackTitle =
          typeof item.folder_name === 'string'
            ? item.folder_name.replace(/-/g, ' ')
            : 'News18 Kannada';
        const title = extractPlainText(
          item.display_headline || item.headline || item.title || fallbackTitle
        );
        const excerpt = extractPlainText(
          item.intro || item.summary || item.description || title
        );
        const mediaUrl = resolveUrl(
          item.images?.url ||
            item.images_all_sizes?.sizes?.['16x9'] ||
            item.images_all_sizes?.sizes?.['4x3'] ||
            item.feature_img ||
            item.image ||
            item.thumbnail,
          origin
        );
        const rawUrl = item.web_url || item.weburl_r || item.weburl || item.url || '';
        const normalizedRawUrl = rawUrl
          ? rawUrl.startsWith('http')
            ? rawUrl
            : `https://kannada.news18.com${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`
          : 'https://kannada.news18.com';
        const link = resolveUrl(normalizedRawUrl, origin) || '#';
        const category = extractPlainText(
          item.categories?.[0]?.name ||
            item.categories?.[0]?.slug ||
            (item.post_type === 'webstory' ? 'Web Story' : '')
        );
        const author = extractPlainText(item.ff_source || 'News18 Kannada') || 'News18 Kannada';

        return {
          id: stableNumericId(item.story_id || item.id || link),
          date: safeIsoDate(item.date_time, item.created_at || item.updated_at),
          link,
          title: { rendered: title },
          excerpt: { rendered: excerpt },
          content: { rendered: excerpt },
          author,
          ...(category ? { category } : {}),
          _embedded: buildEmbedded(mediaUrl, author, category),
        };
      })
      .filter((x: NormalizedPost | null): x is NormalizedPost => Boolean(x));
  }

  // 6. CRICKET LIVE (events.nw18.com)
  if (format === 'CRICKET') {
    const matches =
      (Array.isArray(data?.matches) && data.matches) ||
      (Array.isArray(data?.data) && data.data) ||
      (Array.isArray(data?.topWidget) && data.topWidget) ||
      (Array.isArray(data) && data) ||
      [];

    return matches
      .map((m: any, idx: number): NormalizedPost | null => {
        if (!m || typeof m !== 'object') return null;
        const teamA = m.teama?.s?.short || m.teama?.teamfa || m.teamA?.shortName || m.team1?.shortName || '';
        const teamB = m.teamb?.s?.short || m.teamb?.teamfa || m.teamB?.shortName || m.team2?.shortName || '';
        const series = m.series_short_display_name || m.seriesname || m.seriesName || '';
        const matchLabel = teamA && teamB ? `${teamA} vs ${teamB}` : '';
        const title = extractPlainText(
          m.title ||
            m.matchName ||
            (matchLabel && series ? `${matchLabel} — ${series}` : matchLabel) ||
            series ||
            `Cricket Match ${idx + 1}`
        );
        const statusText = m.matchresult || m.statusNote || m.matchstatus || m.status || m.venue || 'Live Cricket Scoreboard';
        const scoreA = m.teama?.score ? `${m.teama.score}${m.teama.wickets ? `/${m.teama.wickets}` : ''}${m.teama.overs ? ` (${m.teama.overs} ov)` : ''}` : m.teamA?.scores || '';
        const scoreB = m.teamb?.score ? `${m.teamb.score}${m.teamb.wickets ? `/${m.teamb.wickets}` : ''}${m.teamb.overs ? ` (${m.teamb.overs} ov)` : ''}` : m.teamB?.scores || '';
        const summary = [
          statusText,
          scoreA && teamA ? `${teamA}: ${scoreA}` : '',
          scoreB && teamB ? `${teamB}: ${scoreB}` : '',
          m.venue || '',
        ]
          .filter(Boolean)
          .join(' · ');
        const mediaUrl = resolveUrl(m.teama?.s?.flag || m.teamb?.s?.flag, origin);
        const link = resolveUrl(m.matchUrl || m.url || 'https://www.news18.com/cricket/', origin) || 'https://www.news18.com/cricket/';
        const category = extractPlainText(m.matchtype || m.league || 'Cricket') || 'Cricket';

        return {
          id: stableNumericId(m.matchid || m.matchId || m.id || idx),
          date: safeIsoDate(m.startDate || m.updatedAt),
          link,
          title: { rendered: title },
          excerpt: { rendered: summary || title },
          content: { rendered: summary || title },
          author: 'News18 Cricket',
          category,
          _embedded: buildEmbedded(mediaUrl, 'News18 Cricket', category),
        };
      })
      .filter((x: NormalizedPost | null): x is NormalizedPost => Boolean(x));
  }

  // 7. GENERIC REST / WORDPRESS FALLBACK
  let rawItems: any[] = [];
  if (Array.isArray(data)) {
    rawItems = data;
  } else if (data && typeof data === 'object') {
    if (Array.isArray(data.data)) rawItems = data.data;
    else if (Array.isArray(data.news)) rawItems = data.news;
    else if (Array.isArray(data.posts)) rawItems = data.posts;
    else if (Array.isArray(data.items)) rawItems = data.items;
    else if (Array.isArray(data.articles)) rawItems = data.articles;
    else if (Array.isArray(data.result)) rawItems = data.result;
    else if (Array.isArray(data.value)) rawItems = data.value;
    else if (data.data && Array.isArray(data.data.news)) rawItems = data.data.news;
    else if (data.data && Array.isArray(data.data.items)) rawItems = data.data.items;
    else if (data.message && Array.isArray(data.message.data)) rawItems = data.message.data;
  } else {
    throw new ApiError({
      message: 'Unexpected API response shape',
      status: 502,
      endpoint,
      method: 'GET',
      contentType: 'application/json',
      stage: 'normalize',
      details: String(data).slice(0, 300),
    });
  }

  return rawItems
    .map((item: any): NormalizedPost | null => {
      if (!item || typeof item !== 'object') return null;

      const rawTitle = item.title?.rendered || item.title || item.headline || item.name || 'News';
      const rawExcerpt = item.excerpt?.rendered || item.description || item.summary || item.intro || '';
      const rawContent = item.content?.rendered || item.content || item.body || '';

      let excerpt = extractPlainText(rawExcerpt);
      if (!excerpt || excerpt.length < 30) {
        excerpt = extractPlainText(rawContent).substring(0, 300) || extractPlainText(rawTitle);
      }

      const mediaUrl = resolveUrl(
        item._embedded?.['wp:featuredmedia']?.[0]?.source_url ||
          item.jetpack_featured_media_url ||
          item.mediaUrl ||
          item.image ||
          item.imageUrl ||
          item.urlToImage ||
          item.featured_image ||
          item.thumbnail ||
          item.thumbnailUrl,
        origin
      );

      const author = extractPlainText(
        item._embedded?.author?.[0]?.name ||
          item.author?.name ||
          (typeof item.author === 'string' ? item.author : '') ||
          item.publisher?.name ||
          'Staff Reporter'
      ) || 'Staff Reporter';
      const category = extractPlainText(
        (typeof item.category === 'string' ? item.category : item.category?.name) || ''
      );

      return {
        id: stableNumericId(item.id || item._id || item.guid?.rendered || item.link || item.url),
        date: safeIsoDate(
          item.date_gmt || item.publishedAt || item.published_at,
          item.date || item.created_at || item.createdAt
        ),
        link: resolveUrl(item.link || item.url || item.source_url, origin) || '#',
        title: { rendered: extractPlainText(rawTitle) || 'News' },
        excerpt: { rendered: excerpt },
        content: { rendered: excerpt },
        author,
        ...(category ? { category } : {}),
        _embedded: buildEmbedded(mediaUrl, author, category),
      };
    })
    .filter((x: NormalizedPost | null): x is NormalizedPost => Boolean(x));
}
