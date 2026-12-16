import { proxy } from "@/lib/bff";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ids = new URL(request.url).searchParams.get("ids") ?? "";
  return proxy(`/api/v1/inventory/availability?ids=${encodeURIComponent(ids)}`);
}
