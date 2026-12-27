import { NextResponse, type NextRequest } from "next/server";

const USER = process.env.AUTH_USER;
const PASSWORD = process.env.AUTH_PASSWORD;

function unauthorized(message = "Authentication required") {
  return new NextResponse(message, {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Taskboard", charset="UTF-8"' },
  });
}

export function proxy(request: NextRequest) {
  if (!USER || !PASSWORD) {
    return new NextResponse(
      "Taskboard is not configured: set AUTH_USER and AUTH_PASSWORD in .env.local",
      { status: 500 }
    );
  }

  const header = request.headers.get("authorization") ?? "";
  const [scheme, encoded] = header.split(" ");
  if (scheme !== "Basic" || !encoded) return unauthorized();

  let decoded = "";
  try {
    decoded = atob(encoded);
  } catch {
    return unauthorized();
  }
  const sep = decoded.indexOf(":");
  const user = decoded.slice(0, sep);
  const pass = decoded.slice(sep + 1);

  if (user !== USER || pass !== PASSWORD) return unauthorized("Invalid credentials");
  return NextResponse.next();
}

export const config = {
  // Protect everything except Next's static assets and the favicon.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
