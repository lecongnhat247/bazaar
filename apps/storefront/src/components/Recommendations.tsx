"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { money, priceText } from "@/lib/money";
import styles from "@/app/shop.module.css";

type Hint = {
  productId: string;
  reason?: string;
};

type CatalogProduct = {
  id: string;
  name: string;
  price: number | string;
  currency: string;
  images?: { url: string; altText?: string | null }[];
};

type Home = {
  popular?: Hint[];
  trending?: Hint[];
  forYou?: Hint[];
  recentlyViewed?: Hint[];
};

export function RecommendationHome() {
  const [home, setHome] = useState<Home | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/recommendations/home", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          return;
        }
        setHome((await response.json()) as Home);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      });
    return () => controller.abort();
  }, []);

  if (!home) {
    return null;
  }
  return (
    <>
      <Shelf title="For you" items={home.forYou} />
      <Shelf title="Recently viewed" items={home.recentlyViewed} />
      <Shelf title="Popular" items={home.popular} />
      <Shelf title="Trending" items={home.trending} />
    </>
  );
}

export function ProductExtras({ productId, categoryId }: { productId: string; categoryId?: string }) {
  const related = useRelated(productId);
  const sameCategory = useCategoryProducts(productId, categoryId, related != null && related.length === 0);
  const source = related == null ? null : related.length > 0 ? related : sameCategory;
  const bought = source?.filter((item) => item.reason === "copurchase") ?? null;
  const boughtIds = new Set((bought ?? []).map((item) => item.productId));
  const rest = source == null ? null : source.filter((item) => !boughtIds.has(item.productId));
  return (
    <>
      <BoughtTogether items={bought} />
      <Shelf title="Related products" items={rest} empty="No related products yet." embedded />
    </>
  );
}

function useCategoryProducts(productId: string, categoryId: string | undefined, enabled: boolean): Hint[] | null {
  const [items, setItems] = useState<Hint[] | null>(null);

  useEffect(() => {
    if (!enabled) {
      setItems(null);
      return;
    }
    if (!categoryId) {
      setItems([]);
      return;
    }
    const controller = new AbortController();
    const params = new URLSearchParams({ categoryId, size: "8", sort: "createdAt", direction: "desc" });
    void fetch(`/api/products?${params.toString()}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          setItems([]);
          return;
        }
        const body = (await response.json()) as { items?: { id?: string }[] };
        setItems((body.items ?? [])
          .filter((item) => item.id && item.id !== productId)
          .slice(0, 8)
          .map((item) => ({ productId: item.id as string, reason: "category" })));
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setItems([]);
      });
    return () => controller.abort();
  }, [categoryId, enabled, productId]);

  return items;
}

function useRelated(productId: string): Hint[] | null {
  const [items, setItems] = useState<Hint[] | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/recommendations/products/${productId}/related`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          setItems([]);
          return;
        }
        const body = (await response.json()) as { items?: Hint[] };
        setItems(body.items ?? []);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setItems([]);
      });
    return () => controller.abort();
  }, [productId]);

  return items;
}

function BoughtTogether({ items }: { items: Hint[] | null }) {
  const cart = useCart();
  const cards = useCatalogProducts(items == null ? null : items.map((item) => item.productId));
  const key = cards?.map((product) => product.id).join(",") ?? "";
  const [selected, setSelected] = useState<string[]>([]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setSelected(key ? key.split(",") : []);
    setNotice("");
  }, [key]);

  const chosen = (cards ?? []).filter((product) => selected.includes(product.id));
  const currency = chosen[0]?.currency;
  const priced = currency != null && chosen.every((product) => product.currency === currency);
  const total = priced
    ? chosen.reduce((sum, product) => sum + Number(priceText(product.price)), 0).toFixed(2)
    : null;

  return (
    <section className={styles.detailBlock}>
      <h2 className={styles.sectionTitle}>Frequently bought together</h2>
      {items == null || cards == null ? <p className={styles.muted}>Loading…</p> : null}
      {items != null && cards != null && cards.length === 0 ? (
        <p className={styles.muted}>No other product has been bought with this one yet.</p>
      ) : null}
      {cards != null && cards.length > 0 ? (
        <div className={styles.bundle}>
          {cards.map((product) => {
            const image = product.images?.[0];
            const checked = selected.includes(product.id);
            return (
              <div key={product.id} className={styles.bundleItem}>
                <input
                  id={`bought-${product.id}`}
                  type="checkbox"
                  checked={checked}
                  aria-label={product.name}
                  onChange={() => setSelected((current) => checked
                    ? current.filter((id) => id !== product.id)
                    : [...current, product.id])}
                />
                {image?.url ? (
                  <img src={image.url} alt="" />
                ) : (
                  <span className={styles.mark} aria-hidden="true">{product.name.slice(0, 1)}</span>
                )}
                <span>
                  <Link href={`/products/${product.id}`}>{product.name}</Link>
                  <span className={styles.price}>{money(product.price, product.currency)}</span>
                </span>
              </div>
            );
          })}
          {total != null && currency ? <p className={styles.muted}>Selected {money(total, currency)}</p> : null}
          <button
            className={styles.button}
            type="button"
            disabled={chosen.length === 0}
            onClick={() => {
              for (const product of chosen) {
                cart.add({
                  productId: product.id,
                  name: product.name,
                  unitPrice: priceText(product.price),
                  currency: product.currency,
                  quantity: 1,
                });
              }
              setNotice(`Added ${chosen.length} ${chosen.length === 1 ? "product" : "products"} to the cart.`);
            }}
          >
            Add selected to cart
          </button>
          {notice ? <p className={styles.good}>{notice}</p> : null}
        </div>
      ) : null}
    </section>
  );
}

function Shelf({ title, items, empty, embedded }: { title: string; items?: Hint[] | null; empty?: string; embedded?: boolean }) {
  const cards = useCatalogProducts(items == null ? null : items.map((item) => item.productId));
  const frame = embedded ? styles.detailBlock : styles.page;

  if (items == null || cards == null) {
    return empty ? (
      <section className={frame}>
        <h2 className={embedded ? styles.sectionTitle : styles.kicker}>{title}</h2>
        <p className={styles.muted}>Loading…</p>
      </section>
    ) : null;
  }
  if (cards.length === 0) {
    return empty ? (
      <section className={frame}>
        <h2 className={embedded ? styles.sectionTitle : styles.kicker}>{title}</h2>
        <p className={styles.muted}>{empty}</p>
      </section>
    ) : null;
  }
  return (
    <section className={frame}>
      <h2 className={embedded ? styles.sectionTitle : styles.kicker}>{title}</h2>
      <div className={styles.grid}>
        {cards.map((product) => {
          const image = product.images?.[0];
          return (
            <Link key={product.id} className={styles.card} href={`/products/${product.id}`}>
              {image?.url ? (
                <img className={styles.photo} src={image.url} alt={image.altText || product.name} />
              ) : (
                <div className={styles.mark} aria-hidden="true">{product.name.slice(0, 1)}</div>
              )}
              <h2>{product.name}</h2>
              <p className={styles.price}>{money(product.price, product.currency)}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function useCatalogProducts(ids: string[] | null): CatalogProduct[] | null {
  const key = ids == null ? null : ids.join(",");
  const [cards, setCards] = useState<CatalogProduct[] | null>(null);

  useEffect(() => {
    if (key == null) {
      setCards(null);
      return;
    }
    const productIds = key ? key.split(",") : [];
    if (productIds.length === 0) {
      setCards([]);
      return;
    }
    const controller = new AbortController();
    void Promise.all(productIds.map(async (id) => {
      const response = await fetch(`/api/products/${encodeURIComponent(id)}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) {
        return null;
      }
      return (await response.json()) as CatalogProduct;
    }))
      .then((rows) => {
        if (!controller.signal.aborted) {
          setCards(rows.filter((row): row is CatalogProduct => row !== null));
        }
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (!controller.signal.aborted) {
          setCards([]);
        }
      });
    return () => controller.abort();
  }, [key]);

  return cards;
}
