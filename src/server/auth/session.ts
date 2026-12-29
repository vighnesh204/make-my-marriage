import "server-only";
import { createHmac, randomBytes } from "node:crypto";

export const SESSION_COOKIE = "mmm_session";
const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export function sessionHash(token: string, key: Buffer) {
  return createHmac("sha256", key).update(token).digest("hex");
}

export function createSession(key: Buffer) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
  return { token, tokenHash: sessionHash(token, key), expiresAt };
}

export function sessionCookie(token: string, expiresAt: Date) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  };
}

export function expiredSessionCookie() {
  return { ...sessionCookie("", new Date(0)), maxAge: 0 };
}
