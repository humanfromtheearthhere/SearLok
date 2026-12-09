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
      {/* Background wallpaper fixed to viewport */}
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

      {/* Centered Hero Stage (Logo with NO white box or overlay + SearchBar) */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-12 sm:py-16">
        <div className="w-full max-w-2xl flex flex-col items-center">
          {/* Middle Logo: Pure transparent presentation */}
          <div className="mb-8 sm:mb-10 drop-shadow-lg select-none">
            <BrandLogo isDark={isDark} size="lg" />
          </div>

          {/* Search Input Bar */}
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
        </div>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="w-full border-t border-zinc-200/50 dark:border-zinc-800/50 bg-white/60 dark:bg-[#0B0D11]/70 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-700 dark:text-zinc-300">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">SearLok</span>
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
