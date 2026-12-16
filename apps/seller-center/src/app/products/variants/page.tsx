"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Product, ProductPage } from "@/lib/types";
import styles from "../../seller.module.css";

const VARIANT_KEYS = ["color", "size", "material"] as const;

type Draft = { color: string; size: string; material: string };

export default function VariantsPage() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<ProductPage>("/api/backend/products?mine=true&size=50")
      .then((page) => {
        if (cancelled) {
          return;
        }
        setProducts(page.items);
        setDrafts(Object.fromEntries(page.items.map((product) => [product.id, draftOf(product)])));
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "Products could not be loaded.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function save(product: Product) {
    const draft = drafts[product.id] ?? draftOf(product);
    setError(null);
    setNotice(null);
    setSaving(product.id);
    const attributes = { ...(product.attributes ?? {}) };
    for (const key of VARIANT_KEYS) {
      const value = draft[key].trim();
      if (value) {
        attributes[key] = value;
      } else {
        delete attributes[key];
      }
    }
    try {
      const saved = await api<Product>(`/api/backend/products/${product.id}`, {
        method: "PUT",
        body: JSON.stringify({
          categoryId: product.categoryId,
          name: product.name,
          description: product.description ?? "",
          sku: product.sku,
          price: priceText(product.price),
          currency: product.currency,
          images: product.images.map((image) => ({ url: image.url, altText: image.altText ?? "" })),
          attributes,
        }),
      });
      setProducts((current) => current?.map((item) => (item.id === saved.id ? saved : item)) ?? null);
      setDrafts((current) => ({ ...current, [saved.id]: draftOf(saved) }));
      setNotice(`${saved.name} attributes saved. This product is still one catalog item.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The attributes could not be saved.");
    } finally {
      setSaving(null);
    }
  }

  return (
    <main>
      <p className={styles.kicker}>Product variants</p>
      <h1 className={styles.title}>Color, size, and material</h1>
      <p className={styles.note}>
        Each product is one catalog row and one SKU. There is no second variant to select at checkout. Color, size, and material are attributes stored on that row. Other attributes are kept when you save.
      </p>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {notice ? <p className={styles.good} role="status">{notice}</p> : null}
      {!products ? <p>Loading products.</p> : products.length === 0 ? <p>No products yet. <Link href="/products/new">Create a product</Link>.</p> : (
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr><th>Product</th><th>SKU</th><th>Color</th><th>Size</th><th>Material</th><th></th></tr>
            </thead>
            <tbody>
              {products.map((product) => {
                const draft = drafts[product.id] ?? draftOf(product);
                return (
                  <tr key={product.id}>
                    <td><Link href={`/products/${product.id}`}>{product.name}</Link></td>
                    <td>{product.sku}</td>
                    {VARIANT_KEYS.map((key) => (
                      <td key={key}>
                        <input
                          aria-label={`${product.name} ${key}`}
                          value={draft[key]}
                          maxLength={200}
                          onChange={(event) => setDrafts((current) => ({
                            ...current,
                            [product.id]: { ...draft, [key]: event.target.value },
                          }))}
                        />
                      </td>
                    ))}
                    <td>
                      <button className={styles.button} type="button" disabled={saving === product.id} onClick={() => void save(product)}>
                        {saving === product.id ? "Saving…" : "Save"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

function draftOf(product: Product): Draft {
  return {
    color: product.attributes?.color ?? "",
    size: product.attributes?.size ?? "",
    material: product.attributes?.material ?? "",
  };
}

function priceText(price: string | number) {
  const text = String(price);
  if (/^\d+\.\d{2}$/.test(text)) {
    return text;
  }
  return Number(text).toFixed(2);
}
