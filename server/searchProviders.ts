import * as cheerio from 'cheerio';
import type {
  ImageResult,
  NewsResult,
  SafeSearchLevel,
  SearchCategory,
  SearchResponse,
  VideoResult,
  WebResult,
  WebSitelink,
} from '../src/types/search.ts';

const SAFARI_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15';

interface SearchQueryOptions {
  query: string;
  category: SearchCategory;
  page: number;
  perPage: number;
  language: string;
  region: string;
  safeSearch: SafeSearchLevel;
}

interface DdgSession {
  vqd: string;
  djsUrl: string | null;
  kl: string;
  createdAt: number;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const sessionCache = new Map<string, CacheEntry<DdgSession>>();
const responseCache = new Map<string, CacheEntry<SearchResponse>>();
const CACHE_TTL_MS = 3 * 60 * 1000;

function getCached<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    map.delete(key);
    return null;
  }
  return entry.value;
}

function setCached<T>(map: Map<string, CacheEntry<T>>, key: string, value: T): void {
  if (map.size > 150) {
    const firstKey = map.keys().next().value;
    if (firstKey) map.delete(firstKey);
  }
  map.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

export function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

function sanitizeBoldTags(html: string): string {
  // Preserve only <b>...</b> markers as plain decoded text or keep safe text
  // We decode entities and strip everything except clean text; frontend highlights query tokens safely.
  return stripTags(html);
}

function extractHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function buildFaviconUrl(hostname: string): string {
  if (!hostname) return '';
  return `https://icons.duckduckgo.com/ip3/${encodeURIComponent(hostname)}.ico`;
}

function mapLocale(language: string, region: string) {
  const lang = (language || 'en').toLowerCase();
  const reg = (region || 'US').toUpperCase();
  const ddgCountryMap: Record<string, string> = {
    US: 'us',
    GB: 'uk',
    CA: 'ca',
    AU: 'au',
    IN: 'in',
    DE: 'de',
    FR: 'fr',
    JP: 'jp',
    WT: 'wt',
  };
  const klCountry = ddgCountryMap[reg] || 'us';
  const kl = klCountry === 'wt' ? 'wt-wt' : `${klCountry}-${lang === 'zh' ? 'zh' : lang}`;
  const mkt = reg === 'WT' ? 'en-US' : `${lang}-${reg}`;
  const acceptLang = reg === 'WT' ? `${lang},en;q=0.8` : `${lang}-${reg},${lang};q=0.9,en;q=0.8`;
  const safeParam = {
    strict: '1',
    moderate: '-1',
    off: '-2',
  };
  return {
    kl,
    mkt,
    hl: lang,
    gl: reg === 'WT' ? 'US' : reg,
    acceptLang,
    safeParam,
  };
}

function extractYoutubeId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname.includes('youtube.com')) {
      return parsed.searchParams.get('v');
    }
    if (parsed.hostname === 'youtu.be') {
      return parsed.pathname.slice(1) || null;
    }
  } catch {
    return null;
  }
  return null;
}

async function getDdgSession(query: string, kl: string, acceptLang: string): Promise<DdgSession> {
  const cacheKey = `${query}::${kl}`;
  const cached = getCached(sessionCache, cacheKey);
  if (cached) return cached;

  const url = `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': SAFARI_UA,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': acceptLang,
    },
    signal: AbortSignal.timeout(9000),
  });

  if (!res.ok && res.status !== 202) {
    throw new Error(`Search gateway returned HTTP ${res.status}`);
  }

  const html = await res.text();
  const vqd =
    html.match(/vqd=([0-9a-zA-Z_-]+)/)?.[1] ||
    html.match(/vqd%3D([0-9a-zA-Z_-]+)/)?.[1] ||
    '';
  const djsUrl = html.match(/https:\/\/links\.duckduckgo\.com\/d\.js[^"'\s]+/)?.[0] || null;

  if (!vqd) {
    throw new Error('Search provider temporarily unavailable for this query. Please try again in a moment.');
  }

  const session: DdgSession = {
    vqd,
    djsUrl,
    kl,
    createdAt: Date.now(),
  };
  setCached(sessionCache, cacheKey, session);
  return session;
}

// ============================================================================
// Optional Commercial Search API Support (when server env keys are provided)
// ============================================================================
async function searchViaSerper(opts: SearchQueryOptions): Promise<SearchResponse | null> {
  const apiKey = process.env.SERPER_API_KEY;
  if (!apiKey) return null;

  const { hl, gl } = mapLocale(opts.language, opts.region);
  const endpointMap: Record<SearchCategory, string> = {
    web: 'https://google.serper.dev/search',
    images: 'https://google.serper.dev/images',
    videos: 'https://google.serper.dev/videos',
    news: 'https://google.serper.dev/news',
  };

  const res = await fetch(endpointMap[opts.category], {
    method: 'POST',
    headers: {
      'X-API-KEY': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      q: opts.query,
      gl: gl.toLowerCase(),
      hl,
      page: opts.page,
      num: opts.perPage,
    }),
    signal: AbortSignal.timeout(9000),
  });

  if (!res.ok) {
    throw new Error(`Configured search provider returned HTTP ${res.status}`);
  }

  const data = (await res.json()) as Record<string, unknown>;

  if (opts.category === 'web') {
    const organic = (data.organic as Array<Record<string, unknown>>) || [];
    const results: WebResult[] = organic.map((item, idx) => {
      const link = String(item.link || '');
      const hostname = extractHostname(link);
      const sitelinksRaw = (item.sitelinks as Array<Record<string, unknown>>) || [];
      return {
        id: `serper-web-${opts.page}-${idx}`,
        title: String(item.title || link),
        url: link,
        displayUrl: link.replace(/^https?:\/\//, ''),
        siteName: hostname,
        hostname,
        faviconUrl: buildFaviconUrl(hostname),
        snippet: String(item.snippet || ''),
        sitelinks: sitelinksRaw.slice(0, 4).map((s) => ({
          title: String(s.title || ''),
          url: String(s.link || ''),
        })),
      };
    });
    return {
      query: opts.query,
      category: 'web',
      page: opts.page,
      perPage: opts.perPage,
      hasMore: results.length >= opts.perPage,
      totalReturned: results.length,
      provider: 'serper',
      results,
    };
  }

  if (opts.category === 'images') {
    const images = (data.images as Array<Record<string, unknown>>) || [];
    const results: ImageResult[] = images.map((item, idx) => {
      const sourceUrl = String(item.link || '');
      return {
        id: `serper-img-${opts.page}-${idx}`,
        title: String(item.title || opts.query),
        imageUrl: String(item.imageUrl || ''),
        thumbnailUrl: String(item.thumbnailUrl || item.imageUrl || ''),
        sourceUrl,
        sourceDomain: extractHostname(sourceUrl) || String(item.source || ''),
        width: typeof item.imageWidth === 'number' ? item.imageWidth : undefined,
        height: typeof item.imageHeight === 'number' ? item.imageHeight : undefined,
      };
    });
    return {
      query: opts.query,
      category: 'images',
      page: opts.page,
      perPage: opts.perPage,
      hasMore: results.length >= opts.perPage,
      totalReturned: results.length,
      provider: 'serper',
      results,
    };
  }

  if (opts.category === 'videos') {
    const videos = (data.videos as Array<Record<string, unknown>>) || [];
    const results: VideoResult[] = videos.map((item, idx) => {
      const url = String(item.link || '');
      const ytId = extractYoutubeId(url);
      return {
        id: `serper-vid-${opts.page}-${idx}`,
        title: String(item.title || ''),
        url,
        thumbnailUrl: String(item.imageUrl || ''),
        duration: item.duration ? String(item.duration) : undefined,
        publisher: String(item.source || extractHostname(url)),
        uploader: item.channel ? String(item.channel) : undefined,
        publishedAt: item.date ? String(item.date) : undefined,
        description: item.snippet ? String(item.snippet) : undefined,
        embedUrl: ytId ? `https://www.youtube-nocookie.com/embed/${ytId}` : undefined,
      };
    });
    return {
      query: opts.query,
      category: 'videos',
      page: opts.page,
      perPage: opts.perPage,
      hasMore: results.length >= opts.perPage,
      totalReturned: results.length,
      provider: 'serper',
      results,
    };
  }

  const news = (data.news as Array<Record<string, unknown>>) || [];
  const results: NewsResult[] = news.map((item, idx) => {
    const url = String(item.link || '');
    return {
      id: `serper-news-${opts.page}-${idx}`,
      title: String(item.title || ''),
      url,
      source: String(item.source || extractHostname(url)),
      sourceDomain: extractHostname(url),
      publishedAt: String(item.date || ''),
      snippet: String(item.snippet || ''),
      imageUrl: item.imageUrl ? String(item.imageUrl) : undefined,
    };
  });
  return {
    query: opts.query,
    category: 'news',
    page: opts.page,
    perPage: opts.perPage,
    hasMore: results.length >= opts.perPage,
    totalReturned: results.length,
    provider: 'serper',
    results,
  };
}

// ============================================================================
// Built-in Live Search Providers (Zero extra keys required)
// ============================================================================
async function searchWebLive(opts: SearchQueryOptions): Promise<SearchResponse<WebResult>> {
  const { kl, acceptLang } = mapLocale(opts.language, opts.region);
  const cacheKey = `web::${opts.query}::${kl}::${opts.safeSearch}`;
  const cachedAll = getCached(responseCache, cacheKey) as SearchResponse<WebResult> | null;

  let allResults: WebResult[] = [];
  if (cachedAll) {
    allResults = cachedAll.results;
  } else {
    const session = await getDdgSession(opts.query, kl, acceptLang);
    if (!session.djsUrl) {
      return {
        query: opts.query,
        category: 'web',
        page: opts.page,
        perPage: opts.perPage,
        hasMore: false,
        totalReturned: 0,
        provider: 'searlok-web',
        results: [],
      };
    }

    const jsRes = await fetch(session.djsUrl, {
      headers: {
        'User-Agent': SAFARI_UA,
        Referer: 'https://duckduckgo.com/',
        'Accept-Language': acceptLang,
      },
      signal: AbortSignal.timeout(9000),
    });

    if (!jsRes.ok) {
      throw new Error(`Web search upstream returned HTTP ${jsRes.status}`);
    }

    const jsText = await jsRes.text();
    const match = jsText.match(/DDG\.pageLayout\.load\('d',\s*(\[[\s\S]*?\])\s*\);/);
    if (match) {
      const rawItems = JSON.parse(match[1]) as Array<Record<string, unknown>>;
      allResults = rawItems
        .filter((item) => typeof item.u === 'string' && typeof item.t === 'string')
        .map((item, idx): WebResult => {
          const url = String(item.u);
          const hostname = String(item.i || extractHostname(url));
          const displayRaw = String(item.d || item.c || hostname);
          const sitelinksArr = Array.isArray(item.l)
            ? (item.l as Array<Record<string, unknown>>)
                .filter((s) => s.targetUrl && s.text)
                .slice(0, 4)
                .map((s): WebSitelink => ({
                  title: decodeHtmlEntities(String(s.text)),
                  url: String(s.targetUrl),
                  snippet: s.snippet ? decodeHtmlEntities(String(s.snippet)) : undefined,
                }))
            : undefined;

          return {
            id: `web-${idx}-${hostname}`,
            title: sanitizeBoldTags(String(item.t)),
            url,
            displayUrl: decodeHtmlEntities(displayRaw),
            siteName: decodeHtmlEntities(String(item.sn || hostname)),
            hostname,
            faviconUrl: buildFaviconUrl(hostname),
            snippet: sanitizeBoldTags(String(item.a || '')),
            sitelinks: sitelinksArr && sitelinksArr.length > 0 ? sitelinksArr : undefined,
          };
        });
    }

    setCached(responseCache, cacheKey, {
      query: opts.query,
      category: 'web',
      page: 1,
      perPage: allResults.length || 10,
      hasMore: false,
      totalReturned: allResults.length,
      provider: 'searlok-web',
      results: allResults,
    });
  }

  const start = (opts.page - 1) * opts.perPage;
  const pageItems = allResults.slice(start, start + opts.perPage);
  return {
    query: opts.query,
    category: 'web',
    page: opts.page,
    perPage: opts.perPage,
    hasMore: start + opts.perPage < allResults.length,
    totalReturned: allResults.length,
    provider: 'searlok-web',
    results: pageItems,
  };
}

async function searchImagesLive(opts: SearchQueryOptions): Promise<SearchResponse<ImageResult>> {
  const { kl, acceptLang, safeParam } = mapLocale(opts.language, opts.region);
  const cacheKey = `images::${opts.query}::${kl}::${opts.safeSearch}`;
  const cachedAll = getCached(responseCache, cacheKey) as SearchResponse<ImageResult> | null;

  let allResults: ImageResult[] = [];
  if (cachedAll) {
    allResults = cachedAll.results;
  } else {
    const session = await getDdgSession(opts.query, kl, acceptLang);
    const pVal = safeParam[opts.safeSearch] || '-1';
    const imgUrl = `https://duckduckgo.com/i.js?l=${encodeURIComponent(kl)}&o=json&q=${encodeURIComponent(opts.query)}&vqd=${encodeURIComponent(session.vqd)}&f=,,,,,&p=${pVal}`;
    const res = await fetch(imgUrl, {
      headers: {
        'User-Agent': SAFARI_UA,
        Referer: 'https://duckduckgo.com/',
        'Accept-Language': acceptLang,
      },
      signal: AbortSignal.timeout(9000),
    });

    if (!res.ok) {
      throw new Error(`Image search upstream returned HTTP ${res.status}`);
    }

    const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
    const raw = data.results || [];
    allResults = raw
      .filter((item) => item.image && item.thumbnail)
      .map((item, idx): ImageResult => {
        const sourceUrl = String(item.url || '');
        return {
          id: `img-${idx}-${String(item.image_token || idx)}`,
          title: decodeHtmlEntities(String(item.title || opts.query)),
          imageUrl: String(item.image),
          thumbnailUrl: String(item.thumbnail),
          sourceUrl,
          sourceDomain: extractHostname(sourceUrl) || String(item.source || ''),
          width: typeof item.width === 'number' ? item.width : undefined,
          height: typeof item.height === 'number' ? item.height : undefined,
        };
      });

    setCached(responseCache, cacheKey, {
      query: opts.query,
      category: 'images',
      page: 1,
      perPage: opts.perPage,
      hasMore: false,
      totalReturned: allResults.length,
      provider: 'searlok-images',
      results: allResults,
    });
  }

  const start = (opts.page - 1) * opts.perPage;
  const pageItems = allResults.slice(start, start + opts.perPage);
  return {
    query: opts.query,
    category: 'images',
    page: opts.page,
    perPage: opts.perPage,
    hasMore: start + opts.perPage < allResults.length,
    totalReturned: allResults.length,
    provider: 'searlok-images',
    results: pageItems,
  };
}

async function fetchYoutubeFallback(query: string, hl: string, gl: string): Promise<VideoResult[]> {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=${encodeURIComponent(hl)}&gl=${encodeURIComponent(gl)}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Accept-Language': `${hl}-${gl},${hl};q=0.9`,
    },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) return [];
  const html = await res.text();
  const match = html.match(/var ytInitialData = (\{.+?\});<\/script>/);
  if (!match) return [];
  const ytData = JSON.parse(match[1]) as Record<string, unknown>;
  const contents =
    ((
      (ytData.contents as Record<string, unknown>)?.twoColumnSearchResultsRenderer as Record<string, unknown>
    )?.primaryContents as Record<string, unknown>)?.sectionListRenderer as Record<string, unknown>;
  const sections = (contents?.contents as Array<Record<string, unknown>>) || [];
  const items =
    (sections[0]?.itemSectionRenderer as Record<string, unknown>)?.contents as Array<Record<string, unknown>> || [];

  const videos: VideoResult[] = [];
  for (const entry of items) {
    const vr = entry.videoRenderer as Record<string, unknown> | undefined;
    if (!vr || !vr.videoId) continue;
    const vidId = String(vr.videoId);
    const titleRuns = (vr.title as Record<string, unknown>)?.runs as Array<{ text?: string }> | undefined;
    const ownerRuns = (vr.ownerText as Record<string, unknown>)?.runs as Array<{ text?: string }> | undefined;
    const thumbs = (vr.thumbnail as Record<string, unknown>)?.thumbnails as Array<{ url?: string }> | undefined;
    const snippetRuns = (vr.detailedMetadataSnippets as Array<Record<string, unknown>>)?.[0]?.snippetText as
      | { runs?: Array<{ text?: string }> }
      | undefined;

    videos.push({
      id: `yt-${vidId}`,
      title: titleRuns?.map((r) => r.text || '').join('') || 'Video',
      url: `https://www.youtube.com/watch?v=${vidId}`,
      thumbnailUrl: thumbs?.[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${vidId}/hqdefault.jpg`,
      duration: (vr.lengthText as { simpleText?: string })?.simpleText,
      publisher: 'YouTube',
      uploader: ownerRuns?.[0]?.text,
      publishedAt: (vr.publishedTimeText as { simpleText?: string })?.simpleText,
      views: (vr.shortViewCountText as { simpleText?: string })?.simpleText,
      description: snippetRuns?.runs?.map((r) => r.text || '').join(''),
      embedUrl: `https://www.youtube-nocookie.com/embed/${vidId}`,
    });
  }
  return videos;
}

async function searchVideosLive(opts: SearchQueryOptions): Promise<SearchResponse<VideoResult>> {
  const { kl, hl, gl, acceptLang, safeParam } = mapLocale(opts.language, opts.region);
  const cacheKey = `videos::${opts.query}::${kl}::${opts.safeSearch}`;
  const cachedAll = getCached(responseCache, cacheKey) as SearchResponse<VideoResult> | null;

  let allResults: VideoResult[] = [];
  if (cachedAll) {
    allResults = cachedAll.results;
  } else {
    try {
      const session = await getDdgSession(opts.query, kl, acceptLang);
      const pVal = safeParam[opts.safeSearch] || '-1';
      const vidUrl = `https://duckduckgo.com/v.js?l=${encodeURIComponent(kl)}&o=json&q=${encodeURIComponent(opts.query)}&vqd=${encodeURIComponent(session.vqd)}&p=${pVal}`;
      const res = await fetch(vidUrl, {
        headers: {
          'User-Agent': SAFARI_UA,
          Referer: 'https://duckduckgo.com/',
          'Accept-Language': acceptLang,
        },
        signal: AbortSignal.timeout(9000),
      });
      if (res.ok) {
        const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
        const raw = data.results || [];
        allResults = raw
          .filter((item) => item.content && item.title)
          .map((item, idx): VideoResult => {
            const url = String(item.content);
            const ytId = extractYoutubeId(url);
            const images = (item.images as Record<string, string>) || {};
            const thumb = images.large || images.medium || images.small || '';
            const stats = (item.statistics as Record<string, unknown>) || {};
            const viewsCount = typeof stats.viewCount === 'number' ? stats.viewCount : undefined;
            return {
              id: `vid-${idx}-${ytId || idx}`,
              title: decodeHtmlEntities(String(item.title)),
              url,
              thumbnailUrl: thumb,
              duration: item.duration ? String(item.duration) : undefined,
              publisher: String(item.publisher || extractHostname(url)),
              uploader: item.uploader ? decodeHtmlEntities(String(item.uploader)) : undefined,
              publishedAt: item.published ? String(item.published).slice(0, 10) : undefined,
              views: viewsCount ? `${viewsCount.toLocaleString()} views` : undefined,
              description: item.description ? decodeHtmlEntities(String(item.description)) : undefined,
              embedUrl: ytId ? `https://www.youtube-nocookie.com/embed/${ytId}` : undefined,
            };
          });
      }
    } catch {
      // Fall through to YouTube fallback below
    }

    if (allResults.length === 0) {
      allResults = await fetchYoutubeFallback(opts.query, hl, gl);
    }

    setCached(responseCache, cacheKey, {
      query: opts.query,
      category: 'videos',
      page: 1,
      perPage: opts.perPage,
      hasMore: false,
      totalReturned: allResults.length,
      provider: 'searlok-videos',
      results: allResults,
    });
  }

  const start = (opts.page - 1) * opts.perPage;
  const pageItems = allResults.slice(start, start + opts.perPage);
  return {
    query: opts.query,
    category: 'videos',
    page: opts.page,
    perPage: opts.perPage,
    hasMore: start + opts.perPage < allResults.length,
    totalReturned: allResults.length,
    provider: 'searlok-videos',
    results: pageItems,
  };
}

async function fetchBingNewsRss(query: string, mkt: string, hl: string): Promise<NewsResult[]> {
  const url = `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss&mkt=${encodeURIComponent(mkt)}&setlang=${encodeURIComponent(hl)}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': SAFARI_UA,
      'Accept-Language': `${mkt},${hl};q=0.9`,
    },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) return [];
  const xml = await res.text();
  const $ = cheerio.load(xml, { xmlMode: true });
  const items: NewsResult[] = [];

  $('item').each((idx: number, el: any) => {
    const title = decodeHtmlEntities($(el).find('title').text().trim());
    const rawLink = $(el).find('link').text().trim();
    let finalUrl = rawLink;
    try {
      const parsed = new URL(rawLink);
      const uParam = parsed.searchParams.get('url');
      if (uParam && uParam.startsWith('http')) {
        finalUrl = uParam;
      }
    } catch {
      // Keep rawLink
    }
    const source = decodeHtmlEntities($(el).find('News\\:Source, Source').text().trim()) || extractHostname(finalUrl);
    const pubDate = $(el).find('pubDate').text().trim();
    const snippet = stripTags($(el).find('description').text().trim());
    const imageUrl = $(el).find('News\\:Image, Image').text().trim() || undefined;

    if (title && finalUrl) {
      items.push({
        id: `bnews-${idx}-${extractHostname(finalUrl)}`,
        title,
        url: finalUrl,
        source,
        sourceDomain: extractHostname(finalUrl),
        publishedAt: pubDate,
        snippet,
        imageUrl,
      });
    }
  });
  return items;
}

async function searchNewsLive(opts: SearchQueryOptions): Promise<SearchResponse<NewsResult>> {
  const { kl, mkt, hl, acceptLang, safeParam } = mapLocale(opts.language, opts.region);
  const cacheKey = `news::${opts.query}::${kl}::${mkt}::${opts.safeSearch}`;
  const cachedAll = getCached(responseCache, cacheKey) as SearchResponse<NewsResult> | null;

  let allResults: NewsResult[] = [];
  if (cachedAll) {
    allResults = cachedAll.results;
  } else {
    const [bingNews, ddgNews] = await Promise.allSettled([
      fetchBingNewsRss(opts.query, mkt, hl),
      (async (): Promise<NewsResult[]> => {
        const session = await getDdgSession(opts.query, kl, acceptLang);
        const pVal = safeParam[opts.safeSearch] || '-1';
        const nUrl = `https://duckduckgo.com/news.js?l=${encodeURIComponent(kl)}&o=json&q=${encodeURIComponent(opts.query)}&vqd=${encodeURIComponent(session.vqd)}&p=${pVal}`;
        const r = await fetch(nUrl, {
          headers: {
            'User-Agent': SAFARI_UA,
            Referer: 'https://duckduckgo.com/',
            'Accept-Language': acceptLang,
          },
          signal: AbortSignal.timeout(9000),
        });
        if (!r.ok) return [];
        const data = (await r.json()) as { results?: Array<Record<string, unknown>> };
        return (data.results || [])
          .filter((item) => item.url && item.title)
          .map((item, idx): NewsResult => {
            const url = String(item.url);
            const dateUnix = typeof item.date === 'number' ? item.date * 1000 : Date.now();
            return {
              id: `dnews-${idx}-${extractHostname(url)}`,
              title: sanitizeBoldTags(String(item.title)),
              url,
              source: decodeHtmlEntities(String(item.source || extractHostname(url))),
              sourceDomain: extractHostname(url),
              publishedAt: new Date(dateUnix).toUTCString(),
              snippet: sanitizeBoldTags(String(item.excerpt || '')),
              imageUrl: item.image ? String(item.image) : undefined,
            };
          });
      })(),
    ]);

    const seen = new Set<string>();
    const combined: NewsResult[] = [];
    const addUnique = (arr: NewsResult[]) => {
      for (const item of arr) {
        const key = item.url.split('?')[0].toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          combined.push(item);
        }
      }
    };

    if (ddgNews.status === 'fulfilled') addUnique(ddgNews.value);
    if (bingNews.status === 'fulfilled') addUnique(bingNews.value);
    allResults = combined;

    setCached(responseCache, cacheKey, {
      query: opts.query,
      category: 'news',
      page: 1,
      perPage: opts.perPage,
      hasMore: false,
      totalReturned: allResults.length,
      provider: 'searlok-news',
      results: allResults,
    });
  }

  const start = (opts.page - 1) * opts.perPage;
  const pageItems = allResults.slice(start, start + opts.perPage);
  return {
    query: opts.query,
    category: 'news',
    page: opts.page,
    perPage: opts.perPage,
    hasMore: start + opts.perPage < allResults.length,
    totalReturned: allResults.length,
    provider: 'searlok-news',
    results: pageItems,
  };
}

export async function performSearch(opts: SearchQueryOptions): Promise<SearchResponse> {
  // Check if user configured dedicated Serper API key
  if (process.env.SERPER_API_KEY) {
    const serperResult = await searchViaSerper(opts);
    if (serperResult) return serperResult;
  }

  switch (opts.category) {
    case 'web':
      return searchWebLive(opts);
    case 'images':
      return searchImagesLive(opts);
    case 'videos':
      return searchVideosLive(opts);
    case 'news':
      return searchNewsLive(opts);
    default:
      return searchWebLive(opts);
  }
}

export async function fetchSuggestions(query: string, language = 'en', region = 'US'): Promise<string[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const { hl, gl, kl } = mapLocale(language, region);

  try {
    const url = `https://suggestqueries.google.com/complete/search?client=firefox&hl=${encodeURIComponent(hl)}&gl=${encodeURIComponent(gl)}&q=${encodeURIComponent(trimmed)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': SAFARI_UA },
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const json = (await res.json()) as [string, string[]];
      if (Array.isArray(json?.[1])) {
        return json[1].slice(0, 8);
      }
    }
  } catch {
    // Fallback to DDG autocomplete below
  }

  try {
    const ddgAc = `https://duckduckgo.com/ac/?q=${encodeURIComponent(trimmed)}&kl=${encodeURIComponent(kl)}`;
    const res = await fetch(ddgAc, {
      headers: { 'User-Agent': SAFARI_UA },
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const arr = (await res.json()) as Array<{ phrase?: string }>;
      return arr.map((x) => x.phrase || '').filter(Boolean).slice(0, 8);
    }
  } catch {
    return [];
  }

  return [];
}
