"use client";

import { useEffect, useState } from "react";
import { ProductCard, type ShopProduct } from "@/components/ProductCard";
import { SORTS, useShop } from "@/components/ShopProvider";
import styles from "@/app/shop.module.css";

type Product = ShopProduct & { categoryId?: string };

type View =
  | { kind: "loading" }
  | { kind: "error"; detail: string }
  | { kind: "ready"; products: Product[]; totalItems: number; totalPages: number };

const PAGE_SIZE = 8;
const PRICE = /^\d+(\.\d{1,2})?$/;

export function ProductBrowser() {
  const shop = useShop();
  const { query, categoryId, minPrice, maxPrice, sortId, page, categories, setPage } = shop;
  const [view, setView] = useState<View>({ kind: "loading" });
  const [stock, setStock] = useState<{ key: string; amounts: Record<string, number> } | null>(null);
  const [addedId, setAddedId] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const sort = SORTS.find((item) => item.id === sortId) ?? SORTS[0];
    const params = new URLSearchParams({
      page: String(page),
      size: String(PAGE_SIZE),
      sort: sort.sort,
      direction: sort.direction,
    });
    if (query.trim()) {
      params.set("q", query.trim());
    }
    if (categoryId) {
      params.set("categoryId", categoryId);
    }
    if (PRICE.test(minPrice)) {
      params.set("minPrice", minPrice);
    }
    if (PRICE.test(maxPrice)) {
      params.set("maxPrice", maxPrice);
    }
    void fetch(`/api/products?${params.toString()}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json()) as {
          items?: Product[];
          totalItems?: number;
          totalPages?: number;
          error?: string;
        };
        if (!response.ok) {
          setView({ kind: "error", detail: body.error ?? "Products could not be loaded." });
          return;
        }
        setView({
          kind: "ready",
          products: body.items ?? [],
          totalItems: body.totalItems ?? 0,
          totalPages: body.totalPages ?? 0,
        });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setView({ kind: "error", detail: "Products could not be loaded." });
      });
    return () => controller.abort();
  }, [query, categoryId, minPrice, maxPrice, sortId, page]);

  const readyProducts = view.kind === "ready" ? view.products : [];
  const stockKey = readyProducts.map((product) => product.id).join(",");

  useEffect(() => {
    if (!stockKey) {
      return;
    }
    const controller = new AbortController();
    void fetch(`/api/inventory/availability?ids=${encodeURIComponent(stockKey)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          return;
        }
        const body = (await response.json()) as { productId?: string; available?: number }[];
        const amounts: Record<string, number> = {};
        for (const row of body) {
          if (row.productId != null && Number.isInteger(row.available)) {
            amounts[row.productId] = row.available as number;
          }
        }
        setStock({ key: stockKey, amounts });
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [stockKey]);

  useEffect(() => {
    if (!addedId) {
      return;
    }
    const handle = window.setTimeout(() => setAddedId(""), 1200);
    return () => window.clearTimeout(handle);
  }, [addedId]);

  const selected = categories.find((item) => item.id === categoryId);

  return (
    <section className={styles.results} aria-busy={view.kind === "loading"}>
      <div>
        <h1 className={styles.sectionTitle}>{query.trim() ? "Search results" : selected?.name ?? "Products"}</h1>
        <p className={styles.lede}>
          Prices shown here come from the catalog. Checkout checks them again before a payment is simulated.
        </p>
      </div>
      <div>
        {view.kind === "loading" ? <p className={styles.muted}>Loading products…</p> : null}
        {view.kind === "error" ? <p className={styles.error}>{view.detail}</p> : null}
        {view.kind === "ready" && view.products.length === 0 ? (
          <p className={styles.empty}>No products match this search.</p>
        ) : null}
        {view.kind === "ready" && view.products.length > 0 ? (
          <div className={styles.grid}>
            {view.products.map((product) => {
              const category = categories.find((item) => item.id === product.categoryId);
              return (
                <ProductCard
                  key={product.id}
                  product={product}
                  category={category?.name}
                  available={stock?.key === stockKey ? (stock.amounts[product.id] ?? 0) : null}
                  added={addedId === product.id}
                  query={query}
                  onAdded={(item) => setAddedId(item.id)}
                />
              );
            })}
          </div>
        ) : null}
      </div>
      {view.kind === "ready" ? (
        <div className={styles.pager}>
          <span className={styles.muted}>{view.totalItems} products</span>
          <button className={styles.buttonQuiet} type="button" disabled={page === 0} onClick={() => setPage((current) => current - 1)}>
            Previous
          </button>
          <span>Page {view.totalPages === 0 ? 0 : page + 1} of {view.totalPages}</span>
          <button
            className={styles.buttonQuiet}
            type="button"
            disabled={page + 1 >= view.totalPages}
            onClick={() => setPage((current) => current + 1)}
          >
            Next
          </button>
        </div>
      ) : null}
    </section>
  );
}
