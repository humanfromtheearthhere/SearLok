export type SearchCategory = 'all' | 'ai' | 'web' | 'images' | 'videos' | 'news';

export type SafeSearchLevel = 'strict' | 'moderate' | 'off';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface WebSitelink {
  title: string;
  url: string;
  snippet?: string;
}

export interface WebResult {
  id: string;
  title: string;
  url: string;
  displayUrl: string;
  siteName: string;
  hostname: string;
  faviconUrl: string;
  snippet: string;
  sitelinks?: WebSitelink[];
}

export interface ImageResult {
  id: string;
  title: string;
  imageUrl: string;
  thumbnailUrl: string;
  sourceUrl: string;
  sourceDomain: string;
  width?: number;
  height?: number;
}

export interface VideoResult {
  id: string;
  title: string;
  url: string;
  thumbnailUrl: string;
  duration?: string;
  publisher: string;
  uploader?: string;
  publishedAt?: string;
  views?: string;
  description?: string;
  embedUrl?: string;
}

export interface NewsResult {
  id: string;
  title: string;
  url: string;
  source: string;
  sourceDomain: string;
  publishedAt: string;
  snippet: string;
  imageUrl?: string;
}

export type AnySearchResult = WebResult | ImageResult | VideoResult | NewsResult;

export interface AiCitation {
  title: string;
  url: string;
  domain: string;
}

export interface AiOverview {
  summary: string;
  bullets?: string[];
  citations: AiCitation[];
  followUpQuestions?: string[];
  poweredBy: 'gemini' | 'knowledge-synthesis';
}

export interface RelatedQuestion {
  question: string;
  answer: string;
  sourceTitle?: string;
  sourceUrl?: string;
}

export interface SearchResponse<T = AnySearchResult> {
  query: string;
  category: SearchCategory;
  page: number;
  perPage: number;
  hasMore: boolean;
  totalReturned: number;
  provider: string;
  results: T[];
  aiOverview?: AiOverview;
  relatedQuestions?: RelatedQuestion[];
  relatedSearches?: string[];
}

export interface SearchPreferences {
  theme: ThemeMode;
  language: string;
  region: string;
  safeSearch: SafeSearchLevel;
  resultsPerPage: 10 | 20;
  openInNewTab: boolean;
  showSuggestions: boolean;
  saveHistory: boolean;
}

export interface LocalAccount {
  name: string;
  email: string;
  signedInAt: string;
}

export const DEFAULT_PREFERENCES: SearchPreferences = {
  theme: 'system',
  language: 'en',
  region: 'US',
  safeSearch: 'moderate',
  resultsPerPage: 10,
  openInNewTab: true,
  showSuggestions: true,
  saveHistory: true,
};
