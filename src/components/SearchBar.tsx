import { Clock, Search, X } from 'lucide-react';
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
}

interface SuggestionItem {
  text: string;
  isHistory: boolean;
}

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
}: SearchBarProps) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isFocused, setIsFocused] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  // Fetch live autocomplete suggestions
  useEffect(() => {
    const trimmed = value.trim();
    if (!showSuggestions || !trimmed || !isFocused) {
      setSuggestions([]);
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
          setSuggestions(data.suggestions.slice(0, 7));
        }
      } catch {
        // Ignore aborted or transient suggest errors
      }
    }, 150);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, showSuggestions, isFocused, language, region]);

  // Combine matching recent history + live suggestions cleanly
  const trimmedLower = value.trim().toLowerCase();
  const matchingHistory = showSuggestions
    ? recentHistory
        .filter((h) => (trimmedLower ? h.toLowerCase().includes(trimmedLower) : true))
        .slice(0, trimmedLower ? 2 : 5)
    : [];

  const combinedItems: SuggestionItem[] = [];
  const seen = new Set<string>();

  for (const h of matchingHistory) {
    const k = h.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      combinedItems.push({ text: h, isHistory: true });
    }
  }
  for (const s of suggestions) {
    const k = s.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      combinedItems.push({ text: s, isHistory: false });
    }
  }

  const dropdownVisible = isFocused && isOpen && showSuggestions && combinedItems.length > 0;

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
    const target = activeIndex >= 0 && combinedItems[activeIndex] ? combinedItems[activeIndex].text : value;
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
      if (!dropdownVisible && combinedItems.length > 0) {
        setIsOpen(true);
      }
      if (combinedItems.length > 0) {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % combinedItems.length);
      }
    } else if (e.key === 'ArrowUp') {
      if (combinedItems.length > 0) {
        e.preventDefault();
        setActiveIndex((prev) => (prev <= 0 ? combinedItems.length - 1 : prev - 1));
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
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
    setSuggestions([]);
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
        className={`relative flex items-center w-full transition-shadow duration-150 ${
          isHero
            ? 'h-13 sm:h-14 rounded-xl bg-white/95 dark:bg-[#14171F]/95 border border-zinc-200/90 dark:border-zinc-700/80 shadow-lg shadow-black/10 dark:shadow-black/40 focus-within:border-red-600 dark:focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-600/20'
            : 'h-11 rounded-lg bg-zinc-50 dark:bg-[#14171F] border border-zinc-200 dark:border-zinc-700/80 focus-within:bg-white dark:focus-within:bg-[#171B24] focus-within:border-red-600 dark:focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-600/15'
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
          placeholder="Search the web..."
          aria-label="Search query"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={dropdownVisible}
          aria-controls={listboxId}
          aria-activedescendant={activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined}
          className={`w-full min-w-0 bg-transparent text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none ${
            isHero ? 'text-base' : 'text-sm sm:text-[15px]'
          }`}
        />

        {value.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search input"
            className="flex items-center justify-center w-8 h-8 mr-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:text-zinc-500 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <button
          type="submit"
          aria-label="Submit search"
          className={`shrink-0 font-medium text-white bg-red-600 hover:bg-red-700 active:bg-red-800 transition-colors cursor-pointer whitespace-nowrap ${
            isHero
              ? 'h-9 sm:h-10 px-4 sm:px-5 mr-2 rounded-lg text-sm'
              : 'h-8 px-3.5 mr-1.5 rounded-md text-xs sm:text-sm'
          }`}
        >
          Search
        </button>
      </form>

      {dropdownVisible && (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white dark:bg-[#14171F] border border-zinc-200 dark:border-zinc-800 rounded-lg shadow-xl shadow-black/10 dark:shadow-black/50 py-1.5 overflow-hidden"
        >
          {combinedItems.map((item, idx) => {
            const isActive = idx === activeIndex;
            return (
              <li
                key={`${item.isHistory ? 'hist' : 'sug'}-${item.text}`}
                id={`${listboxId}-opt-${idx}`}
                role="option"
                aria-selected={isActive}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseDown={(e) => {
                  // Prevent input blur before selection fires
                  e.preventDefault();
                  handleSelectSuggestion(item.text);
                }}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-900 dark:text-white'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {item.isHistory ? (
                    <Clock className="w-4 h-4 text-zinc-400 dark:text-zinc-500 shrink-0" />
                  ) : (
                    <Search className="w-4 h-4 text-zinc-400 dark:text-zinc-500 shrink-0" />
                  )}
                  <span className="truncate">{item.text}</span>
                </div>

                {item.isHistory && onRemoveHistory && (
                  <button
                    type="button"
                    aria-label={`Remove "${item.text}" from recent searches`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onRemoveHistory(item.text);
                    }}
                    className="text-xs text-zinc-400 hover:text-red-600 dark:hover:text-red-400 px-1.5 py-0.5 rounded transition-colors shrink-0"
                  >
                    Remove
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
