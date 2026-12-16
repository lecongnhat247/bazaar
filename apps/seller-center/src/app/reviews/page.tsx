"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { ProductPage } from "@/lib/types";
import styles from "../seller.module.css";

export default function ReviewsPage() {
  const [products, setProducts] = useState<ProductPage | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<ProductPage>("/api/backend/products?mine=true&size=50")
      .then((body) => {
        if (!cancelled) {
          setProducts(body);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "Reviews could not be loaded.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main>
      <p className={styles.kicker}>Customer reviews</p>
      <h1 className={styles.title}>Ratings on your products</h1>
      <p className={styles.note}>
        The catalog stores one rating and a review count on each product. It does not store review text or the customer who wrote it.
      </p>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {!products ? <p>Loading ratings.</p> : products.items.length === 0 ? <p>No products yet.</p> : (
        <div className={styles.tableWrap}>
          <table>
            <thead><tr><th>Product</th><th>Rating</th><th>Reviews</th></tr></thead>
            <tbody>
              {products.items.map((product) => (
                <tr key={product.id}>
                  <td><Link href={`/products/${product.id}`}>{product.name}</Link></td>
                  <td>{product.rating == null ? "No rating" : String(product.rating)}</td>
                  <td>{product.reviewCount ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
