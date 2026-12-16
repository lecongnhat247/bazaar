"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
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
const recentListeners = new Set<() => void>();

function subscribeRecent(listener: () => void) {
  recentListeners.add(listener);
  return () => recentListeners.delete(listener);
}

function notifyRecent() {
  for (const listener of recentListeners) {
    listener();
  }
}

function recentSnapshot() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function parseRecent(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function writeRecent(query: string) {
  const next = remember(parseRecent(recentSnapshot()), query);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  notifyRecent();
}

export function SearchBox({ query, onQuery }: { query: string; onQuery: (value: string) => void }) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const recent = parseRecent(useSyncExternalStore(subscribeRecent, recentSnapshot, () => "[]"));
  const saveTimer = useRef(0);
  const savedQuery = useRef("");

  useEffect(() => {
    function closeIfOutside(event: PointerEvent) {
      if (rootRef.current?.contains(event.target as Node)) {
        return;
      }
      setOpen(false);
      setActive(-1);
    }
    document.addEventListener("pointerdown", closeIfOutside);
    return () => document.removeEventListener("pointerdown", closeIfOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2 || trimmed === savedQuery.current) {
      return;
    }
    saveTimer.current = window.setTimeout(() => {
      savedQuery.current = trimmed;
      writeRecent(trimmed);
    }, 700);
    return () => window.clearTimeout(saveTimer.current);
  }, [query]);

  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed.length < 1) {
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
  }, [trimmed]);

  const shownSuggestions = trimmed.length < 1 ? [] : suggestions;
  const recentMatches = recent.filter((item) => trimmed.length === 0 || item.toLowerCase().includes(trimmed.toLowerCase()));
  const options = [
    ...shownSuggestions.map((item) => ({ id: `${item.kind}:${item.label}`, label: item.label, kind: item.kind })),
    ...recentMatches
      .filter((item) => !shownSuggestions.some((suggestion) => suggestion.label.toLowerCase() === item.toLowerCase()))
      .map((item) => ({ id: `recent:${item}`, label: item, kind: "recent" as const })),
  ];
  const show = open && options.length > 0;

  function choose(label: string) {
    savedQuery.current = label.trim();
    onQuery(label);
    writeRecent(label);
    setOpen(false);
    setActive(-1);
  }

  return (
    <div
      ref={rootRef}
      className={styles.search}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
          setActive(-1);
        }
      }}
    >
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
          onPointerDown={() => setOpen(true)}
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
                savedQuery.current = query.trim();
                writeRecent(query);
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
            {shownSuggestions.length > 0 ? <p className={styles.suggestLabel}>Suggestions</p> : null}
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
          </div>
        ) : null}
    </div>
  );
}

