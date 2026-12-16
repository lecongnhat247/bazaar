"use client";

import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import type { ProductPage, SalesPage, Stock, StoreProfile } from "@/lib/types";
import styles from "../seller.module.css";

const LOW = 5;

export default function PerformancePage() {
  const [store, setStore] = useState<StoreProfile | null | undefined>(undefined);
  const [active, setActive] = useState<number | null>(null);
  const [sales, setSales] = useState<SalesPage | null>(null);
  const [low, setLow] = useState<number | null>(null);
  const [shipped, setShipped] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [storeResult, activePage, salesPage, recent, products] = await Promise.all([
          api<StoreProfile>("/api/backend/sellers/me").catch((caught: unknown) => {
            if (caught instanceof ApiError && caught.status === 404) {
              return null;
            }
            throw caught;
          }),
          api<ProductPage>("/api/backend/products?mine=true&status=ACTIVE&size=1"),
          api<SalesPage>("/api/backend/orders/sales?page=0&size=1"),
          api<SalesPage>("/api/backend/orders/sales?page=0&size=50"),
          api<ProductPage>("/api/backend/products?mine=true&size=50"),
        ]);
        const stocks = await Promise.all(products.items.map(async (product) => {
          try {
            return await api<Stock>(`/api/backend/inventory/products/${product.id}`);
          } catch (caught) {
            if (caught instanceof ApiError && caught.status === 404) {
              return { productId: product.id, available: 0, reserved: 0 };
            }
            throw caught;
          }
        }));
        if (cancelled) {
          return;
        }
        setStore(storeResult);
        setActive(activePage.totalItems);
        setSales(salesPage);
        setLow(stocks.filter((stock) => stock.available <= LOW).length);
        setShipped(recent.orders.filter((order) => order.fulfillment && ["SHIPPED", "DELIVERED"].includes(order.fulfillment.status)).length);
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "Performance could not be loaded.");
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return <p className={styles.error} role="alert">{error}</p>;
  }
  if (store === undefined || !sales || active == null || low == null || shipped == null) {
    return <p>Loading performance.</p>;
  }

  return (
    <main>
      <p className={styles.kicker}>Store performance</p>
      <h1 className={styles.title}>{store ? store.storeName : "No store yet"}</h1>
      <p className={styles.note}>
        Counts come from your catalog, stock rows, and orders. Low stock is available quantity of {LOW} or less, or a missing stock row, among the first 50 products. Shipped counts fulfillment groups in the latest 50 orders.
      </p>
      <section className={styles.cards} aria-label="Performance">
        <article className={styles.card}><span>Store status</span><strong>{store ? store.status : "NONE"}</strong></article>
        <article className={styles.card}><span>Active products</span><strong>{active}</strong></article>
        <article className={styles.card}><span>Orders with your items</span><strong>{sales.totalOrders}</strong></article>
        <article className={styles.card}><span>Orders still in progress</span><strong>{sales.pendingOrders}</strong></article>
        <article className={styles.card}><span>Low or missing stock</span><strong>{low}</strong></article>
        <article className={styles.card}><span>Shipped or delivered groups</span><strong>{shipped}</strong></article>
      </section>
    </main>
  );
}
