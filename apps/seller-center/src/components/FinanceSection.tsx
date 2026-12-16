"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { money } from "@/lib/money";
import type { SellerFinance } from "@/lib/types";
import styles from "../app/seller.module.css";

export function FinanceSection({ section }: { section: "revenue" | "commission" | "payouts" }) {
  const [finance, setFinance] = useState<SellerFinance | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<SellerFinance>("/api/backend/orders/finance/me")
      .then((body) => {
        if (!cancelled) {
          setFinance(body);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "The ledger could not be loaded.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return <p className={styles.error} role="alert">{error}</p>;
  }
  if (!finance) {
    return <p>Loading the ledger.</p>;
  }

  if (section === "revenue") {
    return (
      <main>
        <p className={styles.kicker}>Revenue</p>
        <h1 className={styles.title}>Sales on the ledger</h1>
        <p className={styles.note}>
          These amounts are your ledger entries. They are not a bank balance. A reversal is recorded as its own entry.
        </p>
        {finance.balances.length === 0 ? <p>No ledger entries yet.</p> : finance.balances.map((balance) => (
          <div className={styles.cards} key={balance.currency}>
            <div className={styles.card}><span>Sales</span><strong>{money(balance.sales, balance.currency)}</strong></div>
            <div className={styles.card}><span>Seller-funded discounts</span><strong>{money(balance.discounts, balance.currency)}</strong></div>
            <div className={styles.card}><span>Reversals</span><strong>{money(balance.reversals, balance.currency)}</strong></div>
            <div className={styles.card}><span>Net payable</span><strong>{money(balance.netPayable, balance.currency)}</strong></div>
          </div>
        ))}
      </main>
    );
  }

  if (section === "commission") {
    const entries = finance.entries.filter((entry) => entry.entryType === "COMMISSION");
    return (
      <main>
        <p className={styles.kicker}>Commission</p>
        <h1 className={styles.title}>Your commission</h1>
        <p className={styles.note}>
          The current rate is {(finance.commissionRateBps / 100).toFixed(2)}%. An administrator sets the rate. The amount on your payable account is stored as a ledger entry.
        </p>
        {finance.balances.length === 0 ? <p>No commission yet.</p> : finance.balances.map((balance) => (
          <div className={styles.cards} key={balance.currency}>
            <div className={styles.card}><span>Commission</span><strong>{money(balance.commission, balance.currency)}</strong></div>
          </div>
        ))}
        {entries.length === 0 ? <p>No commission entries.</p> : (
          <div className={styles.tableWrap}>
            <table>
              <thead><tr><th>When</th><th>Order</th><th>Rate</th><th>Amount</th></tr></thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.createdAt}</td>
                    <td><Link href={`/orders/${entry.orderId}`}>{entry.orderId.slice(0, 8)}</Link></td>
                    <td>{entry.rateBps == null ? "" : `${(entry.rateBps / 100).toFixed(2)}%`}</td>
                    <td>{money(entry.amount, entry.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    );
  }

  return (
    <main>
      <p className={styles.kicker}>Payout history</p>
      <h1 className={styles.title}>Mock settlements</h1>
      <p className={styles.note}>
        A settlement groups eligible ledger entries after your part of an order is delivered. An administrator records it. No bank payout is sent.
      </p>
      {finance.settlements.length === 0 ? <p>No settlements yet.</p> : (
        <div className={styles.tableWrap}>
          <table>
            <thead><tr><th>When</th><th>Amount</th><th>Entries</th><th>Status</th></tr></thead>
            <tbody>
              {finance.settlements.map((settlement) => (
                <tr key={settlement.id}>
                  <td>{settlement.createdAt}</td>
                  <td>{money(settlement.amount, settlement.currency)}</td>
                  <td>{settlement.entryCount}</td>
                  <td>{settlement.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
