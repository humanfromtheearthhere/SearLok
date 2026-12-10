import { Menu, Settings, Sparkles, User, X } from 'lucide-react';
import { useState } from 'react';
import type { LocalAccount, SearchCategory } from '../types/search';
import { BrandLogo } from './BrandLogo';

export type AppView = 'home' | 'results' | 'settings';

interface HeaderProps {
  view: AppView;
  activeCategory: SearchCategory;
  isDark: boolean;
  account: LocalAccount | null;
  onGoHome: () => void;
  onSelectCategory: (category: SearchCategory) => void;
  onOpenSettings: () => void;
  onOpenAccount: () => void;
}

const CATEGORIES: { id: SearchCategory; label: string; isAi?: boolean }[] = [
  { id: 'all', label: 'All' },
  { id: 'ai', label: 'AI Mode', isAi: true },
  { id: 'web', label: 'Web' },
  { id: 'images', label: 'Images' },
  { id: 'videos', label: 'Videos' },
  { id: 'news', label: 'News' },
];

export function Header({
  view,
  activeCategory,
  isDark,
  account,
  onGoHome,
  onSelectCategory,
  onOpenSettings,
  onOpenAccount,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 w-full bg-white/95 dark:bg-[#11141C]/95 backdrop-blur-md border-b border-zinc-200/90 dark:border-zinc-800/90 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4">
        {/* Left Zone: SearLok Brand */}
        <button
          type="button"
          onClick={onGoHome}
          aria-label="SearLok Home"
          className="flex items-center shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded-md py-1 cursor-pointer hover:opacity-90 transition-opacity"
        >
          <BrandLogo isDark={isDark} size="sm" />
        </button>

        {/* Center Zone: Unified Single-Row Navigation Strip */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-1 lg:gap-1.5 px-1.5 py-1 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/60 border border-zinc-200/60 dark:border-zinc-700/60"
        >
          {CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.id && view !== 'settings';
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-red-600 text-white shadow-xs'
                    : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-white/60 dark:hover:bg-zinc-700/60'
                }`}
              >
                {cat.isAi && (
                  <Sparkles
                    className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-red-600 dark:text-red-400'}`}
                    aria-hidden="true"
                  />
                )}
                <span>{cat.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onOpenSettings}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              view === 'settings'
                ? 'bg-red-600 text-white shadow-xs'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-white/60 dark:hover:bg-zinc-700/60'
            }`}
          >
            <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Settings</span>
          </button>
        </nav>

        {/* Right Zone: Account / Sign In */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAccount}
            className="inline-flex items-center gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold border border-zinc-200/90 dark:border-zinc-700/90 bg-zinc-50 hover:bg-zinc-100 dark:bg-[#1A1F2B] dark:hover:bg-[#232938] text-zinc-900 dark:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            {account ? (
              <>
                <span className="w-5 h-5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center uppercase">
                  {account.name.charAt(0)}
                </span>
                <span className="max-w-[100px] truncate">{account.name}</span>
              </>
            ) : (
              <>
                <User className="w-4 h-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                <span>Sign in</span>
              </>
            )}
          </button>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-zinc-200/80 dark:border-zinc-800/80 bg-white/98 dark:bg-[#11141C]/98 backdrop-blur-md px-4 py-3 flex flex-wrap items-center gap-2"
        >
          {CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.id && view !== 'settings';
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  onSelectCategory(cat.id);
                  setMobileMenuOpen(false);
                }}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-red-600 text-white shadow-xs'
                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {cat.isAi && <Sparkles className="w-3 h-3" aria-hidden="true" />}
                <span>{cat.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              setMobileMenuOpen(false);
            }}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              view === 'settings'
                ? 'bg-red-600 text-white shadow-xs'
                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
            }`}
          >
            <Settings className="w-3 h-3" aria-hidden="true" />
            <span>Settings</span>
          </button>
        </nav>
      )}
    </header>
  );
}
