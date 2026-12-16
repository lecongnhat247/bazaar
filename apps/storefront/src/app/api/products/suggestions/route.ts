import { proxy } from "@/lib/bff";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  return proxy(`/api/v1/products/suggestions?q=${encodeURIComponent(q)}`);
}
