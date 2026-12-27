export const SESSION_COOKIE = "tb_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/**
 * Derives the session token from the configured credentials.
 * Works in both the Edge runtime (proxy) and Node (route handlers).
 */
export async function sessionToken(): Promise<string | null> {
  const user = process.env.AUTH_USER;
  const pass = process.env.AUTH_PASSWORD;
  if (!user || !pass) return null;
  const data = new TextEncoder().encode(`taskboard-session:${user}:${pass}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function credentialsMatch(user: string, pass: string): boolean {
  return user === process.env.AUTH_USER && pass === process.env.AUTH_PASSWORD;
}
