import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_PREFERENCES,
  type LocalAccount,
  type SearchPreferences,
  type ThemeMode,
} from '../types/search';

const PREFS_KEY = 'searlok_preferences_v1';
const ACCOUNT_KEY = 'searlok_account_v1';
const HISTORY_KEY = 'searlok_history_v1';

function loadPreferences(): SearchPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<SearchPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function loadAccount(): LocalAccount | null {
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalAccount;
    return parsed?.name ? parsed : null;
  } catch {
    return null;
  }
}

function loadHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 12) : [];
  } catch {
    return [];
  }
}

function resolveDarkMode(theme: ThemeMode): boolean {
  if (theme === 'dark') return true;
  if (theme === 'light') return false;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

export function usePreferences() {
  const [preferences, setPreferences] = useState<SearchPreferences>(loadPreferences);
  const [account, setAccount] = useState<LocalAccount | null>(loadAccount);
  const [history, setHistory] = useState<string[]>(loadHistory);
  const [isDark, setIsDark] = useState<boolean>(() => resolveDarkMode(loadPreferences().theme));

  useEffect(() => {
    const apply = () => {
      const dark = resolveDarkMode(preferences.theme);
      setIsDark(dark);
      document.documentElement.classList.toggle('dark', dark);
    };
    apply();

    if (preferences.theme === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = () => apply();
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
  }, [preferences.theme]);

  const updatePreferences = useCallback((patch: Partial<SearchPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const resetPreferences = useCallback(() => {
    setPreferences(DEFAULT_PREFERENCES);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(DEFAULT_PREFERENCES));
    } catch {
      // Ignore
    }
  }, []);

  const signIn = useCallback((name: string, email: string) => {
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    if (!cleanName) return;
    const nextAccount: LocalAccount = {
      name: cleanName,
      email: cleanEmail,
      signedInAt: new Date().toISOString(),
    };
    setAccount(nextAccount);
    try {
      localStorage.setItem(ACCOUNT_KEY, JSON.stringify(nextAccount));
    } catch {
      // Ignore
    }
  }, []);

  const signOut = useCallback(() => {
    setAccount(null);
    try {
      localStorage.removeItem(ACCOUNT_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const addHistoryItem = useCallback(
    (query: string) => {
      const q = query.trim();
      if (!q || !preferences.saveHistory) return;
      setHistory((prev) => {
        const next = [q, ...prev.filter((item) => item.toLowerCase() !== q.toLowerCase())].slice(0, 12);
        try {
          localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
    },
    [preferences.saveHistory]
  );

  const removeHistoryItem = useCallback((query: string) => {
    setHistory((prev) => {
      const next = prev.filter((item) => item !== query);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch {
      // Ignore
    }
  }, []);

  return {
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
  };
}
