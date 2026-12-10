import { useState } from 'react';
import { BookOpen, Code2, Globe, Newspaper, Sparkles, Youtube } from 'lucide-react';
import type { LocalAccount, SearchCategory, SearchPreferences } from '../types/search';
import { BrandLogo } from './BrandLogo';
import { Header } from './Header';
import { InAppBrowser } from './InAppBrowser';
import { SearchBar } from './SearchBar';
import type { SettingsTab } from './SettingsPage';

interface HomePageProps {
  query: string;
  activeCategory: SearchCategory;
  isDark: boolean;
  preferences: SearchPreferences;
  account: LocalAccount | null;
  recentHistory: string[];
  onQueryChange: (q: string) => void;
  onSearch: (q: string, category?: SearchCategory) => void;
  onSelectCategory: (cat: SearchCategory) => void;
  onRemoveHistory: (q: string) => void;
  onOpenSettings: (tab?: SettingsTab) => void;
  onOpenAccount: () => void;
}

const QUICK_SITES = [
  {
    name: 'Wikipedia',
    url: 'https://en.wikipedia.org/wiki/Main_Page',
    icon: BookOpen,
  },
  {
    name: 'YouTube',
    url: 'https://www.youtube.com',
    icon: Youtube,
  },
  {
    name: 'GitHub',
    url: 'https://github.com/explore',
    icon: Code2,
  },
  {
    name: 'AP News',
    url: 'https://apnews.com',
    icon: Newspaper,
  },
  {
    name: 'arXiv',
    url: 'https://arxiv.org',
    icon: Globe,
  },
];

export function HomePage({
  query,
  activeCategory,
  isDark,
  preferences,
  account,
  recentHistory,
  onQueryChange,
  onSearch,
  onSelectCategory,
  onRemoveHistory,
  onOpenSettings,
  onOpenAccount,
}: HomePageProps) {
  const [quickSite, setQuickSite] = useState<{ url: string; title: string } | null>(null);

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-hidden">
      {/* Background wallpaper fixed to viewport */}
      <div className="fixed inset-0 -z-10 pointer-events-none select-none overflow-hidden bg-zinc-950">
        <img
          src="/assets/brand/searlok-wallpaper.jpg"
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          className="w-full h-full object-cover opacity-90 scale-102"
        />
        <div
          className={`absolute inset-0 transition-colors duration-200 ${
            isDark
              ? 'bg-[#0B0D11]/55 backdrop-brightness-90'
              : 'bg-white/30 backdrop-brightness-105'
          }`}
        />
      </div>

      {/* Single Unified Top Navigation Header */}
      <Header
        view="home"
        activeCategory={activeCategory}
        isDark={isDark}
        account={account}
        onGoHome={() => onQueryChange('')}
        onSelectCategory={onSelectCategory}
        onOpenSettings={() => onOpenSettings('general')}
        onOpenAccount={onOpenAccount}
      />

      {/* Centered Hero Stage (Pure Transparent Logo + SearchBar + Quick Access) */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-12 sm:py-16">
        <div className="w-full max-w-2xl flex flex-col items-center">
          {/* Middle Logo: Pure transparent presentation with zero white box/halo */}
          <div className="mb-8 sm:mb-10 select-none">
            <BrandLogo isDark={isDark} size="lg" />
          </div>

          {/* Search Input Bar */}
          <SearchBar
            value={query}
            onChange={onQueryChange}
            onSubmit={(submitted) => onSearch(submitted, activeCategory)}
            onAiSearch={(submitted) => onSearch(submitted, 'ai')}
            variant="hero"
            showSuggestions={preferences.showSuggestions}
            language={preferences.language}
            region={preferences.region}
            recentHistory={recentHistory}
            onRemoveHistory={onRemoveHistory}
            autoFocus
          />

          {/* Edge/Chrome-style Quick Access Launchers (Always open inside SearLok In-App Browser) */}
          <div className="mt-8 w-full flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            {QUICK_SITES.map((site) => {
              const Icon = site.icon;
              return (
                <button
                  key={site.name}
                  type="button"
                  onClick={() => setQuickSite({ url: site.url, title: site.name })}
                  className="group flex flex-col items-center gap-1.5 w-16 sm:w-18 py-2 rounded-xl bg-white/80 dark:bg-[#14171F]/80 hover:bg-white dark:hover:bg-[#1A1F2B] border border-zinc-200/70 dark:border-zinc-700/70 backdrop-blur-md transition-all shadow-xs hover:shadow-md cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-medium text-zinc-800 dark:text-zinc-200 truncate max-w-[60px]">
                    {site.name}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => onSearch('Top global technology and science breakthroughs', 'ai')}
              className="group flex flex-col items-center gap-1.5 w-16 sm:w-18 py-2 rounded-xl bg-white/80 dark:bg-[#14171F]/80 hover:bg-white dark:hover:bg-[#1A1F2B] border border-zinc-200/70 dark:border-zinc-700/70 backdrop-blur-md transition-all shadow-xs hover:shadow-md cursor-pointer"
            >
              <span className="w-8 h-8 rounded-lg bg-red-600/10 dark:bg-red-500/15 flex items-center justify-center text-red-600 dark:text-red-400 transition-colors">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-medium text-zinc-800 dark:text-zinc-200 truncate max-w-[60px]">
                AI Brief
              </span>
            </button>
          </div>
        </div>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="w-full border-t border-zinc-200/50 dark:border-zinc-800/50 bg-white/60 dark:bg-[#0B0D11]/70 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-700 dark:text-zinc-300">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">SearLok</span>
            <span aria-hidden="true">·</span>
            <span>Web Search &amp; AI Browser</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5">
            <button
              type="button"
              onClick={() => onOpenSettings('about')}
              className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              About SearLok
            </button>
            <button
              type="button"
              onClick={() => onOpenSettings('privacy')}
              className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenSettings('terms')}
              className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => onOpenSettings('general')}
              className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              Settings
            </button>
          </div>
        </div>
      </footer>

      {quickSite && (
        <InAppBrowser
          initialUrl={quickSite.url}
          initialTitle={quickSite.title}
          isDark={isDark}
          onClose={() => setQuickSite(null)}
        />
      )}
    </div>
  );
}
