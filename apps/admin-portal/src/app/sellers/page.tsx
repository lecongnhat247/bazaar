"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { Badge, Empty, PageHeader, Pager } from "@/components/ui";
import styles from "../admin.module.css";

type Seller = { keycloakSubject: string; status: string; storeName: string | null; contactEmail: string | null };
type Page = { items: Seller[]; totalItems: number; totalPages: number };
const STATUSES = ["", "PENDING_APPROVAL", "ACTIVE", "SUSPENDED", "REJECTED"];

export default function SellersPage() {
  return (
    <Suspense fallback={<p>Loading sellers.</p>}>
      <SellerList />
    </Suspense>
  );
}

function SellerList() {
  const initial = useSearchParams().get("status") ?? "";
  const [status, setStatus] = useState(STATUSES.includes(initial) ? initial : "");
  const [pageIndex, setPageIndex] = useState(0);
  const [page, setPage] = useState<Page | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams({ size: "20", page: String(pageIndex) });
    if (status) {
      params.set("status", status);
    }
    api<Page>(`/api/backend/sellers?${params}`)
      .then((body) => {
        setPage(body);
        setError(null);
      })
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "Sellers could not load."));
  }, [status, pageIndex]);

  return (
    <main>
      <PageHeader kicker="Marketplace" title="Sellers" lede="Filter by store status. The seller list has no text search. Approve, reject, suspend, and reopen live on the store page and each one requires a reason." />
      <form className={styles.toolbar} onSubmit={(event) => event.preventDefault()}>
        <label>Status
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPageIndex(0); }}>
            <option value="">All</option>
            {STATUSES.filter(Boolean).map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
      </form>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <p className={styles.note}>{page ? `${page.totalItems} sellers` : "Loading sellers."}</p>
      <div className={styles.tableWrap}>
        <table>
          <thead><tr><th>Store</th><th>Email</th><th>Status</th></tr></thead>
          <tbody>
            {page?.items.map((seller) => (
              <tr key={seller.keycloakSubject}>
                <td><Link href={`/sellers/${encodeURIComponent(seller.keycloakSubject)}`}>{seller.storeName || "Unnamed store"}</Link></td>
                <td>{seller.contactEmail || "—"}</td>
                <td><Badge status={seller.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {page && page.items.length === 0 ? <Empty>No sellers match this status.</Empty> : null}
      <Pager page={pageIndex} pages={page?.totalPages ?? 0} onPage={setPageIndex} />
    </main>
  );
}
