import { BadRequestException, Injectable } from "@nestjs/common";

import {
  ChatMessage,
  ConversationSummary,
  MessageStore,
  StatusChange,
  ThreadInput,
} from "./message.store";

const ID = /^[A-Za-z0-9-]{1,80}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NONE = "00000000-0000-0000-0000-000000000000";
const MAX_IMAGE = 512 * 1024;

const SIGNATURES: Record<string, (bytes: Buffer) => boolean> = {
  "image/png": (bytes) => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "image/jpeg": (bytes) => bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  "image/gif": (bytes) => bytes.subarray(0, 6).toString("ascii") === "GIF87a" || bytes.subarray(0, 6).toString("ascii") === "GIF89a",
  "image/webp": (bytes) => bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP",
};

export type OpenRequest = {
  actorId: string;
  sellerId?: unknown;
  customerId?: unknown;
  orderId?: unknown;
  productId?: unknown;
  productName?: unknown;
  senderName?: unknown;
  body?: unknown;
  image?: unknown;
};

@Injectable()
export class MessageService {
  constructor(private readonly store: MessageStore) {}

  open(request: OpenRequest): Promise<{ conversation: ConversationSummary; message: ChatMessage }> {
    return this.store.open(this.thread(request));
  }

  reply(actorId: string, conversationId: string, body: unknown, image: unknown): Promise<{ conversation: ConversationSummary; message: ChatMessage } | null> {
    if (!UUID.test(conversationId)) {
      throw new BadRequestException("conversation is invalid");
    }
    return this.store.reply(actorId, conversationId, textBody(body), decodeImage(image));
  }

  list(actorId: string, query: unknown): Promise<ConversationSummary[]> {
    const text = typeof query === "string" ? query.trim() : "";
    if (text.length > 80) {
      throw new BadRequestException("The search is too long.");
    }
    return this.store.list(actorId, text);
  }

  read(actorId: string, conversationId: string): Promise<{ conversation: ConversationSummary; messages: ChatMessage[]; changed: StatusChange[] } | null> {
    if (!UUID.test(conversationId)) {
      throw new BadRequestException("conversation is invalid");
    }
    return this.store.read(actorId, conversationId);
  }

  deliverPending(actorId: string): Promise<StatusChange[]> {
    return this.store.deliverPending(actorId);
  }

  image(actorId: string, imageId: string) {
    if (!UUID.test(imageId)) {
      throw new BadRequestException("image is invalid");
    }
    return this.store.image(actorId, imageId);
  }

  private thread(request: OpenRequest): ThreadInput {
    const actorId = request.actorId;
    const sellerId = optionalId(request.sellerId, "sellerId");
    const customerId = optionalId(request.customerId, "customerId");
    let customer = customerId;
    let seller = sellerId;
    if (seller && seller !== actorId && (!customer || customer === actorId)) {
      customer = actorId;
    } else if (customer && customer !== actorId && (!seller || seller === actorId)) {
      seller = actorId;
    } else {
      throw new BadRequestException("Say who the other person is.");
    }
    if (!customer || !seller || customer === seller) {
      throw new BadRequestException("Say who the other person is.");
    }
    const name = clip(request.senderName, 80);
    const image = decodeImage(request.image);
    const body = textBody(request.body);
    if (!body && !image) {
      throw new BadRequestException("A message needs text or an image.");
    }
    return {
      actorId,
      customerId: customer,
      sellerId: seller,
      customerName: actorId === customer ? name : null,
      sellerName: actorId === seller ? name : null,
      orderId: optionalUuid(request.orderId, "orderId"),
      productId: optionalUuid(request.productId, "productId"),
      productName: clip(request.productName, 160),
      body,
      image,
    };
  }
}

function optionalId(value: unknown, label: string): string | null {
  if (value == null || value === "") {
    return null;
  }
  if (typeof value !== "string" || !ID.test(value)) {
    throw new BadRequestException(`${label} is invalid`);
  }
  return value;
}

function optionalUuid(value: unknown, label: string): string | null {
  if (value == null || value === "") {
    return null;
  }
  if (typeof value !== "string" || !UUID.test(value) || value.toLowerCase() === NONE) {
    throw new BadRequestException(`${label} is invalid`);
  }
  return value.toLowerCase();
}

function clip(value: unknown, max: number): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const text = value.replace(/[\u0000-\u001f]/g, "").trim();
  if (!text) {
    return null;
  }
  return text.slice(0, max);
}

function textBody(value: unknown): string {
  if (value == null || value === "") {
    return "";
  }
  if (typeof value !== "string") {
    throw new BadRequestException("body is invalid");
  }
  const text = value.replace(/\u0000/g, "").trim();
  if (text.length > 4000) {
    throw new BadRequestException("A message can be at most 4000 characters.");
  }
  return text;
}

function decodeImage(value: unknown): ThreadInput["image"] {
  if (value == null) {
    return null;
  }
  if (typeof value !== "object" || !("contentType" in value) || !("data" in value)) {
    throw new BadRequestException("image is invalid");
  }
  const contentType = (value as { contentType?: unknown }).contentType;
  const data = (value as { data?: unknown }).data;
  if (typeof contentType !== "string" || typeof data !== "string" || !SIGNATURES[contentType]) {
    throw new BadRequestException("An image must be a JPEG, PNG, GIF, or WebP.");
  }
  const bytes = Buffer.from(data.replace(/\s/g, ""), "base64");
  if (bytes.length === 0 || bytes.length > MAX_IMAGE || !SIGNATURES[contentType](bytes)) {
    throw new BadRequestException("An image must be a JPEG, PNG, GIF, or WebP under 512 KB.");
  }
  return { contentType, bytes };
}
