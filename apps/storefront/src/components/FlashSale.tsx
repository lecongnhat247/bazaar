"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { clockText, countdownParts, pickCampaign, roomOf, type FlashCampaign, type Room } from "@/lib/flash";
import { money } from "@/lib/money";
import styles from "@/app/shop.module.css";

type Product = {
  id: string;
  name: string;
  description?: string | null;
  price: number | string;
  currency: string;
  images?: { url: string; altText?: string | null; position?: number }[];
};

type Attempt = { campaignId: string; key: string; orderId?: string };

const ATTEMPT = "bazaar-flash-attempt";

const ROOM_LABEL: Record<Room, string> = {
  waiting: "Waiting",
  open: "Open",
  queued: "Waiting",
  won: "Reserved",
  soldout: "Sold out",
  limited: "Waiting",
};

export function FlashSale() {
  const [campaign, setCampaign] = useState<FlashCampaign | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [missing, setMissing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [orderStatus, setOrderStatus] = useState<string | null>(null);
  const [rateLimited, setRateLimited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState<Attempt | null>(null);

  useEffect(() => {
    const stored = window.sessionStorage.getItem(ATTEMPT);
    if (!stored) {
      return;
    }
    try {
      const parsed = JSON.parse(stored) as Attempt;
      if (parsed.campaignId && parsed.key) {
        setAttempt(parsed);
      }
    } catch {
      window.sessionStorage.removeItem(ATTEMPT);
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/flash", { cache: "no-store", signal: controller.signal });
        setLoaded(true);
        if (!response.ok) {
          return;
        }
        const body = (await response.json()) as FlashCampaign[];
        const next = pickCampaign(Array.isArray(body) ? body : []);
        setCampaign(next);
        setMissing(next === null);
        if (!next) {
          setProduct(null);
          return;
        }
        const productResponse = await fetch(`/api/products/${next.productId}`, { cache: "no-store", signal: controller.signal });
        if (productResponse.ok) {
          setProduct((await productResponse.json()) as Product);
        }
      } catch {
        if (!controller.signal.aborted) {
          setMissing(true);
        }
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), 3000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!attempt?.orderId || !campaign || attempt.campaignId !== campaign.id) {
      return;
    }
    const controller = new AbortController();
    async function poll() {
      try {
        const response = await fetch(`/api/orders/${attempt?.orderId}`, { cache: "no-store", signal: controller.signal });
        if (!response.ok) {
          return;
        }
        const body = (await response.json()) as { status?: string };
        if (body.status) {
          setOrderStatus(body.status);
        }
      } catch {
        // The next poll retries. A missed read does not decide the sale.
      }
    }
    void poll();
    const timer = window.setInterval(() => void poll(), 1500);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [attempt, campaign]);

  if (!campaign && !loaded && !missing) {
    return (
      <section className={styles.page}>
        <p className={styles.kicker}>Flash sale</p>
        <h1 className={styles.title}>Loading the sale.</h1>
      </section>
    );
  }

  if (!campaign) {
    return (
      <section className={styles.page}>
        <p className={styles.kicker}>Flash sale</p>
        <h1 className={styles.title}>No sale is open.</h1>
        <p className={styles.lede}>A campaign appears here while it is scheduled or active.</p>
      </section>
    );
  }

  const currentAttempt = attempt?.campaignId === campaign.id ? attempt : null;
  const room = roomOf({
    status: campaign.status,
    remaining: campaign.remaining,
    startsAt: campaign.startsAt,
    endsAt: campaign.endsAt,
    now,
    orderStatus: currentAttempt?.orderId ? orderStatus : null,
    rateLimited,
  });
  const target = room === "waiting" && campaign.status === "SCHEDULED" ? campaign.startsAt : campaign.endsAt;
  const clock = countdownParts(target, now);
  const image = [...(product?.images ?? [])].sort((left, right) => (left.position ?? 0) - (right.position ?? 0))[0];
  const regular = product ? money(product.price, product.currency) : null;

  async function buy() {
    if (!campaign || busy) {
      return;
    }
    setError("");
    setBusy(true);
    setRateLimited(false);
    const key = currentAttempt?.orderId ? crypto.randomUUID() : currentAttempt?.key ?? crypto.randomUUID();
    const next: Attempt = { campaignId: campaign.id, key };
    window.sessionStorage.setItem(ATTEMPT, JSON.stringify(next));
    setAttempt(next);
    try {
      let response = await send(campaign, key);
      if (response.status === 401) {
        await fetch("/api/auth/guest", { method: "POST" });
        response = await send(campaign, key);
      }
      if (response.status === 429) {
        setRateLimited(true);
        window.setTimeout(() => setRateLimited(false), 5000);
        setError("This browser is waiting. The gateway is limiting purchase requests.");
        return;
      }
      const body = (await response.json()) as { id?: string; error?: string };
      if (!response.ok || !body.id) {
        setError(body.error ?? "The purchase was not accepted.");
        return;
      }
      const saved = { ...next, orderId: body.id };
      window.sessionStorage.setItem(ATTEMPT, JSON.stringify(saved));
      setAttempt(saved);
      setOrderStatus("PENDING_INVENTORY");
    } catch {
      setError("The purchase was not accepted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.page}>
      <p className={styles.kicker}>Flash sale</p>
      <div className={styles.flash}>
        <div className={styles.card}>
          {image ? <img className={styles.photo} src={image.url} alt={image.altText || product?.name || "Flash sale"} /> : null}
        </div>
        <div>
          <p className={styles.badge} data-room={room}>{ROOM_LABEL[room]}</p>
          <h1 className={styles.title}>{product?.name ?? "Flash sale"}</h1>
          <p className={styles.lede}>{product?.description}</p>
          <p className={styles.price}>
            {money(campaign.price, campaign.currency)}
            {regular ? <s>{regular}</s> : null}
          </p>
          <p>{campaign.remaining} of {campaign.quota} left. Limit {campaign.perCustomerLimit} per customer.</p>
          <div className={styles.clock} aria-label={room === "waiting" && campaign.status === "SCHEDULED" ? "Time until the sale starts" : "Time left in the sale"}>
            <span><strong>{clockText(clock.hours)}</strong><small>Hours</small></span>
            <span><strong>{clockText(clock.minutes)}</strong><small>Minutes</small></span>
            <span><strong>{clockText(clock.seconds)}</strong><small>Seconds</small></span>
          </div>
          <div className={styles.toolbar}>
            <button className={styles.button} type="button" disabled={room !== "open" || busy} onClick={() => void buy()}>
              {room === "open" ? "Buy one unit" : ROOM_LABEL[room]}
            </button>
            <Link className={styles.buttonQuiet} href={`/products/${campaign.productId}`}>View the product</Link>
          </div>
          {error ? <p role="alert">{error}</p> : null}
          <RoomCopy room={room} />
        </div>
      </div>
    </section>
  );
}

function RoomCopy({ room }: { room: Room }) {
  if (room === "queued") {
    return <p className={styles.lede}>Waiting. The purchase is in the order queue. A unit is kept only if the campaign and the warehouse both still have it.</p>;
  }
  if (room === "won") {
    return <p className={styles.lede}>This order has a unit. The price was set by the server.</p>;
  }
  if (room === "soldout") {
    return <p className={styles.lede}>Sold out. The campaign will not sell more than its quota.</p>;
  }
  if (room === "limited") {
    return <p className={styles.lede}>Waiting. This browser has hit the gateway write limit. The limit does not decide who gets a unit.</p>;
  }
  if (room === "waiting") {
    return <p className={styles.lede}>Waiting. The sale has not started, so a purchase is not accepted yet.</p>;
  }
  return (
    <p className={styles.lede}>
      The server prices this purchase. Postgres locks the product row, then subtracts the unit only when the campaign still has enough left. Redis only counts requests and fails open. It does not grant a unit. Shipping follows the provider chosen at checkout, and a published threshold can make that fee 0.
    </p>
  );
}

function send(campaign: FlashCampaign, key: string) {
  return fetch("/api/checkout", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({
      outcome: "SUCCESS",
      campaignId: campaign.id,
      items: [{ productId: campaign.productId, quantity: 1 }],
    }),
  });
}
