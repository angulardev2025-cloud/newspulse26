import { NewsSourceFormat } from '@/components/data/newsSources';

export interface NormalizedPost {
  id: number | string;
  date: string;
  link: string;
  title: { rendered: string };
  excerpt: { rendered: string };
  content: { rendered: string };
  _embedded?: {
    'wp:featuredmedia': Array<{ source_url: string }>;
  };
}

export function stripHtml(html: any): string {
  if (!html || typeof html !== 'string') return '';
  return html
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?[^>]+(>|$)/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function stableNumericId(input: string | number | undefined): number {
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
  return Math.abs(hash) || Math.floor(Math.random() * 1000000);
}

function getOrigin(endpoint: string): string {
  try {
    return new URL(endpoint).origin;
  } catch {
    return '';
  }
}

function resolveUrl(candidate: string | undefined, origin: string): string {
  if (!candidate || typeof candidate !== 'string') return '';
  const trimmed = candidate.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  if (trimmed.startsWith('/') && origin) return `${origin}${trimmed}`;
  return trimmed;
}

function extractTagContent(block: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(regex);
  if (!match) return '';
  return match[1]
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
    .trim();
}

function extractAttr(block: string, tagPattern: string, attrName: string): string {
  const regex = new RegExp(`<${tagPattern}[^>]*\\s${attrName}=["']([^"']+)["'][^>]*>`, 'i');
  const match = block.match(regex);
  return match ? match[1].trim() : '';
}

export function parseRssFeed(xmlString: string, endpoint: string): NormalizedPost[] {
  if (!xmlString || typeof xmlString !== 'string') return [];
  const origin = getOrigin(endpoint);

  // Match RSS <item>...</item> or Atom <entry>...</entry>
  const itemMatches = xmlString.match(/<item\b[^>]*>[\s\S]*?<\/item>/gi) || [];
  const entryMatches = itemMatches.length === 0 ? (xmlString.match(/<entry\b[^>]*>[\s\S]*?<\/entry>/gi) || []) : [];
  const blocks = itemMatches.length > 0 ? itemMatches : entryMatches;

  return blocks.slice(0, 20).map((block, index) => {
    const rawTitle = extractTagContent(block, 'title') || 'News Update';
    let rawLink = extractTagContent(block, 'link');
    if (!rawLink || rawLink.startsWith('<')) {
      rawLink = extractAttr(block, 'link', 'href') || extractTagContent(block, 'guid') || origin || '#';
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
      extractTagContent(block, 'dc:date') ||
      new Date().toISOString();

    let mediaUrl =
      extractAttr(block, 'media:content', 'url') ||
      extractAttr(block, 'media:thumbnail', 'url') ||
      extractAttr(block, 'enclosure', 'url') ||
      '';

    if (!mediaUrl && rawDesc) {
      const imgMatch = rawDesc.match(/<img[^>]+src=["']([^"']+)["']/i);
      if (imgMatch && imgMatch[1]) mediaUrl = imgMatch[1];
    }

    const cleanTitle = stripHtml(rawTitle) || 'News Update';
    const cleanExcerpt = stripHtml(rawDesc).slice(0, 320) || cleanTitle;
    const guid = extractTagContent(block, 'guid') || extractTagContent(block, 'id') || `${rawLink}-${index}`;

    let isoDate = new Date().toISOString();
    try {
      const parsed = new Date(pubDate);
      if (!Number.isNaN(parsed.getTime())) isoDate = parsed.toISOString();
    } catch {}

    return {
      id: stableNumericId(guid),
      date: isoDate,
      link: resolveUrl(rawLink, origin) || '#',
      title: { rendered: cleanTitle },
      excerpt: { rendered: cleanExcerpt },
      content: { rendered: rawDesc || cleanExcerpt },
      _embedded: mediaUrl
        ? { 'wp:featuredmedia': [{ source_url: resolveUrl(mediaUrl, origin) }] }
        : undefined,
    };
  });
}

export function normalizeFeedData(
  data: any,
  endpoint: string,
  format?: NewsSourceFormat
): NormalizedPost[] {
  if (!data) return [];

  if (typeof data === 'string') {
    const trimmed = data.trim();
    if (trimmed.startsWith('<') || format === 'RSS') {
      return parseRssFeed(trimmed, endpoint);
    }
    try {
      data = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }

  const origin = getOrigin(endpoint);

  // 1. QUINTYPE (Vijayavani, Kannada Prabha)
  if (format === 'QUINTYPE' || (data && Array.isArray(data.items) && data.items[0]?.story)) {
    const items = Array.isArray(data.items) ? data.items : [];
    return items
      .map((entry: any) => {
        const story = entry?.story || entry;
        if (!story || typeof story !== 'object') return null;

        const headline = stripHtml(story.headline || story.title || 'News');
        const subheadline = stripHtml(story.subheadline || story.summary || story.seo?.['meta-description'] || headline);
        const s3Key = story['hero-image-s3-key'];
        const mediaUrl = s3Key
          ? `https://media.assettype.com/${s3Key}`
          : story['hero-image-url'] || '';
        const storyUrl = story.url || (story.slug && origin ? `${origin}/${story.slug}` : '#');
        const timestamp = story['published-at'] || story['last-published-at'] || story['content-created-at'] || Date.now();

        return {
          id: stableNumericId(story.id || story['story-content-id'] || story.slug),
          date: new Date(timestamp).toISOString(),
          link: storyUrl,
          title: { rendered: headline },
          excerpt: { rendered: subheadline },
          content: { rendered: subheadline },
          _embedded: mediaUrl ? { 'wp:featuredmedia': [{ source_url: mediaUrl }] } : undefined,
        };
      })
      .filter(Boolean) as NormalizedPost[];
  }

  // 2. UDAYAVANI (kanapi.udayavani.com)
  if (format === 'UDAYAVANI' || Array.isArray(data?.data?.docs)) {
    const docs = data?.data?.docs || [];
    return docs
      .map((doc: any) => {
        if (!doc || typeof doc !== 'object') return null;
        const title = stripHtml(doc.title || 'Udayavani News');
        const excerpt = stripHtml(doc.secondTitle || doc.summary || doc.description || title);
        const imgPath =
          doc.representativeImage?.full ||
          doc.representativeImage?.medium ||
          doc.representativeImage?.mobile_large ||
          doc.representativeImage?.mobile_medium ||
          '';
        const mediaUrl = imgPath
          ? imgPath.startsWith('http')
            ? imgPath
            : `https://media.udayavani.com${imgPath.startsWith('/') ? '' : '/'}${imgPath}`
          : '';
        const catSlug = doc.categories?.[0]?.slug || 'karnataka';
        const link = doc.url || (doc.slug ? `https://www.udayavani.com/kannada/news/${catSlug}/${doc.slug}` : 'https://www.udayavani.com');

        return {
          id: stableNumericId(doc._id || doc.id || doc.slug),
          date: doc.createdAt || doc.publishedAt || doc.updatedAt || new Date().toISOString(),
          link,
          title: { rendered: title },
          excerpt: { rendered: excerpt },
          content: { rendered: excerpt },
          _embedded: mediaUrl ? { 'wp:featuredmedia': [{ source_url: mediaUrl }] } : undefined,
        };
      })
      .filter(Boolean) as NormalizedPost[];
  }

  // 3. UPSTOX (service.upstox.com)
  if (format === 'UPSTOX' || Array.isArray(data?.data?.news)) {
    const newsList = data?.data?.news || [];
    return newsList
      .map((item: any) => {
        if (!item || typeof item !== 'object') return null;
        const headline = stripHtml(item.headline || item.title || 'Upstox Story');
        const excerpt = stripHtml(item.summary || item.description || item.category?.name || headline);
        const mediaUrl = item.thumbnailImage?.url || item.imageUrl || '';
        const link =
          item.url ||
          (item.slug
            ? `https://upstox.com/news/${item.categorySlug || 'trending'}/${item.subCategorySlug || 'latest-updates'}/${item.slug}/webstory-${item.id}/`
            : 'https://upstox.com/news/');

        return {
          id: stableNumericId(item.id || item.slug),
          date: item.publishedAt || item.createdAt || new Date().toISOString(),
          link,
          title: { rendered: headline },
          excerpt: { rendered: excerpt },
          content: { rendered: excerpt },
          _embedded: mediaUrl ? { 'wp:featuredmedia': [{ source_url: mediaUrl }] } : undefined,
        };
      })
      .filter(Boolean) as NormalizedPost[];
  }

  // 4. NEWS18 KANNADA (api-lomaka.news18.com)
  if (format === 'NEWS18') {
    const list =
      (Array.isArray(data?.data) && data.data) ||
      (Array.isArray(data?.items) && data.items) ||
      (Array.isArray(data?.result) && data.result) ||
      (Array.isArray(data) && data) ||
      [];

    return list
      .map((item: any) => {
        if (!item || typeof item !== 'object') return null;
        const title = stripHtml(item.display_headline || item.headline || item.title || 'News18 Kannada');
        const excerpt = stripHtml(item.intro || item.summary || item.description || title);
        const mediaUrl =
          item.images?.url ||
          item.images_all_sizes?.sizes?.['16x9'] ||
          item.images_all_sizes?.sizes?.['4x3'] ||
          item.image ||
          item.thumbnail ||
          '';
        const rawUrl = item.weburl_r || item.weburl || item.url || '';
        const link = rawUrl
          ? rawUrl.startsWith('http')
            ? rawUrl
            : `https://kannada.news18.com${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`
          : 'https://kannada.news18.com';

        return {
          id: stableNumericId(item.story_id || item.id || link),
          date: item.created_at || item.updated_at || new Date().toISOString(),
          link,
          title: { rendered: title },
          excerpt: { rendered: excerpt },
          content: { rendered: excerpt },
          _embedded: mediaUrl ? { 'wp:featuredmedia': [{ source_url: mediaUrl }] } : undefined,
        };
      })
      .filter(Boolean) as NormalizedPost[];
  }

  // 5. CRICKET LIVE (events.nw18.com)
  if (format === 'CRICKET') {
    const matches =
      (Array.isArray(data?.matches) && data.matches) ||
      (Array.isArray(data?.data) && data.data) ||
      (Array.isArray(data?.topWidget) && data.topWidget) ||
      (Array.isArray(data) && data) ||
      [];

    return matches
      .map((m: any, idx: number) => {
        if (!m || typeof m !== 'object') return null;
        const teamA = m.teamA?.shortName || m.team1?.shortName || m.teama_short || '';
        const teamB = m.teamB?.shortName || m.team2?.shortName || m.teamb_short || '';
        const title = stripHtml(
          m.title ||
            m.matchName ||
            (teamA && teamB ? `${teamA} vs ${teamB}` : '') ||
            m.seriesName ||
            `Cricket Match ${idx + 1}`
        );
        const statusText = m.statusNote || m.status || m.matchStatus || m.result || m.venue || 'Live Cricket Scoreboard';
        const scoreA = m.teamA?.scores || m.team1?.score || '';
        const scoreB = m.teamB?.scores || m.team2?.score || '';
        const summary = [statusText, scoreA && `${teamA}: ${scoreA}`, scoreB && `${teamB}: ${scoreB}`]
          .filter(Boolean)
          .join(' · ');

        return {
          id: stableNumericId(m.matchId || m.id || idx),
          date: m.startDate || m.updatedAt || new Date().toISOString(),
          link: m.matchUrl || m.url || 'https://www.news18.com/cricket/',
          title: { rendered: title },
          excerpt: { rendered: summary || title },
          content: { rendered: summary || title },
        };
      })
      .filter(Boolean) as NormalizedPost[];
  }

  // 6. LIQUIDE & GENERIC REST / WORDPRESS FALLBACK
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
  }

  return rawItems
    .map((item: any) => {
      if (!item || typeof item !== 'object') return null;

      const rawTitle = item.title?.rendered || item.title || item.headline || item.name || 'News';
      const rawExcerpt = item.excerpt?.rendered || item.description || item.summary || item.intro || '';
      const rawContent = item.content?.rendered || item.content || item.body || '';

      let excerpt = stripHtml(rawExcerpt);
      if (!excerpt || excerpt.length < 30) {
        excerpt = stripHtml(rawContent).substring(0, 300) || stripHtml(rawTitle);
      }

      const mediaUrl =
        item._embedded?.['wp:featuredmedia']?.[0]?.source_url ||
        item.jetpack_featured_media_url ||
        item.image ||
        item.imageUrl ||
        item.urlToImage ||
        item.featured_image ||
        item.thumbnail ||
        item.thumbnailUrl ||
        '';

      return {
        id: stableNumericId(item.id || item._id || item.guid?.rendered || item.link || item.url),
        date: item.date || item.publishedAt || item.published_at || item.created_at || item.createdAt || new Date().toISOString(),
        link: resolveUrl(item.link || item.url || item.source_url, origin) || '#',
        title: { rendered: stripHtml(rawTitle) },
        excerpt: { rendered: excerpt },
        content: { rendered: typeof rawContent === 'string' && rawContent ? rawContent : excerpt },
        _embedded: mediaUrl
          ? { 'wp:featuredmedia': [{ source_url: resolveUrl(mediaUrl, origin) }] }
          : item._embedded,
      };
    })
    .filter(Boolean) as NormalizedPost[];
}
