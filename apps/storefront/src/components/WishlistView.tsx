"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useCart } from "@/components/CartProvider";
import { discountPercent, stockLabel, stockLevel } from "@/lib/merchandising";
import { money, priceText } from "@/lib/money";
import {
  chooseList,
  createList,
  deleteList,
  dismissNotice,
  dismissNotices,
  encodeShare,
  getNoticeSnapshot,
  getServerNotices,
  getServerWishlistBook,
  getWishlistBookSnapshot,
  moveProduct,
  removeFavorite,
  renameList,
  saveWishlistBook,
  subscribeNotices,
  subscribeWishlist,
} from "@/lib/wishlist";
import styles from "@/app/shop.module.css";

type CatalogProduct = {
  id: string;
  name: string;
  price: number | string;
  compareAtPrice?: number | string | null;
  currency: string;
  brand?: string | null;
  images?: { url: string; altText?: string | null }[];
};

export function WishlistView() {
  const cart = useCart();
  const book = useSyncExternalStore(subscribeWishlist, getWishlistBookSnapshot, getServerWishlistBook);
  const notices = useSyncExternalStore(subscribeNotices, getNoticeSnapshot, getServerNotices);
  const active = book.lists.find((list) => list.id === book.activeId) ?? book.lists[0];
  const [name, setName] = useState("");
  const [rename, setRename] = useState(active?.name ?? "");
  const [message, setMessage] = useState("");
  const [products, setProducts] = useState<Record<string, CatalogProduct>>({});
  const [stock, setStock] = useState<Record<string, number> | null>(null);
  const ids = active?.productIds.join(",") ?? "";

  useEffect(() => {
    setRename(active?.name ?? "");
  }, [active?.id, active?.name]);

  useEffect(() => {
    const productIds = ids ? ids.split(",") : [];
    if (productIds.length === 0) {
      setProducts({});
      setStock({});
      return;
    }
    const controller = new AbortController();
    void Promise.all(productIds.map(async (id) => {
      const response = await fetch(`/api/products/${encodeURIComponent(id)}`, { cache: "no-store", signal: controller.signal });
      return response.ok ? (await response.json()) as CatalogProduct : null;
    }))
      .then((rows) => {
        if (controller.signal.aborted) {
          return;
        }
        const next: Record<string, CatalogProduct> = {};
        for (const row of rows) {
          if (row) {
            next[row.id] = row;
          }
        }
        setProducts(next);
      })
      .catch(() => undefined);
    void (async () => {
      const amounts: Record<string, number> = {};
      try {
        const response = await fetch(`/api/inventory/availability?ids=${encodeURIComponent(ids)}`, { cache: "no-store", signal: controller.signal });
        if (!response.ok) {
          return;
        }
        const body = (await response.json()) as { productId?: string; available?: number }[];
        for (const row of body) {
          if (row.productId && Number.isInteger(row.available)) {
            amounts[row.productId] = row.available as number;
          }
        }
        for (const id of productIds) {
          amounts[id] ??= 0;
        }
        if (!controller.signal.aborted) {
          setStock(amounts);
        }
      } catch {
        return;
      }
    })();
    return () => controller.abort();
  }, [ids]);

  async function share() {
    if (!active) {
      return;
    }
    const link = `${window.location.origin}/wishlist/shared?d=${encodeShare(active)}`;
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Link copied. It contains the product ids for this list.");
    } catch {
      setMessage(link);
    }
  }

  return (
    <section className={styles.page}>
      <p className={styles.kicker}>Saved</p>
      <h1 className={styles.title}>Wishlists</h1>
      <p className={styles.lede}>
        Saved in this browser. A shared link contains the product ids and does not email anyone.
        This browser notices a sale, or an out-of-stock product coming back, the next time it loads that product.
      </p>

      {notices.length > 0 ? (
        <div className={styles.panel}>
          <h2>Updates</h2>
          {notices.map((notice) => (
            <div key={notice.id} className={styles.line}>
              <span>{notice.text}</span>
              <button className={styles.buttonQuiet} type="button" onClick={() => dismissNotice(notice.id)}>Dismiss</button>
            </div>
          ))}
          <button className={styles.buttonQuiet} type="button" onClick={dismissNotices}>Dismiss all</button>
        </div>
      ) : null}

      <div className={styles.chips} role="tablist" aria-label="Wishlists">
        {book.lists.map((list) => (
          <button key={list.id} className={styles.chip} type="button" aria-pressed={list.id === book.activeId} onClick={() => saveWishlistBook(chooseList(book, list.id))}>
            {list.name} ({list.productIds.length})
          </button>
        ))}
      </div>
      <form className={styles.form} onSubmit={(event) => {
        event.preventDefault();
        const created = createList(book, name, crypto.randomUUID());
        if (!created.ok) {
          setMessage(created.reason);
          return;
        }
        saveWishlistBook(created.book);
        setName("");
        setMessage("");
      }}>
        <label>
          New list
          <input className={styles.input} value={name} maxLength={40} onChange={(event) => setName(event.target.value)} />
        </label>
        <button className={styles.button} type="submit" disabled={name.trim() === ""}>Create list</button>
      </form>

      {active ? (
        <div className={styles.panel}>
          <h2>{active.name}</h2>
          <form className={styles.form} onSubmit={(event) => {
            event.preventDefault();
            saveWishlistBook(renameList(book, active.id, rename));
          }}>
            <label>
              Rename
              <input className={styles.input} value={rename} maxLength={40} onChange={(event) => setRename(event.target.value)} />
            </label>
            <div className={styles.chips}>
              <button className={styles.button} type="submit" disabled={rename.trim() === ""}>Save name</button>
              <button className={styles.buttonQuiet} type="button" onClick={() => void share()}>Share list</button>
              <button className={styles.buttonQuiet} type="button" disabled={book.lists.length < 2} onClick={() => saveWishlistBook(deleteList(book, active.id))}>Delete list</button>
            </div>
          </form>
          {message ? <p className={styles.muted}>{message}</p> : null}
          {active.productIds.length === 0 ? <p className={styles.muted}>Nothing in this list yet. Use the heart on a product.</p> : null}
          <div className={styles.grid}>
            {active.productIds.map((id) => {
              const product = products[id];
              const available = stock?.[id];
              const level = available == null ? null : stockLevel(available);
              const percent = product ? discountPercent(product.price, product.compareAtPrice) : null;
              return (
                <article key={id} className={styles.card}>
                  <Link href={`/products/${id}`}>{product?.name ?? "Saved product"}</Link>
                  {product?.brand ? <p className={styles.muted}>{product.brand}</p> : null}
                  {product ? <p className={styles.price}><span>{money(product.price, product.currency)}</span>{percent != null ? <span> -{percent}%</span> : null}</p> : null}
                  {level ? <p className={`${styles.stock} ${styles[level]}`}>{stockLabel(level)}</p> : null}
                  <div className={styles.chips}>
                    <button className={styles.button} type="button" disabled={!product || level === "out"} onClick={() => product && cart.add({ productId: product.id, name: product.name, unitPrice: priceText(product.price), currency: product.currency, quantity: 1 })}>Add to cart</button>
                    <button className={styles.buttonQuiet} type="button" onClick={() => saveWishlistBook(removeFavorite(book, id))}>Remove</button>
                  </div>
                  {book.lists.length > 1 ? (
                    <label>
                      Move to
                      <select className={styles.select} value="" onChange={(event) => {
                        if (event.target.value) {
                          saveWishlistBook(moveProduct(book, id, event.target.value));
                        }
                      }}>
                        <option value="">Choose a list</option>
                        {book.lists.filter((list) => list.id !== active.id).map((list) => (
                          <option key={list.id} value={list.id}>{list.name}</option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                </article>
              );
            })}
          </div>
        </div>
      ) : null}
    </section>
  );
}
