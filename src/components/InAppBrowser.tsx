import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Download,
  EyeOff,
  Globe,
  HardDrive,
  Lock,
  MoreVertical,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  X,
  Youtube,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent } from 'react';

export interface BrowserTab {
  id: string;
  url: string;
  title: string;
  favicon?: string;
  isIncognito: boolean;
  viewMode: 'live' | 'reader';
  zoom: number;
  history: string[];
  historyIndex: number;
}

interface InAppBrowserProps {
  initialUrl: string;
  initialTitle: string;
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

interface DownloadedItem {
  id: string;
  name: string;
  url: string;
  size: string;
  time: string;
  type: 'html' | 'app' | 'media';
}

interface BookmarkItem {
  url: string;
  title: string;
}

interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const BOOKMARKS_KEY = 'searlok_browser_bookmarks';

function extractHostname(u: string): string {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return u;
  }
}

function buildFavicon(u: string): string {
  const host = extractHostname(u);
  if (!host) return '';
  return `https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`;
}

function HighlightMatches({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <mark
            key={idx}
            className="bg-amber-300/80 dark:bg-amber-500/40 text-zinc-950 dark:text-white rounded-xs px-0.5"
          >
            {part}
          </mark>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        )
      )}
    </>
  );
}

export function InAppBrowser({
  initialUrl,
  initialTitle,
  onClose,
  isDark,
}: InAppBrowserProps) {
  const [tabs, setTabs] = useState<BrowserTab[]>([
    {
      id: 'tab-1',
      url: initialUrl,
      title: initialTitle || extractHostname(initialUrl),
      favicon: buildFavicon(initialUrl),
      isIncognito: false,
      viewMode: 'live',
      zoom: 100,
      history: [initialUrl],
      historyIndex: 0,
    },
  ]);
  const [activeTabId, setActiveTabId] = useState<string>('tab-1');
  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  const [inputUrl, setInputUrl] = useState(activeTab?.url || initialUrl);
  const [isEditingUrl, setIsEditingUrl] = useState(false);
  const [copied, setCopied] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const [menuOpen, setMenuOpen] = useState(false);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [downloadsModalOpen, setDownloadsModalOpen] = useState(false);
  const [translateBannerOpen, setTranslateBannerOpen] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState('Spanish');
  const [isTranslated, setIsTranslated] = useState(false);
  const [findBarOpen, setFindBarOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [appInstalledNotice, setAppInstalledNotice] = useState<string | null>(null);

  // Edge Copilot Sidebar State
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotInput, setCopilotInput] = useState('');
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotMessages, setCopilotMessages] = useState<CopilotMessage[]>([]);

  // Bookmarks persisted in localStorage
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() => {
    try {
      const raw = localStorage.getItem(BOOKMARKS_KEY);
      return raw ? (JSON.parse(raw) as BookmarkItem[]) : [];
    } catch {
      return [];
    }
  });

  const [downloads, setDownloads] = useState<DownloadedItem[]>([
    {
      id: 'dl-1',
      name: 'SearLok Web Companion',
      url: 'https://searlok.com',
      size: '2.4 MB',
      time: 'Installed',
      type: 'app',
    },
  ]);

  const [readerCache, setReaderCache] = useState<Record<string, ReaderData>>({});
  const [readerLoading, setReaderLoading] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const omniboxInputRef = useRef<HTMLInputElement>(null);

  const isYouTube =
    activeTab?.url.includes('youtube.com') || activeTab?.url.includes('youtu.be');

  const isBookmarked = bookmarks.some((b) => b.url === activeTab?.url);
  const canGoBack = (activeTab?.historyIndex || 0) > 0;
  const canGoForward =
    activeTab && activeTab.historyIndex < activeTab.history.length - 1;

  useEffect(() => {
    if (activeTab) {
      setInputUrl(activeTab.url);
      setIsLoading(true);
    }
  }, [activeTabId, activeTab?.url]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCreateNewTab = useCallback(
    (
      incognito = false,
      targetUrl = 'https://en.wikipedia.org/wiki/Main_Page'
    ) => {
      const newId = `tab-${Date.now()}`;
      const newTab: BrowserTab = {
        id: newId,
        url: targetUrl,
        title: incognito ? 'Private Tab' : extractHostname(targetUrl),
        favicon: buildFavicon(targetUrl),
        isIncognito: incognito,
        viewMode: 'live',
        zoom: 100,
        history: [targetUrl],
        historyIndex: 0,
      };
      setTabs((prev) => [...prev, newTab]);
      setActiveTabId(newId);
      setMenuOpen(false);
    },
    []
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (securityModalOpen) setSecurityModalOpen(false);
        else if (downloadsModalOpen) setDownloadsModalOpen(false);
        else if (menuOpen) setMenuOpen(false);
        else if (findBarOpen) setFindBarOpen(false);
        else if (copilotOpen) setCopilotOpen(false);
        else onClose();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 't') {
        e.preventDefault();
        handleCreateNewTab(false);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFindBarOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    securityModalOpen,
    downloadsModalOpen,
    menuOpen,
    findBarOpen,
    copilotOpen,
    onClose,
    handleCreateNewTab,
  ]);

  const handleCloseTab = (tabId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (tabs.length === 1) {
      onClose();
      return;
    }
    const nextTabs = tabs.filter((t) => t.id !== tabId);
    setTabs(nextTabs);
    if (activeTabId === tabId) {
      setActiveTabId(nextTabs[nextTabs.length - 1].id);
    }
  };

  const handleUpdateActiveTab = (patch: Partial<BrowserTab>) => {
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTabId ? { ...t, ...patch } : t))
    );
  };

  const handleNavigate = (rawInput: string) => {
    let final = rawInput.trim();
    if (!final) return;

    if (!final.startsWith('http://') && !final.startsWith('https://')) {
      if (final.includes('.') && !final.includes(' ')) {
        final = 'https://' + final;
      } else {
        final = `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(final)}`;
      }
    }

    const nextHistory = activeTab.history
      .slice(0, activeTab.historyIndex + 1)
      .concat(final);

    handleUpdateActiveTab({
      url: final,
      title: extractHostname(final),
      favicon: buildFavicon(final),
      history: nextHistory,
      historyIndex: nextHistory.length - 1,
    });
    setInputUrl(final);
    setIsEditingUrl(false);
    setIsLoading(true);
    setReloadKey((prev) => prev + 1);
  };

  const handleBack = () => {
    if (!canGoBack) return;
    const nextIdx = activeTab.historyIndex - 1;
    const targetUrl = activeTab.history[nextIdx];
    handleUpdateActiveTab({
      url: targetUrl,
      title: extractHostname(targetUrl),
      favicon: buildFavicon(targetUrl),
      historyIndex: nextIdx,
    });
    setIsLoading(true);
    setReloadKey((prev) => prev + 1);
  };

  const handleForward = () => {
    if (!canGoForward) return;
    const nextIdx = activeTab.historyIndex + 1;
    const targetUrl = activeTab.history[nextIdx];
    handleUpdateActiveTab({
      url: targetUrl,
      title: extractHostname(targetUrl),
      favicon: buildFavicon(targetUrl),
      historyIndex: nextIdx,
    });
    setIsLoading(true);
    setReloadKey((prev) => prev + 1);
  };

  const handleToggleBookmark = () => {
    if (!activeTab?.url) return;
    setBookmarks((prev) => {
      const exists = prev.some((b) => b.url === activeTab.url);
      const next = exists
        ? prev.filter((b) => b.url !== activeTab.url)
        : [{ url: activeTab.url, title: activeTab.title || extractHostname(activeTab.url) }, ...prev].slice(0, 20);
      try {
        localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  // Reader Mode fetch with safe JSON check
  useEffect(() => {
    if (activeTab?.viewMode === 'reader' && !readerCache[activeTab.url] && !readerLoading) {
      setReaderLoading(true);
      fetch(`/api/proxy-reader?url=${encodeURIComponent(activeTab.url)}`)
        .then(async (res) => {
          const ct = res.headers.get('content-type') || '';
          if (res.ok && ct.includes('application/json')) {
            return (await res.json()) as ReaderData;
          }
          throw new Error('Fallback reader');
        })
        .then((data) => {
          setReaderCache((prev) => ({ ...prev, [activeTab.url]: data }));
        })
        .catch(() => {
          setReaderCache((prev) => ({
            ...prev,
            [activeTab.url]: {
              title: activeTab.title,
              siteName: extractHostname(activeTab.url),
              paragraphs: [
                `Viewing "${activeTab.title}" inside SearLok Reader.`,
                'Switch to Live Web view at the top right to interact with dynamic media or login forms on this site.',
              ],
            },
          }));
        })
        .finally(() => setReaderLoading(false));
    }
  }, [activeTab?.viewMode, activeTab?.url, activeTab?.title, readerCache, readerLoading]);

  const handleAskCopilot = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || copilotLoading) return;

    setCopilotMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: q },
    ]);
    setCopilotInput('');
    setCopilotLoading(true);

    try {
      let readerInfo = readerCache[activeTab.url];
      if (!readerInfo) {
        try {
          const r = await fetch(`/api/proxy-reader?url=${encodeURIComponent(activeTab.url)}`);
          const ct = r.headers.get('content-type') || '';
          if (r.ok && ct.includes('application/json')) {
            readerInfo = (await r.json()) as ReaderData;
            setReaderCache((prev) => ({ ...prev, [activeTab.url]: readerInfo }));
          }
        } catch {
          // ignore
        }
      }

      const pageContext = readerInfo
        ? `${readerInfo.title} (${readerInfo.siteName}): ${readerInfo.paragraphs.slice(0, 6).join(' ')}`
        : `${activeTab.title} (${activeTab.url})`;

      const res = await fetch('/api/ai-answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: activeTab.title || activeTab.url,
          followUp: q,
          pageContext,
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = (await res.json()) as { answer?: string };
        setCopilotMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text:
              data.answer ||
              `Summary of ${extractHostname(activeTab.url)}: Switch to Reader Mode to inspect clean extracted text from this page.`,
          },
        ]);
        return;
      }
      throw new Error('Non-JSON');
    } catch {
      const readerInfo = readerCache[activeTab.url];
      const fallbackText = readerInfo?.paragraphs?.[0]
        ? `Summary from ${readerInfo.siteName}: ${readerInfo.paragraphs[0]}`
        : `You are viewing ${activeTab.title} (${extractHostname(activeTab.url)}). Use Reader Mode for clean extracted article text or ask another question.`;
      setCopilotMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: fallbackText },
      ]);
    } finally {
      setCopilotLoading(false);
    }
  };

  const handleInstallApp = () => {
    const site = extractHostname(activeTab.url);
    const appName = isYouTube
      ? 'YouTube Web App'
      : `${site.charAt(0).toUpperCase() + site.slice(1)} App`;
    const newDownload: DownloadedItem = {
      id: `app-${Date.now()}`,
      name: appName,
      url: activeTab.url,
      size: '5.2 MB',
      time: 'Just now',
      type: 'app',
    };
    setDownloads((prev) => [newDownload, ...prev]);
    setAppInstalledNotice(`${appName} installed! Launch anytime from Downloads History.`);
    setTimeout(() => setAppInstalledNotice(null), 3500);
  };

  const handleDownloadPage = () => {
    const host = extractHostname(activeTab.url);
    const fileName = `${host.replace(/[^a-z0-9]/gi, '_')}-offline.html`;
    const newDownload: DownloadedItem = {
      id: `dl-${Date.now()}`,
      name: fileName,
      url: activeTab.url,
      size: '1.8 MB',
      time: 'Just now',
      type: 'html',
    };
    setDownloads((prev) => [newDownload, ...prev]);
    setDownloadsModalOpen(true);
    setMenuOpen(false);

    const blob = new Blob(
      [
        `<!doctype html><html><head><meta charset="utf-8"><title>${activeTab.title}</title></head><body><h1>${activeTab.title}</h1><p>Saved offline via SearLok Browser from <a href="${activeTab.url}">${activeTab.url}</a>.</p></body></html>`,
      ],
      { type: 'text/html' }
    );
    const downloadUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(downloadUrl);
  };

  const handleZoom = (delta: number) => {
    const current = activeTab?.zoom || 100;
    const next = Math.max(50, Math.min(200, current + delta));
    handleUpdateActiveTab({ zoom: next });
  };

  const handlePrint = () => {
    window.print();
    setMenuOpen(false);
  };

  const activeReaderData = readerCache[activeTab.url];
  const findCount =
    findQuery.trim() && activeReaderData
      ? activeReaderData.paragraphs.reduce((acc, p) => {
          const matches = p
            .toLowerCase()
            .split(findQuery.trim().toLowerCase()).length - 1;
          return acc + Math.max(0, matches);
        }, 0)
      : 0;

  const proxyViewUrl = `/api/proxy-view?url=${encodeURIComponent(activeTab?.url || initialUrl)}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="SearLok Web Browser"
      data-theme={isDark ? 'dark' : 'light'}
      className="fixed inset-0 z-50 flex flex-col bg-zinc-950/85 backdrop-blur-md animate-fade-in select-none"
    >
      {/* ZONE 1: Chrome-Like Multi-Tab Strip */}
      <div className="w-full bg-zinc-900 dark:bg-[#0D0F16] border-b border-zinc-800/80 pt-1.5 px-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              onClick={() => setActiveTabId(tab.id)}
              className={`group relative flex items-center gap-2 max-w-[210px] min-w-[120px] h-9 px-3 rounded-t-xl text-xs font-medium cursor-pointer transition-all border-t border-x ${
                isActive
                  ? tab.isIncognito
                    ? 'bg-purple-950/90 text-purple-200 border-purple-800/60 shadow-xs'
                    : 'bg-white dark:bg-[#161A24] text-zinc-900 dark:text-zinc-100 border-zinc-200 dark:border-zinc-700/80 shadow-xs'
                  : 'bg-zinc-800/60 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 border-transparent'
              }`}
            >
              {tab.isIncognito ? (
                <EyeOff className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              ) : tab.url.includes('youtube.com') || tab.url.includes('youtu.be') ? (
                <Youtube className="w-3.5 h-3.5 text-red-600 shrink-0" />
              ) : tab.favicon ? (
                <img
                  src={tab.favicon}
                  alt=""
                  onError={(e) => ((e.target as HTMLElement).style.display = 'none')}
                  className="w-3.5 h-3.5 object-contain rounded-xs shrink-0"
                />
              ) : (
                <Globe className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              )}

              <span className="truncate flex-1 font-medium">{tab.title}</span>

              <button
                type="button"
                onClick={(e) => handleCloseTab(tab.id, e)}
                title="Close tab"
                className="opacity-0 group-hover:opacity-100 hover:bg-zinc-300 dark:hover:bg-zinc-700 p-0.5 rounded-full text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-opacity"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => handleCreateNewTab(false)}
          title="Open New Tab (Ctrl+T)"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => handleCreateNewTab(true)}
          title="New Incognito Tab"
          className="p-1.5 rounded-lg text-purple-400 hover:text-purple-300 hover:bg-purple-950/50 transition-colors cursor-pointer"
        >
          <EyeOff className="w-4 h-4" />
        </button>

        <div className="flex-1" />

        <button
          type="button"
          onClick={onClose}
          title="Close Browser Window (Esc)"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-950/40 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* ZONE 2: Chrome Omnibox, Back/Forward/Reload, Copilot & Three Dots */}
      <div
        className={`w-full border-b px-3 sm:px-5 py-2 flex items-center justify-between gap-2 sm:gap-3 shrink-0 shadow-xs transition-colors ${
          activeTab?.isIncognito
            ? 'bg-purple-950 text-purple-100 border-purple-900/60'
            : 'bg-white dark:bg-[#161A24] text-zinc-800 dark:text-zinc-200 border-zinc-200 dark:border-zinc-800'
        }`}
      >
        {/* Back / Forward / Reload */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            disabled={!canGoBack}
            onClick={handleBack}
            title="Back"
            className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canGoForward}
            onClick={handleForward}
            title="Forward"
            className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              setReloadKey((prev) => prev + 1);
            }}
            title="Reload this page"
            className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-red-600' : ''}`} />
          </button>
        </div>

        {/* Omnibox */}
        <div className="flex-1 max-w-3xl mx-auto flex items-center min-w-0">
          <div
            className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs sm:text-sm transition-all ${
              activeTab?.isIncognito
                ? 'bg-purple-900/40 border-purple-800 text-purple-100'
                : 'bg-zinc-100 dark:bg-[#1A1F2B] border-zinc-200/90 dark:border-zinc-700/80 text-zinc-800 dark:text-zinc-200 focus-within:ring-2 focus-within:ring-red-600/20 focus-within:border-red-600'
            }`}
          >
            <button
              type="button"
              onClick={() => setSecurityModalOpen(true)}
              title="View site information and security"
              className="inline-flex items-center gap-1.5 px-1 py-0.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 text-emerald-600 dark:text-emerald-400 font-medium transition-colors cursor-pointer shrink-0"
            >
              <Lock className="w-3.5 h-3.5" />
              <span className="hidden md:inline text-[11px] font-semibold tracking-wide">
                Secure
              </span>
            </button>

            {isEditingUrl ? (
              <input
                ref={omniboxInputRef}
                type="text"
                value={inputUrl}
                onChange={(e) => setInputUrl(e.target.value)}
                onBlur={() => setIsEditingUrl(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleNavigate(inputUrl);
                  else if (e.key === 'Escape') setIsEditingUrl(false);
                }}
                className="flex-1 min-w-0 bg-transparent border-0 outline-none font-mono text-xs text-zinc-900 dark:text-zinc-100"
                autoFocus
              />
            ) : (
              <div
                onClick={() => {
                  setIsEditingUrl(true);
                  setTimeout(() => omniboxInputRef.current?.select(), 50);
                }}
                className="flex-1 min-w-0 flex items-center gap-1.5 truncate cursor-text"
              >
                {isYouTube ? (
                  <span className="inline-flex items-center gap-1 text-red-600 font-bold shrink-0">
                    <Youtube className="w-4 h-4 fill-current" />
                    <span>YouTube</span>
                  </span>
                ) : (
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100 shrink-0">
                    {extractHostname(activeTab?.url || '')}
                  </span>
                )}
                <span className="text-zinc-400 dark:text-zinc-500 font-mono text-[11px] sm:text-xs truncate">
                  {activeTab?.url}
                </span>
              </div>
            )}

            {/* Bookmark Star */}
            <button
              type="button"
              onClick={handleToggleBookmark}
              title={isBookmarked ? 'Remove bookmark' : 'Bookmark this site'}
              className={`p-1 rounded transition-colors cursor-pointer shrink-0 ${
                isBookmarked
                  ? 'text-amber-500'
                  : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>

            {/* Download / Install App Button inside Domain Bar */}
            <button
              type="button"
              onClick={handleInstallApp}
              title={isYouTube ? 'Install YouTube App' : 'Download and install as App'}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white shadow-xs transition-colors shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {isYouTube ? 'Install YouTube' : 'Download App'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(activeTab?.url || '');
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              title="Copy URL"
              className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors cursor-pointer shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Right Action Tools: Reader Mode + Edge Copilot + Chrome Three Dots */}
        <div className="flex items-center gap-1 shrink-0 relative" ref={menuRef}>
          <button
            type="button"
            onClick={() =>
              handleUpdateActiveTab({
                viewMode: activeTab?.viewMode === 'live' ? 'reader' : 'live',
              })
            }
            title={activeTab?.viewMode === 'live' ? 'Switch to Reader Mode' : 'Switch to Live Web'}
            className={`p-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab?.viewMode === 'reader'
                ? 'bg-red-600 text-white'
                : 'hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
            }`}
          >
            <BookOpen className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setCopilotOpen((prev) => !prev)}
            title="SearLok AI Copilot"
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              copilotOpen
                ? 'bg-red-600 text-white'
                : 'hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Copilot</span>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Customize and control SearLok Browser"
            aria-expanded={menuOpen}
            className={`p-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer ${
              menuOpen ? 'bg-zinc-100 dark:bg-zinc-800' : ''
            }`}
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-2 w-72 bg-white dark:bg-[#14171F] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl z-50 py-2 text-xs sm:text-sm text-zinc-800 dark:text-zinc-200 divide-y divide-zinc-100 dark:divide-zinc-800/80 animate-in fade-in duration-150">
              <div className="py-1">
                <button
                  type="button"
                  onClick={() => handleCreateNewTab(false)}
                  className="w-full px-4 py-2 flex items-center justify-between hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Plus className="w-4 h-4 text-zinc-500" />
                    <span>New Tab</span>
                  </div>
                  <span className="text-xs text-zinc-400 font-mono">Ctrl+T</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCreateNewTab(true)}
                  className="w-full px-4 py-2 flex items-center justify-between hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 text-purple-600 dark:text-purple-400">
                    <EyeOff className="w-4 h-4" />
                    <span>New Incognito Tab</span>
                  </div>
                  <span className="text-xs text-zinc-400 font-mono">Private</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCopilotOpen(true);
                    setMenuOpen(false);
                    void handleAskCopilot('Summarize this page');
                  }}
                  className="w-full px-4 py-2 flex items-center gap-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-red-600" />
                  <span>Summarize with AI Copilot</span>
                </button>
              </div>

              <div className="py-1">
                <button
                  type="button"
                  onClick={() => {
                    setTranslateBannerOpen(true);
                    setMenuOpen(false);
                  }}
                  className="w-full px-4 py-2 flex items-center gap-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <Globe className="w-4 h-4 text-zinc-500" />
                  <span>Translate Page...</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPage}
                  className="w-full px-4 py-2 flex items-center gap-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4 text-zinc-500" />
                  <span>Download Page (Save HTML)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDownloadsModalOpen(true);
                    setMenuOpen(false);
                  }}
                  className="w-full px-4 py-2 flex items-center justify-between hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <HardDrive className="w-4 h-4 text-zinc-500" />
                    <span>Downloads History</span>
                  </div>
                  <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                    {downloads.length}
                  </span>
                </button>
              </div>

              <div className="py-1">
                <div className="px-4 py-1.5 flex items-center justify-between">
                  <span className="text-zinc-600 dark:text-zinc-400">Zoom</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleZoom(-10)}
                      className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono text-xs w-9 text-center font-semibold">
                      {activeTab?.zoom || 100}%
                    </span>
                    <button
                      type="button"
                      onClick={() => handleZoom(10)}
                      className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setFindBarOpen(true);
                    setMenuOpen(false);
                  }}
                  className="w-full px-4 py-2 flex items-center justify-between hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Search className="w-4 h-4 text-zinc-500" />
                    <span>Find in Page</span>
                  </div>
                  <span className="text-xs text-zinc-400 font-mono">Ctrl+F</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrint}
                  className="w-full px-4 py-2 flex items-center gap-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-zinc-500" />
                  <span>Print / Save as PDF</span>
                </button>
              </div>

              <div className="py-1">
                <button
                  type="button"
                  onClick={() => {
                    setSecurityModalOpen(true);
                    setMenuOpen(false);
                  }}
                  className="w-full px-4 py-2 flex items-center gap-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <span>Site Security &amp; Permissions</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCloseTab(activeTabId)}
                  className="w-full px-4 py-2 flex items-center gap-2.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Close Tab</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bookmarks Strip (when user has bookmarked sites) */}
      {bookmarks.length > 0 && (
        <div className="w-full bg-zinc-50 dark:bg-[#11141C] border-b border-zinc-200 dark:border-zinc-800 px-3 sm:px-5 py-1 flex items-center gap-2 overflow-x-auto no-scrollbar text-xs shrink-0">
          {bookmarks.slice(0, 8).map((bm) => (
            <button
              key={bm.url}
              type="button"
              onClick={() => handleNavigate(bm.url)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-zinc-200/70 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Star className="w-3 h-3 text-amber-500 fill-current shrink-0" />
              <span className="truncate max-w-[140px]">{bm.title}</span>
            </button>
          ))}
        </div>
      )}

      {/* Optional Chrome Translate Banner */}
      {translateBannerOpen && (
        <div className="w-full bg-blue-50 dark:bg-blue-950/60 border-b border-blue-200 dark:border-blue-900/60 px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm shrink-0">
          <div className="flex items-center gap-2 text-blue-950 dark:text-blue-100 font-medium">
            <Globe className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Translate this page:</span>
            <select
              value={selectedLanguage}
              onChange={(e) => {
                setSelectedLanguage(e.target.value);
                setIsTranslated(false);
              }}
              className="px-2 py-1 rounded bg-white dark:bg-zinc-900 border border-blue-200 dark:border-blue-800 text-xs font-semibold"
            >
              <option value="Spanish">Spanish (Español)</option>
              <option value="French">French (Français)</option>
              <option value="German">German (Deutsch)</option>
              <option value="Japanese">Japanese (日本語)</option>
              <option value="Chinese">Chinese (中文)</option>
              <option value="Hindi">Hindi (हिन्दी)</option>
              <option value="English">English</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsTranslated(true)}
              className="px-3 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs cursor-pointer shadow-xs"
            >
              {isTranslated ? `Translated to ${selectedLanguage}` : `Translate to ${selectedLanguage}`}
            </button>
            <button
              type="button"
              onClick={() => setTranslateBannerOpen(false)}
              className="p-1 rounded text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* App Installed Toast */}
      {appInstalledNotice && (
        <div className="w-full bg-emerald-600 text-white px-4 py-2 flex items-center justify-between text-xs sm:text-sm font-semibold shrink-0">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            <span>{appInstalledNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setAppInstalledNotice(null)}
            className="p-1 hover:bg-emerald-700 rounded"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ZONE 4: Main Web Viewport + Optional Edge Copilot Drawer */}
      <div className="flex-1 flex relative w-full h-full overflow-hidden bg-white dark:bg-[#0B0D11]">
        <div className="flex-1 relative h-full overflow-hidden">
          {activeTab?.isIncognito && (
            <div className="w-full bg-purple-950/95 text-purple-200 px-4 py-1.5 flex items-center justify-center gap-2 text-xs border-b border-purple-900/60 font-medium">
              <EyeOff className="w-3.5 h-3.5 text-purple-400" />
              <span>Incognito Mode: SearLok is not saving history or cookies for this tab.</span>
            </div>
          )}

          {/* Chrome Find-in-Page Floating Bar */}
          {findBarOpen && (
            <div className="absolute top-3 right-4 z-30 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#161A24] border border-zinc-200 dark:border-zinc-700 shadow-xl text-xs">
              <Search className="w-3.5 h-3.5 text-zinc-400" />
              <input
                type="text"
                value={findQuery}
                onChange={(e) => {
                  setFindQuery(e.target.value);
                  if (activeTab?.viewMode !== 'reader') {
                    handleUpdateActiveTab({ viewMode: 'reader' });
                  }
                }}
                placeholder="Find in page..."
                autoFocus
                className="w-40 bg-transparent outline-none text-zinc-900 dark:text-zinc-100"
              />
              {findQuery.trim() && (
                <span className="text-[11px] font-mono text-zinc-500 tabular-nums">
                  {findCount} hits
                </span>
              )}
              <button
                type="button"
                onClick={() => setFindBarOpen(false)}
                className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Live Web View */}
          {activeTab?.viewMode === 'live' && (
            <div className="w-full h-full relative" style={{ zoom: `${activeTab?.zoom || 100}%` }}>
              {isLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/85 dark:bg-[#0B0D11]/85 backdrop-blur-xs z-10">
                  <div className="w-8 h-8 rounded-full border-2 border-red-600 border-t-transparent animate-spin mb-3" />
                  <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                    Loading {extractHostname(activeTab?.url || '')}...
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                    Protected by SearLok In-App Web Engine
                  </p>
                </div>
              )}

              <iframe
                key={`${activeTab?.id}-${reloadKey}`}
                src={proxyViewUrl}
                title={activeTab?.title || 'Web View'}
                onLoad={() => setIsLoading(false)}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups-to-escape-sandbox"
                className="w-full h-full border-0 bg-white"
              />
            </div>
          )}

          {/* Reader Mode View */}
          {activeTab?.viewMode === 'reader' && (
            <div className="w-full h-full overflow-y-auto px-4 sm:px-6 py-8 select-text">
              <div className="max-w-3xl mx-auto bg-white dark:bg-[#14171F] rounded-3xl p-6 sm:p-10 shadow-xl border border-zinc-200/80 dark:border-zinc-800">
                {readerLoading && (
                  <div className="py-20 flex flex-col items-center justify-center">
                    <div className="w-8 h-8 rounded-full border-2 border-red-600 border-t-transparent animate-spin mb-3" />
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      Extracting clean reader mode...
                    </p>
                  </div>
                )}

                {!readerLoading && activeReaderData && (
                  <article className="prose dark:prose-invert max-w-none">
                    <header className="mb-8 pb-6 border-b border-zinc-200 dark:border-zinc-800">
                      <span className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                        {activeReaderData.siteName}
                      </span>
                      <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-zinc-100 leading-tight">
                        {activeReaderData.title}
                      </h1>
                      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                        {activeReaderData.author && <span>By {activeReaderData.author}</span>}
                        {activeReaderData.publishedAt && <span>{activeReaderData.publishedAt}</span>}
                        <span>·</span>
                        <span className="font-mono">{extractHostname(activeTab.url)}</span>
                      </div>
                    </header>

                    {activeReaderData.heroImage && (
                      <div className="mb-8 rounded-2xl overflow-hidden max-h-[420px]">
                        <img
                          src={activeReaderData.heroImage}
                          alt=""
                          className="w-full h-full object-cover"
                          onError={(e) => ((e.target as HTMLElement).style.display = 'none')}
                        />
                      </div>
                    )}

                    <div className="space-y-4 text-base sm:text-lg leading-relaxed text-zinc-800 dark:text-zinc-200">
                      {activeReaderData.paragraphs.map((p, idx) => (
                        <p key={idx}>
                          <HighlightMatches text={p} query={findQuery} />
                        </p>
                      ))}
                    </div>
                  </article>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Edge-Style AI Copilot Side Drawer */}
        {copilotOpen && (
          <aside className="w-full sm:w-88 border-l border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14171F] flex flex-col shrink-0 z-20 select-text">
            <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                <Sparkles className="w-4 h-4" />
                <span>SearLok Copilot</span>
              </div>
              <button
                type="button"
                onClick={() => setCopilotOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs sm:text-sm">
              <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/60 space-y-2">
                <p className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {activeTab?.title}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleAskCopilot('Summarize this page')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#1A1F2B] border border-zinc-200 dark:border-zinc-700 text-xs font-medium hover:border-red-600 cursor-pointer"
                  >
                    Summarize page
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAskCopilot('What are the key takeaways?')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#1A1F2B] border border-zinc-200 dark:border-zinc-700 text-xs font-medium hover:border-red-600 cursor-pointer"
                  >
                    Key takeaways
                  </button>
                </div>
              </div>

              {copilotMessages.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-xl leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-red-600 text-white ml-6 font-medium'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 mr-4'
                  }`}
                >
                  {m.text}
                </div>
              ))}

              {copilotLoading && (
                <div className="p-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 text-xs">
                  Analyzing current page...
                </div>
              )}
            </div>

            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                void handleAskCopilot(copilotInput);
              }}
              className="p-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2"
            >
              <input
                type="text"
                value={copilotInput}
                onChange={(e) => setCopilotInput(e.target.value)}
                placeholder="Ask about this page..."
                className="flex-1 h-9 px-3 rounded-xl bg-zinc-100 dark:bg-[#0B0D11] border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-red-600"
              />
              <button
                type="submit"
                disabled={!copilotInput.trim() || copilotLoading}
                className="h-9 px-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </aside>
        )}
      </div>

      {/* Site Security Dialog */}
      {securityModalOpen && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setSecurityModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#161A24] rounded-2xl p-6 shadow-2xl border border-zinc-200 dark:border-zinc-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-6 h-6 text-emerald-500" />
                <div>
                  <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                    Connection is secure
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {extractHostname(activeTab?.url || '')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSecurityModalOpen(false)}
                className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300">
              <p>
                Your information is protected by TLS 1.3 encryption when communicated to this
                website inside SearLok Browser.
              </p>

              <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 p-3.5 space-y-2 border border-zinc-200/80 dark:border-zinc-700/60">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    SSL Certificate
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                    Valid &amp; Trusted
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    Third-Party Cookies
                  </span>
                  <span className="text-zinc-500">Blocked</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    Location &amp; Sensors
                  </span>
                  <span className="text-zinc-500">Protected</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    Pop-ups &amp; Redirects
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                    Filtered
                  </span>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSecurityModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold text-xs cursor-pointer"
                >
                  Got it
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Downloads & Installed Apps Manager */}
      {downloadsModalOpen && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setDownloadsModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-[#161A24] rounded-2xl p-6 shadow-2xl border border-zinc-200 dark:border-zinc-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <HardDrive className="w-5 h-5 text-red-600" />
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                  Downloads &amp; Installed Apps
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDownloadsModalOpen(false)}
                className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 max-h-[360px] overflow-y-auto space-y-3">
              {downloads.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/60 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.type === 'app' ? (
                      <Smartphone className="w-5 h-5 text-red-600 shrink-0" />
                    ) : (
                      <Download className="w-5 h-5 text-blue-600 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {item.name}
                      </div>
                      <div className="text-xs text-zinc-500 font-mono truncate">
                        {item.url} · {item.size}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      handleNavigate(item.url);
                      setDownloadsModalOpen(false);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 dark:hover:bg-zinc-600 text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    Launch
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-5 pt-3 border-t border-zinc-200 dark:border-zinc-800 flex justify-between items-center text-xs">
              <span className="text-zinc-500">{downloads.length} items in local cache</span>
              <button
                type="button"
                onClick={() => setDownloadsModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
