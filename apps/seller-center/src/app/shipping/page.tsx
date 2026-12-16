"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { SalesPage } from "@/lib/types";
import styles from "../seller.module.css";

export default function ShippingPage() {
  const [sales, setSales] = useState<SalesPage | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<SalesPage>("/api/backend/orders/sales?page=0&size=50")
      .then((body) => {
        if (!cancelled) {
          setSales(body);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "Shipments could not be loaded.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const rows = sales?.orders.filter((order) => order.fulfillment) ?? [];

  return (
    <main>
      <p className={styles.kicker}>Shipping</p>
      <h1 className={styles.title}>Your shipments</h1>
      <p className={styles.note}>
        The customer chooses a published shipping provider at checkout. You record a shipment reference when you mark your group shipped. There is no carrier lookup and no live tracking.
      </p>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {!sales ? <p>Loading shipments.</p> : rows.length === 0 ? <p>No fulfillment groups in the latest 50 orders. Open an order to pack and ship your part.</p> : (
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr><th>Order</th><th>Group</th><th>Reference</th><th>Shipped</th><th>Delivered</th></tr>
            </thead>
            <tbody>
              {rows.map((order) => (
                <tr key={order.id}>
                  <td><Link href={`/orders/${order.id}`}>{order.id.slice(0, 8)}</Link></td>
                  <td>{order.fulfillment?.status}</td>
                  <td>{order.fulfillment?.shipmentReference ?? ""}</td>
                  <td>{order.fulfillment?.shippedAt ?? ""}</td>
                  <td>{order.fulfillment?.deliveredAt ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
