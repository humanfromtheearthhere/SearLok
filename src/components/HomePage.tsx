import type { LocalAccount, SearchCategory, SearchPreferences } from '../types/search';
import { BrandLogo } from './BrandLogo';
import { Header } from './Header';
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

const QUICK_CATEGORIES: { id: SearchCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'web', label: 'Web' },
  { id: 'images', label: 'Images' },
  { id: 'videos', label: 'Videos' },
  { id: 'news', label: 'News' },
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
  return (
    <div className="relative min-h-screen flex flex-col overflow-x-hidden">
      {/* Fully transparent background wallpaper fixed to viewport */}
      <div className="fixed inset-0 -z-10 pointer-events-none select-none overflow-hidden bg-zinc-950">
        <img
          src="/assets/brand/searlok-wallpaper.jpg"
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover opacity-90 scale-102"
        />
        <div
          className={`absolute inset-0 transition-colors duration-200 ${
            isDark
              ? 'bg-[#0B0D11]/55 backdrop-brightness-90'
              : 'bg-white/40 backdrop-brightness-105'
          }`}
        />
      </div>

      {/* Top Navigation Header */}
      <Header
        view="home"
        activeCategory={activeCategory}
        isDark={isDark}
        account={account}
        onGoHome={() => onQueryChange('')}
        onSelectCategory={onSelectCategory}
        onOpenSettings={() => onOpenSettings('general')}
        onOpenAccount={onOpenAccount}
        overlayOnWallpaper
      />

      {/* Centered Search Stage */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-12 sm:py-16">
        <div className="w-full max-w-2xl flex flex-col items-center">
          <div className="mb-8 sm:mb-9 drop-shadow-md">
            <BrandLogo isDark={isDark} size="lg" />
          </div>

          <SearchBar
            value={query}
            onChange={onQueryChange}
            onSubmit={(submitted) => onSearch(submitted, activeCategory)}
            variant="hero"
            showSuggestions={preferences.showSuggestions}
            language={preferences.language}
            region={preferences.region}
            recentHistory={recentHistory}
            onRemoveHistory={onRemoveHistory}
            autoFocus
          />

          {/* Clean Category Scope Selector */}
          <div
            role="tablist"
            aria-label="Search category"
            className="mt-5 flex items-center justify-center gap-1 sm:gap-2 p-1 rounded-lg bg-white/80 dark:bg-[#14171F]/80 border border-zinc-200/80 dark:border-zinc-700/80 backdrop-blur-md shadow-lg"
          >
            {QUICK_CATEGORIES.map((cat) => {
              const selected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    onSelectCategory(cat.id);
                    if (query.trim()) {
                      onSearch(query.trim(), cat.id);
                    }
                  }}
                  className={`px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selected
                      ? 'bg-red-600 text-white shadow-xs'
                      : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100/70 dark:hover:bg-zinc-800/60'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>
      </main>

      {/* Quiet Minimal Footer */}
      <footer className="w-full border-t border-zinc-200/40 dark:border-zinc-800/40 bg-white/50 dark:bg-[#0B0D11]/60 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-700 dark:text-zinc-300">
          <div className="flex items-center gap-2">
            <span className="font-medium">SearLok</span>
            <span aria-hidden="true">·</span>
            <span>Web Search Engine</span>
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
    </div>
  );
}
