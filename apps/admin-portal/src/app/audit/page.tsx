"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Empty, PageHeader, Pager } from "@/components/ui";
import styles from "../admin.module.css";

type Entry = {
  area: string;
  actorSubject: string;
  action: string;
  targetSubject: string;
  reason: string | null;
  resultStatus: string;
  createdAt: string;
};
type Page = { items: Entry[]; totalItems: number; totalPages: number };

export default function AuditPage() {
  const [pageIndex, setPageIndex] = useState(0);
  const [page, setPage] = useState<Page | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Page>(`/api/backend/identity/audit?size=20&page=${pageIndex}`)
      .then((body) => {
        setPage(body);
        setError(null);
      })
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "The audit log could not load."));
  }, [pageIndex]);

  return (
    <main>
      <PageHeader kicker="Platform" title="Audit" lede="Seller decisions and account-status changes from identity. The API pages this list. It does not filter by actor, action, or date. Product moderation stays on the product page." />
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <p className={styles.note}>{page ? `${page.totalItems} entries` : "Loading the audit log."}</p>
      <div className={styles.tableWrap}>
        <table>
          <thead><tr><th>When</th><th>Area</th><th>Action</th><th>Actor</th><th>Target</th><th>Result</th><th>Reason</th></tr></thead>
          <tbody>
            {page?.items.map((entry) => (
              <tr key={`${entry.area}-${entry.createdAt}-${entry.action}`}>
                <td>{entry.createdAt}</td>
                <td>{entry.area}</td>
                <td>{entry.action}</td>
                <td>{entry.actorSubject}</td>
                <td>{entry.targetSubject}</td>
                <td>{entry.resultStatus}</td>
                <td>{entry.reason || ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {page && page.items.length === 0 ? <Empty>No audit rows yet.</Empty> : null}
      <Pager page={pageIndex} pages={page?.totalPages ?? 0} onPage={setPageIndex} />
    </main>
  );
}
