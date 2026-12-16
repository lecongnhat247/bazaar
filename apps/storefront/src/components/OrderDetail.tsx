"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { useCart } from "@/components/CartProvider";
import { money } from "@/lib/money";
import { mergeNotices, type LiveNotice } from "@/lib/notifications";
import styles from "@/app/shop.module.css";

type Item = {
  productId: string;
  sellerId?: string;
  name: string;
  quantity: number;
  unitPrice: number | string;
  lineTotal: number | string;
};

type FulfillmentEvent = {
  from: string | null;
  to: string;
  note: string | null;
  at: string;
};

type Fulfillment = {
  sellerId: string;
  status: string;
  shipmentReference: string | null;
  history?: FulfillmentEvent[];
};

type Order = {
  id: string;
  status: string;
  currency: string;
  total: number | string;
  discountTotal?: number | string;
  couponCode?: string | null;
  shippingFee?: number | string;
  paymentMethod?: string;
  shippingProvider?: string;
  deliveryFrom?: string | null;
  deliveryTo?: string | null;
  offerDiscount?: number | string;
  giftCardCode?: string | null;
  giftCardAmount?: number | string;
  pointsRedeemed?: number;
  fulfillmentStatus?: string;
  fulfillments?: Fulfillment[];
  items: Item[];
  history: { status: string; createdAt: string }[];
};

type AfterSale = {
  id: string;
  kind: string;
  productId: string;
  quantity: number;
  replacementProductId: string | null;
  refundAmount: number | string;
  note: string | null;
  status: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function methodName(method: string | undefined) {
  if (method === "WALLET") return "Digital wallet";
  if (method === "BANK_TRANSFER") return "Bank transfer";
  if (method === "COD") return "Cash on delivery";
  return "Credit or debit card";
}

function providerName(code: string | undefined) {
  if (code === "local-courier") return "Local courier";
  if (code === "pickup") return "Store pickup";
  return "Shop desk";
}

function day(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

function when(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function OrderDetail({ id }: { id: string }) {
  const cart = useCart();
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [requests, setRequests] = useState<AfterSale[]>([]);
  const [notices, setNotices] = useState<LiveNotice[]>([]);
  const [live, setLive] = useState<"connecting" | "live" | "reconnecting">("connecting");
  const [state, setState] = useState<"loading" | "ready" | "missing" | "signed-out" | "error">("loading");
  const [error, setError] = useState("");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [replacement, setReplacement] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let socket: Socket | null = null;
    let closed = false;

    async function loadOrder() {
      const response = await fetch(`/api/orders/${id}`, { cache: "no-store", signal: controller.signal });
      if (response.status === 401) {
        setState("signed-out");
        return;
      }
      if (response.status === 404) {
        setState("missing");
        return;
      }
      if (!response.ok) {
        setState("error");
        return;
      }
      const body = (await response.json()) as Order;
      setOrder(body);
      setProductId((current) => current || body.items[0]?.productId || "");
      setState("ready");
    }

    async function loadRequests() {
      const response = await fetch(`/api/orders/${id}/after-sales`, { cache: "no-store" });
      if (!response.ok) {
        return;
      }
      const body = (await response.json()) as AfterSale[];
      if (Array.isArray(body)) {
        setRequests(body);
      }
    }

    async function loadNotices() {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      if (!response.ok) {
        return;
      }
      const body = (await response.json()) as { items?: LiveNotice[] };
      const mine = (body.items ?? []).filter((item) => item.orderId === id);
      setNotices((current) => mergeNotices(current, mine));
    }

    void loadOrder().catch((caught: unknown) => {
      if (caught instanceof DOMException && caught.name === "AbortError") {
        return;
      }
      setState("error");
    });
    void loadRequests();

    void (async () => {
      const config = await fetch("/api/realtime", { cache: "no-store" }).then((response) => response.json() as Promise<{ url?: string }>);
      if (closed || !config.url) {
        return;
      }
      socket = io(config.url, { withCredentials: true, transports: ["websocket"] });
      socket.on("connect", () => {
        setLive("live");
        void loadOrder().catch(() => undefined);
        void loadRequests();
        void loadNotices();
      });
      socket.on("disconnect", () => setLive("reconnecting"));
      socket.on("notification", (notice: LiveNotice) => {
        if (notice.orderId !== id) {
          return;
        }
        setNotices((current) => mergeNotices(current, [notice]));
        void loadOrder().catch(() => undefined);
      });
    })().catch(() => setLive("reconnecting"));

    return () => {
      closed = true;
      controller.abort();
      socket?.close();
    };
  }, [id]);

  async function cancel() {
    setError("");
    const response = await fetch(`/api/orders/${id}/cancel`, { method: "POST" });
    const body = (await response.json()) as Order & { error?: string };
    if (!response.ok) {
      setError(body.error ?? "The order could not be cancelled.");
      return;
    }
    setOrder(body);
  }

  async function downloadInvoice() {
    setError("");
    const response = await fetch(`/api/orders/${id}/invoice`, { cache: "no-store" });
    if (!response.ok) {
      setError("The invoice could not be downloaded.");
      return;
    }
    const text = await response.text();
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `bazaar-order-${id}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function reorder() {
    if (!order) {
      return;
    }
    setError("");
    setBusy(true);
    try {
      for (const item of order.items) {
        const response = await fetch(`/api/products/${item.productId}`, { cache: "no-store" });
        if (!response.ok) {
          setError("A product from this order is no longer in the catalog.");
          return;
        }
        const product = (await response.json()) as {
          id: string;
          name: string;
          price: number | string;
          currency: string;
          status?: string;
        };
        if (product.status && product.status !== "ACTIVE") {
          setError(`${product.name} is not available to reorder.`);
          return;
        }
        cart.add({
          productId: product.id,
          name: product.name,
          unitPrice: Number(product.price).toFixed(2),
          currency: product.currency,
          quantity: item.quantity,
        });
      }
      router.push("/cart");
    } finally {
      setBusy(false);
    }
  }

  async function retryPayment() {
    if (!order) {
      return;
    }
    setError("");
    setBusy(true);
    try {
      for (const item of order.items) {
        const response = await fetch(`/api/products/${item.productId}`, { cache: "no-store" });
        if (!response.ok) {
          setError("A product from this order is no longer in the catalog.");
          return;
        }
        const product = (await response.json()) as {
          id: string;
          name: string;
          price: number | string;
          currency: string;
          status?: string;
        };
        if (product.status && product.status !== "ACTIVE") {
          setError(`${product.name} is not available to pay for again.`);
          return;
        }
        cart.add({
          productId: product.id,
          name: product.name,
          unitPrice: Number(product.price).toFixed(2),
          currency: product.currency,
          quantity: item.quantity,
        });
      }
      router.push("/checkout/payment");
    } finally {
      setBusy(false);
    }
  }

  async function requestAfterSale(kind: "RETURN" | "EXCHANGE") {
    if (!order) {
      return;
    }
    setError("");
    const line = order.items.find((item) => item.productId === productId);
    if (!line) {
      setError("Choose a product from this order.");
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > line.quantity) {
      setError("The quantity is higher than the line.");
      return;
    }
    if (kind === "EXCHANGE" && !UUID.test(replacement.trim())) {
      setError("Enter the replacement product id.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/orders/${id}/after-sales`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          productId,
          quantity,
          replacementProductId: kind === "EXCHANGE" ? replacement.trim() : null,
          note: note.trim() || null,
        }),
      });
      const body = (await response.json()) as AfterSale & { error?: string; detail?: string };
      if (!response.ok) {
        setError(body.detail ?? body.error ?? "The request was not saved.");
        return;
      }
      setRequests((current) => [...current, body]);
      setNote("");
      setReplacement("");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading") {
    return <section className={styles.page}><p className={styles.muted}>Loading the order…</p></section>;
  }
  if (state === "signed-out") {
    return (
      <section className={styles.page}>
        <a className={styles.button} href={`/api/auth/login?return=/orders/${id}`}>Sign in</a>
      </section>
    );
  }
  if (state === "missing") {
    return <section className={styles.page}><p className={styles.empty}>That order was not found.</p></section>;
  }
  if (state === "error" || !order) {
    return <section className={styles.page}><p className={styles.error}>The order could not be loaded.</p></section>;
  }

  const liveText = live === "live"
    ? "Live updates are on. The status still comes from the order service."
    : live === "connecting"
      ? "Connecting for live updates."
      : "Reconnecting. The saved order is unchanged until the order service answers.";
  const selected = order.items.find((item) => item.productId === productId) ?? order.items[0];

  return (
    <section className={styles.page}>
      <p className={styles.kicker}>Order</p>
      <h1 className={styles.title}>{money(order.total, order.currency)}</h1>
      <p><span className={styles.badge}>{order.status}</span></p>
      <p className={styles.muted}>{liveText}</p>
      <div className={styles.actions}>
        <button className={styles.buttonQuiet} type="button" onClick={() => void downloadInvoice()}>Download invoice</button>
        <button className={styles.buttonQuiet} type="button" disabled={busy} onClick={() => void reorder()}>Reorder</button>
      </div>
      <p className={styles.muted}>The invoice is a copy of this saved order. Payment on this shop is simulated, so it is not a tax invoice. Reorder adds each product at the current catalog price.</p>
      <div className={styles.panel}>
        {order.items.map((item) => (
          <div key={item.productId} className={styles.line}>
            <span>{item.name} × {item.quantity}</span>
            <span>{money(item.lineTotal, order.currency)}</span>
          </div>
        ))}
        {order.couponCode && Number(order.discountTotal) > 0 ? (
          <div className={styles.line}>
            <span>Coupon {order.couponCode}</span>
            <span>-{money(order.discountTotal ?? 0, order.currency)}</span>
          </div>
        ) : null}
        {Number(order.offerDiscount) > 0 ? (
          <div className={styles.line}>
            <span>Offer</span>
            <span>-{money(order.offerDiscount ?? 0, order.currency)}</span>
          </div>
        ) : null}
        <div className={styles.line}>
          <span>Shipping · {providerName(order.shippingProvider)}</span>
          <span>{money(order.shippingFee ?? 0, order.currency)}</span>
        </div>
        <p className={styles.muted}>
          {order.shippingProvider === "pickup"
            ? "Store pickup has no shipping fee."
            : Number(order.shippingFee) === 0
              ? "The recorded fee is 0. Shop desk is free from 40.00 USD and Local courier from 75.00 USD."
              : "The fee is the published rate for this provider. It is not a carrier quote."}
          {order.deliveryFrom && order.deliveryTo ? ` Estimated delivery ${day(order.deliveryFrom)} – ${day(order.deliveryTo)}. That window is published by the shop.` : ""}
        </p>
        <p className={styles.muted}>
          Payment method: {methodName(order.paymentMethod)}.
          {order.paymentMethod === "COD"
            ? " Cash is due on delivery. The simulated gateway recorded the amount and did not charge a card."
            : " The local gateway recorded this result. No card network, wallet, or bank was contacted. A repeated webhook with the same event does not charge again."}
        </p>
        {order.giftCardCode && Number(order.giftCardAmount) > 0 ? (
          <div className={styles.line}>
            <span>Gift card {order.giftCardCode}</span>
            <span>-{money(order.giftCardAmount ?? 0, order.currency)}</span>
          </div>
        ) : null}
        {Number(order.pointsRedeemed) > 0 ? (
          <div className={styles.line}>
            <span>Points</span>
            <span>-{money(((order.pointsRedeemed ?? 0) / 100).toFixed(2), order.currency)}</span>
          </div>
        ) : null}
        <p className={styles.muted}>Unit prices were saved from the catalog when the order was created.</p>
        {order.fulfillments && order.fulfillments.length > 0 ? (
          <>
            <p className={styles.muted}>
              Delivery: {order.fulfillmentStatus}.
              {order.fulfillments.length > 1 ? ` Split shipment: ${order.fulfillments.length} parcels, one for each seller.` : " One seller, one parcel."}
              {order.fulfillmentStatus === "PARTIALLY_SHIPPED" ? " Some parcels are still open." : ""}
              {" "}The shipment reference is recorded by the seller. This shop does not ask a carrier for a location.
            </p>
            <ul className={styles.history}>
              {order.fulfillments.map((group) => (
                <li key={group.sellerId}>
                  Seller {group.sellerId.slice(0, 8)}: {group.status}{group.shipmentReference ? ` · ${group.shipmentReference}` : ""}
                  {" "}
                  <Link href={messageSeller(order.id, group.sellerId, order.items)}>Message this seller</Link>
                  {group.history && group.history.length > 0 ? (
                    <ul>
                      {group.history.map((event) => (
                        <li key={`${event.to}-${event.at}`}>{event.to}{event.note ? ` · ${event.note}` : ""} · {when(event.at)}</li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <p className={styles.muted}>Order status</p>
        <ol className={styles.history}>
          {order.history.map((entry) => (
            <li key={`${entry.status}-${entry.createdAt}`}>{entry.status} · {when(entry.createdAt)}</li>
          ))}
        </ol>
        {notices.length > 0 ? (
          <>
            <p className={styles.muted}>Notices for this order. They stay in the shop. No email is sent.</p>
            <ul className={styles.history}>
              {notices.map((notice) => (
                <li key={notice.eventId}>{notice.summary}</li>
              ))}
            </ul>
          </>
        ) : null}
        {order.status === "PENDING_INVENTORY" || order.status === "PENDING_PAYMENT" || order.status === "COMPENSATING" ? (
          <p className={styles.muted}>This checkout is still running. The status updates when the order service answers.</p>
        ) : null}
        {order.status === "PENDING_INVENTORY" || order.status === "PENDING_PAYMENT" ? (
          <button className={styles.buttonQuiet} type="button" onClick={() => void cancel()}>Cancel order</button>
        ) : null}
        {order.status === "PAYMENT_FAILED" ? (
          <>
            <p className={styles.muted}>This payment is closed. Retry starts a new checkout at the current catalog price. It does not reuse the failed payment.</p>
            <button className={styles.button} type="button" disabled={busy} onClick={() => void retryPayment()}>Retry payment</button>
          </>
        ) : null}
        {order.status === "CONFIRMED" ? (
          <>
            <p className={styles.muted}>A confirmed order stays in place. Ask for a return or an exchange instead of cancelling it. Accepting a request records the decision. It does not refund the simulated card or put the unit back in stock. An exchange does not place a new order.</p>
            {requests.length > 0 ? (
              <ul className={styles.history}>
                {requests.map((request) => (
                  <li key={request.id}>
                    {request.kind} × {request.quantity} · {request.status}
                    {request.kind === "RETURN" ? ` · ${money(request.refundAmount, order.currency)} recorded` : ""}
                  </li>
                ))}
              </ul>
            ) : null}
            {selected ? (
              <div className={styles.stack}>
                <label>
                  Product
                  <select className={styles.select} value={productId} onChange={(event) => setProductId(event.target.value)}>
                    {order.items.map((item) => (
                      <option key={item.productId} value={item.productId}>{item.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Quantity
                  <input
                    className={styles.quantity}
                    type="number"
                    min={1}
                    max={selected.quantity}
                    value={quantity}
                    onChange={(event) => setQuantity(Number(event.target.value))}
                  />
                </label>
                <label>
                  Note
                  <input className={styles.input} maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />
                </label>
                <label>
                  Replacement product id
                  <input className={styles.input} value={replacement} onChange={(event) => setReplacement(event.target.value)} placeholder="Only for an exchange" />
                </label>
                <div className={styles.actions}>
                  <button className={styles.button} type="button" disabled={busy} onClick={() => void requestAfterSale("RETURN")}>Request return</button>
                  <button className={styles.buttonQuiet} type="button" disabled={busy} onClick={() => void requestAfterSale("EXCHANGE")}>Request exchange</button>
                </div>
              </div>
            ) : null}
          </>
        ) : null}
        {error ? <p className={styles.error}>{error}</p> : null}
      </div>
    </section>
  );
}

function messageSeller(orderId: string, sellerId: string, items: Item[]): string {
  const item = items.find((entry) => entry.sellerId === sellerId);
  const params = new URLSearchParams({ seller: sellerId, order: orderId });
  if (item) {
    params.set("product", item.productId);
    params.set("productName", item.name);
  }
  return `/messages?${params.toString()}`;
}
