"use client";

import { useEffect, useRef, useState } from "react";
import { ProductCard } from "@/components/ProductCard";
import { PAGE_SIZES, useShop } from "@/components/ShopProvider";
import type { ListingProduct } from "@/components/useShopListing";
import styles from "@/app/shop.module.css";

type Listing = {
  status: "loading" | "error" | "ready";
  detail: string;
  products: ListingProduct[];
  total: number;
  page: number;
  totalPages: number;
  stock: Record<string, number> | null;
};

export function ProductBrowser({ listing }: { listing: Listing }) {
  const shop = useShop();
  const [addedId, setAddedId] = useState("");
  const results = useRef<HTMLElement>(null);
  const seenPage = useRef(shop.page);

  useEffect(() => {
    if (!addedId) {
      return;
    }
    const handle = window.setTimeout(() => setAddedId(""), 1200);
    return () => window.clearTimeout(handle);
  }, [addedId]);

  useEffect(() => {
    if (listing.status === "ready" && listing.page !== shop.page) {
      shop.setPage(listing.page);
    }
  }, [listing.page, listing.status, shop]);

  useEffect(() => {
    if (seenPage.current === shop.page) {
      return;
    }
    seenPage.current = shop.page;
    results.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [shop.page]);

  const selected = shop.categories.find((item) => item.id === shop.categoryId);
  const countLabel = `${listing.total} ${listing.total === 1 ? "product" : "products"}`;

  return (
    <section ref={results} className={styles.results} aria-busy={listing.status === "loading"}>
      <div>
        <h1 className={styles.sectionTitle}>{shop.query.trim() ? "Search results" : selected?.name ?? "Products"}</h1>
        {listing.status === "ready" ? <p className={styles.resultCount}>{countLabel}</p> : null}
        <p className={styles.lede}>
          Prices shown here come from the catalog. Checkout checks them again before a payment is simulated.
        </p>
      </div>
      <div>
        {listing.status === "loading" ? <p className={styles.muted}>Loading products…</p> : null}
        {listing.status === "error" ? <p className={styles.error}>{listing.detail}</p> : null}
        {listing.status === "ready" && listing.products.length === 0 ? (
          <p className={styles.empty}>No products match these filters.</p>
        ) : null}
        {listing.status === "ready" && listing.products.length > 0 ? (
          <div className={styles.grid}>
            {listing.products.map((product) => {
              const category = shop.categories.find((item) => item.id === product.categoryId);
              return (
                <ProductCard
                  key={product.id}
                  product={product}
                  category={category?.name}
                  available={listing.stock ? (listing.stock[product.id] ?? 0) : null}
                  added={addedId === product.id}
                  query={shop.query}
                  onAdded={(item) => setAddedId(item.id)}
                />
              );
            })}
          </div>
        ) : null}
      </div>
      {listing.status === "ready" ? (
        <div className={styles.pager}>
          <span className={styles.muted}>{countLabel}</span>
          <div className={styles.pageSize} role="group" aria-label="Products per page">
            <span className={styles.pageSizeLabel}>Per page</span>
            {PAGE_SIZES.map((size) => (
              <button
                key={size}
                className={styles.chip}
                type="button"
                aria-pressed={shop.pageSize === size}
                onClick={() => shop.setPageSize(size)}
              >
                {size}
              </button>
            ))}
          </div>
          <button className={styles.buttonQuiet} type="button" disabled={listing.page === 0} onClick={() => shop.setPage(listing.page - 1)}>
            Previous
          </button>
          <span>Page {listing.totalPages === 0 ? 0 : listing.page + 1} of {listing.totalPages}</span>
          <button
            className={styles.buttonQuiet}
            type="button"
            disabled={listing.page + 1 >= listing.totalPages}
            onClick={() => shop.setPage(listing.page + 1)}
          >
            Next
          </button>
        </div>
      ) : null}
    </section>
  );
}
