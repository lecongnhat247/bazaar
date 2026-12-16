import { proxy } from "@/lib/bff";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return proxy(`/api/v1/orders/${encodeURIComponent(id)}/after-sales`);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = await request.text();
  return proxy(`/api/v1/orders/${encodeURIComponent(id)}/after-sales`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}
