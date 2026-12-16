"use client";

import { useEffect, useId, useState } from "react";
import { Highlight } from "@/components/Highlight";
import { remember, type Suggestion } from "@/lib/search";
import styles from "@/app/shop.module.css";

const STORAGE_KEY = "bazaar-recent-searches";
const KINDS: Record<Suggestion["kind"], string> = {
  product: "Product",
  category: "Category",
  brand: "Brand",
  attribute: "Attribute",
};

export function SearchBox({ query, onQuery }: { query: string; onQuery: (value: string) => void }) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);

  useEffect(() => {
    setRecent(readRecent());
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }
    const handle = window.setTimeout(() => setRecent(storeRecent(trimmed)), 700);
    return () => window.clearTimeout(handle);
  }, [query]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 1) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const handle = window.setTimeout(() => {
      void fetch(`/api/products/suggestions?q=${encodeURIComponent(trimmed)}`, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then(async (response) => {
          if (!response.ok) {
            setSuggestions([]);
            return;
          }
          setSuggestions((await response.json()) as Suggestion[]);
        })
        .catch(() => undefined);
    }, 180);
    return () => {
      window.clearTimeout(handle);
      controller.abort();
    };
  }, [query]);

  const recentMatches = recent.filter((item) => {
    const trimmed = query.trim().toLowerCase();
    return trimmed.length === 0 || item.toLowerCase().includes(trimmed);
  });
  const options = [
    ...suggestions.map((item) => ({ id: `${item.kind}:${item.label}`, label: item.label, kind: item.kind })),
    ...recentMatches
      .filter((item) => !suggestions.some((suggestion) => suggestion.label.toLowerCase() === item.toLowerCase()))
      .map((item) => ({ id: `recent:${item}`, label: item, kind: "recent" as const })),
  ];
  const show = open && options.length > 0;

  function choose(label: string) {
    onQuery(label);
    setRecent(storeRecent(label));
    setOpen(false);
    setActive(-1);
  }

  return (
    <div className={styles.search}>
        <input
          className={styles.input}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={show}
          aria-controls={listId}
          aria-activedescendant={show && active >= 0 ? `${listId}-${active}` : undefined}
          value={query}
          placeholder="Search, or describe a product"
          aria-label="Search, or describe a product"
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setOpen(true);
            setActive(-1);
            onQuery(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setOpen(true);
              setActive((current) => (options.length === 0 ? -1 : (current + 1) % options.length));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
              setActive((current) => (options.length === 0 ? -1 : (current - 1 + options.length) % options.length));
            } else if (event.key === "Enter") {
              event.preventDefault();
              if (show && active >= 0) {
                choose(options[active].label);
              } else if (query.trim()) {
                setRecent(storeRecent(query));
                setOpen(false);
              }
            } else if (event.key === "Escape") {
              setOpen(false);
              setActive(-1);
            }
          }}
        />
        {show ? (
          <div className={styles.suggest} id={listId} role="listbox">
            {suggestions.length > 0 ? <p className={styles.suggestLabel}>Suggestions</p> : null}
            {options.map((option, index) => (
              <span key={option.id}>
                {option.kind === "recent" && (index === 0 || options[index - 1].kind !== "recent") ? (
                  <p className={styles.suggestLabel}>Recent searches</p>
                ) : null}
                <button
                  id={`${listId}-${index}`}
                  className={styles.suggestOption}
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(option.label)}
                >
                  <span className={styles.suggestKind}>{option.kind === "recent" ? "Recent" : KINDS[option.kind]}</span>
                  <Highlight text={option.label} query={query} />
                </button>
              </span>
            ))}
            {recent.length > 0 ? (
              <button
                className={styles.suggestClear}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  window.localStorage.removeItem(STORAGE_KEY);
                  setRecent([]);
                }}
              >
                Clear recent searches
              </button>
            ) : null}
          </div>
        ) : null}
    </div>
  );
}

function readRecent(): string[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function storeRecent(query: string): string[] {
  const next = remember(readRecent(), query);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}
