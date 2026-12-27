import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE, credentialsMatch, sessionToken } from "@/lib/auth";

export async function POST(request: Request) {
  const token = await sessionToken();
  if (!token) {
    return NextResponse.json(
      { error: "Login is not configured: set AUTH_USER and AUTH_PASSWORD" },
      { status: 500 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const { username, password } = body as { username?: string; password?: string };
  if (typeof username !== "string" || typeof password !== "string" || !credentialsMatch(username, password)) {
    return NextResponse.json({ error: "Wrong username or password" }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
