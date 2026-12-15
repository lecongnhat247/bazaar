import { NextResponse } from "next/server";
import { readGatewayUrl } from "@/lib/gateway";

const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*\.svg$/;

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ name: string }> }) {
  const { name } = await context.params;
  if (!NAME.test(name)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  const gatewayUrl = readGatewayUrl();
  if (!gatewayUrl) {
    return NextResponse.json({ error: "API_GATEWAY_URL is not set." }, { status: 503 });
  }
  const response = await fetch(`${gatewayUrl}/media/${name}`, { cache: "no-store" });
  const body = await response.arrayBuffer();
  return new NextResponse(body, {
    status: response.status,
    headers: { "Content-Type": response.headers.get("content-type") ?? "image/svg+xml" },
  });
}
