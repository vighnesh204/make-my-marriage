import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { authSettings } from "@/server/env";

export const INVITATION_COOKIE = "mmm_invitation";
const lifetime = 60 * 60;
const tokenSchema = z.string().regex(/^[\w-]{43}$/);

function sign(value: string) {
  return createHmac("sha256", authSettings().key).update(value).digest("hex");
}

function matches(value: string, expected: string) {
  const bytes = Buffer.from(value);
  const other = Buffer.from(expected);
  return bytes.length === other.length && timingSafeEqual(bytes, other);
}

export function invitationHash(token: string) {
  return sign("member-invitation:" + token);
}

export function rawInvitationHash(token: string) {
  return tokenSchema.safeParse(token).success ? invitationHash(token) : null;
}

// Exchange the email URL for a short-lived signed reference. Never store the bearer token.
export function invitationCookie(token: string) {
  const hash = rawInvitationHash(token);
  const payload = hash + "." + (Date.now() + lifetime * 1000);
  return {
    name: INVITATION_COOKIE,
    value: hash ? payload + "." + sign("invitation-context:" + payload) : "",
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const,
    path: "/", maxAge: hash ? lifetime : 0,
  };
}

export function readInvitationCookie(value: string | undefined) {
  if (!value || !/^[a-f0-9]{64}\.\d{13}\.[a-f0-9]{64}$/.test(value)) return null;
  const [hash, expires, signature] = value.split(".");
  if (Number(expires) <= Date.now() || !matches(signature, sign("invitation-context:" + hash + "." + expires))) return null;
  return hash;
}

// A confirmation from another tab must not apply to a different invitation or session.
export function confirmationReference(hash: string, sessionId: string) {
  return "confirm-" + sign("invitation-confirm:" + hash + ":" + sessionId);
}

export function acceptanceHash(token: string, cookie: string | undefined, sessionId: string, confirmation: string | null) {
  // Direct API clients use the documented token path. The browser uses a fixed
  // segment so its session-bound confirmation stays out of request URL traces.
  if (token !== "confirm") return rawInvitationHash(token);
  if (!confirmation) return null;
  const hash = readInvitationCookie(cookie);
  return hash && matches(confirmation, confirmationReference(hash, sessionId)) ? hash : null;
}
