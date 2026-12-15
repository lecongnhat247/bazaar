"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { money } from "@/lib/money";
import styles from "@/app/shop.module.css";

type Hint = {
  productId: string;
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

export function RelatedProducts({ productId }: { productId: string }) {
  const [items, setItems] = useState<Hint[] | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/recommendations/products/${productId}/related`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          return;
        }
        const body = (await response.json()) as { items?: Hint[] };
        setItems(body.items ?? []);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      });
    return () => controller.abort();
  }, [productId]);

  return <Shelf title="Related" items={items ?? []} />;
}

function Shelf({ title, items }: { title: string; items?: Hint[] }) {
  const ids = (items ?? []).map((item) => item.productId).join(",");
  const [cards, setCards] = useState<CatalogProduct[] | null>(null);

  useEffect(() => {
    const productIds = ids ? ids.split(",") : [];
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
  }, [ids]);

  if (!cards || cards.length === 0) {
    return null;
  }
  return (
    <section className={styles.page}>
      <h2 className={styles.kicker}>{title}</h2>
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
