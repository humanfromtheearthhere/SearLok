import { Menu, User, X } from 'lucide-react';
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
  overlayOnWallpaper?: boolean;
}

const CATEGORIES: { id: SearchCategory; label: string }[] = [
  { id: 'all', label: 'All' },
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
  overlayOnWallpaper = false,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinkBase =
    'text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer';

  const getCategoryClass = (cat: SearchCategory) => {
    const isActive = view === 'results' && activeCategory === cat;
    if (isActive) {
      return `${navLinkBase} text-red-600 dark:text-red-500 border-red-600 dark:border-red-500`;
    }
    return `${navLinkBase} border-transparent text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white`;
  };

  const settingsClass =
    view === 'settings'
      ? `${navLinkBase} text-red-600 dark:text-red-500 border-red-600 dark:border-red-500`
      : `${navLinkBase} border-transparent text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white`;

  return (
    <header
      className={`w-full z-30 ${
        overlayOnWallpaper
          ? 'bg-transparent'
          : 'bg-white/80 dark:bg-[#0B0D11]/80 backdrop-blur-md border-b border-zinc-200/50 dark:border-zinc-800/50'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: SearLok Logo */}
        <button
          type="button"
          onClick={onGoHome}
          aria-label="SearLok Home"
          className="flex items-center shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded-md py-1 cursor-pointer"
        >
          <BrandLogo isDark={isDark} size="sm" />
        </button>

        {/* Zone 2: Navigation Links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={getCategoryClass(cat.id)}
            >
              {cat.label}
            </button>
          ))}
          <button type="button" onClick={onOpenSettings} className={settingsClass}>
            Settings
          </button>
        </nav>

        {/* Zone 3: Account / Sign in + Mobile Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAccount}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium border border-zinc-200/80 dark:border-zinc-700/80 bg-white/90 dark:bg-[#14171F]/90 text-zinc-900 dark:text-zinc-100 hover:bg-white dark:hover:bg-[#1A1F2B] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            {account ? (
              <>
                <span className="w-5 h-5 rounded-full bg-red-600 text-white text-[11px] font-semibold flex items-center justify-center uppercase">
                  {account.name.charAt(0)}
                </span>
                <span className="max-w-[110px] truncate">{account.name}</span>
              </>
            ) : (
              <>
                <User className="w-4 h-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                <span>Sign in</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-zinc-200/50 dark:border-zinc-800/50 bg-white/95 dark:bg-[#0B0D11]/95 backdrop-blur-md px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2"
        >
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                onSelectCategory(cat.id);
                setMobileMenuOpen(false);
              }}
              className={getCategoryClass(cat.id)}
            >
              {cat.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              setMobileMenuOpen(false);
            }}
            className={settingsClass}
          >
            Settings
          </button>
        </nav>
      )}
    </header>
  );
}
