"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { answerShopper, type AssistantProduct } from "@/lib/assistant";
import styles from "./shell.module.css";

type Turn = { role: "you" | "shop"; text: string; products: AssistantProduct[] };

async function loadProducts(query: string): Promise<AssistantProduct[]> {
  const response = await fetch(`/api/products?q=${encodeURIComponent(query)}&size=8&sort=price&direction=asc`, {
    cache: "no-store",
  });
  if (!response.ok) {
    return [];
  }
  const body = await response.json() as { items?: AssistantProduct[] };
  return body.items ?? [];
}

export function Assistant() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [previous, setPrevious] = useState<AssistantProduct[]>([]);

  async function ask(event: FormEvent) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || busy) {
      return;
    }
    setDraft("");
    setTurns((current) => [...current, { role: "you", text: message, products: [] }]);
    setBusy(true);
    try {
      const reply = await answerShopper(message, previous, loadProducts);
      if (reply.products.length > 0) {
        setPrevious(reply.products);
      }
      setTurns((current) => [...current, { role: "shop", text: reply.text, products: reply.products }]);
    } catch {
      setTurns((current) => [...current, {
        role: "shop",
        text: "The catalog could not be read just now.",
        products: [],
      }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.assistant}>
      {open ? (
        <section className={styles.assistantPanel} aria-label="Shopping assistant">
          <p className={styles.assistantNote}>
            Answers come from the catalog. This shop does not use a language model.
          </p>
          <div className={styles.assistantLog}>
            {turns.length === 0 ? (
              <p>Try “a bag under $30”, “compare Canvas tote and Wool scarf”, or “what is the Canvas tote made of?”</p>
            ) : null}
            {turns.map((turn, index) => (
              <article key={`${turn.role}-${index}`}>
                <p>{turn.role === "you" ? "You" : "Shop"}: {turn.text}</p>
                {turn.products.length > 0 ? (
                  <ul>
                    {turn.products.map((product) => (
                      <li key={product.id}>
                        <Link href={`/products/${product.id}`}>{product.name}</Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </article>
            ))}
          </div>
          <form onSubmit={ask}>
            <label className={styles.assistantLabel} htmlFor="shop-assistant">Ask about a product</label>
            <div className={styles.assistantForm}>
              <input
                id="shop-assistant"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                disabled={busy}
              />
              <button type="submit" disabled={busy}>{busy ? "Looking" : "Ask"}</button>
            </div>
          </form>
        </section>
      ) : null}
      <button type="button" className={styles.assistantToggle} aria-expanded={open} onClick={() => setOpen((current) => !current)}>
        {open ? "Close shop help" : "Ask the shop"}
      </button>
    </div>
  );
}
