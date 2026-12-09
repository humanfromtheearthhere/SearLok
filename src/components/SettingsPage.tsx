import { ArrowLeft, Check, Monitor, Moon, RotateCcw, Sun, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type {
  LocalAccount,
  SafeSearchLevel,
  SearchCategory,
  SearchPreferences,
  ThemeMode,
} from '../types/search';
import { Header } from './Header';

export type SettingsTab = 'general' | 'about' | 'privacy' | 'terms';

interface SettingsPageProps {
  initialTab: SettingsTab;
  isDark: boolean;
  preferences: SearchPreferences;
  account: LocalAccount | null;
  historyCount: number;
  activeCategory: SearchCategory;
  canReturnToResults: boolean;
  onUpdatePreferences: (patch: Partial<SearchPreferences>) => void;
  onResetPreferences: () => void;
  onClearHistory: () => void;
  onBack: () => void;
  onGoHome: () => void;
  onSelectCategory: (cat: SearchCategory) => void;
  onOpenAccount: () => void;
}

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Spanish (Español)' },
  { value: 'fr', label: 'French (Français)' },
  { value: 'de', label: 'German (Deutsch)' },
  { value: 'pt', label: 'Portuguese (Português)' },
  { value: 'ja', label: 'Japanese (日本語)' },
  { value: 'hi', label: 'Hindi (हिन्दी)' },
  { value: 'zh', label: 'Chinese (中文)' },
];

const REGIONS = [
  { value: 'US', label: 'United States' },
  { value: 'GB', label: 'United Kingdom' },
  { value: 'CA', label: 'Canada' },
  { value: 'AU', label: 'Australia' },
  { value: 'IN', label: 'India' },
  { value: 'DE', label: 'Germany' },
  { value: 'FR', label: 'France' },
  { value: 'JP', label: 'Japan' },
  { value: 'WT', label: 'Global (All Regions)' },
];

const SAFE_SEARCH_OPTIONS: { value: SafeSearchLevel; label: string; description: string }[] = [
  {
    value: 'strict',
    label: 'Strict',
    description: 'Filters explicit text, images, and videos from search results.',
  },
  {
    value: 'moderate',
    label: 'Moderate',
    description: 'Filters explicit images and videos while keeping standard web results.',
  },
  {
    value: 'off',
    label: 'Off',
    description: 'Does not filter search results for explicit content.',
  },
];

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

export function SettingsPage({
  initialTab,
  isDark,
  preferences,
  account,
  historyCount,
  activeCategory,
  canReturnToResults,
  onUpdatePreferences,
  onResetPreferences,
  onClearHistory,
  onBack,
  onGoHome,
  onSelectCategory,
  onOpenAccount,
}: SettingsPageProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const notifySaved = (message: string) => {
    setSavedBanner(message);
    window.setTimeout(() => setSavedBanner(null), 2200);
  };

  const handlePatch = (patch: Partial<SearchPreferences>) => {
    onUpdatePreferences(patch);
    notifySaved('Preferences saved');
  };

  const tabs: { id: SettingsTab; label: string }[] = [
    { id: 'general', label: 'Search Settings' },
    { id: 'about', label: 'About SearLok' },
    { id: 'privacy', label: 'Privacy Policy' },
    { id: 'terms', label: 'Terms of Service' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#0B0D11]">
      <Header
        view="settings"
        activeCategory={activeCategory}
        isDark={isDark}
        account={account}
        onGoHome={onGoHome}
        onSelectCategory={onSelectCategory}
        onOpenSettings={() => setActiveTab('general')}
        onOpenAccount={onOpenAccount}
      />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{canReturnToResults ? 'Back to results' : 'Back to search'}</span>
            </button>
            <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              Settings
            </h1>
          </div>

          {savedBanner && (
            <div
              role="status"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400"
            >
              <Check className="w-4 h-4" />
              <span>{savedBanner}</span>
            </div>
          )}
        </div>

        {/* Settings Sub-Navigation */}
        <div
          role="tablist"
          aria-label="Settings sections"
          className="flex items-center gap-6 border-b border-zinc-200 dark:border-zinc-800 mb-8 overflow-x-auto"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-red-600 text-red-600 dark:border-red-500 dark:text-red-500'
                    : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'general' && (
          <div className="space-y-10">
            {/* Appearance */}
            <section aria-labelledby="settings-theme-heading" className="space-y-4">
              <div>
                <h2
                  id="settings-theme-heading"
                  className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
                >
                  Appearance
                </h2>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">
                  Choose how SearLok looks on this device.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 max-w-md">
                {THEME_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const selected = preferences.theme === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handlePatch({ theme: opt.value })}
                      className={`flex items-center justify-center gap-2 px-4 py-3 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'border-red-600 bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-400'
                          : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <hr className="border-zinc-200 dark:border-zinc-800" />

            {/* Language & Region */}
            <section aria-labelledby="settings-locale-heading" className="space-y-4">
              <div>
                <h2
                  id="settings-locale-heading"
                  className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
                >
                  Language &amp; Region
                </h2>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">
                  Customize the language and geographic region used for search results.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
                <div>
                  <label
                    htmlFor="search-language"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                  >
                    Search language
                  </label>
                  <select
                    id="search-language"
                    value={preferences.language}
                    onChange={(e) => handlePatch({ language: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-white dark:bg-[#14171F] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-red-600"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.value} value={l.value}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="search-region"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                  >
                    Search region
                  </label>
                  <select
                    id="search-region"
                    value={preferences.region}
                    onChange={(e) => handlePatch({ region: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-white dark:bg-[#14171F] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-red-600"
                  >
                    {REGIONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            <hr className="border-zinc-200 dark:border-zinc-800" />

            {/* Safe Search */}
            <section aria-labelledby="settings-safe-heading" className="space-y-4">
              <div>
                <h2
                  id="settings-safe-heading"
                  className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
                >
                  Safe Search
                </h2>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">
                  Control how explicit content is filtered in Web, Image, Video, and News results.
                </p>
              </div>

              <div className="space-y-2.5 max-w-2xl">
                {SAFE_SEARCH_OPTIONS.map((opt) => {
                  const selected = preferences.safeSearch === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                        selected
                          ? 'border-red-600 bg-red-50/60 dark:bg-red-950/25'
                          : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                      }`}
                    >
                      <input
                        type="radio"
                        name="safeSearch"
                        value={opt.value}
                        checked={selected}
                        onChange={() => handlePatch({ safeSearch: opt.value })}
                        className="mt-1 accent-red-600"
                      />
                      <div>
                        <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {opt.label}
                        </div>
                        <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                          {opt.description}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </section>

            <hr className="border-zinc-200 dark:border-zinc-800" />

            {/* Search Preferences */}
            <section aria-labelledby="settings-prefs-heading" className="space-y-5 max-w-2xl">
              <div>
                <h2
                  id="settings-prefs-heading"
                  className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
                >
                  Search Preferences
                </h2>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">
                  Adjust result density, link behavior, and autocomplete suggestions.
                </p>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Results per page
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    Number of results displayed per page when available.
                  </div>
                </div>
                <select
                  aria-label="Results per page"
                  value={preferences.resultsPerPage}
                  onChange={(e) =>
                    handlePatch({ resultsPerPage: Number(e.target.value) === 20 ? 20 : 10 })
                  }
                  className="px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#14171F] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100"
                >
                  <option value={10}>10 results</option>
                  <option value={20}>20 results</option>
                </select>
              </div>

              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Open links in a new tab
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    Keep your SearLok results open while visiting external websites.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.openInNewTab}
                  onChange={(e) => handlePatch({ openInNewTab: e.target.checked })}
                  className="w-4 h-4 accent-red-600"
                />
              </label>

              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Search suggestions &amp; autocomplete
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    Show live query suggestions as you type in the search box.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.showSuggestions}
                  onChange={(e) => handlePatch({ showSuggestions: e.target.checked })}
                  className="w-4 h-4 accent-red-600"
                />
              </label>

              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Save recent searches locally
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    Keep up to 12 recent queries stored only in your browser.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.saveHistory}
                  onChange={(e) => handlePatch({ saveHistory: e.target.checked })}
                  className="w-4 h-4 accent-red-600"
                />
              </label>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={historyCount === 0}
                  onClick={() => {
                    onClearHistory();
                    notifySaved('Recent searches cleared');
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Clear search history ({historyCount})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onResetPreferences();
                    notifySaved('Settings reset to defaults');
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset defaults</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'about' && (
          <article className="max-w-2xl space-y-4 text-sm sm:text-[15px] leading-relaxed text-zinc-700 dark:text-zinc-300">
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              About SearLok
            </h2>
            <p>
              SearLok is a dedicated web search engine built for fast, direct access to real websites, images, videos, and news coverage without clutter or distractions.
            </p>
            <p>
              Every search request is routed securely through the SearLok backend to retrieve current, verifiable source links, page titles, snippets, and media from live search indexes.
            </p>
            <p>
              SearLok focuses strictly on search quality, keyboard accessibility, responsive readability across desktop and mobile devices, and customizable Light and Dark themes.
            </p>
          </article>
        )}

        {activeTab === 'privacy' && (
          <article className="max-w-2xl space-y-4 text-sm sm:text-[15px] leading-relaxed text-zinc-700 dark:text-zinc-300">
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Privacy Policy
            </h2>
            <p>
              SearLok minimizes data collection by design. Your theme, language, region, Safe Search preferences, optional local profile, and recent search queries are stored exclusively in your browser&apos;s local storage and can be cleared at any time from Settings.
            </p>
            <p>
              When you submit a query, SearLok forwards only the query string and your chosen language, region, and Safe Search parameters through its server-side search proxy to retrieve live results. SearLok does not sell search queries or build cross-site advertising profiles.
            </p>
            <p>
              External websites, images, videos, and news links you open from search results are governed by the respective publishers&apos; privacy policies.
            </p>
          </article>
        )}

        {activeTab === 'terms' && (
          <article className="max-w-2xl space-y-4 text-sm sm:text-[15px] leading-relaxed text-zinc-700 dark:text-zinc-300">
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Terms of Service
            </h2>
            <p>
              SearLok provides access to publicly indexed web pages, images, videos, and news articles for informational and personal search use.
            </p>
            <p>
              All indexed titles, snippets, thumbnails, and destination pages remain the property of their respective publishers and creators. SearLok does not endorse or guarantee the accuracy, availability, or legality of third-party external websites.
            </p>
            <p>
              Automated scraping, abuse of search endpoints, or attempts to circumvent Safe Search or service rate limits are prohibited.
            </p>
          </article>
        )}
      </main>
    </div>
  );
}
