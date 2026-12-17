"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { money } from "@/lib/money";
import { Badge, Empty, PageHeader, Pager } from "@/components/ui";
import styles from "../admin.module.css";

type Payment = { id: string; orderId: string; payerId: string; amount: number; currency: string; status: string };
type Page = { items: Payment[]; totalItems: number; totalPages: number };

export default function PaymentsPage() {
  return (
    <Suspense fallback={<p>Loading transactions.</p>}>
      <PaymentList />
    </Suspense>
  );
}

function PaymentList() {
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
      api<Page>(`/api/backend/payments/monitor?${params}`)
        .then((body) => {
          setPage(body);
          setError(null);
        })
        .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "Payments could not load."));
    }, 250);
    return () => clearTimeout(handle);
  }, [query, pageIndex]);

  function exportCsv() {
    if (!page || page.items.length === 0) {
      return;
    }
    const lines = ["id,orderId,payerId,status,amount,currency", ...page.items.map((payment) =>
      [payment.id, payment.orderId, payment.payerId, payment.status, payment.amount, payment.currency].join(","))];
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "transactions-page.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main>
      <PageHeader kicker="Finance" title="Transactions" lede="Read-only payment records. Success, failure, and cancel are not simulated from this portal. CSV export is the current page only." />
      <form className={styles.toolbar} onSubmit={(event) => event.preventDefault()}>
        <label>Search
          <input value={query} onChange={(event) => { setQuery(event.target.value); setPageIndex(0); }} placeholder="Id, order, payer, or status" />
        </label>
        <button className={styles.quiet} type="button" onClick={exportCsv} disabled={!page || page.items.length === 0}>Export this page</button>
      </form>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <p className={styles.note}>{page ? `${page.totalItems} payments` : "Loading transactions."}</p>
      <div className={styles.tableWrap}>
        <table>
          <thead><tr><th>Payment</th><th>Order</th><th>Payer</th><th>Status</th><th>Amount</th></tr></thead>
          <tbody>
            {page?.items.map((payment) => (
              <tr key={payment.id}>
                <td><Link href={`/payments/${payment.id}`}>{payment.id}</Link></td>
                <td><Link href={`/orders/${payment.orderId}`}>{payment.orderId}</Link></td>
                <td>{payment.payerId}</td>
                <td><Badge status={payment.status} /></td>
                <td>{money(payment.amount, payment.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {page && page.items.length === 0 ? <Empty>No payments match this search.</Empty> : null}
      <Pager page={pageIndex} pages={page?.totalPages ?? 0} onPage={setPageIndex} />
    </main>
  );
}
