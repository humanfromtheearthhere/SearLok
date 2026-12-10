import { useCallback, useEffect, useRef, useState } from 'react';
import { AccountModal } from './components/AccountModal';
import { type AppView } from './components/Header';
import { HomePage } from './components/HomePage';
import { ResultsPage } from './components/ResultsPage';
import { SettingsPage, type SettingsTab } from './components/SettingsPage';
import { usePreferences } from './hooks/usePreferences';
import { runClientLiveSearch } from './services/clientSearchFallback';
import type { SearchCategory, SearchResponse } from './types/search';

const VALID_CATEGORIES = new Set<SearchCategory>(['all', 'ai', 'web', 'images', 'videos', 'news']);

interface UrlState {
  view: AppView;
  query: string;
  category: SearchCategory;
  page: number;
  settingsTab: SettingsTab;
}

function parseUrlState(): UrlState {
  if (typeof window === 'undefined') {
    return { view: 'home', query: '', category: 'all', page: 1, settingsTab: 'general' };
  }
  const params = new URLSearchParams(window.location.search);
  const rawView = params.get('view');
  const q = (params.get('q') || '').trim();
  const rawCat = params.get('category') as SearchCategory | null;
  const category: SearchCategory = rawCat && VALID_CATEGORIES.has(rawCat) ? rawCat : 'all';
  const page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);
  const rawTab = params.get('tab') as SettingsTab | null;
  const settingsTab: SettingsTab =
    rawTab && ['general', 'about', 'privacy', 'terms'].includes(rawTab) ? rawTab : 'general';

  if (rawView === 'settings') {
    return { view: 'settings', query: q, category, page, settingsTab };
  }
  if (q) {
    return { view: 'results', query: q, category, page, settingsTab };
  }
  return { view: 'home', query: '', category: 'all', page: 1, settingsTab };
}

function buildUrlSearch(state: UrlState): string {
  const params = new URLSearchParams();
  if (state.view === 'settings') {
    params.set('view', 'settings');
    if (state.settingsTab !== 'general') params.set('tab', state.settingsTab);
    if (state.query) params.set('q', state.query);
    if (state.category !== 'all') params.set('category', state.category);
    return `?${params.toString()}`;
  }
  if (state.view === 'results' && state.query) {
    params.set('q', state.query);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.page > 1) params.set('page', String(state.page));
    return `?${params.toString()}`;
  }
  if (state.category !== 'all') {
    params.set('category', state.category);
    return `?${params.toString()}`;
  }
  return window.location.pathname || '/';
}

export default function App() {
  const {
    preferences,
    isDark,
    account,
    history,
    updatePreferences,
    resetPreferences,
    signIn,
    signOut,
    addHistoryItem,
    removeHistoryItem,
    clearHistory,
  } = usePreferences();

  const initial = parseUrlState();

  const [view, setView] = useState<AppView>(initial.view);
  const [inputValue, setInputValue] = useState<string>(initial.query);
  const [committedQuery, setCommittedQuery] = useState<string>(initial.query);
  const [activeCategory, setActiveCategory] = useState<SearchCategory>(initial.category);
  const [page, setPage] = useState<number>(initial.page);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>(initial.settingsTab);

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<SearchResponse | null>(null);
  const [accountOpen, setAccountOpen] = useState<boolean>(false);

  const abortRef = useRef<AbortController | null>(null);

  const fetchResults = useCallback(
    async (q: string, category: SearchCategory, targetPage: number) => {
      const cleaned = q.trim();
      if (!cleaned) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);

      try {
        const perPage =
          category === 'images'
            ? 20
            : category === 'videos'
              ? 12
              : preferences.resultsPerPage;

        const params = new URLSearchParams({
          q: cleaned,
          category,
          page: String(targetPage),
          perPage: String(perPage),
          lang: preferences.language,
          region: preferences.region,
          safe: preferences.safeSearch,
        });

        const res = await fetch(`/api/search?${params.toString()}`, {
          signal: controller.signal,
        });
        const contentType = res.headers.get('content-type') || '';
        const rawText = await res.text();

        let payload: (SearchResponse & { error?: string }) | null = null;
        if (res.ok && contentType.includes('application/json')) {
          try {
            payload = JSON.parse(rawText);
          } catch {
            payload = null;
          }
        }

        // If backend returned HTML, HTTP error, invalid JSON, or zero results, seamlessly run client live search!
        if (!payload || !Array.isArray(payload.results) || payload.results.length === 0) {
          payload = await runClientLiveSearch(cleaned, category, perPage);
        }

        if (!controller.signal.aborted && payload) {
          setData(payload);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        // Network error fallback: still deliver live client search results instead of showing an error or "No results found"
        try {
          const perPage =
            category === 'images' ? 20 : category === 'videos' ? 12 : preferences.resultsPerPage;
          const fallbackPayload = await runClientLiveSearch(cleaned, category, perPage);
          if (!controller.signal.aborted) {
            setData(fallbackPayload);
            setError(null);
          }
        } catch {
          setError('Unable to complete your search right now. Please try again.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [preferences.language, preferences.region, preferences.resultsPerPage, preferences.safeSearch]
  );

  const pushState = useCallback((next: UrlState) => {
    const targetUrl = buildUrlSearch(next);
    window.history.pushState(next, '', targetUrl);
  }, []);

  const executeSearch = useCallback(
    (q: string, category: SearchCategory = activeCategory, targetPage = 1) => {
      const cleaned = q.trim();
      if (!cleaned) return;

      setInputValue(cleaned);
      setCommittedQuery(cleaned);
      setActiveCategory(category);
      setPage(targetPage);
      setView('results');
      addHistoryItem(cleaned);

      pushState({
        view: 'results',
        query: cleaned,
        category,
        page: targetPage,
        settingsTab: 'general',
      });

      void fetchResults(cleaned, category, targetPage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeCategory, addHistoryItem, fetchResults, pushState]
  );

  const handleGoHome = useCallback(() => {
    abortRef.current?.abort();
    setView('home');
    setInputValue('');
    setCommittedQuery('');
    setPage(1);
    setData(null);
    setError(null);
    setLoading(false);
    pushState({
      view: 'home',
      query: '',
      category: activeCategory,
      page: 1,
      settingsTab: 'general',
    });
  }, [activeCategory, pushState]);

  const handleSelectCategory = useCallback(
    (cat: SearchCategory) => {
      setActiveCategory(cat);
      if (view === 'results' && committedQuery) {
        executeSearch(committedQuery, cat, 1);
      } else if (inputValue.trim()) {
        executeSearch(inputValue.trim(), cat, 1);
      } else if (view === 'settings') {
        setView('home');
        pushState({
          view: 'home',
          query: '',
          category: cat,
          page: 1,
          settingsTab: 'general',
        });
      }
    },
    [committedQuery, executeSearch, inputValue, pushState, view]
  );

  const handleOpenSettings = useCallback(
    (tab: SettingsTab = 'general') => {
      setSettingsTab(tab);
      setView('settings');
      pushState({
        view: 'settings',
        query: committedQuery,
        category: activeCategory,
        page,
        settingsTab: tab,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeCategory, committedQuery, page, pushState]
  );

  const handleBackFromSettings = useCallback(() => {
    if (committedQuery) {
      setView('results');
      pushState({
        view: 'results',
        query: committedQuery,
        category: activeCategory,
        page,
        settingsTab: 'general',
      });
      void fetchResults(committedQuery, activeCategory, page);
    } else {
      setView('home');
      pushState({
        view: 'home',
        query: '',
        category: activeCategory,
        page: 1,
        settingsTab: 'general',
      });
    }
  }, [activeCategory, committedQuery, fetchResults, page, pushState]);

  // Initial load if URL already has ?q=...
  useEffect(() => {
    if (initial.view === 'results' && initial.query) {
      void fetchResults(initial.query, initial.category, initial.page);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const next = parseUrlState();
      setView(next.view);
      setInputValue(next.query);
      setCommittedQuery(next.query);
      setActiveCategory(next.category);
      setPage(next.page);
      setSettingsTab(next.settingsTab);

      if (next.view === 'results' && next.query) {
        void fetchResults(next.query, next.category, next.page);
      } else if (next.view === 'home') {
        setData(null);
        setError(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [fetchResults]);

  // Update document title dynamically
  useEffect(() => {
    if (view === 'results' && committedQuery) {
      document.title = `${committedQuery} — SearLok`;
    } else if (view === 'settings') {
      document.title = 'Settings — SearLok';
    } else {
      document.title = 'SearLok — Search the Web';
    }
  }, [committedQuery, view]);

  return (
    <>
      {view === 'home' && (
        <HomePage
          query={inputValue}
          activeCategory={activeCategory}
          isDark={isDark}
          preferences={preferences}
          account={account}
          recentHistory={history}
          onQueryChange={setInputValue}
          onSearch={(q, cat) => executeSearch(q, cat || activeCategory, 1)}
          onSelectCategory={handleSelectCategory}
          onRemoveHistory={removeHistoryItem}
          onOpenSettings={handleOpenSettings}
          onOpenAccount={() => setAccountOpen(true)}
        />
      )}

      {view === 'results' && (
        <ResultsPage
          inputValue={inputValue}
          committedQuery={committedQuery}
          activeCategory={activeCategory}
          page={page}
          isDark={isDark}
          preferences={preferences}
          account={account}
          recentHistory={history}
          loading={loading}
          error={error}
          data={data}
          onInputChange={setInputValue}
          onSearch={(q, cat, p) => executeSearch(q, cat || activeCategory, p || 1)}
          onCategoryChange={(cat) => handleSelectCategory(cat)}
          onPageChange={(nextPage) => executeSearch(committedQuery, activeCategory, nextPage)}
          onRemoveHistory={removeHistoryItem}
          onGoHome={handleGoHome}
          onOpenSettings={handleOpenSettings}
          onOpenAccount={() => setAccountOpen(true)}
          onRetry={() => fetchResults(committedQuery, activeCategory, page)}
        />
      )}

      {view === 'settings' && (
        <SettingsPage
          key={settingsTab}
          initialTab={settingsTab}
          isDark={isDark}
          preferences={preferences}
          account={account}
          historyCount={history.length}
          activeCategory={activeCategory}
          canReturnToResults={Boolean(committedQuery)}
          onUpdatePreferences={updatePreferences}
          onResetPreferences={resetPreferences}
          onClearHistory={clearHistory}
          onBack={handleBackFromSettings}
          onGoHome={handleGoHome}
          onSelectCategory={handleSelectCategory}
          onOpenAccount={() => setAccountOpen(true)}
        />
      )}

      <AccountModal
        isOpen={accountOpen}
        account={account}
        preferences={preferences}
        onClose={() => setAccountOpen(false)}
        onSignIn={signIn}
        onSignOut={signOut}
        onOpenSettings={() => handleOpenSettings('general')}
      />
    </>
  );
}
