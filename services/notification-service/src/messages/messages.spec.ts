import { createHmac } from "node:crypto";

import { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { io, Socket } from "socket.io-client";

import { AppModule } from "../app.module";

const SECRET = "test-secret-at-least-32-characters";
const CUSTOMER = "8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d9201";
const SELLER = "8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d9202";
const OTHER = "8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d9203";
const PRODUCT = "8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d9204";
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
let base = "";

describe("customer seller messages", () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.JWT_HMAC_SECRET = SECRET;
    process.env.KEYCLOAK_ISSUER = "http://localhost:8088/realms/bazaar";
    delete process.env.DATABASE_URL;
    delete process.env.KAFKA_BROKERS;
    delete process.env.REDIS_HOST;
    app = await NestFactory.create(AppModule, { logger: false });
    await app.listen(0);
    const address = app.getHttpServer().address();
    if (!address || typeof address === "string") {
      throw new Error("The test server did not bind a port.");
    }
    base = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await app.close();
  });

  it("keeps a conversation between its customer and seller and marks delivery on the socket", async () => {
    const denied = await fetch(`${base}/api/v1/messages/conversations`);
    expect(denied.status).toBe(401);

    const sellerSocket = io(base, { transports: ["websocket"], reconnection: false, auth: { token: token(SELLER) } });
    const stranger = io(base, { transports: ["websocket"], reconnection: false, auth: { token: token(OTHER) } });
    const seenBySeller: { status?: string; body?: string; conversationId?: string }[] = [];
    const seenByStranger: unknown[] = [];
    const seenStatus: { status?: string }[] = [];
    sellerSocket.on("message", (body) => seenBySeller.push(body));
    sellerSocket.on("message-status", (body) => seenStatus.push(body));
    stranger.on("message", (body) => seenByStranger.push(body));
    await connected(sellerSocket);
    await connected(stranger);
    await new Promise((resolve) => setTimeout(resolve, 50));

    const created = await post(CUSTOMER, "/api/v1/messages/conversations", {
      sellerId: SELLER,
      productId: PRODUCT,
      productName: "Canvas sale tote",
      senderName: "Ada",
      body: "Is the tote still in the sale?",
    });
    expect(created.status).toBe(201);
    const createdBody = await created.json() as { conversation: { id: string; unread: number }; message: { status: string } };
    expect(createdBody.message.status).toBe("DELIVERED");
    await waitFor(() => seenBySeller.length === 1);
    expect(seenBySeller[0]).toEqual(expect.objectContaining({ body: "Is the tote still in the sale?", status: "DELIVERED" }));
    expect(seenByStranger).toEqual([]);

    const sellerList = await get(SELLER, "/api/v1/messages/conversations?q=tote");
    const sellerItems = await sellerList.json() as { unread: number; items: { id: string; customerName: string; productName: string; unread: number }[] };
    expect(sellerItems.unread).toBe(1);
    expect(sellerItems.items).toEqual([expect.objectContaining({ customerName: "Ada", productName: "Canvas sale tote", unread: 1 })]);
    const missed = await get(SELLER, "/api/v1/messages/conversations?q=missing-word");
    expect(await missed.json()).toEqual(expect.objectContaining({ items: [] }));
    const hidden = await get(OTHER, "/api/v1/messages/conversations");
    expect(await hidden.json()).toEqual(expect.objectContaining({ items: [] }));

    const opened = await get(SELLER, `/api/v1/messages/conversations/${createdBody.conversation.id}`);
    const openedBody = await opened.json() as { messages: { status: string; body: string }[] };
    expect(openedBody.messages).toEqual([expect.objectContaining({ body: "Is the tote still in the sale?", status: "READ" })]);
    await waitFor(() => seenStatus.some((item) => item.status === "READ"));

    const image = await post(SELLER, `/api/v1/messages/conversations/${createdBody.conversation.id}`, {
      senderName: "seller",
      body: "",
      image: { contentType: "image/png", data: PNG },
    });
    expect(image.status).toBe(201);
    const imageBody = await image.json() as { message: { imageId: string } };
    const bytes = await get(CUSTOMER, `/api/v1/messages/images/${imageBody.message.imageId}`);
    expect(bytes.headers.get("content-type")).toBe("image/png");
    expect(Buffer.from(await bytes.arrayBuffer()).subarray(0, 4).toString("hex")).toBe("89504e47");
    const stolen = await get(OTHER, `/api/v1/messages/images/${imageBody.message.imageId}`);
    expect(stolen.status).toBe(404);

    const rejected = await post(CUSTOMER, "/api/v1/messages/conversations", {
      sellerId: SELLER,
      body: "nope",
      image: { contentType: "text/plain", data: Buffer.from("hello").toString("base64") },
    });
    expect(rejected.status).toBe(400);

    sellerSocket.close();
    stranger.close();
  });
});

function token(subject: string): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({
    sub: subject,
    iss: "http://localhost:8088/realms/bazaar",
    exp: Math.floor(Date.now() / 1000) + 120,
  })).toString("base64url");
  const signature = createHmac("sha256", SECRET).update(`${header}.${payload}`).digest("base64url");
  return `${header}.${payload}.${signature}`;
}

function post(subject: string, path: string, body: unknown): Promise<Response> {
  return fetch(`${base}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token(subject)}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function get(subject: string, path: string): Promise<Response> {
  return fetch(`${base}${path}`, { headers: { Authorization: `Bearer ${token(subject)}` } });
}

function connected(socket: Socket): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("socket did not connect")), 5000);
    socket.on("connect", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

async function waitFor(ready: () => boolean): Promise<void> {
  const started = Date.now();
  while (!ready()) {
    if (Date.now() - started > 5000) {
      throw new Error("timed out waiting for a message");
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}
