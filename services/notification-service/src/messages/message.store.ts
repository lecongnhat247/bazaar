import { randomUUID } from "node:crypto";

import { Pool } from "pg";

export type MessageStatus = "SENT" | "DELIVERED" | "READ";

export type ChatMessage = {
  id: string;
  senderId: string;
  body: string;
  imageId: string | null;
  status: MessageStatus;
  createdAt: string;
};

export type ConversationSummary = {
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
  updatedAt: string;
};

export type ThreadInput = {
  actorId: string;
  customerId: string;
  sellerId: string;
  customerName: string | null;
  sellerName: string | null;
  orderId: string | null;
  productId: string | null;
  productName: string | null;
  body: string;
  image: { contentType: string; bytes: Buffer } | null;
};

export type StoredImage = {
  contentType: string;
  bytes: Buffer;
};

export type StatusChange = {
  conversationId: string;
  messageId: string;
  senderId: string;
  customerId: string;
  sellerId: string;
  status: MessageStatus;
};

const NONE = "00000000-0000-0000-0000-000000000000";

type Row = {
  id: string;
  customerId: string;
  sellerId: string;
  customerName: string | null;
  sellerName: string | null;
  orderId: string | null;
  productId: string | null;
  productName: string | null;
  updatedAt: string;
  messages: ChatMessage[];
  images: Map<string, StoredImage>;
};

export abstract class MessageStore {
  abstract ready(): Promise<boolean>;
  abstract open(input: ThreadInput): Promise<{ conversation: ConversationSummary; message: ChatMessage }>;
  abstract reply(actorId: string, conversationId: string, body: string, image: ThreadInput["image"]): Promise<{ conversation: ConversationSummary; message: ChatMessage } | null>;
  abstract list(actorId: string, query: string): Promise<ConversationSummary[]>;
  abstract read(actorId: string, conversationId: string): Promise<{ conversation: ConversationSummary; messages: ChatMessage[]; changed: StatusChange[] } | null>;
  abstract deliverPending(actorId: string): Promise<StatusChange[]>;
  abstract image(actorId: string, imageId: string): Promise<StoredImage | null>;
}

export class MemoryMessageStore extends MessageStore {
  private readonly rows: Row[] = [];

  async ready(): Promise<boolean> {
    return true;
  }

  async open(input: ThreadInput): Promise<{ conversation: ConversationSummary; message: ChatMessage }> {
    let row = this.find(input.customerId, input.sellerId, input.orderId, input.productId);
    if (!row) {
      row = {
        id: randomUUID(),
        customerId: input.customerId,
        sellerId: input.sellerId,
        customerName: input.customerName,
        sellerName: input.sellerName,
        orderId: input.orderId,
        productId: input.productId,
        productName: input.productName,
        updatedAt: new Date().toISOString(),
        messages: [],
        images: new Map(),
      };
      this.rows.push(row);
    }
    this.touchNames(row, input);
    const message = this.push(row, input.actorId, input.body, input.image);
    return { conversation: this.summary(row, input.actorId), message };
  }

  async reply(actorId: string, conversationId: string, body: string, image: ThreadInput["image"]): Promise<{ conversation: ConversationSummary; message: ChatMessage } | null> {
    const row = this.rows.find((item) => item.id === conversationId && party(item, actorId));
    if (!row) {
      return null;
    }
    const message = this.push(row, actorId, body, image);
    return { conversation: this.summary(row, actorId), message };
  }

  async list(actorId: string, query: string): Promise<ConversationSummary[]> {
    const needle = query.trim().toLowerCase();
    return this.rows
      .filter((row) => party(row, actorId) && (needle.length === 0 || matches(row, needle)))
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
      .slice(0, 50)
      .map((row) => this.summary(row, actorId));
  }

  async read(actorId: string, conversationId: string): Promise<{ conversation: ConversationSummary; messages: ChatMessage[]; changed: StatusChange[] } | null> {
    const row = this.rows.find((item) => item.id === conversationId && party(item, actorId));
    if (!row) {
      return null;
    }
    const changed: StatusChange[] = [];
    for (const message of row.messages) {
      if (message.senderId !== actorId && message.status !== "READ") {
        message.status = "READ";
        changed.push(change(row, message));
      }
    }
    return { conversation: this.summary(row, actorId), messages: row.messages.slice(-100), changed };
  }

  async deliverPending(actorId: string): Promise<StatusChange[]> {
    const changed: StatusChange[] = [];
    for (const row of this.rows) {
      if (!party(row, actorId)) {
        continue;
      }
      for (const message of row.messages) {
        if (message.senderId !== actorId && message.status === "SENT") {
          message.status = "DELIVERED";
          changed.push(change(row, message));
        }
      }
    }
    return changed;
  }

  async image(actorId: string, imageId: string): Promise<StoredImage | null> {
    for (const row of this.rows) {
      if (!party(row, actorId)) {
        continue;
      }
      const found = row.images.get(imageId);
      if (found) {
        return found;
      }
    }
    return null;
  }

  private find(customerId: string, sellerId: string, orderId: string | null, productId: string | null): Row | undefined {
    return this.rows.find((row) => row.customerId === customerId && row.sellerId === sellerId && row.orderId === orderId && row.productId === productId);
  }

  private touchNames(row: Row, input: ThreadInput): void {
    if (input.actorId === row.customerId && input.customerName) {
      row.customerName = input.customerName;
    }
    if (input.actorId === row.sellerId && input.sellerName) {
      row.sellerName = input.sellerName;
    }
    if (!row.productName && input.productName) {
      row.productName = input.productName;
    }
  }

  private push(row: Row, senderId: string, body: string, image: ThreadInput["image"]): ChatMessage {
    let imageId: string | null = null;
    if (image) {
      imageId = randomUUID();
      row.images.set(imageId, image);
    }
    const message: ChatMessage = {
      id: randomUUID(),
      senderId,
      body,
      imageId,
      status: "SENT",
      createdAt: new Date().toISOString(),
    };
    row.messages.push(message);
    row.updatedAt = message.createdAt;
    return message;
  }

  private summary(row: Row, actorId: string): ConversationSummary {
    const last = row.messages[row.messages.length - 1] ?? null;
    return {
      id: row.id,
      customerId: row.customerId,
      sellerId: row.sellerId,
      customerName: row.customerName,
      sellerName: row.sellerName,
      orderId: row.orderId,
      productId: row.productId,
      productName: row.productName,
      unread: row.messages.filter((message) => message.senderId !== actorId && message.status !== "READ").length,
      lastMessage: last,
      updatedAt: row.updatedAt,
    };
  }
}

export class PgMessageStore extends MessageStore {
  private readonly pool: Pool;

  constructor(databaseUrl: string) {
    super();
    this.pool = new Pool({ connectionString: databaseUrl, max: 4, connectionTimeoutMillis: 2000 });
  }

  async ensure(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS conversation (
        id uuid PRIMARY KEY,
        customer_id varchar(80) NOT NULL,
        seller_id varchar(80) NOT NULL,
        customer_name varchar(80),
        seller_name varchar(80),
        order_id uuid,
        product_id uuid,
        order_key uuid NOT NULL,
        product_key uuid NOT NULL,
        product_name varchar(160),
        updated_at timestamptz NOT NULL
      )
    `);
    await this.pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS conversation_thread_idx
      ON conversation (customer_id, seller_id, order_key, product_key)
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS message_image (
        id uuid PRIMARY KEY,
        conversation_id uuid NOT NULL,
        content_type varchar(40) NOT NULL,
        bytes bytea NOT NULL,
        created_at timestamptz NOT NULL
      )
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS chat_message (
        id uuid PRIMARY KEY,
        conversation_id uuid NOT NULL,
        sender_id varchar(80) NOT NULL,
        body varchar(4000) NOT NULL,
        image_id uuid,
        status varchar(16) NOT NULL,
        created_at timestamptz NOT NULL
      )
    `);
    await this.pool.query(`
      CREATE INDEX IF NOT EXISTS chat_message_conversation_idx
      ON chat_message (conversation_id, created_at)
    `);
  }

  async ready(): Promise<boolean> {
    try {
      await this.pool.query("SELECT 1");
      return true;
    } catch {
      return false;
    }
  }

  async open(input: ThreadInput): Promise<{ conversation: ConversationSummary; message: ChatMessage }> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const existing = await client.query<{ id: string }>(
        `SELECT id FROM conversation
         WHERE customer_id = $1 AND seller_id = $2 AND order_key = $3 AND product_key = $4`,
        [input.customerId, input.sellerId, input.orderId ?? NONE, input.productId ?? NONE],
      );
      let conversationId = existing.rows[0]?.id;
      if (!conversationId) {
        conversationId = randomUUID();
        await client.query(
          `INSERT INTO conversation (
             id, customer_id, seller_id, customer_name, seller_name, order_id, product_id, order_key, product_key, product_name, updated_at
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, now())`,
          [
            conversationId,
            input.customerId,
            input.sellerId,
            input.customerName,
            input.sellerName,
            input.orderId,
            input.productId,
            input.orderId ?? NONE,
            input.productId ?? NONE,
            input.productName,
          ],
        );
      } else {
        await client.query(
          `UPDATE conversation
           SET customer_name = CASE WHEN $2 = customer_id AND $3::varchar IS NOT NULL THEN $3 ELSE customer_name END,
               seller_name = CASE WHEN $2 = seller_id AND $4::varchar IS NOT NULL THEN $4 ELSE seller_name END,
               product_name = COALESCE(product_name, $5)
           WHERE id = $1`,
          [conversationId, input.actorId, input.customerName, input.sellerName, input.productName],
        );
      }
      const message = await insertMessage(client, conversationId, input.actorId, input.body, input.image);
      await client.query("COMMIT");
      const conversation = await this.one(input.actorId, conversationId);
      return { conversation: conversation!, message };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async reply(actorId: string, conversationId: string, body: string, image: ThreadInput["image"]): Promise<{ conversation: ConversationSummary; message: ChatMessage } | null> {
    const owned = await this.participant(actorId, conversationId);
    if (!owned) {
      return null;
    }
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const message = await insertMessage(client, conversationId, actorId, body, image);
      await client.query("COMMIT");
      const conversation = await this.one(actorId, conversationId);
      return { conversation: conversation!, message };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async list(actorId: string, query: string): Promise<ConversationSummary[]> {
    const needle = query.trim();
    const result = await this.pool.query<{ id: string }>(
      `SELECT c.id
       FROM conversation c
       WHERE (c.customer_id = $1 OR c.seller_id = $1)
         AND (
           $2 = ''
           OR c.product_name ILIKE $3
           OR c.customer_name ILIKE $3
           OR c.seller_name ILIKE $3
           OR c.customer_id ILIKE $3
           OR c.seller_id ILIKE $3
           OR COALESCE(c.order_id::text, '') ILIKE $3
           OR EXISTS (
             SELECT 1 FROM chat_message m
             WHERE m.conversation_id = c.id AND m.body ILIKE $3
           )
         )
       ORDER BY c.updated_at DESC
       LIMIT 50`,
      [actorId, needle, `%${escapeLike(needle)}%`],
    );
    const items: ConversationSummary[] = [];
    for (const row of result.rows) {
      const summary = await this.one(actorId, row.id);
      if (summary) {
        items.push(summary);
      }
    }
    return items;
  }

  async read(actorId: string, conversationId: string): Promise<{ conversation: ConversationSummary; messages: ChatMessage[]; changed: StatusChange[] } | null> {
    if (!await this.participant(actorId, conversationId)) {
      return null;
    }
    const updated = await this.pool.query<{ id: string; sender_id: string }>(
      `UPDATE chat_message
       SET status = 'READ'
       WHERE conversation_id = $1 AND sender_id <> $2 AND status <> 'READ'
       RETURNING id, sender_id`,
      [conversationId, actorId],
    );
    const conversation = await this.one(actorId, conversationId);
    const messages = await this.messages(conversationId);
    const header = await this.header(conversationId);
    return {
      conversation: conversation!,
      messages,
      changed: updated.rows.map((row) => ({
        conversationId,
        messageId: row.id,
        senderId: row.sender_id,
        customerId: header!.customerId,
        sellerId: header!.sellerId,
        status: "READ" as const,
      })),
    };
  }

  async deliverPending(actorId: string): Promise<StatusChange[]> {
    const updated = await this.pool.query<{
      id: string;
      conversation_id: string;
      sender_id: string;
      customer_id: string;
      seller_id: string;
    }>(
      `UPDATE chat_message AS message
       SET status = 'DELIVERED'
       FROM conversation
       WHERE message.conversation_id = conversation.id
         AND message.status = 'SENT'
         AND message.sender_id <> $1
         AND (conversation.customer_id = $1 OR conversation.seller_id = $1)
       RETURNING message.id, message.conversation_id, message.sender_id, conversation.customer_id, conversation.seller_id`,
      [actorId],
    );
    return updated.rows.map((row) => ({
      conversationId: row.conversation_id,
      messageId: row.id,
      senderId: row.sender_id,
      customerId: row.customer_id,
      sellerId: row.seller_id,
      status: "DELIVERED" as const,
    }));
  }

  async image(actorId: string, imageId: string): Promise<StoredImage | null> {
    const result = await this.pool.query<{ content_type: string; bytes: Buffer }>(
      `SELECT image.content_type, image.bytes
       FROM message_image image
       JOIN conversation ON conversation.id = image.conversation_id
       WHERE image.id = $1 AND (conversation.customer_id = $2 OR conversation.seller_id = $2)`,
      [imageId, actorId],
    );
    const row = result.rows[0];
    return row ? { contentType: row.content_type, bytes: row.bytes } : null;
  }

  private async participant(actorId: string, conversationId: string): Promise<boolean> {
    const result = await this.pool.query(
      `SELECT 1 FROM conversation WHERE id = $1 AND (customer_id = $2 OR seller_id = $2)`,
      [conversationId, actorId],
    );
    return result.rowCount === 1;
  }

  private async header(conversationId: string): Promise<{ customerId: string; sellerId: string } | null> {
    const result = await this.pool.query<{ customer_id: string; seller_id: string }>(
      `SELECT customer_id, seller_id FROM conversation WHERE id = $1`,
      [conversationId],
    );
    const row = result.rows[0];
    return row ? { customerId: row.customer_id, sellerId: row.seller_id } : null;
  }

  private async one(actorId: string, conversationId: string): Promise<ConversationSummary | null> {
    const result = await this.pool.query<{
      id: string;
      customer_id: string;
      seller_id: string;
      customer_name: string | null;
      seller_name: string | null;
      order_id: string | null;
      product_id: string | null;
      product_name: string | null;
      updated_at: Date;
    }>(
      `SELECT id, customer_id, seller_id, customer_name, seller_name, order_id, product_id, product_name, updated_at
       FROM conversation WHERE id = $1`,
      [conversationId],
    );
    const row = result.rows[0];
    if (!row) {
      return null;
    }
    const messages = await this.messages(conversationId);
    const last = messages[messages.length - 1] ?? null;
    const unread = await this.pool.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM chat_message
       WHERE conversation_id = $1 AND sender_id <> $2 AND status <> 'READ'`,
      [conversationId, actorId],
    );
    return {
      id: row.id,
      customerId: row.customer_id,
      sellerId: row.seller_id,
      customerName: row.customer_name,
      sellerName: row.seller_name,
      orderId: row.order_id,
      productId: row.product_id,
      productName: row.product_name,
      unread: Number(unread.rows[0]?.count ?? 0),
      lastMessage: last,
      updatedAt: row.updated_at.toISOString(),
    };
  }

  private async messages(conversationId: string): Promise<ChatMessage[]> {
    const result = await this.pool.query<{
      id: string;
      sender_id: string;
      body: string;
      image_id: string | null;
      status: MessageStatus;
      created_at: Date;
    }>(
      `SELECT id, sender_id, body, image_id, status, created_at
       FROM (
         SELECT id, sender_id, body, image_id, status, created_at
         FROM chat_message
         WHERE conversation_id = $1
         ORDER BY created_at DESC
         LIMIT 100
       ) recent
       ORDER BY created_at ASC`,
      [conversationId],
    );
    return result.rows.map((row) => ({
      id: row.id,
      senderId: row.sender_id,
      body: row.body,
      imageId: row.image_id,
      status: row.status,
      createdAt: row.created_at.toISOString(),
    }));
  }
}

function party(row: { customerId: string; sellerId: string }, actorId: string): boolean {
  return row.customerId === actorId || row.sellerId === actorId;
}

function matches(row: Row, needle: string): boolean {
  const fields = [row.productName, row.customerName, row.sellerName, row.customerId, row.sellerId, row.orderId, ...row.messages.map((message) => message.body)];
  return fields.some((field) => field?.toLowerCase().includes(needle));
}

function change(row: Row, message: ChatMessage): StatusChange {
  return {
    conversationId: row.id,
    messageId: message.id,
    senderId: message.senderId,
    customerId: row.customerId,
    sellerId: row.sellerId,
    status: message.status,
  };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

async function insertMessage(
  client: { query: Pool["query"] },
  conversationId: string,
  senderId: string,
  body: string,
  image: ThreadInput["image"],
): Promise<ChatMessage> {
  const messageId = randomUUID();
  let imageId: string | null = null;
  if (image) {
    imageId = randomUUID();
    await client.query(
      `INSERT INTO message_image (id, conversation_id, content_type, bytes, created_at) VALUES ($1, $2, $3, $4, now())`,
      [imageId, conversationId, image.contentType, image.bytes],
    );
  }
  const inserted = await client.query<{ created_at: Date }>(
    `INSERT INTO chat_message (id, conversation_id, sender_id, body, image_id, status, created_at)
     VALUES ($1, $2, $3, $4, $5, 'SENT', now())
     RETURNING created_at`,
    [messageId, conversationId, senderId, body, imageId],
  );
  await client.query(`UPDATE conversation SET updated_at = now() WHERE id = $1`, [conversationId]);
  return {
    id: messageId,
    senderId,
    body,
    imageId,
    status: "SENT",
    createdAt: inserted.rows[0].created_at.toISOString(),
  };
}
