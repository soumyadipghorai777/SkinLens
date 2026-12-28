"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

const STORAGE_KEY = "skinlens_compare_slugs";
const DEFAULT_COMPARE = [
  "minimalist-multi-vitamin-sunscreen",
  "requil-ultra-matte-dry-touch-sunscreen",
  "derma-co-hyaluronic-sunscreen-aqua-gel",
];

type CompareContextValue = {
  slugs: string[];
  toggle: (slug: string) => void;
  setSlugs: (slugs: string[]) => void;
  has: (slug: string) => boolean;
};

const CompareContext = createContext<CompareContextValue | null>(null);

export function CompareProvider({ children }: { children: ReactNode }) {
  const [slugs, setSlugsState] = useState<string[]>(DEFAULT_COMPARE);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const clean = parsed
            .filter((item): item is string => typeof item === "string" && item.length > 0)
            .slice(0, 3);
          setSlugsState(clean);
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  const persist = useCallback((next: string[]) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const setSlugs = useCallback(
    (next: string[]) => {
      const deduped = Array.from(new Set(next.filter(Boolean))).slice(0, 3);
      setSlugsState(deduped);
      persist(deduped);
    },
    [persist],
  );

  const toggle = useCallback(
    (slug: string) => {
      setSlugsState((prev) => {
        const next = prev.includes(slug)
          ? prev.filter((item) => item !== slug)
          : prev.length >= 3
            ? [...prev.slice(1), slug]
            : [...prev, slug];
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const has = useCallback((slug: string) => slugs.includes(slug), [slugs]);

  return (
    <CompareContext.Provider value={{ slugs, toggle, setSlugs, has }}>
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare(): CompareContextValue {
  const ctx = useContext(CompareContext);
  if (!ctx) {
    return {
      slugs: [],
      toggle: () => {},
      setSlugs: () => {},
      has: () => false,
    };
  }
  return ctx;
}
