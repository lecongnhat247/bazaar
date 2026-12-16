"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { StockLevel } from "@/lib/merchandising";
import { hasShopParams, PAGE_SIZES, parseShopQuery, SORTS, writeShopQuery, type PageSize, type ShopQuery, type SortId } from "@/lib/shop-query";

export type ShopCategory = { id: string; name: string };
export type MinRating = "" | "3" | "4";
export { PAGE_SIZES, SORTS };
export type { PageSize, SortId };

const SHOP_STORAGE = "bazaar-shop";

type ShopState = {
  query: string;
  categoryId: string;
  minPrice: string;
  maxPrice: string;
  brands: string[];
  minRating: MinRating;
  availability: StockLevel[];
  discounted: boolean;
  sortId: SortId;
  page: number;
  pageSize: PageSize;
  categories: ShopCategory[];
  setQuery: (value: string) => void;
  setCategoryId: (value: string) => void;
  setMinPrice: (value: string) => void;
  setMaxPrice: (value: string) => void;
  toggleBrand: (name: string) => void;
  setMinRating: (value: MinRating) => void;
  toggleAvailability: (level: StockLevel) => void;
  setDiscounted: (value: boolean) => void;
  setSortId: (value: SortId) => void;
  setPage: (value: number | ((current: number) => number)) => void;
  setPageSize: (value: PageSize) => void;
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
  const [brands, setBrands] = useState<string[]>([]);
  const [minRating, setMinRatingState] = useState<MinRating>("");
  const [availability, setAvailability] = useState<StockLevel[]>([]);
  const [discounted, setDiscountedState] = useState(false);
  const [sortId, setSortState] = useState<SortId>("newest");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSizeState] = useState<PageSize>(12);
  const [categories, setCategories] = useState<ShopCategory[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (pathname === "/") {
      headingHome.current = false;
    }
  }, [pathname]);

  const applyShop = useCallback((next: ShopQuery) => {
    setQueryState(next.query);
    setCategoryState(next.categoryId);
    setMinPriceState(next.minPrice);
    setMaxPriceState(next.maxPrice);
    setBrands(next.brands);
    setMinRatingState(next.minRating);
    setAvailability(next.availability);
    setDiscountedState(next.discounted);
    setSortState(next.sortId);
    setPage(next.page);
    setPageSizeState(next.pageSize);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (window.location.pathname === "/" && hasShopParams(params)) {
      applyShop(parseShopQuery(params));
    } else {
      const stored = window.sessionStorage.getItem(SHOP_STORAGE);
      if (stored) {
        applyShop(parseShopQuery(new URLSearchParams(stored)));
      }
    }
    setReady(true);
  }, [applyShop]);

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

  const toggleBrand = useCallback((name: string) => {
    setBrands((current) => current.some((item) => item.toLowerCase() === name.toLowerCase())
      ? current.filter((item) => item.toLowerCase() !== name.toLowerCase())
      : [...current, name]);
    setPage(0);
    openShop();
  }, [openShop]);

  const setMinRating = useCallback((value: MinRating) => {
    setMinRatingState(value);
    setPage(0);
    openShop();
  }, [openShop]);

  const toggleAvailability = useCallback((level: StockLevel) => {
    setAvailability((current) => current.includes(level)
      ? current.filter((item) => item !== level)
      : [...current, level]);
    setPage(0);
    openShop();
  }, [openShop]);

  const setDiscounted = useCallback((value: boolean) => {
    setDiscountedState(value);
    setPage(0);
    openShop();
  }, [openShop]);

  const setSortId = useCallback((value: SortId) => {
    setSortState(value);
    setPage(0);
  }, []);

  const setPageSize = useCallback((value: PageSize) => {
    if (!PAGE_SIZES.includes(value)) {
      return;
    }
    setPageSizeState(value);
    setPage(0);
  }, []);

  const reset = useCallback(() => {
    setQueryState("");
    setCategoryState("");
    setMinPriceState("");
    setMaxPriceState("");
    setBrands([]);
    setMinRatingState("");
    setAvailability([]);
    setDiscountedState(false);
    setSortState("newest");
    setPage(0);
    openShop();
  }, [openShop]);

  useEffect(() => {
    if (!ready) {
      return;
    }
    const shop: ShopQuery = {
      query,
      categoryId,
      minPrice,
      maxPrice,
      brands,
      minRating,
      availability,
      discounted,
      sortId,
      page,
      pageSize,
    };
    window.sessionStorage.setItem(SHOP_STORAGE, writeShopQuery(new URLSearchParams(), shop).toString());
    if (pathname !== "/") {
      return;
    }
    const next = writeShopQuery(new URLSearchParams(window.location.search), shop).toString();
    const existing = window.location.search.replace(/^\?/, "");
    if (next !== existing) {
      window.history.replaceState(null, "", next ? `/?${next}` : "/");
    }
  }, [
    ready, pathname, query, categoryId, minPrice, maxPrice, brands, minRating,
    availability, discounted, sortId, page, pageSize,
  ]);

  const value = useMemo<ShopState>(() => ({
    query,
    categoryId,
    minPrice,
    maxPrice,
    brands,
    minRating,
    availability,
    discounted,
    sortId,
    page,
    pageSize,
    categories,
    setQuery,
    setCategoryId,
    setMinPrice,
    setMaxPrice,
    toggleBrand,
    setMinRating,
    toggleAvailability,
    setDiscounted,
    setSortId,
    setPage,
    setPageSize,
    reset,
  }), [
    query, categoryId, minPrice, maxPrice, brands, minRating, availability, discounted, sortId, page, pageSize, categories,
    setQuery, setCategoryId, setMinPrice, setMaxPrice, toggleBrand, setMinRating, toggleAvailability, setDiscounted, setSortId, setPageSize, reset,
  ]);

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop(): ShopState {
  const value = useContext(ShopContext);
  if (!value) {
    throw new Error("useShop must be used within ShopProvider");
  }
  return value;
}
