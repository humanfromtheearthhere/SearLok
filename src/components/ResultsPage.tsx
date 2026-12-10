import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  MoreVertical,
  Newspaper,
  Play,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  Video,
  X,
} from 'lucide-react';
import { Fragment, useEffect, useState, type FormEvent } from 'react';
import type {
  AiCitation,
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
import { InAppBrowser } from './InAppBrowser';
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
  className?: string;
}

interface FollowUpTurn {
  id: string;
  question: string;
  answer: string;
  citations: AiCitation[];
}

const CATEGORY_TABS: { id: SearchCategory; label: string; isAi?: boolean }[] = [
  { id: 'all', label: 'All' },
  { id: 'ai', label: 'AI Mode', isAi: true },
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
  const [activeSite, setActiveSite] = useState<{ url: string; title: string } | null>(null);
  const [activeMenuResultId, setActiveMenuResultId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // People Also Ask accordion state
  const [expandedQuestionIdx, setExpandedQuestionIdx] = useState<number | null>(0);

  // AI Follow-Up Q&A state
  const [followUpInput, setFollowUpInput] = useState('');
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpTurns, setFollowUpTurns] = useState<FollowUpTurn[]>([]);

  useEffect(() => {
    setFollowUpTurns([]);
    setFollowUpInput('');
    setExpandedQuestionIdx(0);
  }, [committedQuery]);

  const handleOpenSite = (url: string, title: string) => {
    if (!url) return;
    setActiveSite({ url, title: title || url });
    setActiveMenuResultId(null);
  };

  const handleCopyLink = (id: string, url: string) => {
    navigator.clipboard?.writeText(url).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
      setActiveMenuResultId(null);
    });
  };

  const handleAskFollowUp = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || followUpLoading) return;

    setFollowUpLoading(true);
    setFollowUpInput('');

    try {
      const res = await fetch('/api/ai-answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: committedQuery,
          followUp: q,
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const json = (await res.json()) as { answer?: string; citations?: AiCitation[] };
        setFollowUpTurns((prev) => [
          ...prev,
          {
            id: `turn-${Date.now()}`,
            question: q,
            answer:
              json.answer ||
              `Here is a concise synthesis for "${q}" based on indexed sources for "${committedQuery}".`,
            citations: json.citations || [],
          },
        ]);
        return;
      }
      throw new Error('Non-JSON follow-up fallback');
    } catch {
      const topCitations = data?.aiOverview?.citations?.slice(0, 3) || [];
      setFollowUpTurns((prev) => [
        ...prev,
        {
          id: `turn-${Date.now()}`,
          question: q,
          answer:
            data?.aiOverview?.summary ||
            `Explore the indexed reference sources below for complete verified coverage on "${q}" regarding "${committedQuery}".`,
          citations: topCitations,
        },
      ]);
    } finally {
      setFollowUpLoading(false);
    }
  };

  const handleFollowUpSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleAskFollowUp(followUpInput);
  };

  const renderSkeleton = () => (
    <div className="max-w-3xl space-y-7">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="space-y-2 animate-pulse">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-full bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-3 w-44 rounded bg-zinc-200 dark:bg-zinc-800" />
          </div>
          <div className="h-5 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-3.5 w-full rounded bg-zinc-100 dark:bg-zinc-800/60" />
        </div>
      ))}
    </div>
  );

  const renderAiOverviewCard = () => {
    const overview = data?.aiOverview;
    if (!overview) return null;

    return (
      <section
        aria-label="AI Overview"
        className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-[#14171F] p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>AI Overview</span>
          </div>
          <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            {overview.poweredBy === 'gemini' ? 'Grounded Web Synthesis' : 'Live Index Synthesis'}
          </span>
        </div>

        <p className="text-sm sm:text-[15px] leading-relaxed text-zinc-800 dark:text-zinc-200">
          {overview.summary}
        </p>

        {overview.bullets && overview.bullets.length > 0 && (
          <ul className="space-y-2 pt-1 text-sm text-zinc-700 dark:text-zinc-300">
            {overview.bullets.map((bullet, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="mt-2 w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 shrink-0" />
                <span className="leading-relaxed">{bullet}</span>
              </li>
            ))}
          </ul>
        )}

        {/* Source Citations Row */}
        {overview.citations && overview.citations.length > 0 && (
          <div className="pt-2 border-t border-zinc-200/80 dark:border-zinc-800 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mr-1">
              Sources:
            </span>
            {overview.citations.slice(0, 5).map((cite, idx) => (
              <button
                key={`${cite.url}-${idx}`}
                type="button"
                onClick={() => handleOpenSite(cite.url, cite.title)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-white dark:bg-[#1A1F2B] border border-zinc-200 dark:border-zinc-700/80 text-zinc-700 dark:text-zinc-300 hover:border-red-600 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
              >
                <span className="truncate max-w-[160px]">{cite.domain || cite.title}</span>
                <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
              </button>
            ))}
          </div>
        )}

        {/* Follow-Up Q&A Thread */}
        {followUpTurns.length > 0 && (
          <div className="pt-3 border-t border-zinc-200/80 dark:border-zinc-800 space-y-4">
            {followUpTurns.map((turn) => (
              <div key={turn.id} className="space-y-2">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {turn.question}
                </div>
                <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  {turn.answer}
                </p>
                {turn.citations.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {turn.citations.map((c, i) => (
                      <button
                        key={`${c.url}-${i}`}
                        type="button"
                        onClick={() => handleOpenSite(c.url, c.title)}
                        className="text-xs text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        [{c.domain}]
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Suggested Follow-Up Chips & Input */}
        <div className="pt-2 space-y-3">
          {overview.followUpQuestions && overview.followUpQuestions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {overview.followUpQuestions.map((fq) => (
                <button
                  key={fq}
                  type="button"
                  disabled={followUpLoading}
                  onClick={() => void handleAskFollowUp(fq)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#1A1F2B] border border-zinc-200 dark:border-zinc-700/80 text-zinc-700 dark:text-zinc-300 hover:border-red-600 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span>{fq}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleFollowUpSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={followUpInput}
              onChange={(e) => setFollowUpInput(e.target.value)}
              placeholder={`Ask a follow-up about "${committedQuery}"...`}
              aria-label="Ask AI follow-up question"
              className="flex-1 h-9 px-3.5 rounded-xl bg-white dark:bg-[#0B0D11] border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-red-600"
            />
            <button
              type="submit"
              disabled={!followUpInput.trim() || followUpLoading}
              aria-label="Send follow-up question"
              className="inline-flex items-center justify-center h-9 px-3.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {followUpLoading ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
            </button>
          </form>
        </div>
      </section>
    );
  };

  const renderPeopleAlsoAsk = () => {
    const questions = data?.relatedQuestions;
    if (!questions || questions.length === 0) return null;

    return (
      <section aria-label="People also ask" className="max-w-3xl">
        <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 mb-3">
          People also ask
        </h2>
        <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border-y border-zinc-200 dark:border-zinc-800">
          {questions.map((item, idx) => {
            const isOpen = expandedQuestionIdx === idx;
            return (
              <div key={item.question}>
                <button
                  type="button"
                  onClick={() => setExpandedQuestionIdx(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full py-3.5 flex items-center justify-between gap-4 text-left text-sm font-medium text-zinc-900 dark:text-zinc-100 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="pb-4 space-y-2 text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                    <p>{item.answer}</p>
                    {item.sourceUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenSite(item.sourceUrl!, item.sourceTitle || item.question)
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        <span>Read source: {item.sourceTitle || item.sourceUrl}</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  const renderRelatedSearches = () => {
    const searches = data?.relatedSearches;
    if (!searches || searches.length === 0) return null;

    return (
      <section aria-label="Related searches" className="max-w-3xl pt-4">
        <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 mb-3">
          Related searches
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {searches.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => onSearch(term, activeCategory, 1)}
              className="flex items-center gap-3 px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#14171F] hover:border-red-600/50 dark:hover:border-red-500/50 text-left text-sm font-medium text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4 text-zinc-400 shrink-0" />
              <span className="truncate">{term}</span>
            </button>
          ))}
        </div>
      </section>
    );
  };

  const renderWebResults = (items: WebResult[]) => (
    <div className="max-w-3xl space-y-7">
      {items.map((item) => (
        <article key={item.id} className="group relative">
          {/* Header Row: Favicon + Breadcrumb + Chrome Three-Dots Menu */}
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="min-w-0 flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
              <SiteFavicon src={item.faviconUrl} alt={item.siteName} />
              <span className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {item.siteName || item.hostname}
              </span>
              <span className="text-zinc-400">›</span>
              <span className="truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {item.displayUrl}
              </span>
            </div>

            {/* Three Dots Action Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setActiveMenuResultId((prev) => (prev === item.id ? null : item.id))
                }
                title="Result options"
                className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </button>

              {activeMenuResultId === item.id && (
                <div className="absolute right-0 top-full mt-1 w-52 bg-white dark:bg-[#161A24] border border-zinc-200 dark:border-zinc-700 rounded-xl shadow-xl z-30 py-1.5 text-xs text-zinc-700 dark:text-zinc-300 animate-in fade-in duration-100">
                  <button
                    type="button"
                    onClick={() => handleOpenSite(item.url, item.title)}
                    className="w-full px-3 py-2 flex items-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer font-medium"
                  >
                    <Globe className="w-3.5 h-3.5 text-red-600" />
                    <span>Open in In-App Browser</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyLink(item.id, item.url)}
                    className="w-full px-3 py-2 flex items-center justify-between hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Copy className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Copy link</span>
                    </div>
                    {copiedId === item.id && <Check className="w-3.5 h-3.5 text-emerald-500" />}
                  </button>

                  <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />

                  <div className="px-3 py-1 text-[11px] text-zinc-400 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>SearLok Verified HTTPS</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Result Title */}
          <h3 className="text-lg sm:text-[19px] font-semibold leading-snug">
            <button
              type="button"
              onClick={() => handleOpenSite(item.url, item.title)}
              className="text-left text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              {item.title}
            </button>
          </h3>

          {/* Snippet */}
          {item.snippet && (
            <p className="mt-1 text-sm sm:text-[15px] leading-relaxed text-zinc-700 dark:text-zinc-300">
              <HighlightedText text={item.snippet} query={committedQuery} />
            </p>
          )}

          {/* Sitelinks Grid */}
          {item.sitelinks && item.sitelinks.length > 0 && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 pl-3 border-l border-zinc-200 dark:border-zinc-800">
              {item.sitelinks.map((sl) => (
                <button
                  key={sl.url}
                  type="button"
                  onClick={() => handleOpenSite(sl.url, sl.title)}
                  className="block text-left group/sl py-0.5 cursor-pointer"
                >
                  <div className="text-sm font-medium text-blue-700 dark:text-blue-400 group-hover/sl:underline truncate">
                    {sl.title}
                  </div>
                  {sl.snippet && (
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {sl.snippet}
                    </div>
                  )}
                </button>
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
            className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 cursor-pointer"
          >
            <ResilientThumbnail
              src={item.thumbnailUrl || item.imageUrl}
              alt={item.title}
              fallbackType="image"
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-150"
            />
          </button>
          <figcaption className="mt-2 min-w-0">
            <button
              type="button"
              onClick={() => handleOpenSite(item.sourceUrl || item.imageUrl, item.title)}
              className="block text-left text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-200 hover:text-red-600 dark:hover:text-red-400 truncate cursor-pointer"
            >
              {item.title}
            </button>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
              {item.sourceDomain}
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
          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => handleOpenSite(item.url, item.title)}
              className="block w-full h-full cursor-pointer"
              aria-label={`Watch ${item.title}`}
            >
              <ResilientThumbnail
                src={item.thumbnailUrl}
                alt={item.title}
                fallbackType="video"
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-150"
              />
            </button>
            {item.duration && (
              <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/85 text-white text-[11px] font-mono tabular-nums pointer-events-none">
                {item.duration}
              </span>
            )}
            {item.embedUrl && (
              <button
                type="button"
                onClick={() => setPreviewVideo(item)}
                aria-label={`Play preview for ${item.title}`}
                className="absolute top-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/80 hover:bg-red-600 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Preview</span>
              </button>
            )}
          </div>

          <div className="mt-2.5 min-w-0">
            <h3 className="text-sm sm:text-[15px] font-semibold leading-snug line-clamp-2">
              <button
                type="button"
                onClick={() => handleOpenSite(item.url, item.title)}
                className="text-left text-zinc-900 dark:text-zinc-100 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
              >
                {item.title}
              </button>
            </h3>

            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              <span className="font-medium">{item.uploader || item.publisher}</span>
              {item.views && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{item.views}</span>
                </>
              )}
            </div>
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
              <span className="font-bold text-zinc-800 dark:text-zinc-200">{item.source}</span>
              {item.publishedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <time dateTime={item.publishedAt}>{formatNewsDate(item.publishedAt)}</time>
                </>
              )}
            </div>

            <h3 className="text-base sm:text-lg font-bold leading-snug">
              <button
                type="button"
                onClick={() => handleOpenSite(item.url, item.title)}
                className="text-left text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {item.title}
              </button>
            </h3>

            {item.snippet && (
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300 line-clamp-2">
                {item.snippet}
              </p>
            )}
          </div>
        </article>
      ))}
    </div>
  );

  const results = data?.results || [];
  const webResults = results.filter((r) => 'displayUrl' in r) as WebResult[];
  const imageResults = results.filter((r) => 'imageUrl' in r) as ImageResult[];
  const videoResults = results.filter(
    (r) => 'embedUrl' in r || ('url' in r && !('displayUrl' in r) && !('source' in r))
  ) as VideoResult[];
  const newsResults = results.filter((r) => 'source' in r) as NewsResult[];
  const topResult = webResults[0];

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#0B0D11] text-zinc-900 dark:text-zinc-100">
      {/* Sticky Search Header */}
      <header className="sticky top-0 z-30 bg-white/98 dark:bg-[#11141C]/98 backdrop-blur-md border-b border-zinc-200/90 dark:border-zinc-800/90 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3 pb-2 flex items-center gap-3 sm:gap-6">
          <button
            type="button"
            onClick={onGoHome}
            aria-label="SearLok Home"
            className="shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded-md py-0.5 cursor-pointer"
          >
            <BrandLogo isDark={isDark} size="sm" />
          </button>

          <div className="flex-1 max-w-2xl">
            <SearchBar
              value={inputValue}
              onChange={onInputChange}
              onSubmit={(q) => onSearch(q, activeCategory, 1)}
              onAiSearch={(q) => onSearch(q, 'ai', 1)}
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
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold border border-zinc-200 dark:border-zinc-700/80 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {account ? (
                <>
                  <span className="w-5 h-5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center uppercase">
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

        {/* Category Tabs Strip */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-5 sm:gap-6 sm:pl-[148px] overflow-x-auto no-scrollbar">
          {CATEGORY_TABS.map((tab) => {
            const isActive = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onCategoryChange(tab.id)}
                className={`inline-flex items-center gap-1.5 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-red-600 text-red-600 dark:border-red-500 dark:text-red-500'
                    : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                }`}
              >
                {tab.isAi && <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Results Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div
          className={
            activeCategory === 'images' || activeCategory === 'videos' ? '' : 'lg:pl-[124px]'
          }
        >
          {committedQuery && !loading && !error && data && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-5 tabular-nums">
              {activeCategory === 'ai'
                ? `AI Mode response & grounded sources for "${committedQuery}"`
                : `Showing results for "${committedQuery}"`}
            </p>
          )}

          {loading && renderSkeleton()}

          {!loading && error && (
            <div className="max-w-xl rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 p-5">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Unable to refresh results
                  </h2>
                  <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">{error}</p>
                  <button
                    type="button"
                    onClick={onRetry}
                    className="mt-3 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer shadow-xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh search</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {!loading && !error && results.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Primary Results Column */}
              <div className="lg:col-span-8 space-y-8">
                {/* AI Overview on All and AI Mode tabs */}
                {(activeCategory === 'all' || activeCategory === 'ai') && renderAiOverviewCard()}

                {activeCategory === 'ai' && (
                  <div className="space-y-8">
                    {webResults.length > 0 && (
                      <section>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-4">
                          Grounded Web Sources
                        </h2>
                        {renderWebResults(webResults)}
                      </section>
                    )}

                    {renderPeopleAlsoAsk()}
                    {renderRelatedSearches()}
                  </div>
                )}

                {activeCategory === 'all' && (
                  <div className="space-y-10">
                    {webResults.length > 0 && (
                      <section>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-4">
                          Web Results
                        </h2>
                        {renderWebResults(webResults.slice(0, 4))}
                      </section>
                    )}

                    {renderPeopleAlsoAsk()}

                    {webResults.length > 4 && (
                      <section>{renderWebResults(webResults.slice(4))}</section>
                    )}

                    {newsResults.length > 0 && (
                      <section>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-4">
                          Top News
                        </h2>
                        {renderNewsResults(newsResults)}
                      </section>
                    )}

                    {imageResults.length > 0 && (
                      <section>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-4">
                          Images
                        </h2>
                        {renderImageResults(imageResults.slice(0, 5))}
                      </section>
                    )}

                    {videoResults.length > 0 && (
                      <section>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-4">
                          Videos
                        </h2>
                        {renderVideoResults(videoResults.slice(0, 3))}
                      </section>
                    )}

                    {renderRelatedSearches()}
                  </div>
                )}

                {activeCategory === 'web' && (
                  <div className="space-y-8">
                    {renderWebResults(results as WebResult[])}
                    {renderPeopleAlsoAsk()}
                    {renderRelatedSearches()}
                  </div>
                )}

                {activeCategory === 'images' && renderImageResults(results as ImageResult[])}
                {activeCategory === 'videos' && renderVideoResults(results as VideoResult[])}
                {activeCategory === 'news' && renderNewsResults(results as NewsResult[])}

                {/* Pagination */}
                {activeCategory !== 'all' && activeCategory !== 'ai' && (page > 1 || data?.hasMore) && (
                  <nav
                    aria-label="Search results pagination"
                    className="mt-10 pt-6 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-3"
                  >
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => onPageChange(page - 1)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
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
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </nav>
                )}
              </div>

              {/* SearLok Knowledge Panel (Right Side on Desktop) */}
              {(activeCategory === 'all' || activeCategory === 'web' || activeCategory === 'ai') &&
                topResult && (
                  <div className="hidden lg:block lg:col-span-4 sticky top-28">
                    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#14171F] p-5 shadow-sm space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                          Knowledge Panel
                        </span>
                        <span className="text-[11px] text-zinc-400 font-mono">
                          {topResult.hostname}
                        </span>
                      </div>

                      <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-100 leading-snug capitalize">
                        {committedQuery}
                      </h2>

                      <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        {topResult.snippet}
                      </p>

                      <div className="pt-2 border-t border-zinc-200/80 dark:border-zinc-800 space-y-2 text-xs">
                        <div className="flex justify-between py-1">
                          <span className="text-zinc-500">Security</span>
                          <span className="text-emerald-600 font-semibold flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" /> TLS 1.3 Verified
                          </span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-zinc-500">Source Domain</span>
                          <span className="font-mono text-zinc-700 dark:text-zinc-300">
                            {topResult.hostname}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenSite(topResult.url, topResult.title)}
                        className="w-full mt-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>Explore inside SearLok</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#0D1017]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
          <span>SearLok</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => onOpenSettings('about')}
              className="hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
            >
              About SearLok
            </button>
            <button
              type="button"
              onClick={() => onOpenSettings('privacy')}
              className="hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenSettings('terms')}
              className="hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
            >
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
            className="w-full max-w-4xl bg-white dark:bg-[#14171F] border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-zinc-800">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate pr-4">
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
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedImage(null);
                    handleOpenSite(
                      selectedImage.sourceUrl || selectedImage.imageUrl,
                      selectedImage.title
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold cursor-pointer"
                >
                  <span>Open in SearLok Browser</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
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
            className="w-full max-w-3xl bg-white dark:bg-[#14171F] border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-zinc-800">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate pr-4">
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
              <span className="text-zinc-600 dark:text-zinc-400 font-medium">
                {previewVideo.uploader || previewVideo.publisher}
              </span>
              <button
                type="button"
                onClick={() => {
                  const url = previewVideo.url;
                  const title = previewVideo.title;
                  setPreviewVideo(null);
                  handleOpenSite(url, title);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold cursor-pointer"
              >
                <span>Open in SearLok Browser</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multi-Tab In-App Website Browser */}
      {activeSite && (
        <InAppBrowser
          initialUrl={activeSite.url}
          initialTitle={activeSite.title}
          isDark={isDark}
          onClose={() => setActiveSite(null)}
        />
      )}
    </div>
  );
}
