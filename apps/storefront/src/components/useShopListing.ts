"use client";

import { useEffect, useMemo, useState } from "react";
import type { ShopProduct } from "@/components/ProductCard";
import { SORTS, useShop } from "@/components/ShopProvider";
import { pageSlice } from "@/lib/shop-query";
import {
  availabilityLevel,
  brandCounts,
  matchesAvailability,
  matchesBrand,
  matchesDiscount,
  matchesRating,
  type BrandCount,
  type StockLevel,
} from "@/lib/merchandising";

export type ListingProduct = ShopProduct & { categoryId?: string };

export type FilterSummary = {
  brands: BrandCount[];
  rating3: number;
  rating4: number;
  discounted: number;
  availability: Record<StockLevel, number> | null;
  total: number;
};

type Listing = {
  status: "loading" | "error" | "ready";
  detail: string;
  products: ListingProduct[];
  total: number;
  page: number;
  totalPages: number;
  stock: Record<string, number> | null;
  summary: FilterSummary | null;
};

const FETCH_SIZE = 50;
const PRICE = /^\d+(\.\d{1,2})?$/;

export function useShopListing(): Listing {
  const shop = useShop();
  const [catalog, setCatalog] = useState<{ key: string; products: ListingProduct[] } | null>(null);
  const [failed, setFailed] = useState("");
  const [stock, setStock] = useState<{ key: string; amounts: Record<string, number> } | null>(null);
  const catalogKey = [shop.query.trim(), shop.categoryId, shop.minPrice, shop.maxPrice, shop.sortId].join("|");

  useEffect(() => {
    const controller = new AbortController();
    const sort = SORTS.find((item) => item.id === shop.sortId) ?? SORTS[0];
    const params = new URLSearchParams({
      size: String(FETCH_SIZE),
      sort: sort.sort,
      direction: sort.direction,
    });
    if (shop.query.trim()) {
      params.set("q", shop.query.trim());
    }
    if (shop.categoryId) {
      params.set("categoryId", shop.categoryId);
    }
    if (PRICE.test(shop.minPrice)) {
      params.set("minPrice", shop.minPrice);
    }
    if (PRICE.test(shop.maxPrice)) {
      params.set("maxPrice", shop.maxPrice);
    }
    void (async () => {
      try {
        const products: ListingProduct[] = [];
        let page = 0;
        let pages = 1;
        while (page < pages && page < 6) {
          params.set("page", String(page));
          const response = await fetch(`/api/products?${params.toString()}`, {
            cache: "no-store",
            signal: controller.signal,
          });
          const body = (await response.json()) as { items?: ListingProduct[]; totalPages?: number; error?: string };
          if (!response.ok) {
            setFailed(body.error ?? "Products could not be loaded.");
            setCatalog(null);
            return;
          }
          products.push(...(body.items ?? []));
          pages = body.totalPages ?? 1;
          page += 1;
        }
        setFailed("");
        setCatalog({ key: catalogKey, products });
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setFailed("Products could not be loaded.");
        setCatalog(null);
      }
    })();
    return () => controller.abort();
  }, [catalogKey, shop.categoryId, shop.maxPrice, shop.minPrice, shop.query, shop.sortId]);

  const loaded = catalog?.key === catalogKey ? catalog.products : [];
  const stockKey = loaded.map((product) => product.id).join(",");

  useEffect(() => {
    if (!stockKey) {
      return;
    }
    const controller = new AbortController();
    const ids = stockKey.split(",");
    void (async () => {
      const amounts: Record<string, number> = {};
      try {
        for (let index = 0; index < ids.length; index += FETCH_SIZE) {
          const chunk = ids.slice(index, index + FETCH_SIZE).join(",");
          const response = await fetch(`/api/inventory/availability?ids=${encodeURIComponent(chunk)}`, {
            cache: "no-store",
            signal: controller.signal,
          });
          if (!response.ok) {
            return;
          }
          const body = (await response.json()) as { productId?: string; available?: number }[];
          for (const row of body) {
            if (row.productId != null && Number.isInteger(row.available)) {
              amounts[row.productId] = row.available as number;
            }
          }
        }
        setStock({ key: stockKey, amounts });
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      }
    })();
    return () => controller.abort();
  }, [stockKey]);

  const readyStock = stock?.key === stockKey ? stock.amounts : null;
  const minRating = shop.minRating === "" ? null : Number(shop.minRating);

  return useMemo(() => {
    if (failed && catalog?.key !== catalogKey) {
      return { status: "error", detail: failed, products: [], total: 0, page: 0, totalPages: 0, stock: null, summary: null };
    }
    if (catalog?.key !== catalogKey) {
      return { status: "loading", detail: "", products: [], total: 0, page: 0, totalPages: 0, stock: null, summary: null };
    }
    const keep = (product: ListingProduct, skip: "brand" | "rating" | "discount" | "availability" | "none") => {
      if (skip !== "brand" && !matchesBrand(product, shop.brands)) {
        return false;
      }
      if (skip !== "rating" && !matchesRating(product, minRating)) {
        return false;
      }
      if (skip !== "discount" && !matchesDiscount(product, shop.discounted)) {
        return false;
      }
      if (skip !== "availability" && readyStock && !matchesAvailability(availabilityLevel(readyStock, product.id), shop.availability)) {
        return false;
      }
      return true;
    };
    const matched = loaded.filter((product) => keep(product, "none"));
    const ratingPool = loaded.filter((product) => keep(product, "rating"));
    const availabilityPool = loaded.filter((product) => keep(product, "availability"));
    const availability = readyStock
      ? availabilityPool.reduce<Record<StockLevel, number>>((counts, product) => {
          const level = availabilityLevel(readyStock, product.id);
          if (level) {
            counts[level] += 1;
          }
          return counts;
        }, { in: 0, low: 0, out: 0 })
      : null;
    const slice = pageSlice(matched, shop.page, shop.pageSize);
    return {
      status: "ready",
      detail: "",
      products: slice.items,
      total: matched.length,
      page: slice.page,
      totalPages: slice.totalPages,
      stock: readyStock,
      summary: {
        brands: brandCounts(loaded.filter((product) => keep(product, "brand")), shop.brands),
        rating3: ratingPool.filter((product) => matchesRating(product, 3)).length,
        rating4: ratingPool.filter((product) => matchesRating(product, 4)).length,
        discounted: loaded.filter((product) => keep(product, "discount") && matchesDiscount(product, true)).length,
        availability,
        total: matched.length,
      },
    };
  }, [catalog, catalogKey, failed, loaded, minRating, readyStock, shop.availability, shop.brands, shop.discounted, shop.page, shop.pageSize]);
}
