"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import styles from "@/app/shop.module.css";

type Status = "SENT" | "DELIVERED" | "READ";

type ChatMessage = {
  id: string;
  senderId: string;
  body: string;
  imageId: string | null;
  status: Status;
  createdAt: string;
};

type Conversation = {
  id: string;
  customerId: string;
  sellerId: string;
  customerName: string | null;
  sellerName: string | null;
  orderId: string | null;
  productId: string | null;
  productName: string | null;
  unread: number;
  lastMessage: ChatMessage | null;
};

type ListBody = { viewerId: string; unread: number; items: Conversation[]; error?: string };
type ThreadBody = { viewerId: string; conversation: Conversation; messages: ChatMessage[]; error?: string };

const STATUS_LABEL: Record<Status, string> = { SENT: "Sent", DELIVERED: "Delivered", READ: "Read" };

export function Messages() {
  const router = useRouter();
  const params = useSearchParams();
  const selected = params.get("c") ?? "";
  const sellerId = params.get("seller") ?? "";
  const orderId = params.get("order") ?? "";
  const productId = params.get("product") ?? "";
  const productName = params.get("productName") ?? "";
  const [list, setList] = useState<ListBody | null>(null);
  const [thread, setThread] = useState<ThreadBody | null>(null);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [image, setImage] = useState<{ contentType: string; data: string; name: string } | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);
  const [threadRevision, setThreadRevision] = useState(0);
  const selectedRef = useRef(selected);
  const logRef = useRef<HTMLOListElement | null>(null);
  selectedRef.current = selected;
  const lastMessageId = thread?.messages.at(-1)?.id ?? "";

  useEffect(() => {
    const node = logRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [lastMessageId, selected]);

  useEffect(() => {
    let socket: Socket | undefined;
    let closed = false;
    void fetch("/api/realtime", { cache: "no-store" })
      .then((response) => response.json() as Promise<{ url?: string }>)
      .then((config) => {
        if (closed || !config.url) {
          return;
        }
        socket = io(config.url, { withCredentials: true, transports: ["websocket"] });
        socket.on("message", (payload: { conversationId?: string }) => {
          setRevision((current) => current + 1);
          if (payload.conversationId && payload.conversationId === selectedRef.current) {
            setThreadRevision((current) => current + 1);
          }
        });
        socket.on("message-status", (payload: { conversationId?: string; messageId?: string; status?: Status }) => {
          setThread((current) => {
            if (!current || current.conversation.id !== payload.conversationId || !payload.messageId || !payload.status) {
              return current;
            }
            return {
              ...current,
              messages: current.messages.map((message) => message.id === payload.messageId ? { ...message, status: payload.status as Status } : message),
            };
          });
        });
      })
      .catch(() => undefined);
    return () => {
      closed = true;
      socket?.close();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const handle = window.setTimeout(() => {
      const search = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
      void fetch(`/api/messages/conversations${search}`, { cache: "no-store" })
        .then(async (response) => {
          const body = await response.json() as ListBody;
          if (cancelled) {
            return;
          }
          if (response.status === 401) {
            setError("Sign in to read messages.");
            setList({ viewerId: "", unread: 0, items: [] });
            return;
          }
          if (!response.ok) {
            setError(body.error ?? "Messages could not be loaded.");
            return;
          }
          setList(body);
        })
        .catch(() => {
          if (!cancelled) {
            setError("Messages could not be loaded.");
          }
        });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [query, revision]);

  useEffect(() => {
    if (!selected) {
      setThread(null);
      return;
    }
    let cancelled = false;
    void fetch(`/api/messages/conversations/${selected}`, { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json() as ThreadBody;
        if (cancelled) {
          return;
        }
        if (!response.ok) {
          setError(body.error ?? "That conversation could not be opened.");
          return;
        }
        setThread(body);
        setRevision((current) => current + 1);
      })
      .catch(() => {
        if (!cancelled) {
          setError("That conversation could not be opened.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selected, threadRevision]);

  async function send(existingId: string | null) {
    const text = draft.trim();
    if (!text && !image) {
      setError("Write a message or choose an image.");
      return;
    }
    setPending(true);
    setError("");
    const payload = existingId
      ? { body: text, image }
      : { sellerId, orderId: orderId || undefined, productId: productId || undefined, productName: productName || undefined, body: text, image };
    const response = await fetch(existingId ? `/api/messages/conversations/${existingId}` : "/api/messages/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await response.json() as { error?: string; conversation?: { id: string } };
    setPending(false);
    if (!response.ok || !body.conversation) {
      setError(body.error ?? "The message could not be sent.");
      return;
    }
    setDraft("");
    setImage(null);
    router.replace(`/messages?c=${body.conversation.id}`);
    setRevision((current) => current + 1);
  }

  function chooseImage(file: File | undefined) {
    setError("");
    if (!file) {
      setImage(null);
      return;
    }
    if (!["image/jpeg", "image/png", "image/gif", "image/webp"].includes(file.type) || file.size > 512 * 1024) {
      setError("Choose a JPEG, PNG, GIF, or WebP under 512 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const value = typeof reader.result === "string" ? reader.result.split(",")[1] : "";
      if (value) {
        setImage({ contentType: file.type, data: value, name: file.name });
      }
    };
    reader.readAsDataURL(file);
  }

  const viewerId = thread?.viewerId ?? list?.viewerId ?? "";
  const unread = list?.unread ?? 0;
  const openName = thread
    ? thread.conversation.sellerName || `Seller ${thread.conversation.sellerId.slice(0, 8)}`
    : sellerId
      ? `Seller ${sellerId.slice(0, 8)}`
      : "";
  const openProductId = thread?.conversation.productId ?? productId;
  const openProductName = thread?.conversation.productName || productName;
  const openOrderId = thread?.conversation.orderId ?? orderId;
  const threadOpen = Boolean(selected || sellerId);

  return (
    <section className={styles.deskBody}>
      <div className={threadOpen ? `${styles.mail} ${styles.mailOpen}` : styles.mail}>
        <aside className={styles.mailList}>
          <div className={styles.mailListHead}>
            <p className={styles.kicker}>Messages</p>
            <h1>Your sellers</h1>
            <p>
              {unread > 0 ? `${unread} unread. ` : "No unread messages. "}
              These stay in the shop. They are not email.
            </p>
            <input className={styles.mailSearch} value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search messages" placeholder="Product, order, or text" />
          </div>
          {error ? <p className={styles.error}>{error}</p> : null}
          <div className={styles.mailItems}>
            {!list ? <p>Loading conversations.</p> : list.items.length === 0 ? <p>No conversations yet.</p> : list.items.map((item) => (
              <Link key={item.id} href={`/messages?c=${item.id}`} aria-current={item.id === selected ? "page" : undefined}>
                <strong>{item.sellerName || `Seller ${item.sellerId.slice(0, 8)}`}</strong>
                {item.unread > 0 ? <span className={styles.unread}>{item.unread} unread</span> : null}
                <span>{item.productName || item.lastMessage?.body || "Image"}</span>
              </Link>
            ))}
          </div>
        </aside>
        <section className={styles.mailThread} aria-label="Conversation">
          {threadOpen ? (
            <header className={styles.mailHead}>
              <Link className={styles.mailBack} href="/messages">All messages</Link>
              <div className={styles.mailWho}>
                <h2>{openName || "Loading conversation"}</h2>
                {openProductId || openOrderId ? (
                  <p>
                    {openProductId ? <Link href={`/products/${openProductId}`}>{openProductName || "Product"}</Link> : null}
                    {openOrderId ? <Link href={`/orders/${openOrderId}`}>Order {openOrderId.slice(0, 8)}</Link> : null}
                  </p>
                ) : null}
              </div>
            </header>
          ) : null}
          {thread ? (
            <ol className={styles.mailLog} ref={logRef}>
              {thread.messages.map((message) => (
                <li key={message.id} className={message.senderId === viewerId ? styles.bubbleMine : styles.bubbleTheirs}>
                  {message.body ? <p>{message.body}</p> : null}
                  {message.imageId ? <img src={`/api/messages/images/${message.imageId}`} alt="Attachment" /> : null}
                  <small>{message.senderId === viewerId ? STATUS_LABEL[message.status] : "Received"} · {when(message.createdAt)}</small>
                </li>
              ))}
            </ol>
          ) : selected ? (
            <p className={styles.mailWait}>Loading conversation.</p>
          ) : (
            <div className={styles.mailEmpty}>
              <svg className={styles.mailArt} viewBox="0 0 80 64" aria-hidden="true">
                <rect x="4" y="12" width="72" height="44" rx="6" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="M6 16 L40 40 L74 16" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
              <h2>{sellerId ? "Start this conversation" : "No conversation open"}</h2>
              <p>{sellerId ? "Write below. The seller sees it on their desk." : "Open a product and choose Message the seller, or message them from an order."}</p>
              {sellerId ? null : <Link className={styles.button} href="/">Browse products</Link>}
            </div>
          )}
          {thread || sellerId ? (
            <Composer draft={draft} setDraft={setDraft} imageName={image?.name ?? ""} pending={pending} onFile={chooseImage} onSend={() => void send(thread?.conversation.id ?? null)} />
          ) : null}
        </section>
      </div>
    </section>
  );
}

function when(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function Composer({
  draft,
  setDraft,
  imageName,
  pending,
  onFile,
  onSend,
}: {
  draft: string;
  setDraft: (value: string) => void;
  imageName: string;
  pending: boolean;
  onFile: (file: File | undefined) => void;
  onSend: () => void;
}) {
  return (
    <form className={styles.mailCompose} onSubmit={(event) => { event.preventDefault(); onSend(); }}>
      <textarea value={draft} maxLength={4000} rows={2} aria-label="Message" placeholder="Write to the seller" onChange={(event) => setDraft(event.target.value)} />
      <div className={styles.mailTools}>
        <label className={styles.mailFile}>
          {imageName || "Image"}
          <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={(event) => onFile(event.target.files?.[0])} />
        </label>
        <button className={styles.button} type="submit" disabled={pending}>{pending ? "Sending…" : "Send"}</button>
      </div>
    </form>
  );
}
