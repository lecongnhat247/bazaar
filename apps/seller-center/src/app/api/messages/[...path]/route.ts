import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { fetchService } from "@/lib/bff";
import { displayName } from "@/lib/keycloak";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function target(method: string, path: string[]): string | null {
  if (path.some((segment) => segment.length === 0 || segment.includes(".."))) {
    return null;
  }
  if (method === "GET" && path.length === 1 && path[0] === "conversations") {
    return "/api/v1/messages/conversations";
  }
  if (method === "POST" && path.length === 1 && path[0] === "conversations") {
    return "/api/v1/messages/conversations";
  }
  if ((method === "GET" || method === "POST") && path.length === 2 && path[0] === "conversations" && UUID.test(path[1])) {
    return `/api/v1/messages/conversations/${path[1]}`;
  }
  if (method === "GET" && path.length === 2 && path[0] === "images" && UUID.test(path[1])) {
    return `/api/v1/messages/images/${path[1]}`;
  }
  return null;
}

async function forward(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const base = process.env.NOTIFICATION_URL?.replace(/\/$/, "");
  if (!base) {
    return NextResponse.json({ error: "NOTIFICATION_URL is not set." }, { status: 503 });
  }
  const { path } = await context.params;
  const allowed = target(request.method, path);
  if (!allowed) {
    return NextResponse.json({ error: "That message request is not available." }, { status: 404 });
  }
  const incoming = new URL(request.url);
  let body: string | undefined;
  if (request.method === "POST") {
    const text = await request.text();
    let parsed: Record<string, unknown> = {};
    if (text) {
      try {
        const value = JSON.parse(text) as unknown;
        if (!value || typeof value !== "object" || Array.isArray(value)) {
          return NextResponse.json({ error: "The message could not be read." }, { status: 400 });
        }
        parsed = value as Record<string, unknown>;
      } catch {
        return NextResponse.json({ error: "The message could not be read." }, { status: 400 });
      }
    }
    const access = (await cookies()).get("bazaar_access")?.value;
    parsed.senderName = access ? displayName(access) ?? "" : "";
    body = JSON.stringify(parsed);
  }
  return fetchService(`${base}${allowed}${incoming.search}`, {
    method: request.method,
    body,
    headers: body ? { "Content-Type": "application/json" } : undefined,
  });
}

export const GET = forward;
export const POST = forward;
