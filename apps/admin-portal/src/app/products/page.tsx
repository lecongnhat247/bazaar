"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { money } from "@/lib/money";
import { Badge, Empty, PageHeader, Pager } from "@/components/ui";
import styles from "../admin.module.css";

type Product = {
  id: string;
  name: string;
  sku: string;
  sellerId: string;
  status: string;
  price: number;
  currency: string;
  images?: { url: string; altText: string | null }[];
};
type Page = { items: Product[]; totalItems: number; page: number; totalPages: number };
const STATUSES = ["", "DRAFT", "ACTIVE", "INACTIVE", "ARCHIVED"];

export default function ProductsPage() {
  return (
    <Suspense fallback={<p>Loading products.</p>}>
      <ProductList />
    </Suspense>
  );
}

function ProductList() {
  const initial = useSearchParams().get("q") ?? "";
  const initialStatus = useSearchParams().get("status") ?? "";
  const [query, setQuery] = useState(initial);
  const [status, setStatus] = useState(STATUSES.includes(initialStatus) ? initialStatus : "");
  const [pageIndex, setPageIndex] = useState(0);
  const [page, setPage] = useState<Page | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handle = setTimeout(() => {
      const params = new URLSearchParams({ size: "20", page: String(pageIndex) });
      if (query.trim()) {
        params.set("q", query.trim());
      }
      if (status) {
        params.set("status", status);
      }
      api<Page>(`/api/backend/products?${params}`)
        .then((body) => {
          setPage(body);
          setError(null);
        })
        .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "Products could not load."));
    }, 250);
    return () => clearTimeout(handle);
  }, [query, status, pageIndex]);

  return (
    <main>
      <PageHeader kicker="Marketplace" title="Products" lede="Search and status use the catalog list. Hiding or restoring a product needs a reason. There is no separate approve queue and no bulk write." />
      <form className={styles.toolbar} onSubmit={(event) => event.preventDefault()}>
        <label>Search
          <input value={query} onChange={(event) => { setQuery(event.target.value); setPageIndex(0); }} placeholder="Name or SKU" />
        </label>
        <label>Status
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPageIndex(0); }}>
            <option value="">All</option>
            {STATUSES.filter(Boolean).map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
      </form>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <p className={styles.note}>{page ? `${page.totalItems} products` : "Loading products."}</p>
      <div className={styles.tableWrap}>
        <table>
          <thead><tr><th></th><th>Name</th><th>SKU</th><th>Seller</th><th>Status</th><th>Price</th></tr></thead>
          <tbody>
            {page?.items.map((product) => (
              <tr key={product.id}>
                <td>{product.images?.[0] ? <img className={styles.thumb} src={product.images[0].url} alt="" /> : null}</td>
                <td><Link href={`/products/${product.id}`}>{product.name}</Link></td>
                <td>{product.sku}</td>
                <td>{product.sellerId}</td>
                <td><Badge status={product.status} /></td>
                <td>{money(product.price, product.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {page && page.items.length === 0 ? <Empty>No products match this search.</Empty> : null}
      <Pager page={pageIndex} pages={page?.totalPages ?? 0} onPage={setPageIndex} />
    </main>
  );
}
