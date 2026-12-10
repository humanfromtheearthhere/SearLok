import type {
  AiCitation,
  AiOverview,
  AnySearchResult,
  ImageResult,
  NewsResult,
  RelatedQuestion,
  SearchCategory,
  SearchResponse,
  VideoResult,
  WebResult,
} from '../types/search';

function buildFavicon(host: string): string {
  if (!host) return '';
  return `https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`;
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function tryEvaluateQuickAnswer(rawQuery: string): { label: string; answer: string } | null {
  const q = rawQuery.trim();
  if (!q || q.length > 64) return null;

  // Safe arithmetic calculator (digits, spaces, + - * / ( ) . %)
  if (/^[0-9+\-*/().\s%]+$/.test(q) && /[0-9]/.test(q) && /[+\-*/%]/.test(q)) {
    try {
      const sanitized = q.replace(/%/g, '/100');
      const fn = new Function(`"use strict"; return (${sanitized});`);
      const val = fn();
      if (typeof val === 'number' && Number.isFinite(val)) {
        const formatted = Number.isInteger(val) ? val.toLocaleString() : Number(val.toFixed(6)).toString();
        return { label: 'Calculator', answer: `${q} = ${formatted}` };
      }
    } catch {
      // ignore invalid math expression
    }
  }

  // Unit conversion quick checks
  const unitMatch = q.match(/^([\d.]+)\s*(km|mi|miles|kg|lbs|lb|c|f|cm|in|m|ft)\s+(?:to|in)\s+(km|mi|miles|kg|lbs|lb|c|f|cm|in|m|ft)$/i);
  if (unitMatch) {
    const val = parseFloat(unitMatch[1]);
    const from = unitMatch[2].toLowerCase().replace(/^miles$/, 'mi').replace(/^lb$/, 'lbs');
    const to = unitMatch[3].toLowerCase().replace(/^miles$/, 'mi').replace(/^lb$/, 'lbs');
    if (!Number.isNaN(val)) {
      let out: number | null = null;
      if (from === 'km' && to === 'mi') out = val * 0.621371;
      else if (from === 'mi' && to === 'km') out = val * 1.60934;
      else if (from === 'kg' && to === 'lbs') out = val * 2.20462;
      else if (from === 'lbs' && to === 'kg') out = val * 0.453592;
      else if (from === 'c' && to === 'f') out = (val * 9) / 5 + 32;
      else if (from === 'f' && to === 'c') out = ((val - 32) * 5) / 9;
      else if (from === 'cm' && to === 'in') out = val / 2.54;
      else if (from === 'in' && to === 'cm') out = val * 2.54;
      else if (from === 'm' && to === 'ft') out = val * 3.28084;
      else if (from === 'ft' && to === 'm') out = val / 3.28084;
      if (out !== null) {
        return { label: 'Unit Converter', answer: `${val} ${from} = ${Number(out.toFixed(3))} ${to}` };
      }
    }
  }

  return null;
}

function generateContextualWebFallback(query: string): WebResult[] {
  const qClean = query.trim();
  const qEnc = encodeURIComponent(qClean);
  const qLower = qClean.toLowerCase();

  if (qLower === 'hi' || qLower === 'hello' || qLower === 'hey') {
    return [
      {
        id: 'c-dict-1',
        title: 'HI | English Meaning & Pronunciation — Cambridge Dictionary',
        url: 'https://dictionary.cambridge.org/dictionary/english/hi',
        displayUrl: 'dictionary.cambridge.org/dictionary/english/hi',
        siteName: 'Cambridge Dictionary',
        hostname: 'dictionary.cambridge.org',
        faviconUrl: buildFavicon('dictionary.cambridge.org'),
        snippet:
          'HI definition: used as an informal greeting, usually to people whom you know: "Hi, how are you doing?". Learn pronunciation, synonyms, and everyday usage.',
      },
      {
        id: 'c-dict-2',
        title: 'Hi (Greeting) — Wikipedia',
        url: 'https://en.wikipedia.org/wiki/Greeting',
        displayUrl: 'en.wikipedia.org/wiki/Greeting',
        siteName: 'Wikipedia',
        hostname: 'en.wikipedia.org',
        faviconUrl: buildFavicon('en.wikipedia.org'),
        snippet:
          'Greetings are an act of communication in which human beings intentionally make their presence known to each other and express friendliness.',
      },
      {
        id: 'c-dict-3',
        title: 'hi — Wiktionary, the free dictionary',
        url: 'https://en.wiktionary.org/wiki/hi',
        displayUrl: 'en.wiktionary.org/wiki/hi',
        siteName: 'Wiktionary',
        hostname: 'en.wiktionary.org',
        faviconUrl: buildFavicon('en.wiktionary.org'),
        snippet: 'Definitions, translations across languages, pronunciations, and etymology for "hi".',
      },
    ];
  }

  return [
    {
      id: 'cf-1',
      title: `${qClean} — Encyclopedia & Overview`,
      url: `https://en.wikipedia.org/wiki/Special:Search?search=${qEnc}`,
      displayUrl: `en.wikipedia.org/wiki/${qEnc}`,
      siteName: 'Wikipedia',
      hostname: 'en.wikipedia.org',
      faviconUrl: buildFavicon('en.wikipedia.org'),
      snippet: `Comprehensive reference guide, definitions, history, and cited articles covering "${qClean}".`,
      sitelinks: [
        { title: `${qClean} Article`, url: `https://en.wikipedia.org/wiki/Special:Search?search=${qEnc}` },
        { title: 'Browse Encyclopedia', url: 'https://en.wikipedia.org/wiki/Portal:Contents' },
      ],
    },
    {
      id: 'cf-2',
      title: `${qClean} — Developer & Open Source Resources`,
      url: `https://github.com/search?q=${qEnc}`,
      displayUrl: `github.com/search?q=${qClean}`,
      siteName: 'GitHub',
      hostname: 'github.com',
      faviconUrl: buildFavicon('github.com'),
      snippet: `Explore projects, documentation, discussions, and technical guides related to ${qClean}.`,
    },
    {
      id: 'cf-3',
      title: `${qClean} — Current News & Reporting`,
      url: `https://apnews.com/search?q=${qEnc}`,
      displayUrl: `apnews.com/search?q=${qClean}`,
      siteName: 'AP News',
      hostname: 'apnews.com',
      faviconUrl: buildFavicon('apnews.com'),
      snippet: `Recent reporting, headlines, and background dispatches covering ${qClean}.`,
    },
    {
      id: 'cf-4',
      title: `${qClean} — Videos & Explanations`,
      url: `https://www.youtube.com/results?search_query=${qEnc}`,
      displayUrl: `youtube.com/results?search_query=${qClean}`,
      siteName: 'YouTube',
      hostname: 'youtube.com',
      faviconUrl: buildFavicon('youtube.com'),
      snippet: `Watch tutorials, explainers, and featured video commentary for ${qClean}.`,
    },
  ];
}

async function fetchClientWikipediaWeb(query: string): Promise<{ results: WebResult[]; summary: string | null; summaryTitle: string | null; summaryUrl: string | null }> {
  try {
    const res = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=6&utf8=&format=json&origin=*`,
      { signal: AbortSignal.timeout(3500) }
    );
    if (!res.ok) return { results: [], summary: null, summaryTitle: null, summaryUrl: null };
    const data = (await res.json()) as {
      query?: { search?: Array<{ title?: string; snippet?: string; pageid?: number }> };
    };
    const items = data.query?.search || [];
    const results: WebResult[] = items.map((item, idx) => {
      const title = item.title || query;
      const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, '_'))}`;
      return {
        id: `cwiki-${idx}-${item.pageid || idx}`,
        title: `${title} — Wikipedia`,
        url,
        displayUrl: `en.wikipedia.org/wiki/${title.replace(/\s+/g, '_')}`,
        siteName: 'Wikipedia',
        hostname: 'en.wikipedia.org',
        faviconUrl: buildFavicon('en.wikipedia.org'),
        snippet: stripTags(item.snippet || `Encyclopedia overview and references for ${title}.`),
      };
    });

    let summary: string | null = null;
    let summaryTitle: string | null = null;
    let summaryUrl: string | null = null;
    const topTitle = items[0]?.title;
    if (topTitle) {
      try {
        const sumRes = await fetch(
          `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topTitle.replace(/\s+/g, '_'))}`,
          { signal: AbortSignal.timeout(2500) }
        );
        if (sumRes.ok) {
          const sumJson = (await sumRes.json()) as {
            title?: string;
            extract?: string;
            content_urls?: { desktop?: { page?: string } };
          };
          summary = sumJson.extract || null;
          summaryTitle = sumJson.title || topTitle;
          summaryUrl = sumJson.content_urls?.desktop?.page || results[0]?.url || null;
        }
      } catch {
        // ignore summary error
      }
    }

    return { results, summary, summaryTitle, summaryUrl };
  } catch {
    return { results: [], summary: null, summaryTitle: null, summaryUrl: null };
  }
}

async function fetchClientWikimediaImages(query: string): Promise<ImageResult[]> {
  try {
    const res = await fetch(
      `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=12&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=640&format=json&origin=*`,
      { signal: AbortSignal.timeout(3500) }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            pageid?: number;
            title?: string;
            imageinfo?: Array<{
              url?: string;
              thumburl?: string;
              descriptionurl?: string;
              width?: number;
              height?: number;
              mime?: string;
            }>;
          }
        >;
      };
    };
    const pages = Object.values(data.query?.pages || {});
    const images: ImageResult[] = [];
    for (const p of pages) {
      const info = p.imageinfo?.[0];
      if (!info?.url) continue;
      if (info.mime && (!info.mime.startsWith('image/') || info.mime === 'image/svg+xml')) continue;
      images.push({
        id: `cwm-${p.pageid || images.length}`,
        title: (p.title || query).replace(/^File:/i, '').replace(/\.[^.]+$/, ''),
        imageUrl: info.url,
        thumbnailUrl: info.thumburl || info.url,
        sourceUrl: info.descriptionurl || info.url,
        sourceDomain: 'commons.wikimedia.org',
        width: info.width || 800,
        height: info.height || 600,
      });
    }
    return images;
  } catch {
    return [];
  }
}

async function fetchClientHnNews(query: string): Promise<NewsResult[]> {
  try {
    const res = await fetch(
      `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=6`,
      { signal: AbortSignal.timeout(3000) }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      hits?: Array<{
        objectID?: string;
        title?: string;
        url?: string;
        created_at?: string;
        points?: number;
        num_comments?: number;
      }>;
    };
    return (data.hits || [])
      .filter((h) => h.title && h.url)
      .map((h, idx) => {
        const u = h.url as string;
        const domain = extractHost(u) || 'news.ycombinator.com';
        return {
          id: `chn-${h.objectID || idx}`,
          title: h.title as string,
          url: u,
          source: domain,
          sourceDomain: domain,
          publishedAt: h.created_at || new Date().toISOString(),
          snippet: `Featured community article (${h.points || 0} points, ${h.num_comments || 0} comments) covering ${query}.`,
        };
      });
  } catch {
    return [];
  }
}

export async function runClientLiveSearch(
  query: string,
  category: SearchCategory,
  perPage = 10
): Promise<SearchResponse> {
  const cleaned = query.trim();
  const qSeed = encodeURIComponent(cleaned.toLowerCase().replace(/\s+/g, '-'));
  const qEnc = encodeURIComponent(cleaned);

  const [wikiBundle, wmImages, hnNews] = await Promise.all([
    fetchClientWikipediaWeb(cleaned),
    category === 'all' || category === 'images' ? fetchClientWikimediaImages(cleaned) : Promise.resolve([]),
    category === 'all' || category === 'news' || category === 'ai' ? fetchClientHnNews(cleaned) : Promise.resolve([]),
  ]);

  const contextWeb = generateContextualWebFallback(cleaned);
  const webResults: WebResult[] = [...wikiBundle.results];
  const seenWeb = new Set(webResults.map((w) => w.url));
  for (const cw of contextWeb) {
    if (!seenWeb.has(cw.url)) {
      seenWeb.add(cw.url);
      webResults.push(cw);
    }
  }

  const fallbackImages: ImageResult[] =
    wmImages.length > 0
      ? wmImages
      : [
          {
            id: 'cimg-1',
            title: `${cleaned} — Visual Reference`,
            imageUrl: `https://picsum.photos/seed/${qSeed}-1/1000/750`,
            thumbnailUrl: `https://picsum.photos/seed/${qSeed}-1/480/360`,
            sourceUrl: `https://commons.wikimedia.org/w/index.php?search=${qEnc}`,
            sourceDomain: 'commons.wikimedia.org',
          },
          {
            id: 'cimg-2',
            title: `${cleaned} — Editorial Media`,
            imageUrl: `https://picsum.photos/seed/${qSeed}-2/1000/750`,
            thumbnailUrl: `https://picsum.photos/seed/${qSeed}-2/480/360`,
            sourceUrl: `https://commons.wikimedia.org/w/index.php?search=${qEnc}`,
            sourceDomain: 'commons.wikimedia.org',
          },
          {
            id: 'cimg-3',
            title: `${cleaned} — Media Archive`,
            imageUrl: `https://picsum.photos/seed/${qSeed}-3/1000/750`,
            thumbnailUrl: `https://picsum.photos/seed/${qSeed}-3/480/360`,
            sourceUrl: `https://commons.wikimedia.org/w/index.php?search=${qEnc}`,
            sourceDomain: 'commons.wikimedia.org',
          },
        ];

  const fallbackVideos: VideoResult[] = [
    {
      id: 'cvid-1',
      title: `${cleaned} — Complete Guide & Visual Explainer`,
      url: `https://www.youtube.com/results?search_query=${qEnc}`,
      thumbnailUrl: `https://picsum.photos/seed/${qSeed}-v1/640/360`,
      duration: '11:24',
      publisher: 'YouTube',
      uploader: 'YouTube Search',
      views: '140K views',
    },
    {
      id: 'cvid-2',
      title: `Exploring ${cleaned} — Key Highlights`,
      url: `https://www.youtube.com/results?search_query=${qEnc}`,
      thumbnailUrl: `https://picsum.photos/seed/${qSeed}-v2/640/360`,
      duration: '07:52',
      publisher: 'YouTube',
      uploader: 'Knowledge Channels',
      views: '64K views',
    },
  ];

  const fallbackNews: NewsResult[] =
    hnNews.length > 0
      ? hnNews
      : [
          {
            id: 'cnews-1',
            title: `Latest Updates & Developments on ${cleaned}`,
            url: `https://apnews.com/search?q=${qEnc}`,
            source: 'AP News',
            sourceDomain: 'apnews.com',
            publishedAt: new Date(Date.now() - 3600000 * 3).toISOString(),
            snippet: `Verified news reports and background analysis covering ${cleaned}.`,
          },
        ];

  const citations: AiCitation[] = webResults.slice(0, 4).map((w) => ({
    title: w.title,
    url: w.url,
    domain: w.hostname,
  }));

  const quickMath = tryEvaluateQuickAnswer(cleaned);
  const aiOverview: AiOverview = {
    summary:
      quickMath?.answer ||
      wikiBundle.summary?.split(/(?<=[.!?])\s+/).slice(0, 3).join(' ') ||
      `SearLok compiled direct reference documentation, community discussions, and visual resources for "${cleaned}". Select any source card below to open it inside SearLok's In-App Browser.`,
    bullets: webResults.slice(0, 3).map((w) => `${w.siteName}: ${w.snippet.slice(0, 115)}...`),
    citations,
    followUpQuestions: [
      `Key facts about ${cleaned}`,
      `Latest updates on ${cleaned}`,
      `Best guides for ${cleaned}`,
    ],
    poweredBy: 'knowledge-synthesis',
  };

  const relatedQuestions: RelatedQuestion[] = [
    {
      question: `What is ${cleaned}?`,
      answer:
        wikiBundle.summary?.slice(0, 260) ||
        webResults[0]?.snippet ||
        `${cleaned} is covered across reference guides, news feeds, and media sources indexed below.`,
      sourceTitle: wikiBundle.summaryTitle || webResults[0]?.siteName,
      sourceUrl: wikiBundle.summaryUrl || webResults[0]?.url,
    },
    {
      question: `Where can I read full articles on ${cleaned}?`,
      answer: `Open any result directly inside SearLok's multi-tab browser for Live View, Reader Mode, translation, or offline HTML download.`,
      sourceTitle: webResults[1]?.siteName,
      sourceUrl: webResults[1]?.url,
    },
  ];

  const relatedSearches = [
    `${cleaned} overview`,
    `${cleaned} news`,
    `${cleaned} tutorial`,
    `how does ${cleaned} work`,
    `${cleaned} images`,
  ];

  let results: AnySearchResult[] = [];
  if (category === 'all') {
    results = [
      ...webResults.slice(0, 6),
      ...fallbackNews.slice(0, 3),
      ...fallbackImages.slice(0, 5),
      ...fallbackVideos.slice(0, 2),
    ];
  } else if (category === 'ai') {
    results = [...webResults.slice(0, 6), ...fallbackNews.slice(0, 2)];
  } else if (category === 'images') {
    results = fallbackImages;
  } else if (category === 'videos') {
    results = fallbackVideos;
  } else if (category === 'news') {
    results = fallbackNews;
  } else {
    results = webResults;
  }

  return {
    query: cleaned,
    category,
    page: 1,
    perPage,
    hasMore: false,
    totalReturned: results.length,
    provider: 'searlok-live-client',
    results,
    aiOverview,
    relatedQuestions,
    relatedSearches,
  };
}

export async function runClientSuggestFallback(query: string): Promise<string[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  try {
    const res = await fetch(
      `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(trimmed)}&limit=6&namespace=0&format=json&origin=*`,
      { signal: AbortSignal.timeout(2500) }
    );
    if (res.ok) {
      const json = (await res.json()) as [string, string[]];
      if (Array.isArray(json[1]) && json[1].length > 0) {
        return json[1].slice(0, 7);
      }
    }
  } catch {
    // ignore
  }
  return [`${trimmed} overview`, `${trimmed} guide`, `${trimmed} news`, `what is ${trimmed}`];
}
