import {
  ArrowLeft,
  BookOpen,
  Copy,
  Check,
  ExternalLink,
  Globe,
  Lock,
  RefreshCw,
  Share2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';

interface InAppBrowserProps {
  url: string;
  title: string;
  onClose: () => void;
  isDark: boolean;
}

interface ReaderData {
  title: string;
  siteName: string;
  author?: string;
  publishedAt?: string;
  heroImage?: string;
  paragraphs: string[];
}

export function InAppBrowser({ url, title, onClose, isDark }: InAppBrowserProps) {
  const [viewMode, setViewMode] = useState<'live' | 'reader'>('live');
  const [copied, setCopied] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [iframeLoading, setIframeLoading] = useState(true);

  // Reader state
  const [readerData, setReaderData] = useState<ReaderData | null>(null);
  const [readerLoading, setReaderLoading] = useState(false);

  const hostname = (() => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  })();

  const proxyUrl = `/api/proxy-view?url=${encodeURIComponent(url)}`;

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Load reader view if selected
  useEffect(() => {
    if (viewMode === 'reader' && !readerData && !readerLoading) {
      setReaderLoading(true);
      fetch(`/api/proxy-reader?url=${encodeURIComponent(url)}`)
        .then((res) => res.json())
        .then((data) => {
          setReaderData(data);
        })
        .catch(() => {
          setReaderData({
            title: title || hostname,
            siteName: hostname,
            paragraphs: ['Unable to extract formatted reader text. You can view the full website in Live Web View.'],
          });
        })
        .finally(() => {
          setReaderLoading(false);
        });
    }
  }, [viewMode, readerData, readerLoading, url, title, hostname]);

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleReload = () => {
    setIframeLoading(true);
    setIframeKey((prev) => prev + 1);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Browsing: ${title || url}`}
      className="fixed inset-0 z-50 flex flex-col bg-zinc-900/90 backdrop-blur-md animate-fade-in"
    >
      {/* Top Browser Chrome Bar */}
      <div className="w-full bg-white dark:bg-[#11141C] border-b border-zinc-200 dark:border-zinc-800 shadow-md px-3 sm:px-5 py-2.5 flex items-center justify-between gap-3 shrink-0">
        {/* Left: Back / Close button */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back to SearLok</span>
            <span className="sm:hidden">Back</span>
          </button>
        </div>

        {/* Center: Address Bar Display */}
        <div className="flex-1 max-w-2xl mx-auto flex items-center">
          <div className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-[#1A1F2B] border border-zinc-200/80 dark:border-zinc-700/80 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300">
            <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="font-semibold text-zinc-900 dark:text-zinc-100 shrink-0">
              {hostname}
            </span>
            <span className="text-zinc-400 dark:text-zinc-500 truncate flex-1 font-mono text-[11px] sm:text-xs">
              {url}
            </span>
            <button
              type="button"
              onClick={handleCopyUrl}
              title="Copy URL"
              className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Right Controls: Mode Toggle, Reload, Close */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* View Mode Toggle */}
          <div className="flex items-center rounded-lg bg-zinc-100 dark:bg-zinc-800 p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setViewMode('live')}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                viewMode === 'live'
                  ? 'bg-white dark:bg-[#14171F] text-red-600 dark:text-red-400 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <span className="hidden sm:inline">Live Web</span>
              <span className="sm:hidden">Web</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('reader')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                viewMode === 'reader'
                  ? 'bg-white dark:bg-[#14171F] text-red-600 dark:text-red-400 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <BookOpen className="w-3 h-3" />
              <span>Reader</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleReload}
            title="Reload web page"
            className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close browser"
            className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Browser Viewport */}
      <div className="flex-1 relative w-full h-full overflow-hidden bg-white dark:bg-[#0B0D11]">
        {viewMode === 'live' && (
          <div className="w-full h-full relative">
            {iframeLoading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/80 dark:bg-[#0B0D11]/80 backdrop-blur-xs z-10">
                <div className="w-8 h-8 rounded-full border-2 border-red-600 border-t-transparent animate-spin mb-3" />
                <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Loading {hostname}...
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  Rendering inside SearLok In-App Browser
                </p>
              </div>
            )}
            <iframe
              key={iframeKey}
              src={proxyUrl}
              title={title || hostname}
              onLoad={() => setIframeLoading(false)}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups-to-escape-sandbox"
              className="w-full h-full border-0 bg-white"
            />
          </div>
        )}

        {viewMode === 'reader' && (
          <div className="w-full h-full overflow-y-auto px-4 sm:px-6 py-8">
            <div className="max-w-3xl mx-auto bg-white dark:bg-[#14171F] rounded-2xl p-6 sm:p-10 shadow-lg border border-zinc-200/80 dark:border-zinc-800">
              {readerLoading && (
                <div className="py-20 flex flex-col items-center justify-center">
                  <div className="w-8 h-8 rounded-full border-2 border-red-600 border-t-transparent animate-spin mb-3" />
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    Extracting clean reader mode...
                  </p>
                </div>
              )}

              {!readerLoading && readerData && (
                <article className="prose dark:prose-invert max-w-none">
                  <header className="mb-8 pb-6 border-b border-zinc-200 dark:border-zinc-800">
                    <span className="text-xs font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">
                      {readerData.siteName}
                    </span>
                    <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-zinc-100 leading-tight">
                      {readerData.title}
                    </h1>
                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                      {readerData.author && <span>By {readerData.author}</span>}
                      {readerData.publishedAt && <span>{readerData.publishedAt}</span>}
                      <span>·</span>
                      <span className="font-mono">{hostname}</span>
                    </div>
                  </header>

                  {readerData.heroImage && (
                    <div className="mb-8 rounded-xl overflow-hidden max-h-[400px]">
                      <img
                        src={readerData.heroImage}
                        alt=""
                        className="w-full h-full object-cover"
                        onError={(e) => ((e.target as HTMLElement).style.display = 'none')}
                      />
                    </div>
                  )}

                  <div className="space-y-4 text-base sm:text-lg leading-relaxed text-zinc-800 dark:text-zinc-200">
                    {readerData.paragraphs && readerData.paragraphs.length > 0 ? (
                      readerData.paragraphs.map((p, idx) => <p key={idx}>{p}</p>)
                    ) : (
                      <p>
                        No standalone article paragraphs could be isolated. Switch to Live Web View
                        to interact with the full page layout.
                      </p>
                    )}
                  </div>
                </article>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
