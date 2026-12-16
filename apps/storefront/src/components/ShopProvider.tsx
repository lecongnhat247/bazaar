"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export type ShopCategory = { id: string; name: string };

export const SORTS = [
  { id: "newest", label: "Newest", sort: "createdAt", direction: "desc" },
  { id: "price-asc", label: "Price: low to high", sort: "price", direction: "asc" },
  { id: "price-desc", label: "Price: high to low", sort: "price", direction: "desc" },
  { id: "name", label: "Name", sort: "name", direction: "asc" },
] as const;

export type SortId = (typeof SORTS)[number]["id"];

type ShopState = {
  query: string;
  categoryId: string;
  minPrice: string;
  maxPrice: string;
  sortId: SortId;
  page: number;
  categories: ShopCategory[];
  setQuery: (value: string) => void;
  setCategoryId: (value: string) => void;
  setMinPrice: (value: string) => void;
  setMaxPrice: (value: string) => void;
  setSortId: (value: SortId) => void;
  setPage: (value: number | ((current: number) => number)) => void;
  reset: () => void;
};

const ShopContext = createContext<ShopState | null>(null);

export function ShopProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const headingHome = useRef(false);
  const [query, setQueryState] = useState("");
  const [categoryId, setCategoryState] = useState("");
  const [minPrice, setMinPriceState] = useState("");
  const [maxPrice, setMaxPriceState] = useState("");
  const [sortId, setSortState] = useState<SortId>("newest");
  const [page, setPage] = useState(0);
  const [categories, setCategories] = useState<ShopCategory[]>([]);

  useEffect(() => {
    if (pathname === "/") {
      headingHome.current = false;
    }
  }, [pathname]);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/categories", { cache: "no-store", signal: controller.signal })
      .then((response) => response.json() as Promise<{ items?: ShopCategory[] }>)
      .then((body) => setCategories(body.items ?? []))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const openShop = useCallback(() => {
    if (pathname === "/" || headingHome.current) {
      return;
    }
    headingHome.current = true;
    router.push("/");
  }, [pathname, router]);

  const setQuery = useCallback((value: string) => {
    setQueryState(value);
    setPage(0);
    openShop();
  }, [openShop]);

  const setCategoryId = useCallback((value: string) => {
    setCategoryState(value);
    setPage(0);
    openShop();
  }, [openShop]);

  const setMinPrice = useCallback((value: string) => {
    setMinPriceState(value);
    setPage(0);
  }, []);

  const setMaxPrice = useCallback((value: string) => {
    setMaxPriceState(value);
    setPage(0);
  }, []);

  const setSortId = useCallback((value: SortId) => {
    setSortState(value);
    setPage(0);
  }, []);

  const reset = useCallback(() => {
    setQueryState("");
    setCategoryState("");
    setMinPriceState("");
    setMaxPriceState("");
    setSortState("newest");
    setPage(0);
    openShop();
  }, [openShop]);

  const value = useMemo<ShopState>(() => ({
    query,
    categoryId,
    minPrice,
    maxPrice,
    sortId,
    page,
    categories,
    setQuery,
    setCategoryId,
    setMinPrice,
    setMaxPrice,
    setSortId,
    setPage,
    reset,
  }), [query, categoryId, minPrice, maxPrice, sortId, page, categories, setQuery, setCategoryId, setMinPrice, setMaxPrice, setSortId, reset]);

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop(): ShopState {
  const value = useContext(ShopContext);
  if (!value) {
    throw new Error("useShop must be used within ShopProvider");
  }
  return value;
}
