import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { cookieOptions } from "@/lib/bff";

export const dynamic = "force-dynamic";

const GUEST = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST() {
  const jar = await cookies();
  const existing = jar.get("bazaar_guest")?.value;
  const guestId = existing && GUEST.test(existing) ? existing : crypto.randomUUID();
  const response = NextResponse.json({ guest: true });
  response.cookies.set("bazaar_guest", guestId, cookieOptions(60 * 60 * 24 * 30));
  return response;
}
