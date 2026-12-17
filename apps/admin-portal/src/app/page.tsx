"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { money } from "@/lib/money";
import styles from "./admin.module.css";

type Count = { totalItems: number };
type MoneyRow = { currency: string; amount: string };
type Overview = { asOf: string | null; totalOrders: number; revenue: MoneyRow[]; eventuallyConsistent: boolean };
type Sales = { buckets: { period: string; currency: string; orders: number; revenue: string }[] };
type Order = { id: string; customerId: string; status: string; total: number; currency: string };
type Audit = { items: { action: string; actorSubject: string; targetSubject: string; createdAt: string; resultStatus: string }[] };

export default function DashboardPage() {
  const [pending, setPending] = useState<number | null>(null);
  const [activeSellers, setActiveSellers] = useState<number | null>(null);
  const [profiles, setProfiles] = useState<number | null>(null);
  const [products, setProducts] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<number | null>(null);
  const [orders, setOrders] = useState<number | null>(null);
  const [payments, setPayments] = useState<number | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [sales, setSales] = useState<Sales | null>(null);
  const [analyticsNote, setAnalyticsNote] = useState<string | null>(null);
  const [recentOrders, setRecentOrders] = useState<Order[] | null>(null);
  const [audit, setAudit] = useState<Audit["items"] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    function count(path: string, set: (value: number) => void) {
      api<Count>(path)
        .then((body) => { if (!cancelled) set(body.totalItems); })
        .catch((caught: unknown) => { if (!cancelled) setError(caught instanceof ApiError ? caught.message : "A count could not load."); });
    }
    count("/api/backend/sellers?status=PENDING_APPROVAL&size=1", setPending);
    count("/api/backend/sellers?status=ACTIVE&size=1", setActiveSellers);
    count("/api/backend/identity/users?size=1", setProfiles);
    count("/api/backend/products?size=1", setProducts);
    count("/api/backend/products?status=DRAFT&size=1", setDrafts);
    count("/api/backend/orders/monitor?size=1", setOrders);
    count("/api/backend/payments/monitor?size=1", setPayments);
    api<{ items: Order[] }>("/api/backend/orders/monitor?size=5")
      .then((body) => { if (!cancelled) setRecentOrders(body.items); })
      .catch(() => { if (!cancelled) setRecentOrders([]); });
    api<Audit>("/api/backend/identity/audit?size=5")
      .then((body) => { if (!cancelled) setAudit(body.items); })
      .catch(() => { if (!cancelled) setAudit([]); });
    api<Overview>("/api/backend/analytics/platform/overview")
      .then((body) => { if (!cancelled) setOverview(body); })
      .catch(() => { if (!cancelled) setAnalyticsNote("Analytics is not available on this stack. Revenue and the chart stay blank until that service answers."); });
    api<Sales>("/api/backend/analytics/platform/sales?grain=day")
      .then((body) => { if (!cancelled) setSales(body); })
      .catch(() => { if (!cancelled) setSales({ buckets: [] }); });
    return () => { cancelled = true; };
  }, []);

  const currency = sales?.buckets.find((row) => row.currency)?.currency;
  const bars = (sales?.buckets ?? []).filter((row) => !currency || row.currency === currency).slice(-14);
  const peak = Math.max(...bars.map((row) => Number(row.revenue) || 0), 1);

  return (
    <main>
      <p className={styles.kicker}>Overview</p>
      <h1 className={styles.title}>Marketplace desk</h1>
      <p className={styles.lede}>
        Counts of sellers, products, orders, and payments come from the live lists.
        Confirmed revenue comes from analytics and can lag the order book. There is no previous-period comparison in the API.
      </p>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {analyticsNote ? <p className={styles.note}>{analyticsNote}</p> : null}
      <section className={styles.cards}>
        <Tile label="Confirmed revenue" value={overview ? overview.revenue.map((row) => money(row.amount, row.currency)).join(" · ") || "—" : "…"} href="/analytics" />
        <Tile label="Orders" value={orders === null ? "…" : String(orders)} href="/orders" />
        <Tile label="Payments" value={payments === null ? "…" : String(payments)} href="/payments" />
        <Tile label="Users" value={profiles === null ? "…" : String(profiles)} href="/users" />
        <Tile label="Active sellers" value={activeSellers === null ? "…" : String(activeSellers)} href="/sellers?status=ACTIVE" />
        <Tile label="Products" value={products === null ? "…" : String(products)} href="/products" />
        <Tile label="Waiting stores" value={pending === null ? "…" : String(pending)} href="/sellers?status=PENDING_APPROVAL" />
        <Tile label="Draft products" value={drafts === null ? "…" : String(drafts)} href="/products?status=DRAFT" />
      </section>

      <h2 className={styles.sectionTitle}>Needs a decision</h2>
      <ul className={styles.work}>
        <li>
          <Link href="/sellers?status=PENDING_APPROVAL">
            <strong>{pending === null ? "Sellers" : pending === 0 ? "No store is waiting" : `${pending} store${pending === 1 ? "" : "s"} waiting`}</strong>
            <span>Approve, reject, suspend, or reopen. A reason is required.</span>
          </Link>
        </li>
        <li>
          <Link href="/products?status=DRAFT">
            <strong>{drafts === null ? "Products" : drafts === 0 ? "No draft products" : `${drafts} draft product${drafts === 1 ? "" : "s"}`}</strong>
            <span>Draft is not a public listing. Changing status needs a reason. There is no separate approval queue.</span>
          </Link>
        </li>
        <li>
          <Link href="/finance">
            <strong>Ledger</strong>
            <span>Commission, mock settlement, and a refund adjustment. Completed rows are not edited.</span>
          </Link>
        </li>
      </ul>

      <h2 className={styles.sectionTitle}>Confirmed revenue by day</h2>
      <p className={styles.note}>
        {overview?.asOf ? `Analytics last applied ${overview.asOf}.` : "No analytics apply time yet."}
        {currency ? ` Chart uses ${currency}.` : ""} Grain is day, week, or month on the Analytics page. A custom range is not in the API.
      </p>
      {bars.length > 0 ? (
        <div className={styles.chart} role="img" aria-label="Confirmed revenue by day">
          {bars.map((row) => (
            <div key={`${row.period}-${row.currency}`} className={styles.barCol} title={`${row.period}: ${money(row.revenue, row.currency)}`}>
              <div className={styles.barTrack}>
                <div className={styles.chartBar} style={{ height: `${Math.max(6, (Number(row.revenue) / peak) * 100)}%` }} />
              </div>
              <span>{row.period.slice(5)}</span>
            </div>
          ))}
        </div>
      ) : <p className={styles.empty}>{sales ? "No daily sales buckets yet." : "Loading the sales chart."}</p>}

      <div className={styles.split}>
        <section>
          <h2 className={styles.sectionTitle}>Recent orders</h2>
          <div className={styles.tableWrap}>
            <table>
              <thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>Total</th></tr></thead>
              <tbody>
                {(recentOrders ?? []).map((order) => (
                  <tr key={order.id}>
                    <td><Link href={`/orders/${order.id}`}>{order.id.slice(0, 8)}</Link></td>
                    <td>{order.customerId.slice(0, 8)}</td>
                    <td><span className={styles.badge} data-status={order.status}>{order.status}</span></td>
                    <td>{money(order.total, order.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {recentOrders && recentOrders.length === 0 ? <p className={styles.empty}>No orders yet.</p> : null}
        </section>
        <section>
          <h2 className={styles.sectionTitle}>Recent audit</h2>
          <div className={styles.tableWrap}>
            <table>
              <thead><tr><th>Action</th><th>Result</th><th>Actor</th></tr></thead>
              <tbody>
                {(audit ?? []).map((entry) => (
                  <tr key={`${entry.createdAt}-${entry.action}-${entry.targetSubject}`}>
                    <td>{entry.action}</td>
                    <td>{entry.resultStatus}</td>
                    <td>{entry.actorSubject.slice(0, 8)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {audit && audit.length === 0 ? <p className={styles.empty}>No identity audit rows yet. Product moderation stays on the product.</p> : null}
          <p><Link href="/audit">Open the audit log</Link></p>
        </section>
      </div>
    </main>
  );
}

function Tile({ label, value, href }: { label: string; value: string; href: string }) {
  return (
    <Link className={styles.card} href={href}>
      <span>{label}</span>
      <strong>{value}</strong>
    </Link>
  );
}
