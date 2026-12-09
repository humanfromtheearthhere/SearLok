import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Newspaper,
  Play,
  RefreshCw,
  Settings,
  User,
  Video,
  X,
} from 'lucide-react';
import { Fragment, useState } from 'react';
import type {
  ImageResult,
  LocalAccount,
  NewsResult,
  SearchCategory,
  SearchPreferences,
  SearchResponse,
  VideoResult,
  WebResult,
} from '../types/search';
import { BrandLogo } from './BrandLogo';
import { SearchBar } from './SearchBar';
import type { SettingsTab } from './SettingsPage';

interface ResultsPageProps {
  inputValue: string;
  committedQuery: string;
  activeCategory: SearchCategory;
  page: number;
  isDark: boolean;
  preferences: SearchPreferences;
  account: LocalAccount | null;
  recentHistory: string[];
  loading: boolean;
  error: string | null;
  data: SearchResponse | null;
  onInputChange: (q: string) => void;
  onSearch: (q: string, category?: SearchCategory, page?: number) => void;
  onCategoryChange: (cat: SearchCategory) => void;
  onPageChange: (nextPage: number) => void;
  onRemoveHistory: (q: string) => void;
  onGoHome: () => void;
  onOpenSettings: (tab?: SettingsTab) => void;
  onOpenAccount: () => void;
  onRetry: () => void;
}

const CATEGORY_TABS: { id: SearchCategory; label: string }[] = [
  { id: 'web', label: 'Web' },
  { id: 'images', label: 'Images' },
  { id: 'videos', label: 'Videos' },
  { id: 'news', label: 'News' },
];

function HighlightedText({ text, query }: { text: string; query: string }) {
  if (!text) return null;
  const tokens = query
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .slice(0, 6);
  if (tokens.length === 0) return <>{text}</>;

  const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <strong key={idx} className="font-semibold text-zinc-900 dark:text-zinc-100">
            {part}
          </strong>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        )
      )}
    </>
  );
}

function SiteFavicon({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span className="w-5 h-5 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
        <Globe className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
      </span>
    );
  }

  return (
    <span className="w-5 h-5 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center overflow-hidden shrink-0">
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-3.5 h-3.5 object-contain"
      />
    </span>
  );
}

function formatNewsDate(raw: string): string {
  if (!raw) return '';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  const diffMs = Date.now() - date.getTime();
  const diffHrs = Math.floor(diffMs / 3600000);
  if (diffHrs >= 0 && diffHrs < 1) {
    const mins = Math.max(1, Math.floor(diffMs / 60000));
    return `${mins}m ago`;
  }
  if (diffHrs >= 1 && diffHrs < 24) {
    return `${diffHrs}h ago`;
  }
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function ResilientThumbnail({
  src,
  alt,
  fallbackType,
  className = '',
}: {
  src?: string;
  alt: string;
  fallbackType: 'image' | 'video' | 'news';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const Icon = fallbackType === 'video' ? Video : fallbackType === 'news' ? Newspaper : ImageIcon;
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 bg-zinc-100 dark:bg-zinc-800/80 text-zinc-400 dark:text-zinc-500 ${className}`}
      >
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function ResultsPage({
  inputValue,
  committedQuery,
  activeCategory,
  page,
  isDark,
  preferences,
  account,
  recentHistory,
  loading,
  error,
  data,
  onInputChange,
  onSearch,
  onCategoryChange,
  onPageChange,
  onRemoveHistory,
  onGoHome,
  onOpenSettings,
  onOpenAccount,
  onRetry,
}: ResultsPageProps) {
  const [selectedImage, setSelectedImage] = useState<ImageResult | null>(null);
  const [previewVideo, setPreviewVideo] = useState<VideoResult | null>(null);

  const linkTarget = preferences.openInNewTab ? '_blank' : '_self';
  const linkRel = preferences.openInNewTab ? 'noopener noreferrer' : undefined;

  const renderSkeleton = () => {
    if (activeCategory === 'images') {
      return (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="space-y-2 animate-pulse">
              <div className="aspect-[4/3] rounded-lg bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-3.5 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-3 w-1/2 rounded bg-zinc-100 dark:bg-zinc-800/60" />
            </div>
          ))}
        </div>
      );
    }

    if (activeCategory === 'videos') {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-2.5 animate-pulse">
              <div className="aspect-video rounded-lg bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-4 w-11/12 rounded bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-3.5 w-2/3 rounded bg-zinc-100 dark:bg-zinc-800/60" />
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="max-w-3xl space-y-7">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="space-y-2 animate-pulse">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-full bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-3 w-44 rounded bg-zinc-200 dark:bg-zinc-800" />
            </div>
            <div className="h-5 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-3.5 w-full rounded bg-zinc-100 dark:bg-zinc-800/60" />
            <div className="h-3.5 w-5/6 rounded bg-zinc-100 dark:bg-zinc-800/60" />
          </div>
        ))}
      </div>
    );
  };

  const renderWebResults = (items: WebResult[]) => (
    <div className="max-w-3xl space-y-7">
      {items.map((item) => (
        <article key={item.id} className="group">
          <div className="flex items-center gap-2.5 mb-1">
            <SiteFavicon src={item.faviconUrl} alt={item.siteName} />
            <div className="min-w-0 flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400">
              <span className="font-medium text-zinc-800 dark:text-zinc-200 truncate">
                {item.siteName || item.hostname}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {item.displayUrl}
              </span>
            </div>
          </div>

          <h3 className="text-lg sm:text-[19px] font-semibold leading-snug">
            <a
              href={item.url}
              target={linkTarget}
              rel={linkRel}
              className="text-red-700 dark:text-red-400 hover:underline visited:text-rose-900 dark:visited:text-rose-300"
            >
              {item.title}
            </a>
          </h3>

          {item.snippet && (
            <p className="mt-1 text-sm sm:text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-300">
              <HighlightedText text={item.snippet} query={committedQuery} />
            </p>
          )}

          {item.sitelinks && item.sitelinks.length > 0 && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 pl-3 border-l border-zinc-200 dark:border-zinc-800">
              {item.sitelinks.map((sl) => (
                <a
                  key={sl.url}
                  href={sl.url}
                  target={linkTarget}
                  rel={linkRel}
                  className="block group/sl py-0.5"
                >
                  <div className="text-sm font-medium text-red-700 dark:text-red-400 group-hover/sl:underline truncate">
                    {sl.title}
                  </div>
                  {sl.snippet && (
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{sl.snippet}</div>
                  )}
                </a>
              ))}
            </div>
          )}
        </article>
      ))}
    </div>
  );

  const renderImageResults = (items: ImageResult[]) => (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
      {items.map((item) => (
        <figure key={item.id} className="group flex flex-col">
          <button
            type="button"
            onClick={() => setSelectedImage(item)}
            className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 cursor-pointer"
          >
            <ResilientThumbnail
              src={item.thumbnailUrl || item.imageUrl}
              alt={item.title}
              fallbackType="image"
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-150"
            />
          </button>
          <figcaption className="mt-2 min-w-0">
            <a
              href={item.sourceUrl || item.imageUrl}
              target={linkTarget}
              rel={linkRel}
              className="block text-xs sm:text-sm font-medium text-zinc-800 dark:text-zinc-200 hover:text-red-600 dark:hover:text-red-400 truncate"
            >
              {item.title}
            </a>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
              {item.sourceDomain}
              {item.width && item.height ? ` · ${item.width}×${item.height}` : ''}
            </div>
          </figcaption>
        </figure>
      ))}
    </div>
  );

  const renderVideoResults = (items: VideoResult[]) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {items.map((item) => (
        <article key={item.id} className="group flex flex-col">
          <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900">
            <a
              href={item.url}
              target={linkTarget}
              rel={linkRel}
              className="block w-full h-full"
              aria-label={`Watch ${item.title}`}
            >
              <ResilientThumbnail
                src={item.thumbnailUrl}
                alt={item.title}
                fallbackType="video"
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-150"
              />
            </a>
            {item.duration && (
              <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-[11px] font-mono tabular-nums pointer-events-none">
                {item.duration}
              </span>
            )}
            {item.embedUrl && (
              <button
                type="button"
                onClick={() => setPreviewVideo(item)}
                aria-label={`Play preview for ${item.title}`}
                className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded bg-black/75 hover:bg-red-600 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Preview</span>
              </button>
            )}
          </div>

          <div className="mt-2.5 min-w-0">
            <h3 className="text-sm sm:text-[15px] font-semibold leading-snug line-clamp-2">
              <a
                href={item.url}
                target={linkTarget}
                rel={linkRel}
                className="text-zinc-900 dark:text-zinc-100 hover:text-red-600 dark:hover:text-red-400"
              >
                {item.title}
              </a>
            </h3>

            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              <span>{item.uploader || item.publisher}</span>
              {item.views && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{item.views}</span>
                </>
              )}
              {item.publishedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{item.publishedAt}</span>
                </>
              )}
            </div>

            {item.description && (
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                {item.description}
              </p>
            )}
          </div>
        </article>
      ))}
    </div>
  );

  const renderNewsResults = (items: NewsResult[]) => (
    <div className="max-w-3xl divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
      {items.map((item) => (
        <article key={item.id} className="py-5 first:pt-1 flex items-start justify-between gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">
              <span className="font-semibold text-zinc-800 dark:text-zinc-200">{item.source}</span>
              {item.publishedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <time dateTime={item.publishedAt}>{formatNewsDate(item.publishedAt)}</time>
                </>
              )}
            </div>

            <h3 className="text-base sm:text-lg font-semibold leading-snug">
              <a
                href={item.url}
                target={linkTarget}
                rel={linkRel}
                className="text-red-700 dark:text-red-400 hover:underline"
              >
                {item.title}
              </a>
            </h3>

            {item.snippet && (
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300 line-clamp-2">
                {item.snippet}
              </p>
            )}
          </div>

          {item.imageUrl && (
            <a
              href={item.url}
              target={linkTarget}
              rel={linkRel}
              className="hidden sm:block w-28 h-20 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 shrink-0"
            >
              <ResilientThumbnail
                src={item.imageUrl}
                alt={item.title}
                fallbackType="news"
                className="w-full h-full object-cover"
              />
            </a>
          )}
        </article>
      ))}
    </div>
  );

  const results = data?.results || [];

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#0B0D11]">
      {/* Sticky Search Header */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0B0D11]/95 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3 pb-2 flex items-center gap-3 sm:gap-6">
          <button
            type="button"
            onClick={onGoHome}
            aria-label="SearLok Home"
            className="shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded-md py-0.5 cursor-pointer"
          >
            <span className="hidden sm:inline-flex">
              <BrandLogo isDark={isDark} size="sm" />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo isDark={isDark} variant="icon" size="sm" />
            </span>
          </button>

          <div className="flex-1 max-w-2xl">
            <SearchBar
              value={inputValue}
              onChange={onInputChange}
              onSubmit={(q) => onSearch(q, activeCategory, 1)}
              variant="compact"
              showSuggestions={preferences.showSuggestions}
              language={preferences.language}
              region={preferences.region}
              recentHistory={recentHistory}
              onRemoveHistory={onRemoveHistory}
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenSettings('general')}
              aria-label="Search settings"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onOpenAccount}
              aria-label="Account"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium border border-zinc-200 dark:border-zinc-700/80 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {account ? (
                <>
                  <span className="w-5 h-5 rounded-full bg-red-600 text-white text-[11px] font-semibold flex items-center justify-center uppercase">
                    {account.name.charAt(0)}
                  </span>
                  <span className="hidden md:inline max-w-[100px] truncate">{account.name}</span>
                </>
              ) : (
                <>
                  <User className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                  <span className="hidden sm:inline">Sign in</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Category Tabs Row */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-6 sm:pl-[148px]">
          {CATEGORY_TABS.map((tab) => {
            const isActive = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onCategoryChange(tab.id)}
                className={`py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-red-600 text-red-600 dark:border-red-500 dark:text-red-500'
                    : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Results Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className={activeCategory === 'images' || activeCategory === 'videos' ? '' : 'lg:pl-[124px]'}>
          {committedQuery && !loading && !error && data && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-5 tabular-nums">
              {results.length > 0
                ? `Page ${page} · Showing ${results.length} ${activeCategory} results for "${committedQuery}"`
                : `No ${activeCategory} results found for "${committedQuery}"`}
            </p>
          )}

          {loading && renderSkeleton()}

          {!loading && error && (
            <div className="max-w-xl rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 p-5">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Search request failed
                  </h2>
                  <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">{error}</p>
                  <button
                    type="button"
                    onClick={onRetry}
                    className="mt-3 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retry search</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {!loading && !error && committedQuery && results.length === 0 && (
            <div className="max-w-xl py-8">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                No matching {activeCategory} results found
              </h2>
              <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                Try different keywords, check your spelling, or switch to another search category.
              </p>
              {activeCategory !== 'web' && (
                <button
                  type="button"
                  onClick={() => onCategoryChange('web')}
                  className="mt-4 px-4 py-2 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  Search Web instead
                </button>
              )}
            </div>
          )}

          {!loading && !error && results.length > 0 && (
            <>
              {activeCategory === 'web' && renderWebResults(results as WebResult[])}
              {activeCategory === 'images' && renderImageResults(results as ImageResult[])}
              {activeCategory === 'videos' && renderVideoResults(results as VideoResult[])}
              {activeCategory === 'news' && renderNewsResults(results as NewsResult[])}

              {/* Pagination */}
              {(page > 1 || data?.hasMore) && (
                <nav
                  aria-label="Search results pagination"
                  className="mt-10 pt-6 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-3"
                >
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => onPageChange(page - 1)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </button>

                  <span className="px-3 text-sm text-zinc-600 dark:text-zinc-400 tabular-nums">
                    Page {page}
                  </span>

                  <button
                    type="button"
                    disabled={!data?.hasMore}
                    onClick={() => onPageChange(page + 1)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#0D1017]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
          <span>SearLok</span>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => onOpenSettings('about')} className="hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer">
              About SearLok
            </button>
            <button type="button" onClick={() => onOpenSettings('privacy')} className="hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer">
              Privacy Policy
            </button>
            <button type="button" onClick={() => onOpenSettings('terms')} className="hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer">
              Terms of Service
            </button>
          </div>
        </div>
      </footer>

      {/* Image Lightbox Modal */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={selectedImage.title}
          onClick={() => setSelectedImage(null)}
        >
          <div
            className="w-full max-w-4xl bg-white dark:bg-[#14171F] border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-zinc-800">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate pr-4">
                {selectedImage.title}
              </p>
              <button
                type="button"
                onClick={() => setSelectedImage(null)}
                aria-label="Close image preview"
                className="w-8 h-8 flex items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-zinc-100 dark:bg-black flex items-center justify-center max-h-[68vh] p-4">
              <img
                src={selectedImage.imageUrl}
                alt={selectedImage.title}
                referrerPolicy="no-referrer"
                className="max-h-[62vh] max-w-full object-contain rounded"
              />
            </div>
            <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <span className="text-zinc-600 dark:text-zinc-400">
                {selectedImage.sourceDomain}
                {selectedImage.width && selectedImage.height
                  ? ` · ${selectedImage.width} × ${selectedImage.height}`
                  : ''}
              </span>
              <div className="flex items-center gap-2.5">
                <a
                  href={selectedImage.imageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 font-medium"
                >
                  <span>Full image</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                {selectedImage.sourceUrl && (
                  <a
                    href={selectedImage.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium"
                  >
                    <span>Visit page</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Video Preview Modal */}
      {previewVideo && previewVideo.embedUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={previewVideo.title}
          onClick={() => setPreviewVideo(null)}
        >
          <div
            className="w-full max-w-3xl bg-white dark:bg-[#14171F] border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-zinc-800">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate pr-4">
                {previewVideo.title}
              </p>
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                aria-label="Close video preview"
                className="w-8 h-8 flex items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={previewVideo.embedUrl}
                title={previewVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm">
              <span className="text-zinc-600 dark:text-zinc-400">
                {previewVideo.uploader || previewVideo.publisher}
              </span>
              <a
                href={previewVideo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium"
              >
                <span>Open source</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
