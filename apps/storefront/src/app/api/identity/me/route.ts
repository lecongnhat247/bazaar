import { proxy } from "@/lib/bff";

export const dynamic = "force-dynamic";

export async function GET() {
  return proxy("/api/v1/identity/me");
}

export async function PATCH(request: Request) {
  const body = await request.text();
  if (body.length > 500) {
    return Response.json({ error: "Profile details are too long." }, { status: 400 });
  }
  return proxy("/api/v1/identity/me", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body,
  });
}
