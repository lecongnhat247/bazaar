"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { money } from "@/lib/money";
import { Badge, Empty, PageHeader, Pager } from "@/components/ui";
import styles from "../admin.module.css";

type Order = { id: string; customerId: string; status: string; total: number; currency: string };
type Page = { items: Order[]; totalItems: number; totalPages: number };

export default function OrdersPage() {
  return (
    <Suspense fallback={<p>Loading orders.</p>}>
      <OrderList />
    </Suspense>
  );
}

function OrderList() {
  const initial = useSearchParams().get("q") ?? "";
  const [query, setQuery] = useState(initial);
  const [pageIndex, setPageIndex] = useState(0);
  const [page, setPage] = useState<Page | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handle = setTimeout(() => {
      const params = new URLSearchParams({ size: "20", page: String(pageIndex) });
      const q = query.trim();
      if (q) {
        params.set("q", q);
      }
      api<Page>(`/api/backend/orders/monitor?${params}`)
        .then((body) => {
          setPage(body);
          setError(null);
        })
        .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "Orders could not load."));
    }, 250);
    return () => clearTimeout(handle);
  }, [query, pageIndex]);

  return (
    <main>
      <PageHeader kicker="Marketplace" title="Orders" lede="Search by order id, customer, or status. This desk reads the order. It does not cancel, refund, or move fulfillment." />
      <form className={styles.toolbar} onSubmit={(event) => event.preventDefault()}>
        <label>Search
          <input value={query} onChange={(event) => { setQuery(event.target.value); setPageIndex(0); }} placeholder="Id, customer, or status" />
        </label>
      </form>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <p className={styles.note}>{page ? `${page.totalItems} orders` : "Loading orders."}</p>
      <div className={styles.tableWrap}>
        <table>
          <thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>Total</th></tr></thead>
          <tbody>
            {page?.items.map((order) => (
              <tr key={order.id}>
                <td><Link href={`/orders/${order.id}`}>{order.id}</Link></td>
                <td>{order.customerId}</td>
                <td><Badge status={order.status} /></td>
                <td>{money(order.total, order.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {page && page.items.length === 0 ? <Empty>No orders match this search.</Empty> : null}
      <Pager page={pageIndex} pages={page?.totalPages ?? 0} onPage={setPageIndex} />
    </main>
  );
}
