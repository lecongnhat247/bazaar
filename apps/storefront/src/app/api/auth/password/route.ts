import { NextResponse } from "next/server";
import { cookieOptions } from "@/lib/bff";
import { passwordLogin } from "@/lib/keycloak";
import { safeReturn } from "@/lib/return-path";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let username = "";
  let password = "";
  let returnTo = "/";
  try {
    const body = (await request.json()) as { username?: unknown; password?: unknown; return?: unknown };
    username = typeof body.username === "string" ? body.username.trim() : "";
    password = typeof body.password === "string" ? body.password : "";
    returnTo = safeReturn(typeof body.return === "string" ? body.return : null);
  } catch {
    return NextResponse.json({ error: "Sign-in details are invalid." }, { status: 400 });
  }
  if (username.length < 1 || username.length > 320 || password.length < 1 || password.length > 200) {
    return NextResponse.json({ error: "Email or password is wrong." }, { status: 401 });
  }
  try {
    const tokens = await passwordLogin(username, password);
    const response = NextResponse.json({ redirect: returnTo });
    response.cookies.set("bazaar_access", tokens.access_token, cookieOptions(tokens.expires_in ?? 300));
    if (tokens.refresh_token) {
      response.cookies.set("bazaar_refresh", tokens.refresh_token, cookieOptions(60 * 30));
    }
    return response;
  } catch {
    return NextResponse.json({ error: "Email or password is wrong." }, { status: 401 });
  }
}
