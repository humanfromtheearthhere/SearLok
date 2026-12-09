import { Clock, CornerDownLeft, ExternalLink, Search, Sparkles, TrendingUp, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (query: string) => void;
  variant?: 'hero' | 'compact';
  showSuggestions: boolean;
  language: string;
  region: string;
  recentHistory: string[];
  onRemoveHistory?: (query: string) => void;
  autoFocus?: boolean;
  placeholder?: string;
}

interface SuggestionEntry {
  id: string;
  text: string;
  type: 'history' | 'suggest' | 'trending';
}

// In-memory cache for ultra-fast instant suggestion lookups
const suggestCache = new Map<string, string[]>();

export function SearchBar({
  value,
  onChange,
  onSubmit,
  variant = 'hero',
  showSuggestions,
  language,
  region,
  recentHistory,
  onRemoveHistory,
  autoFocus = false,
  placeholder = 'Search the web...',
}: SearchBarProps) {
  const [liveSuggestions, setLiveSuggestions] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isFocused, setIsFocused] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  // Instant autocomplete query with local caching and fast 60ms debounce
  useEffect(() => {
    const trimmed = value.trim();
    if (!showSuggestions || !isFocused) {
      setLiveSuggestions([]);
      return;
    }

    if (!trimmed) {
      setLiveSuggestions([]);
      return;
    }

    const cacheKey = `${trimmed.toLowerCase()}::${language}::${region}`;
    const cached = suggestCache.get(cacheKey);
    if (cached) {
      setLiveSuggestions(cached);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          q: trimmed,
          lang: language,
          region,
        });
        const res = await fetch(`/api/suggest?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { suggestions?: string[] };
        if (Array.isArray(data.suggestions)) {
          const results = data.suggestions.slice(0, 8);
          suggestCache.set(cacheKey, results);
          setLiveSuggestions(results);
        }
      } catch {
        // Ignore aborted requests
      }
    }, 60);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, showSuggestions, isFocused, language, region]);

  // Build combined suggestions: matching recent history + live suggest items
  const trimmedLower = value.trim().toLowerCase();

  const matchingHistory = (showSuggestions ? recentHistory : [])
    .filter((h) => (trimmedLower ? h.toLowerCase().includes(trimmedLower) : true))
    .slice(0, trimmedLower ? 3 : 6);

  const items: SuggestionEntry[] = [];
  const seen = new Set<string>();

  for (const h of matchingHistory) {
    const k = h.toLowerCase().trim();
    if (!seen.has(k)) {
      seen.add(k);
      items.push({ id: `hist-${k}`, text: h, type: 'history' });
    }
  }

  for (const s of liveSuggestions) {
    const k = s.toLowerCase().trim();
    if (!seen.has(k)) {
      seen.add(k);
      items.push({ id: `sug-${k}`, text: s, type: 'suggest' });
    }
  }

  // Fallback trending topics if focused and empty
  if (items.length === 0 && isFocused && !trimmedLower) {
    const trendingList = [
      'Artificial Intelligence updates',
      'Global weather forecast',
      'Technology innovations 2026',
      'Space exploration news',
    ];
    for (const t of trendingList) {
      items.push({ id: `trend-${t}`, text: t, type: 'trending' });
    }
  }

  const dropdownVisible = isFocused && isOpen && showSuggestions && items.length > 0;

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setIsFocused(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    const target = activeIndex >= 0 && items[activeIndex] ? items[activeIndex].text : value;
    const cleaned = target.trim();
    if (!cleaned) return;
    setIsOpen(false);
    setActiveIndex(-1);
    onChange(cleaned);
    onSubmit(cleaned);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      if (!dropdownVisible && items.length > 0) {
        setIsOpen(true);
      }
      if (items.length > 0) {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % items.length);
      }
    } else if (e.key === 'ArrowUp') {
      if (items.length > 0) {
        e.preventDefault();
        setActiveIndex((prev) => (prev <= 0 ? items.length - 1 : prev - 1));
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
    } else if (e.key === 'Tab' && dropdownVisible && activeIndex >= 0 && items[activeIndex]) {
      e.preventDefault();
      onChange(items[activeIndex].text);
    }
  };

  const handleSelectSuggestion = (text: string) => {
    setIsOpen(false);
    setActiveIndex(-1);
    onChange(text);
    onSubmit(text);
    inputRef.current?.blur();
  };

  const handleClear = () => {
    onChange('');
    setLiveSuggestions([]);
    setActiveIndex(-1);
    inputRef.current?.focus();
    setIsOpen(true);
  };

  const isHero = variant === 'hero';

  return (
    <div ref={containerRef} className="relative w-full">
      <form
        onSubmit={handleFormSubmit}
        role="search"
        className={`relative flex items-center w-full transition-all duration-150 ${
          isHero
            ? 'h-13 sm:h-14 rounded-2xl bg-white/95 dark:bg-[#14171F]/95 border border-zinc-200/90 dark:border-zinc-700/80 shadow-xl shadow-black/10 dark:shadow-black/40 focus-within:border-red-600 dark:focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-600/20'
            : 'h-11 rounded-xl bg-zinc-50 dark:bg-[#14171F] border border-zinc-200 dark:border-zinc-700/80 focus-within:bg-white dark:focus-within:bg-[#171B24] focus-within:border-red-600 dark:focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-600/15'
        }`}
      >
        <div
          className={`flex items-center justify-center shrink-0 text-zinc-400 dark:text-zinc-500 ${
            isHero ? 'pl-4 pr-3' : 'pl-3.5 pr-2.5'
          }`}
        >
          <Search className={isHero ? 'w-5 h-5' : 'w-4 h-4'} aria-hidden="true" />
        </div>

        <input
          ref={inputRef}
          type="text"
          value={value}
          autoFocus={autoFocus}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => {
            setIsFocused(true);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label="Search query"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={dropdownVisible}
          aria-controls={listboxId}
          aria-activedescendant={activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined}
          className={`w-full min-w-0 bg-transparent text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none ${
            isHero ? 'text-base font-normal' : 'text-sm sm:text-[15px]'
          }`}
        />

        {value.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search input"
            className="flex items-center justify-center w-8 h-8 mr-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:text-zinc-500 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <button
          type="submit"
          aria-label="Submit search"
          className={`shrink-0 font-semibold text-white bg-red-600 hover:bg-red-700 active:bg-red-800 transition-colors cursor-pointer whitespace-nowrap ${
            isHero
              ? 'h-9 sm:h-10 px-5 sm:px-6 mr-2 rounded-xl text-sm shadow-xs'
              : 'h-8 px-4 mr-1.5 rounded-lg text-xs sm:text-sm shadow-xs'
          }`}
        >
          Search
        </button>
      </form>

      {/* Instant Dropdown Autocomplete */}
      {dropdownVisible && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 top-full mt-2 z-50 bg-white/98 dark:bg-[#14171F]/98 backdrop-blur-md border border-zinc-200/90 dark:border-zinc-800 rounded-2xl shadow-2xl shadow-black/15 dark:shadow-black/60 py-2 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-100"
        >
          {!trimmedLower && (
            <div className="px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              {matchingHistory.length > 0 ? 'Recent Searches' : 'Popular Searches'}
            </div>
          )}

          <ul className="divide-y divide-zinc-100/60 dark:divide-zinc-800/60">
            {items.map((item, idx) => {
              const isActive = idx === activeIndex;
              return (
                <li
                  key={item.id}
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  aria-selected={isActive}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectSuggestion(item.text);
                  }}
                  className={`flex items-center justify-between gap-3 px-4 py-2.5 text-sm cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-950 dark:text-white font-medium'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.type === 'history' ? (
                      <Clock className="w-4 h-4 text-zinc-400 dark:text-zinc-500 shrink-0" />
                    ) : item.type === 'trending' ? (
                      <TrendingUp className="w-4 h-4 text-red-500 shrink-0" />
                    ) : (
                      <Search className="w-4 h-4 text-zinc-400 dark:text-zinc-500 shrink-0" />
                    )}

                    <span className="truncate">
                      {trimmedLower && item.text.toLowerCase().startsWith(trimmedLower) ? (
                        <>
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {item.text.slice(0, trimmedLower.length)}
                          </span>
                          <span className="text-zinc-600 dark:text-zinc-400">
                            {item.text.slice(trimmedLower.length)}
                          </span>
                        </>
                      ) : (
                        item.text
                      )}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.type === 'history' && onRemoveHistory && (
                      <button
                        type="button"
                        aria-label={`Remove "${item.text}" from history`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onRemoveHistory(item.text);
                        }}
                        className="text-xs text-zinc-400 hover:text-red-600 dark:hover:text-red-400 p-1 rounded transition-colors"
                      >
                        Remove
                      </button>
                    )}

                    {isActive && (
                      <CornerDownLeft className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
