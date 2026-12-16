import { proxy } from "@/lib/bff";

export const dynamic = "force-dynamic";

export async function GET() {
  return proxy("/api/v1/orders/cart");
}

export async function PUT(request: Request) {
  return proxy("/api/v1/orders/cart", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: await request.text(),
  });
}
